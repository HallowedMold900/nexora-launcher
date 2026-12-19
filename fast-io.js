'use strict';
/* Быстрый и неблокирующий ввод-вывод: атомарная запись, потоковые хэши с кэшем на диске (и воркерами для больших пачек),
   кэш JSON-данных на диске для схемы «показать старое сразу, обновить в фоне». */
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const crypto = require('crypto');

/* Запись через временный файл и rename: при сбое остаётся либо старый файл, либо новый, но не половинка */
async function writeFileAtomic(file, data) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.' + Date.now().toString(36) + '.tmp';
  await fsp.writeFile(tmp, data);
  try { await fsp.rename(tmp, file); }
  catch (e) { // Windows: антивирус или индексатор может на мгновение удерживать файл
    await new Promise(r => setTimeout(r, 60));
    try { await fsp.rename(tmp, file); } catch (e2) { await fsp.rm(tmp, { force: true }).catch(() => {}); throw e2; }
  }
}
function writeFileAtomicSync(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, data); fs.renameSync(tmp, file);
}

/* Имена обычных файлов папки по маске; нет папки — пустой список */
async function listFiles(dir, re) {
  try { return (await fsp.readdir(dir, { withFileTypes: true })).filter(e => e.isFile() && (!re || re.test(e.name))).map(e => e.name); }
  catch { return []; }
}

