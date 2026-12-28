const { app, BrowserWindow, ipcMain, dialog, shell, safeStorage, clipboard, nativeImage, nativeTheme, Tray, Menu, session, Notification } = require('electron');
const zlib = require('zlib');
// Сеть через Chromium (системный прокси, сертификаты ОС, антивирусы с проверкой HTTPS) вместо Node-fetch; понятные сетевые ошибки
const nodeFetch = globalThis.fetch, eNet = require('electron').net;
const netErr = (e, url) => { let host = ''; try { host = new URL(url).hostname; } catch {} const c = e?.cause; return new Error('Сетевая ошибка: {0}|' + host + ' — ' + (c?.code || c?.message || e?.message || 'fetch failed')); };
const rawFetch = (u, o) => eNet.fetch(u, o);
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* Таймауты и отмена запуска. connect — сколько ждём ответа сервера, idle — сколько ждём следующих данных.
   Всё, что выполняется внутри launchCtx (один запуск игры), прерывается кнопкой «Отмена». */
const { AsyncLocalStorage } = require('async_hooks');
const launchCtx = new AsyncLocalStorage();
const NET = { connect: 30000, idle: 60000 };
const cancelled = () => Object.assign(new Error('Запуск отменён'), { cancelled: true });
const launchSignal = () => launchCtx.getStore()?.signal;
const checkCancel = () => { if (launchSignal()?.aborted) throw cancelled(); };
function guard(promise, ms) {
  const sig = launchSignal();
  return new Promise((resolve, reject) => {
    let timer = null;
    const onAbort = () => done(reject, cancelled());
    const done = (f, v) => { clearTimeout(timer); sig?.removeEventListener('abort', onAbort); f(v); };
    Promise.resolve(promise).then(v => done(resolve, v), e => done(reject, e));
    if (sig?.aborted) return onAbort();
    sig?.addEventListener('abort', onAbort, { once: true });
    if (ms) timer = setTimeout(() => done(reject, new Error('timeout')), ms);
  });
}
const fetch = async (u, o) => {
  checkCancel();
  const ac = new AbortController();
  try { return await guard(rawFetch(u, { ...o, signal: ac.signal }), NET.connect); }
  catch (e) { ac.abort(); throw e.cancelled ? e : netErr(e, String(u)); }
};
// Версия Minecraft из внешних данных (модпак, архив сборки) — только вид 1.20 / 1.20.1, иначе значение не доверяем
const MC_VER = /^\d{1,2}\.\d{1,2}(\.\d{1,2})?$/;
const checkMc = v => { v = String(v ?? ''); if (!MC_VER.test(v)) throw new Error('Некорректная версия Minecraft в сборке: {0}|' + v.slice(0, 40)); return v; };
const fetchRetry = async (u, o, n = 3) => { let last; for (let i = 0; i < n; i++) { try { return await fetch(u, o); } catch (e) { if (e.cancelled) throw e; last = e; if (i < n - 1) await guard(sleep(700 * (i + 1))); } } throw last; };
const { pathToFileURL } = require('url');
const path = require('path'), fs = require('fs'), os = require('os'), crypto = require('crypto');
const { spawn, execFile } = require('child_process');

const ROOT = path.join(app.getPath('appData'), '.nexora');
const CFG = path.join(ROOT, 'launcher.json');
const { HashStore, JsonCache, listFiles, mapLimit, hashStream } = require('./fast-io');
// Хэши файлов считаются потоком и запоминаются на диске; большие пачки уходят в воркеры (в сборке файл воркера лежит вне asar)
const hashStore = new HashStore({ file: path.join(ROOT, 'cache', 'hashes.json'), workerFile: path.join(__dirname, 'hash-worker.js').replace(/app\.asar([\\/])/, 'app.asar.unpacked$1') });
const diskCache = new JsonCache(path.join(ROOT, 'cache')); // «показать старое сразу, обновить в фоне»
const MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const plat = { win32: 'windows', darwin: 'osx', linux: 'linux' }[process.platform];
const exe = process.platform === 'win32' ? 'java.exe' : 'java';
let win;

const UA = () => 'NexoraLauncher/' + app.getVersion();
const { DownloadManager } = require('./download-manager');
const { splitArgs, ignoreClientJar } = require('./jvm-args');
const taskCtx = new AsyncLocalStorage(); // задача, в рамках которой идёт скачивание (для сообщений о повторных попытках)
const { taskbarProgress, restoreBounds } = require('./shell-ui');
function taskbar(s) { // прогресс загрузок на значке в панели задач
  if (!win || !win.setProgressBar || win.isDestroyed?.()) return;
  const p = taskbarProgress(s); win.setProgressBar(p.value, p.mode === 'none' ? undefined : { mode: p.mode });
}
const dm = new DownloadManager({ emit: s => { win?.webContents.send('dlq', s); taskbar(s); } });
const getJson = async u => { const r = await fetchRetry(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return guard(r.json(), NET.idle); };
/* Запись через временный файл: при сбое остаётся либо старая версия файла, либо новая, но не обрывок */
function writeSafe(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.' + process.pid + '.tmp', fd = fs.openSync(tmp, 'w');
  try { fs.writeFileSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  for (let i = 0; ; i++) {
    try { return fs.renameSync(tmp, file); }
    catch (e) { // Windows: антивирус может на мгновение удерживать файл
      if (i >= 5) { fs.rmSync(tmp, { force: true }); throw e; }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60);
    }
  }
}
/* Описания версий и загрузчиков: свежие из сети, а без сети — сохранённая копия. local — другие места, где копия может лежать */
async function metaText(url, ...local) {
  const file = path.join(ROOT, 'cache', 'meta', crypto.createHash('sha1').update(url).digest('hex'));
  const saved = [file, ...local].filter(f => fs.existsSync(f));
  const valid = t => { if (!url.endsWith('.xml')) JSON.parse(t); return t; };
  try {
    const r = await fetchRetry(url, undefined, saved.length ? 1 : 3);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    const text = valid(await guard(r.text(), NET.idle));
    writeSafe(file, text); return text;
  } catch (e) {
    if (e.cancelled) throw e;
    for (const f of saved) { try { return valid(fs.readFileSync(f, 'utf8')); } catch {} }
    throw e;
  }
}
const metaJson = async (url, ...local) => JSON.parse(await metaText(url, ...local));
/* Проверка целостности: размер и sha1 из описания версии */
async function badFile(file, { sha1, size }) {
  if (size && fs.statSync(file).size !== size) return true;
  return !!sha1 && await hashStream(file) !== String(sha1).toLowerCase();
}
// Уже лежащие повреждённые файлы удаляются, дальше они скачаются заново. Хэши запоминаются, поэтому повторные запуски быстрые
async function dropCorrupt(list) {
  const bad = [], check = [];
  for (const x of list) {
    let st; try { st = fs.statSync(x.file); } catch { continue; }
    if (x.size && st.size !== x.size) bad.push(x.file); else if (x.sha1) check.push(x);
  }
  const hashes = await hashStore.many(check.map(x => x.file));
  check.forEach((x, i) => { if (hashes[i] && hashes[i] !== String(x.sha1).toLowerCase()) bad.push(x.file); });
  for (const f of bad) fs.rmSync(f, { force: true });
}
// onBytes(n) — сколько байт только что получено (при откате — отрицательное число).
// Все куски проходят через dm.chunk: пауза и общий лимит скорости действуют на любую загрузку лаунчера.
// Оборванный файл (.part) продолжается заголовком Range, а не качается заново; обрыв во время паузы не считается неудачной попыткой;
// одновременные запросы одного и того же файла объединяются в один (иначе два потока писали бы в один .part).
const inflight = new Map(), resumable = new Map(); // файл → Promise;  .part → адрес, с которого он качается
function download(url, dest, onBytes, expect) {
  const key = path.resolve(dest), busy = inflight.get(key);
  // чужую отменённую загрузку того же файла начинаем заново от своего имени
  if (busy) return busy.catch(e => { if (e.cancelled && !launchSignal()?.aborted) return download(url, dest, onBytes, expect); throw e; });
  const p = downloadRetry(url, dest, onBytes, expect).finally(() => inflight.delete(key));
  inflight.set(key, p); return p;
}
async function downloadRetry(url, dest, onBytes, expect) {
  const state = { counted: 0 }, cb = onBytes && (n => { state.counted += n; onBytes(n); });
  let fails = 0, free = 0;
  for (;;) {
    const epoch = dm.pauseEpoch;
    try { return await download1(url, dest, cb, state, expect); }
    catch (e) {
      if (e.cancelled) { if (cb && state.counted) cb(-state.counted); throw e; }
      if (dm.pauseEpoch !== epoch && free++ < 10) continue; // оборвалось во время паузы: download1 подождёт «Продолжить» и продолжит с места обрыва
      if (++fails >= 3) { if (cb && state.counted) cb(-state.counted); throw e; } // .part остаётся: повтор позже продолжит с него
      taskCtx.getStore()?.retrying(path.basename(dest), fails + 1, 3, e.message);
      await guard(sleep(700 * fails));
    }
  }
}
async function download1(url, dest, onBytes, state, expect) {
  if (fs.existsSync(dest)) return;
  if (!url) throw new Error('Нет файла: ' + dest);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const part = dest + '.part', pkey = path.resolve(part);
  await guard(dm.gate());
  taskCtx.getStore()?.activate?.(); // сеть действительно понадобилась — только теперь задача появляется в окне «Загрузки»
  let start = 0; if (resumable.get(pkey) === url) { try { start = fs.statSync(part).size; } catch {} }
  let r = await fetch(url, start > 0 ? { headers: { Range: `bytes=${start}-` } } : undefined);
  if (start > 0 && r.status === 416) { fs.rmSync(part, { force: true }); start = 0; r = await fetch(url); } // сервер не принял диапазон — качаем с начала
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const append = start > 0 && r.status === 206;
  if (!append) start = 0; // сервер проигнорировал Range и отдаёт файл целиком
  if (onBytes && state && state.counted !== start) onBytes(start - state.counted); // выравниваем счётчик прогресса с тем, что реально лежит на диске
  resumable.set(pkey, url);
  if (r.body) {
    const ws = fs.createWriteStream(part, { flags: append ? 'a' : 'w' }), rd = r.body.getReader(); let werr = null;
    ws.on('error', e => { werr = e; });
    try {
      for (;;) {
        await guard(dm.gate());
        const { done, value } = await guard(rd.read(), NET.idle).catch(e => { throw e.cancelled ? e : netErr(e, url); }); if (done) break;
        await guard(dm.chunk(value.length));
        if (werr) throw werr;
        if (!ws.write(value)) await new Promise(res => ws.once('drain', res));
        onBytes?.(value.length);
      }
      await new Promise((res, rej) => ws.end(e => (e || werr) ? rej(e || werr) : res()));
    } catch (e) {
      try { rd.cancel(); } catch {}
      if (!ws.destroyed) await new Promise(res => ws.end(() => res())); // дописываем уже полученное: файл .part остаётся для докачки
      throw e;
    }
  } else {
    const buf = Buffer.from(await guard(r.arrayBuffer(), NET.idle * 10)); await guard(dm.chunk(buf.length));
    fs.writeFileSync(part, buf); onBytes?.(buf.length);
  }
  resumable.delete(pkey);
  if (expect && await badFile(part, expect)) { fs.rmSync(part, { force: true }); throw new Error('Файл повреждён при скачивании: {0}|' + path.basename(dest)); }
  fs.renameSync(part, dest);
}
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { checkCancel(); await fn(items[i++]); } }));
}
function osVersion() {
  try { const v = process.getSystemVersion?.(); if (v) return v; } catch {}
  const r = os.release(); if (plat !== 'osx') return r;
  const darwin = parseInt(r); return darwin < 20 ? `10.${darwin - 4}.0` : `${darwin - 9}.0`; // правила Mojang пишут версии macOS, а не ядра
}
const versionOk = re => { try { return new RegExp(re).test(osVersion()); } catch { return false; } };
const allowed = rules => !rules || rules.reduce((a, r) => {
  const m = !r.features && (!r.os || ((!r.os.name || r.os.name === plat) && r.os.arch !== 'x86' && (!r.os.version || versionOk(r.os.version))));
  return m ? r.action === 'allow' : a;
}, false);
const offlineUuid = nick => {
  const h = crypto.createHash('md5').update('OfflinePlayer:' + nick).digest();
  h[6] = (h[6] & 0x0f) | 0x30; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
};

