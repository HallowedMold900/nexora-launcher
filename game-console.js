'use strict';
/* Консоль игры: буфер строк с уровнями, пакетная отправка в окно, очистка лога от личных данных и загрузка на mclo.gs. */
const fs = require('fs');
const os = require('os');

const MAX_LINES = 20000, MAX_LINE_LEN = 4000, MAX_SESSIONS = 8;
const LEVEL_RE = /\[(?:[^\]/]*\/)?(TRACE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL|SEVERE)\]/;
const CONT_RE = /^(\s+at\s|\s*Caused by:|\s*Suppressed:|\s*\.\.\. \d+ (more|common frames omitted)|\t)/;
const LV = { TRACE: 'D', DEBUG: 'D', INFO: 'I', WARN: 'W', WARNING: 'W', ERROR: 'E', FATAL: 'E', SEVERE: 'E' };

/* Уровень строки: D (отладка), I, W, E. Продолжение стек-трейса наследует уровень предыдущей строки. */
function parseLevel(line, fromStderr, prev) {
  const m = LEVEL_RE.exec(line.slice(0, 120));
  if (m) return LV[m[1]];
  if (/^\s*Caused by:/.test(line)) return 'E';
  if (CONT_RE.test(line)) return prev || 'I';
  if (/^(Exception in thread|java\.lang\.\w*(Error|Exception)|Caused by:)/.test(line)) return 'E';
  if (fromStderr) return /(Exception|Error:|FATAL)/.test(line) ? 'E' : 'W';
  return prev && /^\s/.test(line) ? prev : 'I';
}

class GameConsole {
  constructor({ emit, max = MAX_LINES, delay = 80 } = {}) {
    this.emit = emit || (() => {}); this.max = max; this.delay = delay;
    this.sessions = new Map(); this.timer = null;
  }
  start(id, name) {
    this.sessions.delete(id);
    this.sessions.set(id, { id, name: String(name || id), started: Date.now(), live: true, seq: 0, lines: [], pending: [], rest: { o: '', e: '' }, restAt: 0, lastLv: 'I' });
    // хранятся только последние запуски: самые старые завершённые вытесняются
    for (const [k, s] of this.sessions) { if (this.sessions.size <= MAX_SESSIONS) break; if (!s.live && k !== id) this.sessions.delete(k); }
  }
  _add(s, text, lv) {
    if (text.length > MAX_LINE_LEN) text = text.slice(0, MAX_LINE_LEN) + '…';
    const l = { n: ++s.seq, lv, s: text };
    s.lines.push(l); s.pending.push(l); s.lastLv = lv;
    if (s.lines.length > this.max) s.lines.splice(0, s.lines.length - this.max);
  }
  write(id, chunk, isErr) {
    const s = this.sessions.get(id); if (!s) return;
    const k = isErr ? 'e' : 'o', parts = (s.rest[k] + String(chunk)).split(/\r?\n/);
    s.rest[k] = parts.pop();
    if (s.rest[k]) s.restAt = Date.now();
    for (const p of parts) { if (p === '' && !s.lines.length) continue; this._add(s, p, parseLevel(p, isErr, s.lastLv)); }
    this._schedule();
  }
  /* Сообщение самого лаунчера (не игры) */
  note(id, text, lv = 'I') { const s = this.sessions.get(id); if (!s) return; this._add(s, String(text), lv); this._schedule(); }
  end(id, text) {
    const s = this.sessions.get(id); if (!s) return;
    for (const k of ['o', 'e']) if (s.rest[k]) { this._add(s, s.rest[k], parseLevel(s.rest[k], k === 'e', s.lastLv)); s.rest[k] = ''; }
    s.live = false; if (text) this._add(s, text, 'I');
    this._flush();
  }
  _schedule() { if (!this.timer) this.timer = setTimeout(() => this._flush(), this.delay); if (this.timer.unref) this.timer.unref(); }
  _flush() {
    this.timer = null;
    for (const s of this.sessions.values()) {
      // строка без перевода строки (например, приглашение) не должна зависать в буфере
      if (s.live) for (const k of ['o', 'e']) if (s.rest[k] && Date.now() - s.restAt > 400) { this._add(s, s.rest[k], parseLevel(s.rest[k], k === 'e', s.lastLv)); s.rest[k] = ''; }
      if (s.pending.length) { const lines = s.pending; s.pending = []; this.emit({ id: s.id, lines }); }
    }
    if ([...this.sessions.values()].some(s => s.live && (s.rest.o || s.rest.e))) this._schedule();
  }
  list() { return [...this.sessions.values()].map(s => ({ id: s.id, name: s.name, live: s.live, started: s.started, count: s.lines.length })); }
  get(id) { const s = this.sessions.get(id); return s ? { id: s.id, name: s.name, live: s.live, started: s.started, lines: s.lines.slice() } : null; }
  clear(id) { const s = this.sessions.get(id); if (s) { s.lines = []; s.pending = []; } }
  text(id) { const s = this.sessions.get(id); return s ? s.lines.map(l => l.s).join('\n') : ''; }
}