function hashStream(file, algo = 'sha1') {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash(algo), s = fs.createReadStream(file, { highWaterMark: 1 << 20 });
    s.on('error', reject); s.on('data', c => h.update(c)); s.on('end', () => resolve(h.digest('hex')));
  });
}
async function mapLimit(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

/* Пул воркеров: считают хэши параллельно и не нагружают главный процесс. Любая неудача уходит в обычный потоковый расчёт. */
class HashPool {
  constructor(workerFile, size) { this.file = workerFile; this.size = size; this.idle = []; this.all = new Set(); this.queue = []; this.seq = 0; this.dead = false; }
  _spawn() {
    const { Worker } = require('worker_threads');
    const w = new Worker(this.file); w.unref(); w.job = null;
    w.on('message', m => { w.ok = true; const j = w.job; w.job = null; if (j) { if (m.error) { const er = new Error(m.error); er.code = m.error; j.reject(er); } else j.resolve(m.hash); } this._next(w); });
    const fail = e => {
      const j = w.job; w.job = null; this.all.delete(w); this.idle = this.idle.filter(x => x !== w); if (j) j.reject(e || new Error('worker exited'));
      if (!w.ok) { this.dead = true; this.queue.splice(0).forEach(q => q.reject(e || new Error('worker failed to start'))); } // воркер не запустился: остальным задачам тоже не ждать
      else if (this.queue.length && this.all.size < this.size) { try { this._next(this._spawn()); } catch (er) { this.dead = true; this.queue.splice(0).forEach(q => q.reject(er)); } }
    };
    w.on('error', fail); w.on('exit', () => fail());
    this.all.add(w); return w;
  }
  _next(w) {
    const j = this.queue.shift();
    if (j) { w.job = j; w.postMessage({ file: j.file, algo: j.algo }); } else this.idle.push(w);
  }
  hash(file, algo) {
    if (this.dead) return Promise.reject(new Error('pool disabled'));
    return new Promise((resolve, reject) => {
      this.queue.push({ file, algo, resolve, reject });
      try {
        const w = this.idle.pop() || (this.all.size < this.size ? this._spawn() : null);
        if (w) this._next(w);
      } catch (e) { this.dead = true; this.queue.splice(0).forEach(j => j.reject(e)); }
    });
  }
  close() { for (const w of this.all) w.terminate().catch(() => {}); this.all.clear(); this.idle = []; }
}

/* Хэши файлов: ключ «алгоритм | путь | размер | время изменения». Кэш лежит на диске, поэтому после перезапуска
   лаунчер не читает сотни мегабайт заново. Большие пачки считаются в воркерах, остальное потоком в главном процессе. */
class HashStore {
  constructor({ file, workerFile, workers, maxEntries = 30000, workerMinFiles = 8, workerMinBytes = 48 * 1048576 } = {}) {
    this.file = file; this.max = maxEntries; this.minFiles = workerMinFiles; this.minBytes = workerMinBytes;
    this.map = null; this.loading = null; this.dirty = false; this.timer = null; this.stats = { hit: 0, miss: 0, worker: 0 };
    const n = workers ?? Math.min(4, Math.max(1, os.cpus().length - 1));
    this.pool = workerFile && n > 0 ? new HashPool(workerFile, n) : null;
  }
  async _load() {
    if (this.map) return;
    this.loading ??= (async () => {
      this.map = new Map();
      try { const j = JSON.parse(await fsp.readFile(this.file, 'utf8')); if (j && j.v === 1) for (const [k, v] of Object.entries(j.e || {})) this.map.set(k, v); } catch { /* нет кэша или он повреждён: начнём с чистого */ }
    })();
    await this.loading;
  }
  _key(algo, f, st) { return algo + '|' + f + '|' + st.size + '|' + Math.round(st.mtimeMs); }
  _touch() { this.dirty = true; if (!this.timer) { this.timer = setTimeout(() => { this.timer = null; this.flush().catch(() => {}); }, 1500); if (this.timer.unref) this.timer.unref(); } }
  _data() {
    if (this.map.size > this.max) { const keep = [...this.map].sort((a, b) => b[1][1] - a[1][1]).slice(0, Math.floor(this.max * 0.8)); this.map = new Map(keep); }
    return JSON.stringify({ v: 1, e: Object.fromEntries(this.map) });
  }
  async flush() { if (!this.dirty || !this.map) return; this.dirty = false; try { await writeFileAtomic(this.file, this._data()); } catch (e) { this.dirty = true; throw e; } }
  flushSync() { if (!this.dirty || !this.map) return; this.dirty = false; try { writeFileAtomicSync(this.file, this._data()); } catch { this.dirty = true; } }
  async _compute(f, algo, viaWorker) {
    if (viaWorker && this.pool) { try { const h = await this.pool.hash(f, algo); this.stats.worker++; return h; } catch (e) { if (e && e.code === 'ENOENT') throw e; /* воркер недоступен: считаем сами */ } }
    return hashStream(f, algo);
  }
  /* Хэши списка файлов в том же порядке; для недоступного файла — null */
  async many(files, algo = 'sha1') {
    await this._load();
    const st = await mapLimit(files, 16, f => fsp.stat(f).catch(() => null)), out = new Array(files.length).fill(null), todo = []; let bytes = 0;
    files.forEach((f, i) => {
      if (!st[i] || !st[i].isFile()) return;
      const k = this._key(algo, f, st[i]), c = this.map.get(k);
      if (c) { c[1] = Date.now(); out[i] = c[0]; this.stats.hit++; } else { todo.push([i, k]); bytes += st[i].size; this.stats.miss++; }
    });
    if (todo.length) {
      const viaWorker = !!this.pool && (todo.length >= this.minFiles || bytes >= this.minBytes);
      await mapLimit(todo, viaWorker ? (this.pool.size * 2) : 4, async ([i, k]) => {
        try { const h = await this._compute(files[i], algo, viaWorker); out[i] = h; this.map.set(k, [h, Date.now()]); } catch { out[i] = null; }
      });
      this._touch();
    }
    return out;
  }
  async get(file, algo = 'sha1') { return (await this.many([file], algo))[0]; }
  close() { this.flushSync(); if (this.pool) this.pool.close(); }
}

/* Данные для «сначала старое, потом свежее»: JSON-файлы в папке кэша */
class JsonCache {
  constructor(dir) { this.dir = dir; }
  async read(name) {
    try { const f = path.join(this.dir, name), [txt, st] = await Promise.all([fsp.readFile(f, 'utf8'), fsp.stat(f)]); return { data: JSON.parse(txt), mtime: st.mtimeMs }; }
    catch { return null; }
  }
  write(name, data) { return writeFileAtomic(path.join(this.dir, name), JSON.stringify(data)); }
}

module.exports = { writeFileAtomic, writeFileAtomicSync, listFiles, hashStream, mapLimit, HashStore, HashPool, JsonCache };