/* ---------- Автоопределение Java (как в Prism: JAVA_HOME, PATH, типичные папки) ---------- */
const CUSTOM = path.join(ROOT, 'java-custom.json');
const readCustom = () => { try { return JSON.parse(fs.readFileSync(CUSTOM, 'utf8')); } catch { return []; } };
function scanDir(d, depth, add) {
  for (const sub of ['bin', 'Contents/Home/bin']) { const p = path.join(d, sub, exe); if (fs.existsSync(p)) return add(p); }
  if (depth <= 0) return;
  let list = []; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
  for (const e of list) if (e.isDirectory() || e.isSymbolicLink()) scanDir(path.join(d, e.name), depth - 1, add);
}
const regQuery = key => new Promise(res => execFile('reg', ['query', key, '/s'], { timeout: 8000, maxBuffer: 1 << 24 }, (e, so) => res(String(so || ''))));
async function javaCandidates() {
  const c = new Set(), add = p => p && c.add(p), home = os.homedir(), env = process.env;
  if (env.JAVA_HOME) add(path.join(env.JAVA_HOME, 'bin', exe));
  add(exe);
  const dirs = [[path.join(ROOT, 'java'), 3], [path.join(home, '.jdks'), 2], [path.join(home, '.gradle/jdks'), 2], [path.join(home, '.sdkman/candidates/java'), 2], [path.join(home, '.asdf/installs/java'), 2]];
  if (process.platform === 'win32') {
    for (const b of [env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramW6432, env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Programs')])
      if (b) for (const v of ['Java', 'Eclipse Adoptium', 'Eclipse Foundation', 'Microsoft', 'Zulu', 'BellSoft', 'Amazon Corretto', 'Semeru', 'AdoptOpenJDK', 'Oracle', 'GraalVM', 'OpenJDK', 'Temurin', 'JetBrains', 'Android', 'Common Files/Oracle/Java']) dirs.push([path.join(b, v), 3]);
    if (env.APPDATA) dirs.push([path.join(env.APPDATA, '.minecraft/runtime'), 4]);
    if (env.LOCALAPPDATA) dirs.push([path.join(env.LOCALAPPDATA, 'Packages/Microsoft.4297127D64EC6_8wekyb3d8bbwe/LocalCache/Local/runtime'), 4]);
    const keys = ['JavaSoft', 'Eclipse Adoptium', 'Eclipse Foundation', 'Microsoft\\JDK', 'Azul Systems', 'BellSoft', 'Amazon Corretto'];
    const out = await Promise.all(keys.flatMap(k => [`HKLM\\SOFTWARE\\${k}`, `HKLM\\SOFTWARE\\WOW6432Node\\${k}`]).map(regQuery));
    for (const t of out) for (const m of t.matchAll(/REG_SZ\s+([A-Za-z]:\\.+)$/gm)) scanDir(m[1].trim(), 0, add);
  } else {
    dirs.push(['/usr/lib/jvm', 2], ['/usr/lib64/jvm', 2], ['/usr/local/lib/jvm', 2], ['/opt/java', 2], ['/opt', 1], ['/Library/Java/JavaVirtualMachines', 2],
      [path.join(home, 'Library/Java/JavaVirtualMachines'), 2], ['/opt/homebrew/opt', 1], ['/usr/local/opt', 1]);
  }
  for (const [d, depth] of dirs) scanDir(d, depth, add);
  readCustom().forEach(add);
  return [...c];
}
const run = (p, args) => new Promise(res => execFile(p, args, { timeout: 15000, windowsHide: true }, (e, so, se) => res({ out: String(se) + '\n' + String(so), e })));
// Основа — обычный `java -version` (работает у всех версий), `-XshowSettings` лишь уточняет данные
async function probe(p) {
  const v = await run(p, ['-version']);
  const m = v.out.match(/version "([^"]+)"/);
  if (!m) return { error: (v.e?.message || v.out).trim().slice(0, 200) };
  const version = m[1];
  const st = await run(p, ['-XshowSettings:property', '-version']);
  const g = k => (st.out.match(new RegExp('\\s' + k.replace(/\./g, '\\.') + ' = (.+)')) || [])[1]?.trim();
  const home = g('java.home') || (/[\\/]bin$/.test(path.dirname(p)) ? path.dirname(path.dirname(p)) : p);
  const full = path.join(home, 'bin', exe);
  return { path: fs.existsSync(full) ? full : p, home, version, vendor: g('java.vendor'),
    arch: g('os.arch') || (/64-Bit/i.test(v.out) ? 'x64' : /32-Bit|Client VM/i.test(v.out) ? 'x86' : ''), // пусто — разрядность неизвестна
    major: version.startsWith('1.') ? +version.split('.')[1] : parseInt(version) };
}
let javaCache;
let javaBusy = null;
async function scanJava() {
  const found = new Map();
  await pool(await javaCandidates(), 4, async p => { const r = await probe(p); if (r.version && !found.has(r.home)) found.set(r.home, r); });
  javaCache = [...found.values()].sort((a, b) => b.major - a.major);
  diskCache.write('java.json', javaCache).catch(() => {}); return javaCache;
}
// Опрос каждой Java запускает процесс, это медленно. Список прошлого запуска отдаём сразу (пути проверяем), а реальный опрос идёт в фоне.
async function findJava(force) {
  if (javaCache && !force) return javaCache;
  if (!force) {
    const d = await diskCache.read('java.json');
    if (d && Array.isArray(d.data) && d.data.length) {
      const ok = []; for (const j of d.data) if (j && j.path && await fs.promises.access(j.path).then(() => true, () => false)) ok.push(j);
      if (ok.length) {
        javaCache = ok;
        javaBusy ??= launchCtx.exit(() => scanJava()).then(l => { if (l.map(j => j.path).join('|') !== ok.map(j => j.path).join('|')) win?.webContents.send('java:update', l); }).catch(() => {}).finally(() => { javaBusy = null; });
        return ok;
      }
    }
  }
  return scanJava();
}
// точное совпадение версии, иначе ближайшая более новая
const is32bit = j => /^(x86|i[3-6]86|arm)$/i.test(j.arch || '');
const pickJava = (list, need) => list.filter(j => j.major >= need && (process.arch === 'ia32' || !is32bit(j)))
  .sort((a, b) => (a.major !== need) - (b.major !== need) || a.major - b.major)[0];

/* ---------- Загрузчики ---------- */
const mvn = n => { const [g, a, v, c] = n.split(':'); return `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}${c ? '-' + c : ''}.jar`; };
const artOf = l => l.downloads?.artifact || { path: mvn(l.name), url: l.url ? l.url + mvn(l.name) : '', sha1: l.sha1, size: l.size };
const libKey = l => { const [g, a, , c] = l.name.split(':'); return g + ':' + a + (c ? ':' + c : ''); };
function merge(p, c) {
  // У родителя одна библиотека может быть записана несколько раз (под разные ОС), поэтому эти записи между собой не схлопываем:
  // заменяются только те, что загрузчик переопределяет для этой системы.
  const child = c.libraries || [], over = new Set(child.filter(l => allowed(l.rules)).map(libKey));
  return {
    ...p, ...c, libraries: [...child, ...p.libraries.filter(l => !over.has(libKey(l)))], assetIndex: p.assetIndex, downloads: p.downloads, javaVersion: p.javaVersion,
    ...(p.arguments || c.arguments ? { arguments: { jvm: [...(p.arguments?.jvm || []), ...(c.arguments?.jvm || [])], game: [...(p.arguments?.game || []), ...(c.arguments?.game || [])] } } : {}),
    ...(p.minecraftArguments || c.minecraftArguments ? { minecraftArguments: c.minecraftArguments || p.minecraftArguments } : {})
  };
}
const FORGE_MAVEN = 'https://maven.minecraftforge.net/net/minecraftforge/forge/';
const NEO_META = 'https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge';
// 1.21.1 → «21.1.», новая нумерация 26.1 → «26.1.0.», 26.1.2 → «26.1.2.»
const neoPrefix = mc => { const p = String(mc).split('.'); return p[0] === '1' ? `${p[1]}.${p[2] || 0}.` : `${p[0]}.${p[1] || 0}.${p[2] || 0}.`; };
const neoList = async mc => (await metaJson(NEO_META)).versions.filter(v => v.startsWith(neoPrefix(mc)) && !v.includes('+')); // «+» — сборки под снапшоты
const neoLatest = list => list.filter(v => !v.includes('-')).pop() || list[list.length - 1]; // стабильная, а если её нет — свежая бета
// Полное имя сборки Forge в Maven: у старых есть суффикс (1.7.10-10.13.4.1614-1.7.10)
async function forgeFullName(id, ver) {
  const want = `${id}-${ver}`; let all = [];
  try { all = [...(await metaText(FORGE_MAVEN + 'maven-metadata.xml')).matchAll(/<version>([^<]+)<\/version>/g)].map(m => m[1]); } catch (e) { if (e.cancelled) throw e; }
  return all.includes(want) ? want : all.find(v => v.startsWith(want + '-')) || want;
}
const verFile = vid => path.join(ROOT, 'versions', vid, vid + '.json');
const SAFE_NAME = /^(?!\.+$)[\w.+-]+$/;
// Старый установщик Forge (до ~1.12.2) не умеет --installClient: ставим сами по install_profile.json
function installLegacyForge(entries, prof, vid) {
  const uni = entries.find(e => e.name === prof.install.filePath);
  const libRoot = path.resolve(ROOT, 'libraries'), rel = mvn(String(prof.install.path)), target = path.resolve(libRoot, rel);
  if (!uni || !target.startsWith(libRoot + path.sep)) throw new Error('Не удалось установить загрузчик (код {0})|universal');
  writeSafe(target, uni.get());
  const fix = u => u.replace(/^https?:\/\/files\.minecraftforge\.net\/maven/, 'https://maven.minecraftforge.net').replace(/^http:/, 'https:').replace(/\/?$/, '/');
  const libraries = prof.versionInfo.libraries.filter(l => l.clientreq !== false)
    .map(({ serverreq, clientreq, checksums, ...l }) => ({ ...l, url: fix(l.url || 'https://libraries.minecraft.net/') }));
  writeSafe(verFile(vid), JSON.stringify({ ...prof.versionInfo, id: vid, libraries }));
  return [rel];
}
function runInstaller(jar, java) {
  return new Promise((resolve, reject) => {
    const sig = launchSignal(); if (sig?.aborted) return reject(cancelled());
    const p = spawn(java, ['-jar', jar, '--installClient', ROOT], { cwd: ROOT }), stop = () => p.kill();
    sig?.addEventListener('abort', stop, { once: true });
    for (const s of [p.stdout, p.stderr]) { s.setEncoding?.('utf8'); s.on('data', d => gameLog(String(d).trimEnd())); }
    p.on('error', reject);
    p.on('close', c => { sig?.removeEventListener('abort', stop); if (sig?.aborted) reject(cancelled()); else if (c) reject(new Error('Не удалось установить загрузчик (код {0})|' + c)); else resolve(); });
  });
}
async function installForge(L, id, java, lver) {
  const forge = L === 'forge', title = forge ? 'Forge' : 'NeoForge';
  let ver = lver;
  if (!ver && forge) { const pr = (await metaJson('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json')).promos; ver = pr[id + '-recommended'] || pr[id + '-latest']; }
  if (!ver && !forge) ver = neoLatest(await neoList(id));
  if (!ver || !SAFE_NAME.test(ver)) throw new Error('Загрузчик {0} недоступен для этой версии|' + title);
  // Метка пишется только после успешной установки: прерванная или упавшая установка повторится
  const mark = path.join(ROOT, 'cache', 'loaders', `${L}-${id}-${ver}.json`), done = readJson(mark);
  if (done?.vid && fs.existsSync(verFile(done.vid)) && (done.files || []).every(f => fs.existsSync(path.join(ROOT, 'libraries', f)))) return JSON.parse(fs.readFileSync(verFile(done.vid), 'utf8'));
  const full = forge ? await forgeFullName(id, ver) : ver;
  const url = forge ? `${FORGE_MAVEN}${full}/forge-${full}-installer.jar` : `https://maven.neoforged.net/releases/net/neoforged/neoforge/${ver}/neoforge-${ver}-installer.jar`;
  const jar = path.join(ROOT, 'installers', path.basename(url)); await download(url, jar);
  let vid = forge ? `${id}-forge-${ver}` : `neoforge-${ver}`, files = [];
  try {
    const es = zipRead(fs.readFileSync(jar)), entry = es.find(e => e.name === 'install_profile.json');
    const prof = entry ? JSON.parse(entry.get().toString('utf8')) : {};
    if (prof.install && prof.versionInfo) files = installLegacyForge(es, prof, vid);
    else {
      if (SAFE_NAME.test(prof.version || '')) vid = prof.version;
      const lp = path.join(ROOT, 'launcher_profiles.json'); if (!fs.existsSync(lp)) fs.writeFileSync(lp, '{"profiles":{}}');
      fs.rmSync(verFile(vid), { force: true });
      await runInstaller(jar, java);
    }
    if (!fs.existsSync(verFile(vid))) throw new Error('Не удалось установить загрузчик (код {0})|?');
  } catch (e) { if (!e.cancelled) fs.rmSync(jar, { force: true }); throw e; } // установщик мог быть повреждён: в следующий раз скачаем заново
  writeSafe(mark, JSON.stringify({ vid, files }));
  return JSON.parse(fs.readFileSync(verFile(vid), 'utf8'));
}

/* ---------- Трей ----------
 * 1) «Прятать лаунчер при запуске игры» (настройка): окно уходит в трей при старте игры и (настройка) возвращается, когда игра закрылась.
 * 2) Закрыли окно, пока идёт игра: лаунчер не выходит, а уходит в трей; игра продолжает работать. Когда игра завершится, лаунчер сам выходит
 *    (настройка «trayQuit», по умолчанию вкл.). «Выход» в меню трея закрывает лаунчер, игра при этом остаётся запущенной. */
let tray = null, hiddenToTray = false, trayReason = null, quitting = false, notified = false;
const trayText = () => {
  const l = readCfg().lang, loc = !l || l === 'auto' ? app.getLocale() : l;
  return loc.startsWith('ru') ? { open: 'Открыть лаунчер', quit: 'Выход', quitKeep: 'Выход (игра продолжит работать)', hidden: 'Лаунчер свёрнут в трей. Игра продолжает работать.' }
    : loc.startsWith('uk') ? { open: 'Відкрити лаунчер', quit: 'Вихід', quitKeep: 'Вихід (гра продовжить працювати)', hidden: 'Лаунчер згорнуто в трей. Гра продовжує працювати.' }
    : { open: 'Open launcher', quit: 'Quit', quitKeep: 'Quit (the game keeps running)', hidden: 'Launcher minimized to the tray. The game keeps running.' };
};
const trayMenu = () => { const t = trayText(); return Menu.buildFromTemplate([{ label: t.open, click: showFromTray }, { type: 'separator' }, { label: running.size ? t.quitKeep : t.quit, click: () => app.quit() }]); };
function showFromTray() {
  if (!win || win.isDestroyed()) return;
  hiddenToTray = false; trayReason = null; win.setSkipTaskbar(false); if (win.isMinimized()) win.restore(); win.show(); win.focus();
  if (tray) { tray.destroy(); tray = null; }
}
function hideToTray(reason = 'launch') {
  if (!win || win.isDestroyed() || hiddenToTray) return;
  if (!tray) {
    const img = nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 16, height: 16 });
    tray = new Tray(img); tray.setToolTip('Nexora Launcher');
    tray.on('click', showFromTray); tray.on('double-click', showFromTray); tray.setContextMenu(trayMenu());
  }
  win.hide(); win.setSkipTaskbar(true); hiddenToTray = true; trayReason = reason;
}
function notifyHidden() {
  if (notified) return; notified = true;
  try { if (Notification && (!Notification.isSupported || Notification.isSupported())) new Notification({ title: 'Nexora Launcher', body: trayText().hidden }).show(); } catch {}
}
// Закрытие окна: пока идёт игра (или она запускается), лаунчер не выходит, а уходит в трей
function onWindowClose(e) {
  if (quitting || running.size === 0) return;
  e.preventDefault(); hideToTray('close'); notifyHidden();
}
// Игра запустилась / закрылась
const gameStarted = () => { if (readCfg().trayOnLaunch === true) hideToTray('launch'); };
const gameStopped = crashed => {
  if (!hiddenToTray || running.size > 0) return;
  if (crashed) { showFromTray(); return; } // игра упала: не закрываемся, а показываем окно с объяснением
  if (trayReason === 'close') { // пользователь закрыл лаунчер во время игры: выходим, когда игра завершилась (с паузой, чтобы окно успело сохранить время игры)
    if (readCfg().trayQuit !== false) setTimeout(() => { if (hiddenToTray && running.size === 0) app.quit(); }, 1500);
    return;
  }
  if (readCfg().trayRestore !== false) showFromTray();
};