/* Конец файла как массив строк с уровнями (для latest.log, когда живого буфера нет) */
function tailLines(file, maxBytes = 4 * 1024 * 1024, maxLines = MAX_LINES) {
  let fd; try { fd = fs.openSync(file, 'r'); } catch { return null; }
  try {
    const size = fs.fstatSync(fd).size, len = Math.min(size, maxBytes), buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, size - len);
    let text = buf.toString('utf8'); if (size > len) text = text.slice(text.indexOf('\n') + 1); // первая строка может быть обрезана
    const raw = text.split(/\r?\n/); if (raw[raw.length - 1] === '') raw.pop();
    let prev = 'I', n = 0;
    return raw.slice(-maxLines).map(s => { if (s.length > MAX_LINE_LEN) s = s.slice(0, MAX_LINE_LEN) + '…'; prev = parseLevel(s, false, prev); return { n: ++n, lv: prev, s }; });
  } finally { fs.closeSync(fd); }
}

/* Перед публикацией скрываем токены, домашнюю папку и имя пользователя ОС */
function sanitize(text, { home = os.homedir(), user = safeUser() } = {}) {
  let t = String(text);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (home && home.length > 3) {
    const variants = new Set([home, home.replace(/\\/g, '/'), home.replace(/\//g, '\\'), encodeURI(home.replace(/\\/g, '/'))]);
    for (const v of variants) t = t.replace(new RegExp(esc(v), 'gi'), '<home>');
  }
  if (user && user.length > 2) t = t.replace(new RegExp('([\\\\/])' + esc(user) + '(?=[\\\\/])', 'gi'), '$1<user>');
  t = t.replace(/(--accessToken|--uuid|--xuid|--clientId)(\s+)\S+/g, '$1$2<hidden>')
    .replace(/\b(access_?token|accessToken|session_?id)(["']?\s*[:=]\s*["']?)[\w.\-:]{8,}/gi, '$1$2<hidden>')
    .replace(/\btoken:[\w.\-]{8,}:[\w\-]{8,}/g, 'token:<hidden>')
    .replace(/eyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{5,}/g, '<jwt-hidden>')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email-hidden>');
  return t;
}
function safeUser() { try { return os.userInfo().username; } catch { return ''; } }

/* mclo.gs: не больше 10 МБ и 25 000 строк — берём конец лога */
async function uploadMclogs(content, { fetchFn = fetch, ua = 'NexoraLauncher' } = {}) {
  let c = String(content); if (!c.trim()) throw new Error('Лог пуст');
  const L = c.split('\n'); if (L.length > 25000) c = L.slice(-25000).join('\n');
  while (Buffer.byteLength(c) > 10 * 1024 * 1024 - 1024) c = c.slice(Math.floor(c.length * 0.1));
  const r = await fetchFn('https://api.mclo.gs/1/log', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': ua }, body: new URLSearchParams({ content: c }).toString() });
  let j; try { j = await r.json(); } catch { throw new Error('mclo.gs: неожиданный ответ ' + r.status); }
  if (!j || !j.success) throw new Error('mclo.gs: ' + ((j && j.error) || r.status));
  if (typeof j.url !== 'string' || !/^https:\/\/mclo\.gs\/[\w-]+$/.test(j.url)) throw new Error('mclo.gs: неожиданный ответ');
  return { url: j.url, id: j.id };
}

module.exports = { GameConsole, parseLevel, tailLines, sanitize, uploadMclogs, MAX_LINES };