/* ---------- Запуск ---------- */
const running = new Map(); // pid сборки -> процесс игры
const { GameConsole, tailLines, sanitize, uploadMclogs } = require('./game-console');
// Вывод игры и установщика идёт в окно пачками, а не по куску на каждое сообщение
let glog = [], glogTimer = null;
function flushGameLog() {
  clearTimeout(glogTimer); glogTimer = null;
  if (!glog.length) return;
  const text = glog.join('\n').slice(-150000); glog = [];
  if (win && !win.isDestroyed?.()) win.webContents.send('gamelog', text);
}
function gameLog(line) {
  glog.push(line); if (glog.length > 3000) glog.splice(0, glog.length - 2000);
  glogTimer ??= setTimeout(flushGameLog, 150);
}
const con = new GameConsole({ emit: b => win?.webContents.send('con:lines', b), onLine: gameLog }), stopping = new Set(); // stopping: игры, остановленные кнопкой лаунчера (не крэш)
const sendRunning = () => { win?.webContents.send('running', [...running.keys()]); if (tray) { try { tray.setContextMenu(trayMenu()); } catch {} } };
/* ---------- Запущенные игры переживают лаунчер: список процессов хранится в running.json и подхватывается при следующем запуске ---------- */
const RUNF = path.join(ROOT, 'running.json');
const saveRunning = () => { try { fs.mkdirSync(ROOT, { recursive: true }); fs.writeFileSync(RUNF, JSON.stringify([...running].filter(([, p]) => p && p.pid).map(([id, p]) => ({ id, pid: p.pid, since: started.get(id) || 0 })))); } catch {} };
const isAlive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
async function isJavaPid(pid) { // защита от повторного использования номера процесса
  try {
    if (process.platform === 'linux') return /java/i.test(fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').slice(0, 2).join(' ')); // java или скрипт-обёртка
    if (process.platform === 'win32') return /^"?javaw?\.exe/i.test((await run('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'])).out.trim().split('\n').pop() || '');
    return /java/i.test((await run('ps', ['-p', String(pid), '-o', 'comm='])).out);
  } catch { return false; }
}
function gameEnded(id, code) {
  const h = running.get(id); if (h && h.iv) clearInterval(h.iv);
  running.delete(id); started.delete(id); saveRunning(); stopStats(); sendRunning();
  con.end(id, 'Nexora: игра закрыта, код ' + code); flushGameLog();
  win?.webContents.send('log', 'Игра закрыта, код {0}|' + code); gameStopped(typeof code === 'number' && code !== 0 && !stopping.has(id));
  win?.webContents.send('con:ended', { id, code: String(code), user: stopping.delete(id) });
}
function adopt(id, pid, since) {
  const h = { pid, adopted: true, kill() { try { process.kill(pid); } catch {} } };
  h.iv = setInterval(() => { if (!isAlive(pid)) gameEnded(id, '—'); }, 2000);
  running.set(id, h); started.set(id, since || Date.now());
}
async function adoptRunning() {
  let list = []; try { list = JSON.parse(fs.readFileSync(RUNF, 'utf8')); } catch { return 0; }
  let n = 0;
  for (const x of Array.isArray(list) ? list : []) {
    if (x && typeof x.id === 'string' && Number.isInteger(x.pid) && x.pid > 1 && !running.has(x.id) && isAlive(x.pid) && await isJavaPid(x.pid)) { adopt(x.id, x.pid, +x.since); n++; }
  }
  saveRunning(); if (n) { startStats(); sendRunning(); }
  return n;
}
/* ---------- Статистика запущенных игр: время работы и память процесса ---------- */
const started = new Map(); let statsTimer = null;
async function procMem(pid) {
  try {
    if (process.platform === 'linux') { const m2 = fs.readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s+(\d+)\s*kB/); return m2 ? +m2[1] * 1024 : 0; }
    if (process.platform === 'darwin') return (parseInt((await run('ps', ['-o', 'rss=', '-p', String(pid)])).out) || 0) * 1024;
    if (process.platform === 'win32') { const cols = (await run('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'])).out.trim().split('","'); return (parseInt(String(cols[cols.length - 1]).replace(/\D/g, '')) || 0) * 1024; }
  } catch {}
  return 0;
}
async function sendStats() {
  const out = {};
  await Promise.all([...running].map(async ([k, p]) => { if (p && p.pid) out[k] = { mem: await procMem(p.pid), since: started.get(k) || 0 }; }));
  win?.webContents.send('gstats', out);
}
const startStats = () => { if (!statsTimer) { statsTimer = setInterval(sendStats, 3000); sendStats(); } };
const stopStats = () => { if (statsTimer && ![...running.values()].some(Boolean)) { clearInterval(statsTimer); statsTimer = null; } };
/* ---------- Старые версии (до 1.13, снапшоты, беты, альфы): natives, аргументы в одну строку, «легаси»-ассеты ---------- */
// Какой classifier с нативными библиотеками нужен этой системе: "natives-windows", "natives-linux", "natives-osx" (в имени бывает ${arch})
const nativeKey = l => { const k = l.natives && l.natives[plat]; return k ? String(k).replace('${arch}', process.arch === 'ia32' ? '32' : '64') : null; };
// Распаковка natives-jar в папку игры: без META-INF и всего, что просит исключить версия; уже лежащие файлы не перезаписываем (могут быть заняты второй запущенной сборкой)
function extractNatives(jarPath, destDir, exclude) {
  const base = path.resolve(destDir) + path.sep;
  for (const e of zipRead(fs.readFileSync(jarPath))) {
    if (e.name.endsWith('/') || (exclude || []).some(x => e.name.startsWith(x))) continue;
    const t = path.resolve(destDir, e.name); if (!t.startsWith(base)) continue;
    const data = e.get(); try { if (fs.statSync(t).size === data.length) continue; } catch {}
    fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, data);
  }
}
// Ассеты старых версий лежат по обычным именам (звуки, значок), а не по хешам: «virtual» — в assets/virtual/<индекс>, «map_to_resources» — в папку resources сборки
function copyLegacyAssets(index, dest, repair) {
  const base = path.resolve(dest) + path.sep;
  for (const [name, o] of Object.entries(index.objects || {})) {
    const t = path.resolve(dest, name); if (!t.startsWith(base)) continue;
    const src = path.join(ROOT, 'assets', 'objects', o.hash.slice(0, 2), o.hash);
    if (!fs.existsSync(src)) continue;
    try { const have = fs.statSync(t).size; if (have && (!repair || have === fs.statSync(src).size)) continue; } catch {}
    fs.mkdirSync(path.dirname(t), { recursive: true }); fs.copyFileSync(src, t);
  }
}
// --width/--height/--fullscreen понимают версии начиная примерно с 1.8; бетам, альфам и совсем старым релизам их передавать нельзя
const legacyWindowArgs = (id, type) => {
  if (type === 'old_alpha' || type === 'old_beta') return false;
  const r = /^1\.(\d+)/.exec(id); if (r) return +r[1] >= 8;
  const s = /^(\d{2})w\d{2}/.exec(id); return !!s && +s[1] >= 14;
};
async function launch(o) {
  const t = dm.lazy('Minecraft ' + o.id, { unit: 'percent' }); // в «Загрузках» появится, только если что-то действительно скачивается
  try { const r = await taskCtx.run(t, () => launchImpl(o, t)); t.finish(); return r; } catch (e) { t.fail(e); throw e; }
}
async function launchImpl({ lver, id, pid, name, nick, ram, jvm, loader, java: jsel, ww, wh, fullscreen }, task) {
  const act = activeAcc();
  if (!act) throw new Error('Выберите аккаунт по умолчанию');
  const send = (s, p) => { win.webContents.send('progress', s, p); task.update(p, 100, s, 'percent'); };
  if (id !== path.basename(String(id)) || /^\.+$/.test(id)) throw new Error('Версия не найдена');
  const vdir = path.join(ROOT, 'versions', id), jar = path.join(vdir, id + '.jar'), verJson = path.join(vdir, id + '.json');
  let e, base;
  try {
    const m = await metaJson(MANIFEST); e = m.versions.find(v => v.id === id);
    if (!e) throw new Error('Версия не найдена');
    send('Описание версии', 2);
    base = await metaJson(e.url, verJson);
  } catch (err) { // нет сети: берём описание, сохранённое прошлым запуском
    base = err.cancelled ? null : readJson(verJson);
    if (!base) throw err;
    e = { id, type: base.type };
  }
  const legacy = !base.arguments; // старый формат описания версии (до 1.13)
  if (loader !== 'Vanilla' && (e.type === 'old_alpha' || e.type === 'old_beta')) throw new Error('Загрузчики не поддерживают альфа- и бета-версии');
  const need = base.javaVersion?.majorVersion || (legacy ? 8 : 17);
  const known = await findJava(), norm = p => process.platform === 'win32' ? path.resolve(String(p)).toLowerCase() : path.resolve(String(p));
  if (jsel && jsel !== 'auto' && ![...known.map(j => j.path), ...readCustom()].some(p => norm(p) === norm(jsel))) throw new Error('Выбранная Java не найдена в списке. Обновите список Java в настройках');
  const java = jsel && jsel !== 'auto' ? jsel : pickJava(known, need)?.path;
  if (!java) throw new Error('Java не найдена. Нужна Java {0}|' + need);
  const A = await launchAuth(), notes = [];
  if (A?.offline) notes.push('Нет сети: игра запущена в автономном режиме');
  if (act.type === 'offline') nick = act.name; // ник берём из сохранённого аккаунта, а не из окна

  writeSafe(verJson, JSON.stringify(base));
  const client = base.downloads.client;
  send('Загрузка клиента', 5); await dropCorrupt([{ file: jar, ...client, url: undefined }]); await download(client.url, jar, undefined, client);

  let v = base;
  if (loader !== 'Vanilla') {
    send('Установка загрузчика', 8);
    const L = loader.toLowerCase(); let child;
    if (L === 'fabric' || L === 'quilt') {
      const b = L === 'fabric' ? 'https://meta.fabricmc.net/v2' : 'https://meta.quiltmc.org/v3';
      const lv = await metaJson(`${b}/versions/loader/${id}`);
      if (!lv.length) throw new Error('Загрузчик {0} недоступен для этой версии|' + loader);
      const lid = lver || (lv.find(x => x.loader.stable !== false) || lv[0]).loader.version;
      child = await metaJson(`${b}/versions/loader/${id}/${lid}/profile/json`);
    } else child = await installForge(L, id, java, lver);
    v = merge(base, child);
  }
  const libs = v.libraries.filter(l => allowed(l.rules));
  const arts = libs.filter(l => !l.natives || l.downloads?.artifact).map(artOf); // библиотека, у которой есть только natives, в classpath не попадает
  const nats = libs.filter(l => l.natives).map(l => { const k = nativeKey(l), a = k && l.downloads?.classifiers?.[k]; return a ? { a, exclude: l.extract?.exclude || [] } : null; }).filter(Boolean);
  const libFile = a => path.join(ROOT, 'libraries', a.path), all = [...arts, ...nats.map(x => x.a)];
  await dropCorrupt(all.filter(a => a.url).map(a => ({ file: libFile(a), sha1: a.sha1, size: a.size }))); // без адреса скачать заново нечем
  let n = 0; const total = all.length;
  await pool(all, 8, async a => { await download(a.url, libFile(a), undefined, a); send('Загрузка библиотек', 10 + 25 * ++n / total); });

  const ip = path.join(ROOT, 'assets', 'indexes', base.assetIndex.id + '.json');
  const index = await metaJson(base.assetIndex.url, ip);
  writeSafe(ip, JSON.stringify(index));
  const objs = Object.values(index.objects); n = 0;
  const assetPath = o => o.hash.slice(0, 2) + '/' + o.hash, assetFile = o => path.join(ROOT, 'assets', 'objects', o.hash.slice(0, 2), o.hash);
  send('Проверка файлов', 35);
  await dropCorrupt(objs.map(o => ({ file: assetFile(o), sha1: o.hash, size: o.size })));
  await pool(objs, 16, async o => {
    await download('https://resources.download.minecraft.net/' + assetPath(o), assetFile(o), undefined, { sha1: o.hash, size: o.size });
    if (++n % 50 === 0) send('Загрузка ассетов', 35 + 60 * n / objs.length);
  });
  const virtualDir = path.join(ROOT, 'assets', 'virtual', base.assetIndex.id), resDir = path.join(inst(pid), 'resources');
  if (index.map_to_resources) copyLegacyAssets(index, resDir); else if (index.virtual) copyLegacyAssets(index, virtualDir, true);
  // Защита от Log4Shell: конфиг log4j из описания версии (для 1.7–1.16.5) и отключение подстановок (1.17–1.18)
  const logArgs = ['-Dlog4j2.formatMsgNoLookups=true'], lc = base.logging?.client;
  if (lc?.file?.url && lc.argument) {
    const file = path.join(ROOT, 'assets', 'log_configs', path.basename(lc.file.id));
    try {
      await dropCorrupt([{ file, sha1: lc.file.sha1, size: lc.file.size }]); await download(lc.file.url, file, undefined, lc.file);
      logArgs.push(lc.argument.replace('${path}', () => pathToFileURL(file).href)); // log4j ждёт URI: путь Windows с «\\» он не разбирает
    } catch (err) { if (err.cancelled) throw err; notes.push('Не удалось скачать настройки log4j: защита от Log4Shell не применена'); }
  }
  send('Запуск игры', 98);

  const gameDir = inst(pid);
  const natives = path.join(vdir, 'natives');
  fs.mkdirSync(gameDir, { recursive: true }); fs.mkdirSync(natives, { recursive: true });
  for (const x of nats) extractNatives(path.join(ROOT, 'libraries', x.a.path), natives, x.exclude);
  const cp = [...new Set([...arts.map(a => path.join(ROOT, 'libraries', a.path)), jar])].join(path.delimiter);
  const vars = {
    auth_player_name: A ? A.name : nick, version_name: v.id, game_directory: gameDir, assets_root: path.join(ROOT, 'assets'),
    assets_index_name: base.assetIndex.id, auth_uuid: A ? A.uuid : offlineUuid(nick), auth_access_token: A ? A.token : '0', clientid: '', auth_xuid: '',
    user_type: A && !A.offline ? (A.ely ? 'mojang' : 'msa') : 'legacy', version_type: base.type, natives_directory: natives, launcher_name: 'Nexora', launcher_version: app.getVersion(),
    classpath: cp, library_directory: path.join(ROOT, 'libraries'), classpath_separator: path.delimiter,
    // для старых версий
    game_assets: index.map_to_resources ? resDir : index.virtual ? virtualDir : path.join(ROOT, 'assets'), user_properties: '{}', profile_name: A ? A.name : nick,
    auth_session: 'token:' + (A ? A.token : '0') + ':' + String(A ? A.uuid : offlineUuid(nick)).replace(/-/g, '')
  };
  const flat = a => a.flatMap(x => typeof x === 'string' ? [x] : allowed(x.rules) ? [].concat(x.value) : []);
  const fill = s => s.replace(/\$\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const num = n => { n = Math.round(+n); return n >= 200 && n <= 20000 ? n : 0; };
  const extra = legacy && !legacyWindowArgs(id, e.type) ? [] : fullscreen ? ['--fullscreen'] : num(ww) && num(wh) ? ['--width', String(num(ww)), '--height', String(num(wh))] : [];
  const agent = A?.ely ? [`-javaagent:${await ensureAuthlib()}=https://authserver.ely.by/api/authlib-injector`] : [];
  const mem = Math.round(+ram); if (!(mem >= 256 && mem <= 1048576)) throw new Error('Некорректный объём памяти');
  const jvmArgs = legacy ? ['-Djava.library.path=${natives_directory}', '-cp', '${classpath}'] : flat(v.arguments.jvm); // старые версии не описывают JVM-аргументы
  const gameArgs = legacy ? String(v.minecraftArguments || '').split(/\s+/).filter(Boolean) : flat(v.arguments.game);
  // вывод игры в UTF-8, чтобы русский текст в консоли не превращался в кракозябры
  const utf8 = ['file', 'stdout', 'stderr', 'sun.stdout', 'sun.stderr'].map(k => `-D${k}.encoding=UTF-8`);
  const args = [`-Xmx${mem}M`, ...agent, ...utf8, ...logArgs, ...splitArgs(jvm), ...jvmArgs.map(fill).map(x => ignoreClientJar(x, path.basename(jar))), v.mainClass, ...gameArgs.map(fill), ...extra];

  checkCancel();
  return new Promise((resolve, reject) => {
    // detached: на Windows Node помещает обычных потомков в «задачу», которую система закрывает вместе с лаунчером, — игра закрывалась бы вместе с ним
    con.start(pid, name || pid); con.note(pid, 'Nexora: запуск Minecraft ' + id + (loader && loader !== 'Vanilla' ? ' · ' + loader : ''));
    for (const x of notes) { con.note(pid, 'Nexora: ' + x, 'W'); win.webContents.send('log', x); }
    // windowsHide здесь нельзя: кроме консоли он прячет и окно самой игры (SW_HIDE). Консоль не появится и так: процесс отсоединён (detached)
    const p = spawn(java, args, { cwd: gameDir, detached: true, windowsHide: false }); running.set(pid, p);
    p.on('error', er => reject(new Error(er.code === 'ENOENT' ? 'Java не найдена. Нужна Java {0}|' + need : er.message)));
    p.on('spawn', () => { started.set(pid, Date.now()); saveRunning(); startStats(); gameStarted(); resolve(); });
    for (const [stream, isErr] of [[p.stdout, false], [p.stderr, true]]) { stream.setEncoding?.('utf8'); stream.on('data', d => con.write(pid, d, isErr)); }
    p.on('close', c => gameEnded(pid, c));
  });
}

// Диагностика сети: какие серверы доступны с этого компьютера
ipcMain.handle('net:check', async () => {
  const T = [['Mojang: версии', 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'], ['Mojang: библиотеки', 'https://libraries.minecraft.net/'], ['Mojang: ресурсы', 'https://resources.download.minecraft.net/'],
    ['Fabric', 'https://meta.fabricmc.net/v2/versions/game'], ['Modrinth', 'https://api.modrinth.com/v2/'], ['Microsoft', 'https://login.microsoftonline.com/consumers/discovery/v2.0/keys'], ['Ely.by', 'https://authserver.ely.by/']];
  return Promise.all(T.map(async ([n, u]) => {
    const t = Date.now();
    try { const r = await rawFetch(u, { signal: AbortSignal.timeout(8000) }); return { n, ok: true, ms: Date.now() - t, code: r.status }; }
    catch (e) { return { n, ok: false, err: String(e?.cause?.code || e?.message || e).slice(0, 90) }; }
  }));
});
// Все версии из манифеста Mojang: release, snapshot, old_beta, old_alpha (новые сверху). Какие показывать — решают настройки
let verCache = null, verBusy = null;
async function refreshVersions() {
  const v = (await getJson(MANIFEST)).versions.filter(x => x && typeof x.id === 'string' && ['release', 'snapshot', 'old_beta', 'old_alpha'].includes(x.type)).map(x => ({ id: x.id, type: x.type, time: x.releaseTime || x.time || '' }));
  verCache = { t: Date.now(), v }; diskCache.write('versions.json', v).catch(() => {}); return v;
}
// Свежий список (до 10 минут) отдаём из памяти. Старый список с прошлого запуска отдаём сразу, а обновляем в фоне и сообщаем окну.
ipcMain.handle('versions', async () => {
  if (verCache && verCache.t > Date.now() - 6e5) return verCache.v;
  if (!verCache) { const d = await diskCache.read('versions.json'); if (d && Array.isArray(d.data) && d.data.length) verCache = { t: d.mtime, v: d.data }; }
  if (!verCache) return refreshVersions(); // самый первый запуск: ждём сеть
  if (verCache.t <= Date.now() - 6e5 && !verBusy) verBusy = refreshVersions().then(v => win?.webContents.send('versions:update', v)).catch(() => {}).finally(() => { verBusy = null; });
  return verCache.v;
});
ipcMain.handle('ui:zoom', (_, pct) => { const f = Math.min(2, Math.max(0.5, (+pct || 100) / 100)); win?.webContents.setZoomFactor(f); return f; });
const launching = new Map(); // pid сборки -> AbortController ещё не завершившегося запуска
ipcMain.handle('launch', async (_, o) => {
  if (running.has(o.pid)) throw new Error('Эта сборка уже запущена');
  running.set(o.pid, null); sendRunning();
  const ac = new AbortController(); launching.set(o.pid, ac);
  try { await launchCtx.run({ signal: ac.signal }, () => launch(o)); }
  catch (e) { running.delete(o.pid); sendRunning(); throw ac.signal.aborted ? cancelled() : e; }
  finally { launching.delete(o.pid); }
});
ipcMain.handle('launch:cancel', (_, pid) => { const ac = launching.get(pid); ac?.abort(); return !!ac; });
ipcMain.handle('running:list', () => [...running.keys()]);
ipcMain.handle('java:list', (_, force) => findJava(force));
/* ---- Помощник по Java: какая версия нужна, что найдено, скачивание рантайма Mojang ---- */
const { RUNTIME_INDEX_URL, platformKey, heuristicMajor, pickRuntime, installRuntime } = require('./java-runtime');
const MC_ID = /^(?!\.+$)[A-Za-z0-9._ -]{1,40}$/, withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
let rtCache = null;
async function runtimeIndex() {
  if (rtCache && rtCache.t > Date.now() - 6e5) return rtCache.v;
  const v = await withTimeout(getJson(RUNTIME_INDEX_URL), 8000); rtCache = { t: Date.now(), v }; return v;
}
async function neededJava(mc) {
  if (!MC_ID.test(mc)) return { need: 17, source: 'estimate' };
  try { const f = path.join(ROOT, 'versions', mc, mc + '.json'); if (fs.existsSync(f)) { const v = JSON.parse(fs.readFileSync(f, 'utf8')); if (v.javaVersion?.majorVersion) return { need: v.javaVersion.majorVersion, source: 'version' }; if (v.libraries && !v.arguments) return { need: 8, source: 'version' }; } } catch {}
  try { const man = await withTimeout(getJson(MANIFEST), 5000), e = man.versions.find(v => v.id === mc); if (e) { const b = await withTimeout(getJson(e.url), 5000); if (b.javaVersion?.majorVersion) return { need: b.javaVersion.majorVersion, source: 'mojang' }; if (!b.arguments) return { need: 8, source: 'mojang' }; } } catch {}
  return { need: heuristicMajor(mc), source: 'estimate' };
}
ipcMain.handle('java:assist', async (_, mc) => {
  mc = String(mc || ''); const { need, source } = await neededJava(mc), key = platformKey(), list = await findJava();
  const found = list.map(j => ({ path: j.path, version: j.version, vendor: j.vendor || '', arch: j.arch, major: j.major, fit: j.major === need ? 'exact' : j.major > need ? 'newer' : 'older' }));
  let runtime = null, offline = false;
  if (key) { try { const e = pickRuntime(await runtimeIndex(), key, need); if (e) runtime = { major: e.major, name: e.name, component: e.component, size: e.manifest.size || 0 }; } catch { offline = true; } }
  return { mc, need, source, found, recommended: pickJava(list, need)?.path || null, runtime, offline, supported: !!key };
});
async function javaDownload(mc) {
  const { need } = await neededJava(String(mc || '')), key = platformKey();
  if (!key) throw new Error('Для этой системы у Mojang нет готовой Java. Установите Java {0} вручную|' + need);
  const entry = pickRuntime(await runtimeIndex(), key, need);
  if (!entry) throw new Error('Mojang не предлагает Java {0} для этой системы|' + need);
  const name = 'mojang-' + entry.component, dest = path.join(ROOT, 'java', name), tdir = path.join(ROOT, 'java-tmp', name);
  const find = async () => (await findJava(true)).find(x => path.resolve(x.home).startsWith(path.resolve(dest)));
  let j = fs.existsSync(dest) ? await find() : null; if (j) return { path: j.path, major: j.major, version: j.version };
  const op = instOp('java', `Java ${entry.major} (Mojang)`, () => javaDownload(mc));
  try {
    await taskCtx.run(op.task, () => installRuntime(entry, dest, tdir, { allowUrl: u => /^https:\/\/[a-z0-9.-]+\.mojang\.com\//i.test(String(u)), fetchJson: u => getJson(u), pool, downloadFile: (u, d, cb) => download(u, d, cb), onProgress: (done, total, label) => op.p('bytes', label, done, total) }));
    op.end();
  } catch (e) { op.end(e); throw e; }
  j = await find(); if (!j) throw new Error('Java установлена, но не запускается');
  return { path: j.path, major: j.major, version: j.version };
}
ipcMain.handle('java:download', (_, mc) => javaDownload(mc));
ipcMain.handle('sys:info', () => ({ totalMem: os.totalmem(), freeMem: os.freemem(), cpus: os.cpus().length, platform: process.platform, arch: process.arch }));
/* ---- Загрузки: пауза, лимит скорости, повтор ---- */
ipcMain.handle('dl:state', () => dm.snapshot());
ipcMain.handle('dl:pause', () => { dm.pause(); return dm.snapshot(); });
ipcMain.handle('dl:resume', () => { dm.resume(); return dm.snapshot(); });
ipcMain.handle('dl:limit', (_, mbps) => { dm.setLimit(Math.max(0, +mbps || 0) * 1048576); return dm.snapshot(); });
ipcMain.handle('dl:retry', (_, id) => dm.retry(+id));
ipcMain.handle('dl:clear', () => { dm.clear(); return dm.snapshot(); });
ipcMain.handle('java:add', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: process.platform === 'win32' ? [{ name: 'Java', extensions: ['exe'] }] : [] });
  if (r.canceled) return null;
  const j = await probe(r.filePaths[0]);
  if (!j.version) throw new Error('Это не Java: {0}|' + j.error);
  const l = readCustom();
  if (!l.includes(r.filePaths[0])) { l.push(r.filePaths[0]); fs.mkdirSync(ROOT, { recursive: true }); fs.writeFileSync(CUSTOM, JSON.stringify(l)); }
  await findJava(true);
  return { path: j.path };
});
// Иконки загрузчиков берём из публичного API Modrinth (SVG, красятся в цвет темы), копию кэшируем
ipcMain.handle('icons', async () => {
  const f = path.join(ROOT, 'loader-icons.json');
  const load = async () => {
    const r = await fetch('https://api.modrinth.com/v2/tag/loader', { headers: { 'User-Agent': UA() } });
    if (!r.ok) throw 0;
    const names = { fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt' }, out = {};
    for (const l of await r.json()) if (names[l.name] && /^\s*<svg/i.test(l.icon))
      out[names[l.name]] = l.icon.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=\s*(\"[^\"]*\"|'[^']*')/gi, '');
    if (!Object.keys(out).length) throw 0;
    await require('./fast-io').writeFileAtomic(f, JSON.stringify(out)); return out;
  };
  let old = null, age = Infinity;
  try { const [t, st] = await Promise.all([fs.promises.readFile(f, 'utf8'), fs.promises.stat(f)]); old = JSON.parse(t); age = Date.now() - st.mtimeMs; } catch {}
  if (old && Object.keys(old).length) { if (age > 864e5) load().catch(() => {}); return old; } // иконки меняются редко: показываем сохранённые, обновляем раз в сутки
  try { return await load(); } catch { return {}; }
});
ipcMain.handle('locale', () => app.getLocale());
ipcMain.handle('cfg:get', () => readCfg());
ipcMain.handle('cfg:set', (_, c) => {
  if (fs.existsSync(CFG)) fs.copyFileSync(CFG, CFG + (readJson(CFG) ? '.bak' : '.bad')); // прошлая версия (или повреждённый файл) сохраняется рядом
  writeSafe(CFG, JSON.stringify(c, null, 2));
});

/* ---------- Microsoft / Minecraft аккаунт (device code flow) ---------- */
const ACCF = path.join(ROOT, 'account.json'), ELYF = path.join(ROOT, 'ely.json'), ACTF = path.join(ROOT, 'active.json'); // старые файлы — только для переноса в accounts.json
const MS = 'https://login.microsoftonline.com/consumers/oauth2/v2.0', CLIENT = '0148bc26-c363-4d68-9f67-930038d25f53', SCOPE = 'XboxLive.signin offline_access';
let authCancelled = false;
async function post(url, body, json) {
  const r = await fetch(url, { method: 'POST', headers: json ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { 'Content-Type': 'application/x-www-form-urlencoded' }, body: json ? JSON.stringify(body) : new URLSearchParams(body) });
  const t = await guard(r.text(), NET.idle); let d; try { d = JSON.parse(t); } catch { d = {}; }
  return { ok: r.ok, status: r.status, d };
}
async function mcLogin(msToken) {
  const x = await post('https://user.auth.xboxlive.com/user/authenticate', { Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 'd=' + msToken }, RelyingParty: 'http://auth.xboxlive.com', TokenType: 'JWT' }, 1);
  if (!x.ok) throw new Error('Не удалось войти в Xbox Live');
  const uhs = x.d.DisplayClaims.xui[0].uhs;
  const s = await post('https://xsts.auth.xboxlive.com/xsts/authorize', { Properties: { SandboxId: 'RETAIL', UserTokens: [x.d.Token] }, RelyingParty: 'rp://api.minecraftservices.com/', TokenType: 'JWT' }, 1);
  if (!s.ok) {
    const E = { 2148916233: 'У аккаунта нет профиля Xbox. Создайте его на xbox.com', 2148916235: 'Xbox Live недоступен в вашей стране', 2148916238: 'Детскому аккаунту нужно разрешение родителей в семье Xbox' };
    throw new Error(E[s.d.XErr] || 'Ошибка XSTS: ' + (s.d.XErr || s.status));
  }
  const m = await post('https://api.minecraftservices.com/authentication/login_with_xbox', { identityToken: `XBL3.0 x=${uhs};${s.d.Token}` }, 1);
  if (!m.ok) throw new Error(/app registration/i.test(JSON.stringify(m.d)) ? 'Приложение ещё не одобрено Mojang (Invalid app registration)' : 'Minecraft Services: ' + m.status);
  const pr = await fetch('https://api.minecraftservices.com/minecraft/profile', { headers: { Authorization: 'Bearer ' + m.d.access_token } });
  if (pr.status === 404) throw new Error('На этом аккаунте нет Minecraft Java Edition');
  if (!pr.ok) throw new Error('Minecraft Services: ' + pr.status);
  const p = await pr.json();
  return { token: m.d.access_token, exp: Date.now() + (m.d.expires_in - 120) * 1000, uuid: p.id, name: p.name, skins: p.skins || [], capes: p.capes || [] };
}
const encR = t => safeStorage.isEncryptionAvailable() ? 'e:' + safeStorage.encryptString(t).toString('base64') : 'p:' + t;
const decR = t => t.startsWith('e:') ? safeStorage.decryptString(Buffer.from(t.slice(2), 'base64')) : t.slice(2);
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const { createStore } = require('./accounts-store');
const accStore = createStore({ file: path.join(ROOT, 'accounts.json'), enc: encR, dec: decR, newId: () => crypto.randomUUID(), offlineUuid,
  legacy: () => ({ ms: readJson(ACCF), ely: readJson(ELYF), active: readJson(ACTF)?.active, nick: readCfg().nick }) });
const activeAcc = () => accStore.active();
const activeOf = type => { const a = activeAcc(); return a && a.type === type ? a : null; };
const elySkinOf = a => a.skin || { url: `https://skinsystem.ely.by/skins/${encodeURIComponent(a.name)}.png`, variant: 'CLASSIC' };
const msSkinOf = a => { const s = (a.skins || []).find(x => x.state === 'ACTIVE') || (a.skins || [])[0]; return s ? { url: s.url, variant: s.variant } : null; };
const msView = a => ({ type: 'ms', name: a.name, uuid: a.uuid, skin: msSkinOf(a), capes: (a.capes || []).map(c => ({ id: c.id, alias: c.alias, url: c.url, active: c.state === 'ACTIVE' })) });
const viewOf = a => !a ? null : a.type === 'ms' ? msView(a) : a.type === 'ely' ? { type: 'ely', name: a.name, uuid: a.uuid, skin: elySkinOf(a), capes: [] } : null;
const activeView = () => viewOf(activeAcc());
async function viewFresh() { const a = activeAcc(); if (a?.type === 'ely') await elySkinRefresh(a); return viewOf(a); }
// Список для окна «Учётные записи»: тип, ник, состояние и ссылка на скин (для аватарки-головы)
function accList() {
  return { active: accStore.activeId(), list: accStore.all().map(a => ({ id: a.id, type: a.type, name: a.name, uuid: a.uuid, state: a.expired ? 'expired' : 'ready', skin: a.type === 'ms' ? msSkinOf(a) : a.type === 'ely' ? elySkinOf(a) : null })) };
}
// force — обновить сессию и профиль (скин, плащи) даже если токен ещё действует
async function ensureToken(a = activeOf('ms'), force = false) {
  if (!a) return null;
  if (!force && a.token && a.exp > Date.now()) return a;
  const r = await post(MS + '/token', { client_id: CLIENT, grant_type: 'refresh_token', refresh_token: a.refresh, scope: SCOPE });
  if (!r.ok) { if (r.status >= 400 && r.status < 500) a.expired = true; throw new Error('Сессия истекла, войдите заново'); }
  Object.assign(a, await mcLogin(r.d.access_token), { refresh: r.d.refresh_token || a.refresh, expired: false }); accStore.save(); return a;
}
async function authLogin() {
  authCancelled = false;
  const d = await post(MS + '/devicecode', { client_id: CLIENT, scope: SCOPE });
  if (!d.ok) throw new Error('Не удалось начать вход Microsoft');
  win.webContents.send('authcode', { code: d.d.user_code });
  if (String(d.d.verification_uri).startsWith('https://')) shell.openExternal(d.d.verification_uri);
  const end = Date.now() + d.d.expires_in * 1000; let wait = (d.d.interval || 5) * 1000;
  while (Date.now() < end) {
    await new Promise(r => setTimeout(r, wait));
    if (authCancelled) throw new Error('Вход отменён');
    const t = await post(MS + '/token', { client_id: CLIENT, grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: d.d.device_code });
    if (t.ok) { const p = await mcLogin(t.d.access_token); accStore.upsert({ type: 'ms', ...p, refresh: t.d.refresh_token }); return viewFresh(); }
    if (t.d.error === 'slow_down') wait += 5000;
    else if (t.d.error !== 'authorization_pending') throw new Error(t.d.error === 'authorization_declined' ? 'Вход отменён' : 'Не удалось войти: ' + (t.d.error || t.status));
  }
  throw new Error('Время ожидания входа истекло');
}
ipcMain.handle('auth:state', () => viewFresh());
ipcMain.handle('auth:login', authLogin);
ipcMain.handle('auth:cancel', () => { authCancelled = true; try { oauthCancel?.(); } catch {} });

/* ---------- Ely.by (Yggdrasil + authlib-injector) и выбор активного аккаунта ---------- */
const ELYA = 'https://authserver.ely.by/auth/';
async function elyLogin(username, password, totp) {
  const clientToken = crypto.randomUUID();
  const r = await post(ELYA + 'authenticate', { username, password: totp ? `${password}:${totp}` : password, clientToken, requestUser: true }, 1);
  if (!r.ok) {
    const m = String(r.d.errorMessage || '');
    if (/two.?factor/i.test(m)) throw new Error('Нужен код двухфакторной защиты Ely.by');
    if (/invalid credentials|username or password/i.test(m)) throw new Error('Неверный логин или пароль Ely.by');
    throw new Error('Ely.by: ' + (m || r.status));
  }
  const pr = r.d.selectedProfile || (r.d.availableProfiles || [])[0];
  if (!pr) throw new Error('На аккаунте Ely.by нет профиля');
  accStore.upsert({ type: 'ely', name: pr.name, uuid: String(pr.id || '').replace(/-/g, ''), token: r.d.accessToken, clientToken: r.d.clientToken || clientToken });
  return viewFresh();
}
// Ely.by OAuth2 (вход в браузере, приложение регистрируется на account.ely.by → Приложения).
// Redirect URI в настройках приложения: http://127.0.0.1:23471/callback. Пока ID не указан, вход по OAuth скрыт.
const ELY_OAUTH = { clientId: process.env.NEXORA_ELY_ID || 'nexora-launcher1', clientSecret: process.env.NEXORA_ELY_SECRET || '', port: 23471,
  authUrl: 'https://account.ely.by/oauth2/v1', tokenUrl: 'https://account.ely.by/api/oauth2/v1/token', infoUrl: 'https://account.ely.by/api/account/v1/info',
  scope: 'account_info minecraft_server_session offline_access' };
let oauthCancel = null;
const oauthPage = m => `<!doctype html><meta charset="utf-8"><title>Nexora Launcher</title><body style="font-family:system-ui,sans-serif;background:#141218;color:#E6E0E9;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><div style="width:72px;height:72px;border-radius:20px;background:#6750A4;color:#fff;font:700 40px/72px system-ui;margin:0 auto 16px">N</div><h2 style="font-weight:500">${m}</h2></div>`;
const elyCreds = () => ({ client_id: ELY_OAUTH.clientId, ...(ELY_OAUTH.clientSecret ? { client_secret: ELY_OAUTH.clientSecret } : {}) });
async function elyOAuth() {
  const o = ELY_OAUTH; if (!o.clientId) throw new Error('Ely.by OAuth не настроен');
  const redirect = `http://127.0.0.1:${o.port}/callback`, state = crypto.randomBytes(16).toString('hex');
  const verifier = crypto.randomBytes(32).toString('base64url'), challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const code = await new Promise((resolve, reject) => {
    let timer;
    const srv = require('http').createServer((req, res) => {
      const u = new URL(req.url, redirect);
      if (u.pathname !== '/callback') { res.writeHead(404); res.end(); return; }
      const c = u.searchParams.get('state') === state ? u.searchParams.get('code') : null;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(oauthPage(c ? 'Готово! Можно закрыть вкладку и вернуться в Nexora Launcher.' : 'Вход не выполнен. Вернитесь в Nexora Launcher и попробуйте ещё раз.'));
      clearTimeout(timer); srv.close(); oauthCancel = null;
      c ? resolve(c) : reject(new Error(u.searchParams.get('error') ? 'Вход отменён' : 'Не удалось войти через Ely.by'));
    });
    srv.on('error', () => { clearTimeout(timer); reject(new Error('Порт для входа занят')); });
    timer = setTimeout(() => { srv.close(); oauthCancel = null; reject(new Error('Время ожидания входа истекло')); }, 180000);
    oauthCancel = () => { clearTimeout(timer); srv.close(); oauthCancel = null; reject(new Error('Вход отменён')); };
    srv.listen(o.port, '127.0.0.1', () => shell.openExternal(`${o.authUrl}?${new URLSearchParams({ client_id: o.clientId, redirect_uri: redirect, response_type: 'code', scope: o.scope, state, code_challenge: challenge, code_challenge_method: 'S256' })}`));
  });
  const t = await post(o.tokenUrl, { ...elyCreds(), redirect_uri: redirect, grant_type: 'authorization_code', code, code_verifier: verifier });
  if (!t.ok || !t.d.access_token) throw new Error('Ely.by: ' + (t.d.error_description || t.d.error || t.status));
  const ir = await fetch(o.infoUrl, { headers: { Authorization: 'Bearer ' + t.d.access_token } });
  if (!ir.ok) throw new Error('Ely.by: ' + ir.status);
  const j = await ir.json();
  accStore.upsert({ type: 'ely', name: j.username, uuid: String(j.uuid || '').replace(/-/g, ''), token: t.d.access_token, clientToken: crypto.randomUUID(), oauth: true, refresh: t.d.refresh_token || '', exp: Date.now() + (t.d.expires_in || 86400) * 1000 - 60000 });
  return viewFresh();
}
ipcMain.handle('ely:oauth', () => elyOAuth());
ipcMain.handle('ely:info', () => ({ oauth: !!ELY_OAUTH.clientId }));
async function ensureEly(a = activeOf('ely')) {
  if (!a) return null;
  const A = () => ({ name: a.name, uuid: a.uuid, token: a.token, ely: true }), dead = () => { a.expired = true; return new Error('Сессия Ely.by истекла, войдите заново'); };
  if (a.oauth) {
    if (a.exp && a.exp < Date.now() + 60000) {
      if (!a.refresh) throw dead();
      const r = await post(ELY_OAUTH.tokenUrl, { ...elyCreds(), grant_type: 'refresh_token', refresh_token: a.refresh });
      if (!r.ok || !r.d.access_token) throw dead();
      a.token = r.d.access_token; if (r.d.refresh_token) a.refresh = r.d.refresh_token; a.exp = Date.now() + (r.d.expires_in || 86400) * 1000 - 60000; a.expired = false; accStore.save();
    }
    return A();
  }
  const v = await fetch(ELYA + 'validate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accessToken: a.token, clientToken: a.clientToken }) });
  if (!v.ok) {
    const r = await post(ELYA + 'refresh', { accessToken: a.token, clientToken: a.clientToken }, 1);
    if (!r.ok) throw dead();
    a.token = r.d.accessToken; if (r.d.clientToken) a.clientToken = r.d.clientToken; a.expired = false; accStore.save();
  }
  return A();
}
// Актуальный скин Ely.by (с типом рук) — из публичной системы скинов
async function elySkinRefresh(a) {
  if (!a) return;
  try {
    const r = await guard(fetch(`https://skinsystem.ely.by/textures/${encodeURIComponent(a.name)}`), 5000); // скин не должен задерживать запуск окна
    if (r.ok) { const j = await guard(r.json(), 5000); if (j.SKIN?.url) a.skin = { url: j.SKIN.url, variant: j.SKIN.metadata?.model === 'slim' ? 'SLIM' : 'CLASSIC' }; }
  } catch {}
}
// Смена скина Ely.by: пробуем Mojang-совместимый API Ely.by, при отказе открываем сайт
async function elyApplySkin(variant) {
  if (!pickedSkin) throw new Error('Сначала выберите файл скина');
  const A = await ensureEly(), model = variant === 'slim' ? 'slim' : 'classic';
  let ok = false;
  try {
    const fd = new FormData(); fd.append('variant', model); fd.append('file', new Blob([pickedSkin], { type: 'image/png' }), 'skin.png');
    const r = await nodeFetch('https://account.ely.by/api/mojang/services/minecraft/profile/skins', { method: 'POST', headers: { Authorization: 'Bearer ' + A.token }, body: fd });
    ok = r.ok;
  } catch {}
  addHist(pickedSkin, model, ok ? 'applied' : 'saved');
  if (!ok) { shell.openExternal('https://ely.by/skins'); throw new Error('Ely.by не принял скин напрямую: открыта страница Ely.by, загрузите файл там'); }
  return viewFresh();
}
ipcMain.handle('img:fetch', async (_, url) => {
  const u = new URL(String(url).replace(/^http:/, 'https:'));
  if (!['textures.minecraft.net', 'skinsystem.ely.by', 'ely.by'].includes(u.hostname)) throw new Error('bad host');
  const r = await fetch(u); if (!r.ok) throw new Error('Не удалось загрузить скин');
  return 'data:image/png;base64,' + Buffer.from(await r.arrayBuffer()).toString('base64');
});
async function launchAuth() {
  const a = activeAcc(); if (!a) return null;
  try { return a.type === 'ms' ? await ensureToken(a) : a.type === 'ely' ? await ensureEly(a) : null; }
  catch (e) { // сервер входа недоступен из-за сети (а не отказал): сохранённый аккаунт играет автономно
    if (e.cancelled || !String(e.message).startsWith('Сетевая ошибка')) throw e;
    return { name: a.name, uuid: a.uuid, token: '0', offline: true };
  }
}
async function ensureAuthlib() {
  const f = path.join(ROOT, 'authlib-injector.jar'); if (fs.existsSync(f)) return f;
  let meta; for (const u of ['https://authlib-injector.yushi.moe/artifact/latest.json', 'https://bmclapi2.bangbang93.com/mirrors/authlib-injector/artifact/latest.json']) { try { meta = await getJson(u); break; } catch {} }
  if (!meta?.download_url || !String(meta.download_url).startsWith('https://')) throw new Error('Не удалось скачать authlib-injector');
  await download(meta.download_url, f); return f;
}
ipcMain.handle('acc:list', () => accList());
ipcMain.handle('acc:select', async (_, id) => { accStore.select(id ? String(id) : null); return { list: accList(), view: await viewFresh() }; });
ipcMain.handle('acc:remove', (_, id) => { accStore.remove(String(id)); return { list: accList(), view: activeView() }; });
ipcMain.handle('acc:move', (_, id, dir) => { accStore.move(String(id), +dir < 0 ? -1 : 1); return accList(); });
ipcMain.handle('acc:addOffline', (_, name) => { accStore.addOffline(name); return accList(); });
ipcMain.handle('acc:refresh', async (_, id) => {
  const a = accStore.get(String(id)); if (!a) throw new Error('Аккаунт не найден');
  if (a.type === 'ms') await ensureToken(a, true); else if (a.type === 'ely') { await ensureEly(a); await elySkinRefresh(a); }
  return accList();
});
ipcMain.handle('ely:login', (_, o) => elyLogin(String(o.username || ''), String(o.password || ''), String(o.totp || '')));

/* ---------- Скины ---------- */
let pickedSkin = null;
const SKD = path.join(ROOT, 'skins'), SKI = path.join(SKD, 'index.json');
const readHist = () => { try { return JSON.parse(fs.readFileSync(SKI, 'utf8')); } catch { return []; } };
function addHist(buf, variant, label) {
  const id = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16);
  fs.mkdirSync(SKD, { recursive: true }); fs.writeFileSync(path.join(SKD, id + '.png'), buf);
  const rest = readHist().filter(x => x.id !== id); rest.unshift({ id, variant, label, date: Date.now(), h: buf.readUInt32BE(20) });
  fs.writeFileSync(SKI, JSON.stringify(rest.slice(0, 60)));
}
ipcMain.handle('skin:hist', () => readHist().map(x => ({ ...x, url: pathToFileURL(path.join(SKD, x.id + '.png')).href })));
ipcMain.handle('skin:use', (_, id) => {
  const e = readHist().find(x => x.id === id); if (!e) throw new Error('Скин не найден');
  pickedSkin = fs.readFileSync(path.join(SKD, e.id + '.png')); return { url: 'data:image/png;base64,' + pickedSkin.toString('base64'), variant: e.variant };
});
ipcMain.handle('skin:histdel', (_, id) => { fs.rmSync(path.join(SKD, safe(id) + '.png'), { force: true }); fs.writeFileSync(SKI, JSON.stringify(readHist().filter(x => x.id !== id))); });
ipcMain.handle('cape:set', async (_, capeId) => {
  const a = activeOf('ms'); if (!a) throw new Error('Войдите через Microsoft, чтобы сменить плащ');
  const A = await ensureToken(a), H = { Authorization: 'Bearer ' + A.token };
  const r = await fetch('https://api.minecraftservices.com/minecraft/profile/capes/active', capeId ? { method: 'PUT', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ capeId }) } : { method: 'DELETE', headers: H });
  if (!r.ok) throw new Error('Не удалось сменить плащ (' + r.status + ')');
  const pr = await fetch('https://api.minecraftservices.com/minecraft/profile', { headers: H });
  if (pr.ok) { const p = await pr.json(); a.skins = p.skins || a.skins; a.capes = p.capes || []; accStore.save(); }
  return msView(a);
});
ipcMain.handle('skin:pick', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'PNG', extensions: ['png'] }] });
  if (r.canceled) return null;
  const b = fs.readFileSync(r.filePaths[0]);
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47 || b.readUInt32BE(16) !== 64 || ![32, 64].includes(b.readUInt32BE(20))) throw new Error('Файл должен быть PNG 64×64 или 64×32');
  pickedSkin = b; return 'data:image/png;base64,' + b.toString('base64');
});
ipcMain.handle('skin:apply', async (_, variant) => {
  if (activeAcc()?.type === 'ely') return elyApplySkin(variant);
  const acc = activeOf('ms'); if (!acc) throw new Error('Войдите через Microsoft, чтобы сменить скин');
  if (!pickedSkin) throw new Error('Сначала выберите файл скина');
  const A = await ensureToken(acc), fd = new FormData();
  try { // запоминаем текущий скин аккаунта, чтобы к нему можно было вернуться
    const cs = (acc.skins || []).find(x => x.state === 'ACTIVE');
    if (cs) { const r0 = await fetch(cs.url.replace('http://', 'https://')); if (r0.ok) addHist(Buffer.from(await r0.arrayBuffer()), String(cs.variant || 'CLASSIC').toLowerCase(), 'account'); }
  } catch {}
  fd.append('variant', variant === 'slim' ? 'slim' : 'classic'); fd.append('file', new Blob([pickedSkin], { type: 'image/png' }), 'skin.png');
  const r = await nodeFetch('https://api.minecraftservices.com/minecraft/profile/skins', { method: 'POST', headers: { Authorization: 'Bearer ' + A.token }, body: fd });
  if (!r.ok) throw new Error('Не удалось сменить скин (' + r.status + ')');
  const pj = await r.json(); acc.skins = pj.skins || []; acc.capes = pj.capes || acc.capes; accStore.save(); addHist(pickedSkin, variant === 'slim' ? 'slim' : 'classic', 'applied'); return msView(acc);
});
ipcMain.handle('game:stop', (_, pid) => { launching.get(pid)?.abort(); const h = running.get(pid); if (h) { stopping.add(pid); h.kill(); } });

/* ---------- Консоль игры и загрузка лога на mclo.gs ---------- */
const latestLog = pid => path.join(inst(pid), 'logs', 'latest.log');
ipcMain.handle('con:list', () => con.list());
ipcMain.handle('con:get', (_, id) => con.get(String(id)));
ipcMain.handle('con:clear', (_, id) => { con.clear(String(id)); });
ipcMain.handle('con:latest', (_, pid) => ({ id: String(pid), lines: tailLines(latestLog(pid)) }));
ipcMain.handle('con:openLog', (_, pid) => { const f = latestLog(pid); if (fs.existsSync(f)) shell.showItemInFolder(f); else shell.openPath(path.dirname(f)); });
ipcMain.handle('con:upload', async (_, o) => {
  const live = !o || o.mode !== 'file', text = live ? con.text(String(o && o.id)) : (tailLines(latestLog(String(o.id))) || []).map(l => l.s).join('\n');
  if (!text.trim()) throw new Error('Лог пуст');
  return uploadMclogs(sanitize(text), { fetchFn: fetch, ua: 'NexoraLauncher/' + app.getVersion() });
});
/* Понятное объяснение краша: вывод игры (или latest.log) плюс свежий crash-репорт */
ipcMain.handle('crash:explain', async (_, o) => {
  const id = String(o && o.id), session = con.get(id);
  let text = o && o.mode !== 'file' && session ? con.text(id) : (tailLines(latestLog(id)) || []).map(l => l.s).join('\n');
  const since = session ? session.started : Date.now() - 36e5, dir = path.join(inst(id), 'crash-reports');
  for (const n of await listFiles(dir, /\.txt$/i)) try {
    const f = path.join(dir, n); if ((await fs.promises.stat(f)).mtimeMs >= since - 2000) text += '\n' + (await fs.promises.readFile(f, 'utf8')).slice(0, 200000);
  } catch {}
  return require('./crash-explain').explain(text);
});
ipcMain.handle('clip:write', (_, t) => { clipboard.writeText(String(t).slice(0, 2e6)); });
ipcMain.handle('clip:read', () => clipboard.readText().slice(0, 100000));

/* ---------- Modrinth: каталог и обновления ---------- */
const mr = async (p, opt = {}) => { const r = await fetch('https://api.modrinth.com/v2' + p, { ...opt, headers: { 'User-Agent': UA(), 'Content-Type': 'application/json' } }); if (!r.ok) throw new Error('Modrinth: ' + r.status); return r.json(); };
const PT = { mods: 'mod', resourcepacks: 'resourcepack', shaderpacks: 'shader', modpacks: 'modpack' };
const ldrs = l => ({ Fabric: ['fabric'], Quilt: ['quilt', 'fabric'], Forge: ['forge'], NeoForge: ['neoforge'] }[l] || []);
ipcMain.handle('mr:search', async (_, { kind, q, mc, loader, sort, cats, offset, compat }) => {
  if (!PT[kind]) throw new Error('bad kind');
  const f = [[`project_type:${PT[kind]}`]];
  if (compat) { f.push([`versions:${mc}`]); if (kind === 'mods') { const L = ldrs(loader); if (!L.length) throw new Error('Для модов выберите загрузчик, а не Vanilla'); f.push(L.map(x => `categories:${x}`)); } }
  for (const c of cats || []) f.push([`categories:${c}`]);
  const idx = ['relevance', 'downloads', 'newest', 'updated'].includes(sort) ? sort : 'downloads';
  const r = await mr(`/search?query=${encodeURIComponent(q || '')}&limit=20&offset=${+offset || 0}&index=${idx}&facets=${encodeURIComponent(JSON.stringify(f))}`);
  return { total: r.total_hits, hits: r.hits.map(h => ({ id: h.project_id, title: h.title, desc: h.description, icon: h.icon_url, author: h.author, dl: h.downloads })) };
});
ipcMain.handle('mr:categories', async (_, kind) => (await mr('/tag/category')).filter(c => c.project_type === PT[kind]).map(c => c.name));
ipcMain.handle('mr:project', async (_, { id, kind, mc, loader, compat }) => {
  const p = await mr('/project/' + encodeURIComponent(id));
  const q = compat ? `?game_versions=${encodeURIComponent(JSON.stringify([mc]))}` + (kind === 'mods' ? `&loaders=${encodeURIComponent(JSON.stringify(ldrs(loader)))}` : '') : '';
  const vs = await mr(`/project/${encodeURIComponent(id)}/version${q}`);
  return { id: p.id, slug: p.slug, type: p.project_type, title: p.title, desc: p.description, icon: p.icon_url, dl: p.downloads, follows: p.followers,
    versions: vs.slice(0, 40).map(v => ({ id: v.id, name: v.version_number, type: v.version_type, date: v.date_published, gv: (v.game_versions || []).slice(-3) })) };
});
ipcMain.handle('open:url', (_, u) => { if (/^https:\/\/(modrinth\.com|mclo\.gs)\//.test(u)) shell.openExternal(u); });
ipcMain.handle('shot:copy', (_, pid, name) => { clipboard.writeImage(nativeImage.createFromPath(path.join(kdir(pid, 'screenshots'), safe(name)))); });
/* ---- Установка из каталога: общий расчёт для предпросмотра и самой установки ---- */
const instProg = o => win?.webContents.send('instprog', o);
// Операция установки: событие для нижней полосы (instprog) и задача для окна «Загрузки»
function instOp(id, title, retry) {
  const task = dm.start(title, { retry }); let last = 0, lastKey = '';
  return {
    task,
    p(unit, label, done, total, force) {
      task.update(done, total, label, unit);
      // частые обновления одного этапа прореживаем; смена этапа или единиц (байты → файлы) уходит сразу
      const t = Date.now(), key = unit + '|' + (unit === 'bytes' ? '' : label); if (!force && key === lastKey && t - last < 80) return; last = t; lastKey = key;
      instProg({ id, state: 'run', unit, label, done, total });
    },
    end(err) { instProg({ id, state: 'end' }); err ? task.fail(err) : task.finish(); },
  };
}
// Повреждённый launcher.json не должен стирать сборки: берём резервную копию
function readCfg() {
  try { return JSON.parse(fs.readFileSync(CFG, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return {}; try { return JSON.parse(fs.readFileSync(CFG + '.bak', 'utf8')); } catch { return {}; } }
}
const instCache = new Map();
// Какие проекты Modrinth уже лежат в папке сборки (по хешу файлов, включая выключенные .disabled): projectId → имя файла
async function installedProjects(pid, kind) {
  const d = kdir(pid, kind), re = kind === 'mods' ? /\.jar(\.disabled)?$/i : /\.zip$/i; let names = [];
  names = await listFiles(d, re);
  if (!names.length) return new Map();
  const hv = await hashStore.many(names.map(n => path.join(d, n))), hs = names.map((n, i) => ({ n, h: hv[i] })).filter(x => x.h), sig = pid + '|' + kind + '|' + hs.map(x => x.h + x.n).join('|');
  const c = instCache.get(sig); if (c && c.t > Date.now() - 3e5) return c.v;
  const out = new Map(); out.all = new Map(); // out: проект → включённый файл; out.all: проект → все его файлы, и выключенные
  try {
    const cur = await mr('/version_files', { method: 'POST', body: JSON.stringify({ hashes: hs.map(x => x.h), algorithm: 'sha1' }) });
    for (const x of hs) {
      const id = cur[x.h]?.project_id; if (!id) continue;
      out.all.set(id, [...(out.all.get(id) || []), x.n]);
      if (!/\.disabled$/i.test(x.n) && !out.has(id)) out.set(id, x.n);
    }
  } catch { return out; }   // нет сети — не запоминаем, в следующий раз попробуем снова
  instCache.set(sig, { t: Date.now(), v: out }); return out;
}
const verQuery = (mc, loader, kind) => `?game_versions=${encodeURIComponent(JSON.stringify([mc]))}` + (kind === 'mods' ? `&loaders=${encodeURIComponent(JSON.stringify(ldrs(loader)))}` : '');
// skip — projectId зависимостей, которые пользователь отключил галочкой (их и их собственные зависимости не качаем).
// Включённая зависимость (любой версии, по хешу файла) не качается. Выключенная не считается: ставится заново и заменяет старый файл.
async function resolveInstall({ pid, kind, projectId, versionId, mc, loader, skip }) {
  if (!PT[kind] || kind === 'modpacks') throw new Error('bad kind');
  if (kind === 'mods' && !ldrs(loader).length) throw new Error('Для модов выберите загрузчик, а не Vanilla');
  const off = new Set(Array.isArray(skip) ? skip.filter(x => typeof x === 'string').slice(0, 300) : []);
  const d = kdir(pid, kind), qs = verQuery(mc, loader, kind), seen = new Set();
  const items = [], optional = [], missing = [], incompatible = [], skipped = [], edges = {}; // edges: проект → его обязательные зависимости
  const have = await installedProjects(pid, kind);
  async function walk(id, vid, depth) {
    if (seen.has(id)) return; seen.add(id);
    if (depth > 0 && have.has(id)) { items.push({ projectId: id, filename: have.get(id), size: 0, have: true, installed: true }); return; }
    const v = vid ? await mr('/version/' + encodeURIComponent(vid)) : (await mr(`/project/${encodeURIComponent(id)}/version${qs}`))[0];
    if (!v) { if (depth) missing.push({ projectId: id }); else throw new Error('Нет подходящей версии для ' + mc); return; }
    const f = v.files.find(x => x.primary) || v.files[0];
    items.push({ projectId: id, filename: f.filename, size: f.size || 0, url: f.url, have: fs.existsSync(path.join(d, safe(f.filename))),
      replaces: kind === 'mods' ? (have.all?.get(id) || []).filter(n => n !== safe(f.filename)) : [] }); // другие версии того же мода
    edges[id] = [];
    if (items.length < 200) for (const dep of v.dependencies || []) { // глубина не ограничена, от циклов защищает seen
      if (!dep.project_id) continue;
      if (dep.dependency_type === 'required') {
        edges[id].push(dep.project_id);
        if (off.has(dep.project_id)) { if (!skipped.some(x => x.projectId === dep.project_id)) skipped.push({ projectId: dep.project_id }); }
        else { try { await walk(dep.project_id, undefined, depth + 1); } catch { missing.push({ projectId: dep.project_id }); } }
      } else if (dep.dependency_type === 'optional') optional.push({ projectId: dep.project_id });
      else if (dep.dependency_type === 'incompatible') incompatible.push({ projectId: dep.project_id });
    }
  }
  await walk(projectId, versionId, 0);
  return { items, optional, missing, incompatible, skipped, edges };
}
async function runInstall(o) {
  const plan = await resolveInstall(o), d = kdir(o.pid, o.kind), todo = plan.items.filter(x => !x.have);
  const old = plan.items.flatMap(x => x.replaces || []);
  if (old.length && running.has(o.pid)) throw new Error('Сначала закройте игру');
  const total = todo.reduce((s, x) => s + (x.size || 0), 0), byBytes = total > 0;
  const op = instOp(String(o.opId || 'install'), 'Установка: ' + (plan.items[0]?.filename || ''), () => runInstall(o));
  let done = 0, doneN = 0; const unit = byBytes ? 'bytes' : 'items';
  const pr = (label, force) => op.p(unit, label, byBytes ? Math.max(0, done) : doneN, byBytes ? total : todo.length, force);
  try {
    fs.mkdirSync(d, { recursive: true });
    await taskCtx.run(op.task, async () => {
      for (const x of todo) {
        pr(x.filename, true);
        await download(x.url, path.join(d, safe(x.filename)), n => { done += n; pr(x.filename); });
        doneN++; pr(x.filename, true); // точное значение после каждого файла, даже если частые события были пропущены
      }
    });
    const keep = new Set(plan.items.map(x => x.filename && safe(x.filename)));
    for (const n of old) if (!keep.has(n)) fs.rmSync(path.join(d, safe(n)), { force: true }); // только после успешного скачивания новых
    op.end();
  } catch (e) { op.end(e); throw e; }
  return [...plan.items.filter(x => !x.installed).map(x => x.filename)];
}
ipcMain.handle('mr:install', (_, o) => runInstall(o));
// Предпросмотр установки: что именно скачается вместе с модом
ipcMain.handle('mr:plan', async (_, o) => {
  const r = await resolveInstall(o);
  const ids = [...new Set([...r.items, ...r.optional, ...r.missing, ...r.incompatible, ...r.skipped].map(x => x.projectId))], P = {};
  if (ids.length) for (const x of await mr('/projects?ids=' + encodeURIComponent(JSON.stringify(ids)))) P[x.id] = x;
  const dec = x => ({ ...x, title: P[x.projectId]?.title || x.projectId, icon: P[x.projectId]?.icon_url });
  return { items: r.items.map(dec), optional: r.optional.map(dec), missing: r.missing.map(dec), incompatible: r.incompatible.map(dec), skipped: r.skipped.map(dec), edges: r.edges };
});
// Своя картинка для сборки: обрезаем до квадрата 128×128
ipcMain.handle('icon:pick', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'webp'] }] });
  if (r.canceled) return null;
  let img = nativeImage.createFromPath(r.filePaths[0]);
  if (img.isEmpty()) throw new Error('Не удалось открыть картинку');
  const { width: w, height: h } = img.getSize(), sq = Math.min(w, h);
  img = img.crop({ x: Math.floor((w - sq) / 2), y: Math.floor((h - sq) / 2), width: sq, height: sq }).resize({ width: 128, height: 128, quality: 'best' });
  return 'data:image/png;base64,' + img.toPNG().toString('base64');
});
/* Свой фон лаунчера: картинка копируется в папку данных, в настройки попадает только file:// адрес */
const BGDIR = path.join(ROOT, 'background');
const bgUrl = f => require('url').pathToFileURL(f).href.replace(/[()'"]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const bgClean = keep => { try { for (const n of fs.readdirSync(BGDIR)) if (n !== keep) fs.rmSync(path.join(BGDIR, n), { force: true }); } catch {} };
ipcMain.handle('bg:pick', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }] });
  if (r.canceled) return null;
  const src = r.filePaths[0], ext = path.extname(src).toLowerCase();
  if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'].includes(ext)) throw new Error('Неподдерживаемый формат картинки');
  if (fs.statSync(src).size > 25 * 1024 * 1024) throw new Error('Картинка больше 25 МБ');
  if (['.png', '.jpg', '.jpeg'].includes(ext) && nativeImage.createFromPath(src).isEmpty()) throw new Error('Не удалось открыть картинку'); // nativeImage читает только PNG и JPEG: остальные форматы показывает сам Chromium
  fs.mkdirSync(BGDIR, { recursive: true });
  const name = 'bg-' + Date.now() + ext; fs.copyFileSync(src, path.join(BGDIR, name)); bgClean(name);
  return bgUrl(path.join(BGDIR, name));
});
ipcMain.handle('bg:clear', () => { bgClean(''); });
async function loaderVer(L, mc, lver) {
  if (lver) return lver; L = L.toLowerCase();
  if (L === 'fabric' || L === 'quilt') { const lv = await getJson(`${L === 'fabric' ? 'https://meta.fabricmc.net/v2' : 'https://meta.quiltmc.org/v3'}/versions/loader/${mc}`); return (lv.find(x => x.loader.stable !== false) || lv[0])?.loader.version; }
  if (L === 'forge') { const pr = (await getJson('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json')).promos; return pr[mc + '-recommended'] || pr[mc + '-latest']; }
  return neoLatest(await neoList(mc));
}
// Экспорт в .mrpack: файлы с Modrinth — ссылками, остальное — в overrides
ipcMain.handle('mrpack:export', async (_, pid, meta, worlds) => {
  const base = inst(pid);
  const r = await dialog.showSaveDialog(win, { defaultPath: String(meta.n || 'pack').replace(/[^\w.-]+/g, '_') + '.mrpack', filters: [{ name: 'Modrinth modpack', extensions: ['mrpack'] }] });
  if (r.canceled) return null;
  const lst = async (k, re) => (await listFiles(path.join(base, k), re)).map(n => k + '/' + n);
  const rels = [...await lst('mods', /\.jar$/i), ...await lst('resourcepacks', /\.zip$/i), ...await lst('shaderpacks', /\.zip$/i)], hv = await hashStore.many(rels.map(rel => path.join(base, rel)));
  const hs = rels.map((rel, i) => ({ rel, h: hv[i] })).filter(x => x.h);
  const known = hs.length ? await mr('/version_files', { method: 'POST', body: JSON.stringify({ hashes: hs.map(x => x.h), algorithm: 'sha1' }) }) : {};
  const files = [], over = [];
  for (const x of hs) {
    const f = known[x.h]?.files.find(y => y.hashes?.sha1 === x.h);
    if (f && f.hashes.sha512 && String(f.url).startsWith('https://cdn.modrinth.com/')) files.push({ path: x.rel, hashes: { sha1: x.h, sha512: f.hashes.sha512 }, env: { client: 'required', server: 'required' }, downloads: [f.url], fileSize: f.size });
    else over.push(x.rel);
  }
  const bundled = over.length;
  for (const d of ['config', 'defaultconfigs', 'kubejs', 'scripts', ...(worlds ? ['saves'] : [])]) walk(base, d, over);
  for (const f of ['options.txt', 'servers.dat']) if (fs.existsSync(path.join(base, f))) over.push(f);
  const dep = { minecraft: meta.v };
  if (meta.l !== 'Vanilla') { const lv = await loaderVer(meta.l, meta.v, meta.lv); if (lv) dep[{ Fabric: 'fabric-loader', Quilt: 'quilt-loader', Forge: 'forge', NeoForge: 'neoforge' }[meta.l]] = lv; }
  const index = { formatVersion: 1, game: 'minecraft', versionId: '1.0.0', name: meta.n, summary: 'Exported from Nexora Launcher', files, dependencies: dep };
  fs.writeFileSync(r.filePath, zipWrite([{ name: 'modrinth.index.json', data: Buffer.from(JSON.stringify(index, null, 2)) }, ...over.map(rel => ({ name: 'overrides/' + rel, data: fs.readFileSync(path.join(base, rel)) }))]));
  return { files: files.length, bundled };
});
async function iconData(url) {
  try {
    if (!String(url).startsWith('https://cdn.modrinth.com/')) return undefined;
    const r = await fetch(url); if (!r.ok) return undefined;
    let img = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer())); if (img.isEmpty()) return undefined;
    const { width: w, height: h } = img.getSize(), sq = Math.min(w, h);
    img = img.crop({ x: Math.floor((w - sq) / 2), y: Math.floor((h - sq) / 2), width: sq, height: sq }).resize({ width: 128, height: 128, quality: 'best' });
    return 'data:image/png;base64,' + img.toPNG().toString('base64');
  } catch { return undefined; }
}
// Установка модпака из каталога Modrinth как новой сборки
ipcMain.handle('mr:modpack', async (_, { projectId, versionId, pid }) => {
  const p = await mr('/project/' + encodeURIComponent(projectId));
  const v = versionId ? await mr('/version/' + encodeURIComponent(versionId)) : (await mr(`/project/${encodeURIComponent(projectId)}/version`))[0];
  if (!v) throw new Error('Нет подходящих версий');
  const f = v.files.find(x => x.primary) || v.files[0];
  if (!f || !/\.mrpack$/i.test(f.filename) || !String(f.url).startsWith('https://cdn.modrinth.com/')) throw new Error('В этой версии нет файла .mrpack');
  const r = await fetch(f.url); if (!r.ok) throw new Error('Modrinth: ' + r.status);
  const total = +r.headers.get('content-length') || f.size || 0, chunks = []; let got = 0;
  const ins = beginInstall(pid), op = instOp('modpack', 'Модпак: ' + p.title);
  try {
    const out = await taskCtx.run(op.task, async () => {
      if (r.body) {
        const rd = r.body.getReader();
        for (;;) { await dm.gate(); const { done, value } = await rd.read(); if (done) break; await dm.chunk(value.length); chunks.push(Buffer.from(value)); got += value.length; op.p('bytes', 'Скачивание сборки', got, total); }
        op.p('bytes', 'Скачивание сборки', got, total, true);
      } else chunks.push(Buffer.from(await r.arrayBuffer()));
      const m = await importMrpack(zipRead(Buffer.concat(chunks)), pid, o => { win.webContents.send('impprog', o); op.p('items', 'Установка файлов', o.done, o.total); });
      m.n = m.n || p.title; m.img = await iconData(p.icon_url);
      return m;
    });
    endInstall(pid, true, ins.existed); op.end(); return out;
  } catch (e) { endInstall(pid, false, ins.existed); op.end(e); throw e; }
});
const idCache = new Map();
// Опознаёт файлы по хешу. Статус каждого файла:
//   update  — есть новая версия;  latest — уже последняя;  nover — на Modrinth есть, но нет версии под эту игру/загрузчик;
//   unknown — файла нет на Modrinth (проверить нельзя);  error — не удалось связаться с Modrinth;  known — опознан (обновления для этого типа не проверяются)
ipcMain.handle('mr:identify', async (_, pid, kind, mc, loader) => {
  const d = kdir(pid, kind), re = kind === 'mods' ? /\.jar(\.disabled)?$/i : /\.zip$/i; let names = [];
  names = await listFiles(d, re);
  if (!names.length) return [];
  const hv = await hashStore.many(names.map(n => path.join(d, n))), hs = names.map((n, i) => ({ n, h: hv[i] })).filter(x => x.h), sig = [pid, kind, mc, loader, ...hs.map(x => x.h + x.n)].join('|');
  const c = idCache.get(sig); if (c && c.t > Date.now() - 6e5) return c.v;
  const hashes = hs.map(x => x.h);
  const cur = await mr('/version_files', { method: 'POST', body: JSON.stringify({ hashes, algorithm: 'sha1' }) });
  const ids = [...new Set(Object.values(cur).map(v => v.project_id))], P = {};
  if (ids.length) for (const x of await mr('/projects?ids=' + encodeURIComponent(JSON.stringify(ids)))) P[x.id] = x;
  let upd = {}, updFailed = false;
  if (kind === 'mods' && Object.keys(cur).length) {
    try { upd = await mr('/version_files/update', { method: 'POST', body: JSON.stringify({ hashes, algorithm: 'sha1', loaders: ldrs(loader), game_versions: [mc] }) }); } catch { updFailed = true; }
  }
  const out = hs.map(x => {
    const cv = cur[x.h]; if (!cv) return { name: x.n, status: 'unknown' };
    const pr = P[cv.project_id], u = upd[x.h], f = u && (u.files.find(y => y.primary) || u.files[0]);
    const base = { name: x.n, project: cv.project_id, title: pr?.title, icon: pr?.icon_url, update: null };
    if (kind !== 'mods') return { ...base, status: 'known' };
    if (updFailed) return { ...base, status: 'error' };
    if (!u || !f) return { ...base, status: 'nover' };
    if (u.files.some(y => y.hashes?.sha1 === x.h)) return { ...base, status: 'latest' };
    return { ...base, status: 'update', update: { newName: f.filename + (/\.disabled$/i.test(x.n) ? '.disabled' : ''), url: f.url, size: f.size || 0, from: cv.version_number || '', to: u.version_number || '', date: u.date_published || '', changelog: String(u.changelog || '').slice(0, 4000) } };
  });
  if (!updFailed) idCache.set(sig, { t: Date.now(), v: out });
  return out;
});
async function runApply(pid, items) {
  const d = kdir(pid, 'mods'), list = items.filter(it => String(it.url).startsWith('https://cdn.modrinth.com/'));
  const total = list.reduce((s, x) => s + (+x.size || 0), 0); let done = 0, doneN = 0;
  const op = instOp('update', 'Обновление модов: ' + list.length, () => runApply(pid, items)), unit = total ? 'bytes' : 'items';
  const pr = (label, force) => op.p(unit, label, total ? Math.max(0, done) : doneN, total || list.length, force);
  try {
    await taskCtx.run(op.task, async () => {
      for (const it of list) {
        pr(it.newName, true);
        await download(it.url, path.join(d, safe(it.newName)), n => { done += n; pr(it.newName); });
        if (it.newName !== it.name) fs.rmSync(path.join(d, safe(it.name)), { force: true });
        doneN++; pr(it.newName, true);
      }
    });
    op.end();
  } catch (e) { op.end(e); throw e; }
  idCache.clear();
  return list.length;
}
ipcMain.handle('mr:apply', (_, pid, items) => runApply(pid, items));
ipcMain.handle('loader:versions', async (_, L, mc) => {
  L = L.toLowerCase();
  if (L === 'fabric' || L === 'quilt') return (await getJson(`${L === 'fabric' ? 'https://meta.fabricmc.net/v2' : 'https://meta.quiltmc.org/v3'}/versions/loader/${mc}`)).map(x => x.loader.version);
  if (L === 'forge') { const x = await (await fetch('https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml')).text(); return [...x.matchAll(/<version>([^<]+)<\/version>/g)].map(m => m[1]).filter(v => v.startsWith(mc + '-')).map(v => v.slice(mc.length + 1)).reverse(); }
  return (await neoList(mc)).reverse();
});

/* ---------- Экспорт / импорт / копирование сборок (zip) ---------- */
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipWrite(entries) {
  const parts = [], cen = []; let off = 0;
  for (const { name, data } of entries) {
    const nb = Buffer.from(name, 'utf8'), cd = zlib.deflateRawSync(data), crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(cd.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nb.length, 26);
    parts.push(h, nb, cd);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x800, 8); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc, 16); c.writeUInt32LE(cd.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
    cen.push(c, nb); off += 30 + nb.length + cd.length;
  }
  const cb = Buffer.concat(cen), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cb.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cb, e]);
}
function zipRead(buf) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Это не архив сборки Nexora');
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = [];
  for (let i = 0; i < n; i++) {
    const m = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42), name = buf.toString('utf8', p + 46, p + 46 + nl);
    p += 46 + nl + el + cl;
    const ds = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28);
    out.push({ name, get: () => { const raw = buf.subarray(ds, ds + cs); return m === 8 ? zlib.inflateRawSync(raw) : raw; } });
  }
  return out;
}
function walk(base, rel, out) {
  let es = []; try { es = fs.readdirSync(path.join(base, rel), { withFileTypes: true }); } catch { return; }
  for (const e of es) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(base, r, out); else out.push(r); }
}
ipcMain.handle('profile:export', async (_, pid, meta, worlds) => {
  const base = inst(pid), files = [];
  for (const d of ['mods', 'config', 'resourcepacks', 'shaderpacks', ...(worlds ? ['saves'] : [])]) walk(base, d, files);
  for (const f of ['options.txt', 'servers.dat']) if (fs.existsSync(path.join(base, f))) files.push(f);
  const r = await dialog.showSaveDialog(win, { defaultPath: String(meta.n || 'profile').replace(/[^\w.-]+/g, '_') + '.nexora.zip', filters: [{ name: 'ZIP', extensions: ['zip'] }] });
  if (r.canceled) return false;
  fs.writeFileSync(r.filePath, zipWrite([{ name: 'nexora-profile.json', data: Buffer.from(JSON.stringify(meta)) }, ...files.map(f => ({ name: 'files/' + f, data: fs.readFileSync(path.join(base, f)) }))]));
  return true;
});
const MRHOSTS = ['cdn.modrinth.com', 'github.com', 'raw.githubusercontent.com', 'gitlab.com'];
// Импорт модпака Modrinth (.mrpack): скачивает файлы с проверкой sha1 и распаковывает overrides
async function importMrpack(es, pid, send) {
  const idx = JSON.parse(es.find(e => e.name === 'modrinth.index.json').get().toString('utf8'));
  checkMc((idx.dependencies || {}).minecraft);
  const base = path.resolve(inst(pid)); fs.mkdirSync(base, { recursive: true });
  const within = rel => { const t = path.resolve(base, String(rel)); return t.startsWith(base + path.sep) ? t : null; };
  const files = (idx.files || []).filter(f => f.env?.client !== 'unsupported'), failed = []; let done = 0;
  send({ done: 0, total: files.length });
  await pool(files, 8, async f => {
    try {
      const t = within(f.path); if (!t) throw 0;
      if (!fs.existsSync(t)) {
        let ok = false;
        for (const u of f.downloads || []) {
          let url; try { url = new URL(u); } catch { continue; }
          if (url.protocol !== 'https:' || !MRHOSTS.includes(url.hostname)) continue;
          const r = await fetch(url); if (!r.ok) continue;
          const buf = Buffer.from(await r.arrayBuffer());
          if (f.hashes?.sha1 && crypto.createHash('sha1').update(buf).digest('hex') !== f.hashes.sha1) continue;
          fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, buf); ok = true; break;
        }
        if (!ok) throw 0;
      }
    } catch { failed.push(path.basename(String(f.path))); }
    send({ done: ++done, total: files.length });
  });
  for (const pre of ['overrides/', 'client-overrides/']) for (const e of es) // client-overrides пишутся вторыми и имеют приоритет
    if (e.name.startsWith(pre) && !e.name.endsWith('/')) { const t = within(e.name.slice(pre.length)); if (t) { fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, e.get()); } }
  const d = idx.dependencies || {};
  const L = d['fabric-loader'] ? ['Fabric', d['fabric-loader']] : d['quilt-loader'] ? ['Quilt', d['quilt-loader']] : d.neoforge ? ['NeoForge', d.neoforge] : d.forge ? ['Forge', d.forge] : ['Vanilla', ''];
  return { n: idx.name, v: d.minecraft, l: L[0], lv: L[1], failed };
}
ipcMain.handle('profile:import', async (_, pid) => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Nexora / Modrinth', extensions: ['zip', 'mrpack'] }] });
  if (r.canceled) return null;
  const es = zipRead(fs.readFileSync(r.filePaths[0])), m = es.find(e => e.name === 'nexora-profile.json');
  const ins = beginInstall(pid); let okI = false;
  try { const res = await importProfile(es, m, pid); okI = true; return res; } finally { endInstall(pid, okI, ins.existed); }
});
async function importProfile(es, m, pid) {
  if (es.some(e => e.name === 'modrinth.index.json')) {
    const op = instOp('modpack', 'Импорт сборки');
    try { const r2 = await taskCtx.run(op.task, () => importMrpack(es, pid, o => { win.webContents.send('impprog', o); op.p('items', 'Установка файлов', o.done, o.total); })); op.end(); return r2; }
    catch (e) { op.end(e); throw e; }
  }
  if (!m) throw new Error('Это не архив сборки Nexora');
  const base = path.resolve(inst(pid));
  for (const e of es) {
    if (!e.name.startsWith('files/') || e.name.endsWith('/')) continue;
    const t = path.resolve(base, e.name.slice(6)); if (!t.startsWith(base + path.sep)) continue;
    fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, e.get());
  }
  const meta = JSON.parse(m.get().toString('utf8')); checkMc(meta.v);
  return meta;
}
ipcMain.handle('profile:copy', (_, src, dst) => { if (running.has(src)) throw new Error('Сначала закройте игру'); if (fs.existsSync(inst(src))) fs.cpSync(inst(src), inst(dst), { recursive: true }); });
const EXT = { mods: /\.jar$/i, resourcepacks: /\.zip$/i, shaderpacks: /\.zip$/i };
ipcMain.handle('inst:copy', (_, pid, k, files) => {
  const re = EXT[k]; if (!re) return 0; const d = kdir(pid, k); fs.mkdirSync(d, { recursive: true }); let n = 0;
  for (const f of files) if (re.test(f) && fs.statSync(f).isFile()) { fs.copyFileSync(f, path.join(d, path.basename(f))); n++; }
  return n;
});

/* ---------- Файлы сборки ---------- */
const WIN_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i; // зарезервированные имена Windows (даже с расширением)
const inst = pid => {
  if (!/^[\w.-]+$/.test(pid) || /^\.+$/.test(pid)) throw new Error('bad id');
  if (process.platform === 'win32' && (WIN_RESERVED.test(pid) || /[. ]$/.test(pid))) throw new Error('Недопустимое имя папки сборки');
  return path.join(ROOT, 'instances', pid);
};
/* Новая сборка (модпак, импорт): пока идёт установка, в папке лежит метка. Не завершилась — папка удаляется сразу или при следующем запуске лаунчера. */
const INSTALL_MARK = '.installing';
function beginInstall(pid) {
  const d = inst(pid), existed = fs.existsSync(d); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, INSTALL_MARK), JSON.stringify({ t: Date.now(), fresh: !existed })); return { existed };
}
function endInstall(pid, ok, existed) {
  const d = inst(pid);
  try { fs.rmSync(path.join(d, INSTALL_MARK), { force: true }); if (!ok && !existed) fs.rmSync(d, { recursive: true, force: true }); } catch {}
}
function cleanupIncomplete() {
  const base = path.join(ROOT, 'instances'); let es = []; try { es = fs.readdirSync(base, { withFileTypes: true }); } catch { return 0; }
  let n = 0;
  for (const e of es) {
    const mk = path.join(base, e.name, INSTALL_MARK); if (!e.isDirectory() || !fs.existsSync(mk)) continue;
    let fresh = false; try { fresh = JSON.parse(fs.readFileSync(mk, 'utf8')).fresh === true; } catch {}
    try { if (fresh) { fs.rmSync(path.join(base, e.name), { recursive: true, force: true }); n++; } else fs.rmSync(mk, { force: true }); } catch {}
  }
  return n;
}
const KIND = { mods: 'mods', resourcepacks: 'resourcepacks', shaderpacks: 'shaderpacks', worlds: 'saves', screenshots: 'screenshots' };
const kdir = (pid, k) => { if (!KIND[k]) throw new Error('bad kind'); return path.join(inst(pid), KIND[k]); };
/* Проверка совместимости модов сборки: зависимости, версии, дубликаты, конфликты */
ipcMain.handle('compat:check', (_, pid, o) => require('./compat-check').analyze({ dir: kdir(pid, 'mods'), mc: String(o?.mc || ''), loader: String(o?.loader || 'Vanilla'), lv: o?.lv ? String(o.lv) : '' }));
const safe = n => { if (n !== path.basename(n) || /^\.+$/.test(n)) throw new Error('bad name'); return n; };
ipcMain.handle('inst:list', async (_, pid, k) => {
  const d = kdir(pid, k), fsp = fs.promises; let es = []; try { es = await fsp.readdir(d, { withFileTypes: true }); } catch { return []; }
  const keep = es.filter(e => {
    const n = e.name, dir = e.isDirectory();
    if (k === 'mods') return /\.jar(\.disabled)?$/i.test(n);
    if (k === 'worlds') return dir;
    if (k === 'resourcepacks' || k === 'shaderpacks') return dir || /\.zip$/i.test(n);
    if (k === 'screenshots') return /\.(png|jpe?g)$/i.test(n);
    return true;
  });
  const rows = await mapLimit(keep, 16, async e => {
    const f = path.join(d, e.name), n = e.name; let st; try { st = await fsp.stat(f); } catch { return null; }
    const dir = st.isDirectory(), ico = k === 'worlds' ? path.join(f, 'icon.png') : null;
    return { name: n, label: n.replace(/\.disabled$/i, ''), disabled: /\.disabled$/i.test(n), size: dir ? null : st.size, mtime: st.mtimeMs, url: k === 'screenshots' ? pathToFileURL(f).href : undefined, icon: ico && await fsp.access(ico).then(() => true, () => false) ? pathToFileURL(ico).href : undefined };
  });
  return rows.filter(Boolean).sort((a, b) => k === 'screenshots' ? b.mtime - a.mtime : a.label.localeCompare(b.label));
});
ipcMain.handle('inst:add', async (_, pid, k) => {
  const ext = { mods: ['jar'], resourcepacks: ['zip'], shaderpacks: ['zip'] }[k]; if (!ext) return 0;
  const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: [{ name: k, extensions: ext }] });
  if (r.canceled) return 0;
  const d = kdir(pid, k); fs.mkdirSync(d, { recursive: true });
  r.filePaths.forEach(f => fs.copyFileSync(f, path.join(d, path.basename(f)))); return r.filePaths.length;
});
ipcMain.handle('inst:rm', (_, pid, k, n) => fs.rmSync(path.join(kdir(pid, k), safe(n)), { recursive: true, force: true }));
ipcMain.handle('inst:toggle', (_, pid, n) => { const f = path.join(kdir(pid, 'mods'), safe(n)); fs.renameSync(f, /\.disabled$/i.test(n) ? f.replace(/\.disabled$/i, '') : f + '.disabled'); });
ipcMain.handle('inst:open', (_, pid, k, n) => { const d = k ? kdir(pid, k) : inst(pid); fs.mkdirSync(d, { recursive: true }); return shell.openPath(n ? path.join(d, safe(n)) : d); });
ipcMain.handle('inst:delete', (_, pid, files) => {
  if (running.has(pid)) throw new Error('Сначала закройте игру');
  if (files) fs.rmSync(inst(pid), { recursive: true, force: true });
});

ipcMain.handle('inst:counts', async (_, pid) => {
  const cnt = async (k, f) => { try { return (await fs.promises.readdir(kdir(pid, k), { withFileTypes: true })).filter(f).length; } catch { return 0; } };
  const file = re => e => e.isFile() && re.test(e.name), pack = e => e.isDirectory() || /\.zip$/i.test(e.name);
  const [mods, resourcepacks, shaderpacks, worlds, screenshots, servers] = await Promise.all([
    cnt('mods', file(/\.jar(\.disabled)?$/i)), cnt('resourcepacks', pack), cnt('shaderpacks', pack), cnt('worlds', e => e.isDirectory()), cnt('screenshots', file(/\.(png|jpe?g)$/i)),
    fs.promises.readFile(srvFile(pid)).then(b => srvView(Object.assign({ servers: { t: 9, v: { t: 10, a: [] } } }, nbtRead(b))).length).catch(() => 0)
  ]);
  return { mods, resourcepacks, shaderpacks, worlds, servers, screenshots };
});

/* ---------- servers.dat (несжатый NBT) ---------- */
function nbtRead(buf) {
  let o = 0;
  const rd = {
    1: () => buf.readInt8(o++), 2: () => { const v = buf.readInt16BE(o); o += 2; return v; }, 3: () => { const v = buf.readInt32BE(o); o += 4; return v; },
    4: () => { const v = buf.readBigInt64BE(o); o += 8; return v; }, 5: () => { const v = buf.readFloatBE(o); o += 4; return v; }, 6: () => { const v = buf.readDoubleBE(o); o += 8; return v; },
    7: () => { const n = rd[3](), v = buf.subarray(o, o + n); o += n; return v; },
    8: () => { const n = buf.readUInt16BE(o); o += 2; const v = buf.toString('utf8', o, o + n); o += n; return v; },
    9: () => { const t = buf.readInt8(o++), n = rd[3](), a = []; for (let i = 0; i < n; i++) a.push(rd[t]()); return { t, a }; },
    10: () => { const c = {}; for (;;) { const t = buf.readInt8(o++); if (!t) break; const k = rd[8](); c[k] = { t, v: rd[t]() }; } return c; },
    11: () => { const n = rd[3](), a = []; for (let i = 0; i < n; i++) a.push(rd[3]()); return a; },
    12: () => { const n = rd[3](), a = []; for (let i = 0; i < n; i++) a.push(rd[4]()); return a; }
  };
  rd[1](); rd[8](); return rd[10]();
}
function nbtWrite(root) {
  const out = [], num = (n, m, v) => { const b = Buffer.alloc(n); b[m](v); out.push(b); };
  const wr = {
    1: v => num(1, 'writeInt8', v), 2: v => num(2, 'writeInt16BE', v), 3: v => num(4, 'writeInt32BE', v), 4: v => num(8, 'writeBigInt64BE', BigInt(v)),
    5: v => num(4, 'writeFloatBE', v), 6: v => num(8, 'writeDoubleBE', v), 7: v => { wr[3](v.length); out.push(v); },
    8: v => { const b = Buffer.from(v, 'utf8'); num(2, 'writeUInt16BE', b.length); out.push(b); },
    9: v => { wr[1](v.t); wr[3](v.a.length); v.a.forEach(x => wr[v.t](x)); },
    10: c => { for (const [k, { t, v }] of Object.entries(c)) { wr[1](t); wr[8](k); wr[t](v); } wr[1](0); },
    11: v => { wr[3](v.length); v.forEach(x => wr[3](x)); }, 12: v => { wr[3](v.length); v.forEach(x => wr[4](x)); }
  };
  wr[1](10); wr[8](''); wr[10](root); return Buffer.concat(out);
}
const srvFile = pid => path.join(inst(pid), 'servers.dat');
function srvLoad(pid) {
  const broken = () => new Error('Не удалось прочитать servers.dat: файл повреждён или занят');
  let buf = null; try { buf = fs.readFileSync(srvFile(pid)); } catch (e) { if (e.code !== 'ENOENT') throw broken(); }
  let r = {};
  if (buf?.length) { try { if (buf[0] !== 10) throw broken(); r = nbtRead(buf); } catch { throw broken(); } } // нечитаемый список не подменяем пустым: иначе он затрётся
  r.servers ??= { t: 9, v: { t: 10, a: [] } };
  if (!Array.isArray(r.servers.v?.a)) throw broken();
  return r;
}
const srvView = r => r.servers.v.a.map(x => ({ name: x.name?.v || '', ip: x.ip?.v || '', icon: x.icon?.v ? 'data:image/png;base64,' + x.icon.v : undefined }));
function srvSave(pid, r) { writeSafe(srvFile(pid), nbtWrite(r)); return srvView(r); }
ipcMain.handle('srv:list', (_, pid) => srvView(srvLoad(pid)));
ipcMain.handle('srv:add', (_, pid, name, ip) => { const r = srvLoad(pid); r.servers.v.t = 10; r.servers.v.a.push({ name: { t: 8, v: name }, ip: { t: 8, v: ip } }); return srvSave(pid, r); });
ipcMain.handle('srv:rm', (_, pid, i) => { const r = srvLoad(pid); r.servers.v.a.splice(i, 1); return srvSave(pid, r); });

/* ---------- Discord Rich Presence (IPC без внешних библиотек) ---------- */
// Application ID из https://discord.com/developers/applications (New Application). Пока пусто — Rich Presence выключен.
const DISCORD_CLIENT_ID = process.env.NEXORA_DISCORD_ID || '1573652512462872728';
const net = require('net');
const rpc = { sock: null, ready: false, connecting: false, last: null, want: null, retry: null };
function rpcPaths() {
  if (process.platform === 'win32') return Array.from({ length: 10 }, (_, i) => `\\\\?\\pipe\\discord-ipc-${i}`);
  const dirs = [process.env.XDG_RUNTIME_DIR, process.env.TMPDIR, process.env.TMP, process.env.TEMP, '/tmp'].filter(Boolean), out = [];
  for (const d of dirs) for (let i = 0; i < 10; i++) out.push(path.join(d, `discord-ipc-${i}`), path.join(d, 'app/com.discordapp.Discord', `discord-ipc-${i}`), path.join(d, 'snap.discord', `discord-ipc-${i}`));
  return out;
}
const rpcPack = (op, obj) => { const b = Buffer.from(JSON.stringify(obj)), h = Buffer.alloc(8); h.writeInt32LE(op, 0); h.writeInt32LE(b.length, 4); return Buffer.concat([h, b]); };
const rpcLater = () => { if (rpc.want && !rpc.retry) rpc.retry = setTimeout(() => { rpc.retry = null; rpcConnect(); }, 15000); };
function rpcConnect() {
  if (!DISCORD_CLIENT_ID || rpc.sock || rpc.connecting) return;
  rpc.connecting = true;
  const next = list => {
    const p = list.shift();
    if (!p) { rpc.connecting = false; rpcLater(); return; } // Discord не запущен — попробуем позже
    const s = net.createConnection(p); let buf = Buffer.alloc(0), opened = false;
    s.once('connect', () => { opened = true; s.write(rpcPack(0, { v: 1, client_id: DISCORD_CLIENT_ID })); });
    s.on('data', d => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 8) {
        const len = buf.readInt32LE(4); if (buf.length < 8 + len) break;
        let msg = {}; try { msg = JSON.parse(buf.subarray(8, 8 + len).toString()); } catch {}
        buf = buf.subarray(8 + len);
        if (msg.evt === 'READY') { rpc.sock = s; rpc.ready = true; rpc.connecting = false; rpc.last = null; rpcApply(); }
      }
    });
    s.on('error', () => { if (!opened) next(list); });
    s.on('close', () => { if (rpc.sock === s) { rpc.sock = null; rpc.ready = false; rpc.last = null; rpcLater(); } else if (opened && !rpc.ready) { rpc.connecting = false; rpcLater(); } });
  };
  next(rpcPaths());
}
function rpcApply() {
  if (!rpc.ready) return;
  const a = rpc.want, key = JSON.stringify(a); if (key === rpc.last) return; rpc.last = key;
  rpc.sock.write(rpcPack(1, { cmd: 'SET_ACTIVITY', nonce: String(Date.now() + Math.random()), args: { pid: process.pid, activity: a ? {
    details: a.details || undefined, state: a.state || undefined, timestamps: a.start ? { start: a.start } : undefined,
    assets: { large_image: 'nexora', large_text: 'Nexora Launcher' } } : null } }));
}
ipcMain.handle('rpc:info', () => ({ available: !!DISCORD_CLIENT_ID }));
ipcMain.handle('rpc:set', (_, a) => {
  rpc.want = a ? { details: String(a.details || '').slice(0, 128), state: String(a.state || '').slice(0, 128), start: a.start ? Math.floor(a.start / 1000) : undefined } : null;
  if (rpc.want) rpcConnect();
  rpcApply();
});
app.on('before-quit', () => { quitting = true; rpc.sock?.destroy(); tray?.destroy(); tray = null; hashStore.close(); });
app.on('activate', () => { if (hiddenToTray) showFromTray(); });

/* ---------- Ярлык сборки и автозапуск ---------- */
let pendingPid = (process.argv.find(a => a.startsWith('--launch=')) || '').slice(9) || null;
const gotLock = app.requestSingleInstanceLock();
app.on('second-instance', (_, argv) => {
  const a = argv.find(x => x.startsWith('--launch='));
  if (win) { if (hiddenToTray) showFromTray(); else { if (win.isMinimized()) win.restore(); win.focus(); } if (a) win.webContents.send('autolaunch', a.slice(9)); }
});
ipcMain.handle('launch:pending', () => { const p = pendingPid; pendingPid = null; return p; });
const pngToIco = (png, size) => { const h = Buffer.alloc(22); h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h[6] = size % 256; h[7] = size % 256; h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(png.length, 14); h.writeUInt32LE(22, 18); return Buffer.concat([h, png]); };
ipcMain.handle('shortcut:create', (_, pid, name, img) => {
  inst(pid);
  const desk = app.getPath('desktop'), title = String(name || 'Minecraft').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) + ' — Nexora';
  const args = (app.isPackaged ? '' : `"${app.getAppPath()}" `) + `--launch=${pid}`;
  let icon;
  if (/^data:image\/png;base64,/.test(img || '')) {
    fs.mkdirSync(path.join(ROOT, 'icons'), { recursive: true }); const png = Buffer.from(img.split(',')[1], 'base64');
    icon = path.join(ROOT, 'icons', pid + (process.platform === 'win32' ? '.ico' : '.png'));
    fs.writeFileSync(icon, process.platform === 'win32' ? pngToIco(png, 128) : png);
  }
  if (process.platform === 'win32') shell.writeShortcutLink(path.join(desk, title + '.lnk'), 'create', { target: process.execPath, args, cwd: path.dirname(process.execPath), description: 'Nexora Launcher: ' + name, ...(icon ? { icon, iconIndex: 0 } : {}) });
  else if (process.platform === 'linux') fs.writeFileSync(path.join(desk, title + '.desktop'), `[Desktop Entry]\nType=Application\nName=${title}\nExec="${process.execPath}" ${args}\n${icon ? 'Icon=' + icon + '\n' : ''}Terminal=false\n`, { mode: 0o755 });
  else fs.writeFileSync(path.join(desk, title + '.command'), `#!/bin/bash\n"${process.execPath}" ${args} &\n`, { mode: 0o755 });
  return true;
});

/* ---------- Автообновление через GitHub Releases ---------- */
let autoUpdater = null, updaterReady = false;
// electron-updater тяжёлый: подключаем при первой проверке обновлений, а не при старте
function getUpdater() {
  if (!app.isPackaged) return null;
  if (!autoUpdater) { try { autoUpdater = require('electron-updater').autoUpdater; } catch { return null; } }
  if (!updaterReady) {
    updaterReady = true; const u = autoUpdater;
    u.autoDownload = false; u.autoInstallOnAppQuit = true;
    u.on('update-available', i => updSend({ state: 'available', version: i.version }));
    u.on('update-not-available', () => updSend({ state: 'none' }));
    u.on('download-progress', p => updSend({ state: 'downloading', percent: Math.round(p.percent) }));
    u.on('update-downloaded', i => updSend({ state: 'downloaded', version: i.version }));
    u.on('error', e => updSend({ state: 'error', message: String(e?.message || e).slice(0, 160) }));
  }
  return autoUpdater;
}
const updSend = o => win?.webContents.send('upd', o);
function setupUpdater() {
  if (!app.isPackaged) return;
  setTimeout(() => getUpdater()?.checkForUpdates().catch(() => {}), 5000);
}
ipcMain.handle('app:version', () => ({ version: app.getVersion(), packaged: app.isPackaged }));
ipcMain.handle('upd:check', async () => {
  const u = getUpdater(); if (!u) return { state: 'dev' };
  try { await u.checkForUpdates(); return { state: 'checking' }; } catch (e) { return { state: 'error', message: String(e.message).slice(0, 160) }; }
});
ipcMain.handle('upd:download', () => { getUpdater()?.downloadUpdate().catch(e => updSend({ state: 'error', message: String(e.message).slice(0, 160) })); });
ipcMain.handle('upd:install', () => getUpdater()?.quitAndInstall());

// Окно показывает только нашу страницу: новые окна, переходы по ссылкам и запросы разрешений (камера, микрофон…) запрещены
function hardenWindow(w) {
  const wc = w.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e, url) => { if (url !== wc.getURL()) e.preventDefault(); });
  wc.on('will-redirect', e => e.preventDefault());
  wc.on('will-attach-webview', e => e.preventDefault());
  const ses = session && session.defaultSession;
  if (ses) { ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false)); ses.setPermissionCheckHandler && ses.setPermissionCheckHandler(() => false); }
}
app.whenReady().then(() => {
  if (!gotLock) { app.quit(); return; }
  cleanupIncomplete(); accStore.load(); dm.setLimit((+readCfg().dlLimit || 0) * 1048576);
  const WIN_FILE = path.join(ROOT, 'window.json');
  let saved = null; try { saved = JSON.parse(fs.readFileSync(WIN_FILE, 'utf8')); } catch {}
  let areas = []; try { areas = require('electron').screen.getAllDisplays().map(d => d.workArea); } catch {}
  const { maximized, ...bounds } = restoreBounds(saved, areas);
  win = new BrowserWindow({
    ...bounds, minWidth: 720, minHeight: 560, title: 'Nexora Launcher', autoHideMenuBar: true,
    show: false, icon: path.join(__dirname, 'build', 'icon.png'), backgroundColor: nativeTheme.shouldUseDarkColors ? '#141218' : '#FEF7FF',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, allowRunningInsecureContent: false }
  });
  hardenWindow(win);
  let saveWin = () => {};
  win.on('close', e => { saveWin(); onWindowClose(e); });
  const wc = win.webContents; wc.setVisualZoomLevelLimits && wc.setVisualZoomLevelLimits(1, 1);
  wc.on('did-finish-load', () => { const s = +readCfg().uiScale; wc.setZoomFactor(s >= 50 && s <= 200 ? s / 100 : 1); sendRunning(); sendStats(); });
  win.loadFile('renderer/index.html');
  win.once('ready-to-show', () => { if (maximized) win.maximize(); win.show(); });
  // запоминаем размер и положение (обычные, не развёрнутые границы) с небольшой задержкой и при закрытии
  let saveT = null;
  saveWin = () => { clearTimeout(saveT); saveT = null; try { if (win.isMinimized?.() || !win.getNormalBounds) return; fs.mkdirSync(ROOT, { recursive: true }); fs.writeFileSync(WIN_FILE, JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch {} };
  for (const ev of ['resize', 'move', 'maximize', 'unmaximize']) win.on(ev, () => { clearTimeout(saveT); saveT = setTimeout(saveWin, 500); });
  adoptRunning();
  setupUpdater();
});
app.on('window-all-closed', () => app.quit());
