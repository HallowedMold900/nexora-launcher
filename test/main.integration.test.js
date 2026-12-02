'use strict';
// Интеграционный тест main.js: запускается с подставным electron и поддельным Modrinth, сети не требует.
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), Module = require('module');
const PROJ = path.join(__dirname, '..');
const sha1 = b => crypto.createHash('sha1').update(b).digest('hex');
let pass = 0, fail = 0;
const check = (name, cond, extra) => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); } };

// ---------- подставной electron ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-main-'));
const sent = [], handlers = {}, reqs = [], trays = [];
let readyCb = null, quits = 0, updateMode = 'ok';
const win = { hidden: false, skip: null, shows: 0, hides: 0,
  webContents: { send: (ch, o) => sent.push([ch, o]) },
  hide() { this.hidden = true; this.hides++; }, show() { this.hidden = false; this.shows++; }, focus() {}, isDestroyed: () => false, isMinimized: () => false, restore() {},
  setSkipTaskbar(v) { this.skip = v; }, loadFile() {}, once() {}, on() {} };
class BrowserWindow { constructor() { return win; } }
class Tray { constructor(img) { this.destroyed = false; this.handlers = {}; trays.push(this); } setToolTip() {} on(e, f) { this.handlers[e] = f; } setContextMenu(m) { this.menu = m; } destroy() { this.destroyed = true; } }
const electron = {
  app: { getPath: () => tmp, getVersion: () => '9.9.9', whenReady: () => ({ then: f => { readyCb = f; } }), on() {}, requestSingleInstanceLock: () => true, quit() { quits++; }, isPackaged: false, getAppPath: () => PROJ, getLocale: () => 'ru-RU' },
  BrowserWindow, Tray, Menu: { buildFromTemplate: t => t }, ipcMain: { handle: (ch, fn) => { handlers[ch] = fn; } },
  dialog: {}, shell: { openExternal() {} }, clipboard: {}, nativeTheme: { shouldUseDarkColors: false },
  nativeImage: { createFromPath: () => ({ resize: () => ({}) }), createFromBuffer: () => ({}) },
  safeStorage: { isEncryptionAvailable: () => true, encryptString: s => Buffer.from('ENC:' + s), decryptString: b => Buffer.from(b).toString().slice(4) },
  net: { fetch: (u, o) => mockFetch(String(u), o || {}) },
};
const origLoad = Module._load; Module._load = function (req) { return req === 'electron' ? electron : origLoad.apply(this, arguments); };

// ---------- поддельный Modrinth и CDN ----------
const EXTRA = {}; const FILES = { 'root.jar': 300, 'new.jar': 200, 'lib.jar': 100, 'upd.jar': 150, 'root2.jar': 40, 'a.jar': 20, 'b.jar': 30 };
const V = {
  ROOT: { id: 'vROOT', files: [{ primary: true, filename: 'root-1.0.jar', url: 'https://cdn.modrinth.com/root.jar', size: 300, hashes: { sha1: 'r' } }], dependencies: [{ project_id: 'LIB', dependency_type: 'required' }, { project_id: 'NEW', dependency_type: 'required' }, { project_id: 'OPT', dependency_type: 'optional' }] },
  NEW: { id: 'vNEW', files: [{ primary: true, filename: 'new-2.0.jar', url: 'https://cdn.modrinth.com/new.jar', size: 200, hashes: { sha1: 'n' } }], dependencies: [] },
  ROOT2: { id: 'vR2', files: [{ primary: true, filename: 'root2-1.jar', url: 'https://cdn.modrinth.com/root2.jar', size: 40, hashes: { sha1: 'x' } }], dependencies: [{ project_id: 'A', dependency_type: 'required' }] },
  A: { id: 'vA', files: [{ primary: true, filename: 'a-1.jar', url: 'https://cdn.modrinth.com/a.jar', size: 20, hashes: { sha1: 'x' } }], dependencies: [{ project_id: 'B', dependency_type: 'required' }] },
  B: { id: 'vB', files: [{ primary: true, filename: 'b-1.jar', url: 'https://cdn.modrinth.com/b.jar', size: 30, hashes: { sha1: 'x' } }], dependencies: [] },
  LIB: { id: 'vLIB', files: [{ primary: true, filename: 'lib-3.jar', url: 'https://cdn.modrinth.com/lib.jar', size: 100, hashes: { sha1: 'l' } }], dependencies: [] },
};
let knownHashes = {}, updates = {}, failCdn = false, mojangDown = false;
const JAVA_SH = Buffer.from('#!/bin/sh\necho \'openjdk version "21.0.7" 2025-04-15\' >&2\n'), MODS = Buffer.from('modules-data');
const RT_FILES = { '/v1/objects/rt21/java': JAVA_SH, '/v1/objects/rt21/modules': MODS };
const RT_MANIFEST = { files: { bin: { type: 'directory' }, lib: { type: 'directory' },
  'bin/java': { type: 'file', executable: true, downloads: { raw: { url: 'https://piston-data.mojang.com/v1/objects/rt21/java', sha1: sha1(JAVA_SH), size: JAVA_SH.length } } },
  'lib/modules': { type: 'file', downloads: { raw: { url: 'https://piston-data.mojang.com/v1/objects/rt21/modules', sha1: sha1(MODS), size: MODS.length } } } } };
const RT_ENTRY = [{ version: { name: '21.0.7' }, manifest: { url: 'https://piston-data.mojang.com/v1/objects/rt21/manifest.json', sha1: 'x', size: 99 } }];
const RT_INDEX = { linux: { 'java-runtime-delta': RT_ENTRY }, 'windows-x64': { 'java-runtime-delta': RT_ENTRY }, 'mac-os': { 'java-runtime-delta': RT_ENTRY }, 'mac-os-arm64': { 'java-runtime-delta': RT_ENTRY } };
const bodyResp = (buf) => { const parts = [buf.subarray(0, buf.length >> 1), buf.subarray(buf.length >> 1)]; let i = 0; return { ok: true, status: 200, headers: { get: k => k === 'content-length' ? String(buf.length) : null }, arrayBuffer: async () => buf, body: { getReader: () => ({ read: async () => i < parts.length ? { done: false, value: parts[i++] } : { done: true }, cancel() {} }) } }; };
const json = (o, status = 200) => ({ ok: status < 400, status, json: async () => o, text: async () => JSON.stringify(o), headers: { get: () => null } });
function mockFetch(url, o) {
  reqs.push({ url, method: o.method || 'GET', ua: o.headers && o.headers['User-Agent'], body: o.body });
  const u = new URL(url);
  if (u.hostname === 'launchermeta.mojang.com' && u.pathname.endsWith('/all.json')) return Promise.resolve(mojangDown ? json({}, 500) : json(RT_INDEX));
  if (u.hostname === 'piston-data.mojang.com') return Promise.resolve(u.pathname.endsWith('/manifest.json') ? json(RT_MANIFEST) : RT_FILES[u.pathname] ? bodyResp(RT_FILES[u.pathname]) : json({}, 404));
  if (u.hostname === 'cdn.modrinth.com' && failCdn) return Promise.resolve(json({}, 503));
  if (u.hostname === 'cdn.modrinth.com') {
    const nm = path.basename(u.pathname), n = EXTRA[nm] ? EXTRA[nm].length : (FILES[nm] || 10), buf = EXTRA[nm] || Buffer.alloc(n, 7), parts = [buf.subarray(0, n >> 1), buf.subarray(n >> 1)]; let i = 0;
    return Promise.resolve({ ok: true, status: 200, headers: { get: k => k === 'content-length' ? String(n) : null }, arrayBuffer: async () => buf, body: { getReader: () => ({ read: async () => i < parts.length ? { done: false, value: parts[i++] } : { done: true } }) } });
  }
  if (u.hostname !== 'api.modrinth.com') return Promise.resolve(json({}, 404));
  const p = u.pathname.replace('/v2', '');
  let m;
  if (p === '/project/MP') return Promise.resolve(json({ id: 'MP', title: 'Test Pack', icon_url: null }));
  if (p === '/project/MP/version') return Promise.resolve(json([{ id: 'vMP', files: [{ primary: true, filename: 'pack.mrpack', url: 'https://cdn.modrinth.com/pack.mrpack', size: EXTRA['pack.mrpack'].length }] }]));
  if ((m = p.match(/^\/project\/(\w+)\/version$/))) return Promise.resolve(json(V[m[1]] ? [V[m[1]]] : []));
  if (p === '/projects') return Promise.resolve(json(JSON.parse(u.searchParams.get('ids')).map(id => ({ id, title: 'T-' + id, icon_url: null }))));
  if (p === '/version_files') { if (knownHashes === 'fail') return Promise.resolve(json({}, 500)); const hs = JSON.parse(o.body).hashes, out = {}; for (const h of hs) if (knownHashes[h]) out[h] = { project_id: knownHashes[h] }; return Promise.resolve(json(out)); }
  if (p === '/version_files/update') { if (updateMode === 'fail') return Promise.resolve(json({}, 500)); const hs = JSON.parse(o.body).hashes, out = {}; for (const h of hs) if (updates[h]) out[h] = updates[h]; return Promise.resolve(json(out)); }
  return Promise.resolve(json({}, 404));
}

(async () => {
  // main.js + тестовый экспорт внутренностей
  const src = fs.readFileSync(path.join(PROJ, 'main.js'), 'utf8') + '\nmodule.exports.__t = { dropRt: () => { rtCache = null; }, dm, procMem, sendStats, started, zipWrite, hideToTray, showFromTray, gameStarted, gameStopped, running, kdir, accStore, tray: () => tray, hidden: () => hiddenToTray };\n';
  const f = path.join(PROJ, '.main.test.js'); fs.writeFileSync(f, src);
  let T;
  try { T = require(f).__t; } finally { fs.rmSync(f, { force: true }); }
  await readyCb();
  const H = (ch, ...a) => handlers[ch](null, ...a);
  const evs = id => sent.filter(([c, o]) => c === 'instprog' && o.id === id).map(x => x[1]);
  const cfgPath = path.join(tmp, '.nexora', 'launcher.json');
  const setCfg = c => { fs.mkdirSync(path.dirname(cfgPath), { recursive: true }); fs.writeFileSync(cfgPath, JSON.stringify(c)); };

  // ===== #24 версия лаунчера в User-Agent =====
  const mdir = T.kdir('p1', 'mods'); fs.mkdirSync(mdir, { recursive: true });
  fs.writeFileSync(path.join(mdir, 'lib.jar'), 'lib-content'); knownHashes = { [sha1('lib-content')]: 'LIB' };
  const plan1 = await H('mr:plan', { pid: 'p1', kind: 'mods', projectId: 'ROOT', mc: '1.21', loader: 'Fabric' });
  check('#24 User-Agent содержит версию из app.getVersion()', reqs.some(r => r.ua === 'NexoraLauncher/9.9.9'), [...new Set(reqs.map(r => r.ua))]);

  // ===== зависимости: уже установленная не качается =====
  check('план: корень + уже стоящая LIB + новая NEW', JSON.stringify(plan1.items.map(x => x.projectId)) === '["ROOT","LIB","NEW"]', plan1.items.map(x => x.projectId));
  const lib = plan1.items.find(x => x.projectId === 'LIB');
  check('LIB помечена «уже установлена» и показывает локальный файл', lib.installed === true && lib.have === true && lib.filename === 'lib.jar', lib);
  check('в плане нет скачивания LIB (нет url) и она не в «skipped»', !lib.url && plan1.skipped.length === 0);
  check('необязательная зависимость OPT попала в «рекомендуется»', plan1.optional.map(x => x.projectId).join() === 'OPT');
  check('установленная LIB не запрашивалась у Modrinth (версии не искали)', !reqs.some(r => r.url.includes('/project/LIB/version')));

  reqs.length = 0; sent.length = 0;
  const done1 = await H('mr:install', { pid: 'p1', kind: 'mods', projectId: 'ROOT', mc: '1.21', loader: 'Fabric', skip: [] });
  const cdn = reqs.filter(r => r.url.includes('cdn.modrinth.com')).map(r => path.basename(r.url));
  check('скачаны только ROOT и NEW, LIB — нет', cdn.sort().join() === 'new.jar,root.jar', cdn);
  check('файлы на диске: root-1.0.jar и new-2.0.jar есть, lib-3.jar нет', fs.existsSync(path.join(mdir, 'root-1.0.jar')) && fs.existsSync(path.join(mdir, 'new-2.0.jar')) && !fs.existsSync(path.join(mdir, 'lib-3.jar')));
  check('в результате нет уже стоявшей LIB', JSON.stringify(done1.sort()) === '["new-2.0.jar","root-1.0.jar"]', done1);
  const e1 = evs('install'), run = e1.filter(e => e.state === 'run');
  check('прогресс: события в байтах, всего 500', run.length >= 2 && run.every(e => e.unit === 'bytes' && e.total === 500), run.slice(0, 2));
  check('прогресс: done не убывает и доходит до 500', run.every((e, i) => i === 0 || e.done >= run[i - 1].done) && Math.max(...run.map(e => e.done)) === 500, run.map(e => e.done));
  check('прогресс: последнее событие — end', e1[e1.length - 1].state === 'end');
  check('нет остатков .part', fs.readdirSync(mdir).every(n => !n.endsWith('.part')), fs.readdirSync(mdir));

  // ===== галочки зависимостей (skip) =====
  check('план содержит граф зависимостей: ROOT → LIB, NEW', JSON.stringify(plan1.edges.ROOT) === '["LIB","NEW"]', plan1.edges);
  fs.rmSync(path.join(mdir, 'root-1.0.jar')); fs.rmSync(path.join(mdir, 'new-2.0.jar')); reqs.length = 0;
  const plan2 = await H('mr:plan', { pid: 'p1', kind: 'mods', projectId: 'ROOT', mc: '1.21', loader: 'Fabric', skip: ['NEW'] });
  check('отключена NEW: в плане корень и уже стоящая LIB, NEW в «skipped»', plan2.items.map(x => x.projectId).join() === 'ROOT,LIB' && plan2.items[1].installed === true && plan2.skipped.map(x => x.projectId).join() === 'NEW', plan2);
  await H('mr:install', { pid: 'p1', kind: 'mods', projectId: 'ROOT', mc: '1.21', loader: 'Fabric', skip: ['NEW'] });
  check('отключена NEW: качается только root.jar', reqs.filter(r => r.url.includes('cdn.modrinth.com')).map(r => path.basename(r.url)).join() === 'root.jar');
  fs.rmSync(path.join(mdir, 'root-1.0.jar')); reqs.length = 0;
  const plan3 = await H('mr:plan', { pid: 'p1', kind: 'mods', projectId: 'ROOT', mc: '1.21', loader: 'Fabric', skip: 'NEW' });
  check('некорректный skip (не массив) игнорируется', plan3.items.length === 3 && plan3.skipped.length === 0, plan3);
  setCfg({ deps: false });
  const plan4 = await H('mr:plan', { pid: 'p1', kind: 'mods', projectId: 'ROOT', mc: '1.21', loader: 'Fabric' });
  check('старая настройка deps в launcher.json больше ни на что не влияет', plan4.items.length === 3);
  setCfg({});
  // цепочка ROOT2 → A → B
  const pc = await H('mr:plan', { pid: 'p1', kind: 'mods', projectId: 'ROOT2', mc: '1.21', loader: 'Fabric' });
  check('цепочка: в плане ROOT2, A, B и граф ROOT2→A→B', pc.items.map(x => x.projectId).join() === 'ROOT2,A,B' && JSON.stringify(pc.edges) === '{"ROOT2":["A"],"A":["B"],"B":[]}', pc);
  reqs.length = 0; await H('mr:install', { pid: 'p1', kind: 'mods', projectId: 'ROOT2', mc: '1.21', loader: 'Fabric', skip: ['A'] });
  check('отключена A: скачан только root2, а зависимость A (B) не запрашивалась и не скачана', reqs.filter(r => r.url.includes('cdn.modrinth.com')).map(r => path.basename(r.url)).join() === 'root2.jar' && !reqs.some(r => r.url.includes('/project/B/version')), reqs.map(r => r.url));
  for (const n of ['root2-1.jar']) fs.rmSync(path.join(mdir, n), { force: true }); reqs.length = 0;
  await H('mr:install', { pid: 'p1', kind: 'mods', projectId: 'ROOT2', mc: '1.21', loader: 'Fabric', skip: ['B'] });
  check('отключена только B: скачаны root2 и A', reqs.filter(r => r.url.includes('cdn.modrinth.com')).map(r => path.basename(r.url)).sort().join() === 'a.jar,root2.jar');
  for (const n of ['root2-1.jar', 'a-1.jar']) fs.rmSync(path.join(mdir, n), { force: true });

  // ===== нет сети при проверке установленных =====
  fs.writeFileSync(path.join(mdir, 'zzz.jar'), 'ZZZ'); // другая сигнатура папки — кэш «установленных» не сработает
  knownHashes = 'fail';
  const plan5 = await H('mr:plan', { pid: 'p1', kind: 'mods', projectId: 'ROOT', mc: '1.21', loader: 'Fabric' });
  check('Modrinth недоступен при поиске установленных: зависимости не теряются (LIB берётся к скачиванию)', plan5.items.map(x => x.projectId).join() === 'ROOT,LIB,NEW' && !plan5.items.find(x => x.projectId === 'LIB').installed, plan5.items);
  knownHashes = { [sha1('lib-content')]: 'LIB' }; fs.rmSync(path.join(mdir, 'zzz.jar'));

  // ===== #33 статусы по хешу =====
  for (const n of fs.readdirSync(mdir)) fs.rmSync(path.join(mdir, n));
  const mk = (n, c) => { fs.writeFileSync(path.join(mdir, n), c); return sha1(c); };
  const hA = mk('a.jar', 'A'), hB = mk('b.jar', 'B'), hC = mk('c.jar', 'C'), hD = mk('d.jar.disabled', 'D');
  knownHashes = { [hA]: 'PA', [hB]: 'PB', [hD]: 'PD' };
  updates = { [hA]: { files: [{ primary: true, filename: 'a.jar', url: 'u', size: 1, hashes: { sha1: hA } }] },
              [hB]: { files: [{ primary: true, filename: 'b2.jar', url: 'https://cdn.modrinth.com/upd.jar', size: 150, hashes: { sha1: 'new' } }] } };
  updateMode = 'ok';
  const id1 = Object.fromEntries((await H('mr:identify', 'p1', 'mods', '1.21', 'Fabric')).map(x => [x.name, x]));
  check('#33 a.jar — «latest» (актуален)', id1['a.jar'].status === 'latest' && id1['a.jar'].update === null, id1['a.jar']);
  check('#33 b.jar — «update» с размером и новым именем', id1['b.jar'].status === 'update' && id1['b.jar'].update.newName === 'b2.jar' && id1['b.jar'].update.size === 150, id1['b.jar']);
  check('#33 c.jar (нет на Modrinth) — «unknown», а не «актуален»', id1['c.jar'].status === 'unknown' && !id1['c.jar'].project, id1['c.jar']);
  check('#33 d.jar.disabled: известен, но нет версии под игру — «nover»', id1['d.jar.disabled'].status === 'nover', id1['d.jar.disabled']);
  updateMode = 'fail'; H('mr:apply', 'p1', []); // сбросить кэш
  fs.writeFileSync(path.join(mdir, 'e.jar'), 'E'); // новая сигнатура — кэш не сработает
  const id2 = Object.fromEntries((await H('mr:identify', 'p1', 'mods', '1.21', 'Fabric')).map(x => [x.name, x]));
  check('#33 сбой проверки обновлений: известные файлы — «error», а не «актуален»', id2['a.jar'].status === 'error' && id2['b.jar'].status === 'error', [id2['a.jar'].status, id2['b.jar'].status]);
  check('#33 сбой не меняет «unknown»', id2['c.jar'].status === 'unknown' && id2['e.jar'].status === 'unknown');
  updateMode = 'ok';
  const id3 = Object.fromEntries((await H('mr:identify', 'p1', 'mods', '1.21', 'Fabric')).map(x => [x.name, x]));
  check('#33 после сбоя результат не «залип» в кэше', id3['a.jar'].status === 'latest' && id3['b.jar'].status === 'update', [id3['a.jar'].status, id3['b.jar'].status]);
  const rdir = T.kdir('p1', 'resourcepacks'); fs.mkdirSync(rdir, { recursive: true }); const hR = (fs.writeFileSync(path.join(rdir, 'r.zip'), 'R'), sha1('R')); knownHashes[hR] = 'PR';
  const idr = await H('mr:identify', 'p1', 'resourcepacks', '1.21', 'Fabric');
  check('ресурспак: статус «known» (обновления не проверяются, «актуален» не заявляется)', idr[0].status === 'known' && idr[0].update === null, idr[0]);

  // ===== обновление с прогрессом =====
  sent.length = 0; reqs.length = 0;
  const upd = id3['b.jar'].update;
  const n = await H('mr:apply', 'p1', [{ name: 'b.jar', newName: upd.newName, url: upd.url, size: upd.size }, { name: 'c.jar', newName: 'evil.jar', url: 'https://evil.example/x.jar', size: 5 }]);
  const eu = evs('update');
  check('mr:apply: чужой хост пропущен, обновлён 1 файл', n === 1 && !reqs.some(r => r.url.includes('evil.example')), n);
  check('mr:apply: старый файл заменён новым', !fs.existsSync(path.join(mdir, 'b.jar')) && fs.existsSync(path.join(mdir, 'b2.jar')));
  check('mr:apply: прогресс в байтах до 150 и завершение', eu.some(e => e.unit === 'bytes' && e.total === 150) && Math.max(...eu.filter(e => e.state === 'run').map(e => e.done)) === 150 && eu[eu.length - 1].state === 'end', eu);


  // ===== модпак: скачивание + установка файлов с прогрессом =====
  const modBody = Buffer.alloc(150, 7), idx = { formatVersion: 1, game: 'minecraft', name: 'Test Pack', dependencies: { minecraft: '1.21', 'fabric-loader': '0.16.0' },
    files: [{ path: 'mods/x.jar', hashes: { sha1: sha1(modBody) }, downloads: ['https://cdn.modrinth.com/upd.jar'], fileSize: 150 }] };
  EXTRA['pack.mrpack'] = T.zipWrite([{ name: 'modrinth.index.json', data: Buffer.from(JSON.stringify(idx)) }, { name: 'overrides/config/a.txt', data: Buffer.from('hello') }]);
  sent.length = 0; reqs.length = 0;
  const mp = await H('mr:modpack', { projectId: 'MP', pid: 'pm1' });
  const em = evs('modpack'), kinds = [...new Set(em.filter(e => e.state === 'run').map(e => e.label + '/' + e.unit))];
  check('модпак: сборка создана (имя, версия, загрузчик)', mp.n === 'Test Pack' && mp.v === '1.21' && mp.l === 'Fabric', mp);
  check('модпак: файл мода скачан, override распакован', fs.existsSync(path.join(T.kdir('pm1', 'mods'), 'x.jar')) && fs.existsSync(path.join(tmp, '.nexora', 'instances', 'pm1', 'config', 'a.txt')));
  check('модпак: этап 1 — скачивание .mrpack в байтах, этап 2 — файлы по счёту', kinds.includes('Скачивание сборки/bytes') && kinds.includes('Установка файлов/items'), kinds);
  const dl = em.filter(e => e.label === 'Скачивание сборки'); check('модпак: скачивание доходит до 100%', dl.length && dl[dl.length - 1].done === dl[dl.length - 1].total && dl[dl.length - 1].total === EXTRA['pack.mrpack'].length, dl.slice(-1));
  check('модпак: полоса закрывается событием end', em[em.length - 1].state === 'end');
  check('модпак: старый канал impprog для строки статуса тоже работает', sent.some(([c]) => c === 'impprog'));

  // ===== аккаунты (IPC) =====
  let L = await H('acc:list');
  check('аккаунты: при первом запуске создан автономный Steve и выбран', L.list.length === 1 && L.list[0].type === 'offline' && L.list[0].name === 'Steve' && L.active === L.list[0].id, L);
  L = await H('acc:addOffline', 'Alex_1');
  check('аккаунты: добавлен автономный Alex_1', L.list.map(a => a.name).join() === 'Steve,Alex_1' && L.list.every(a => a.state === 'ready' && a.skin === null));
  let bad = null; try { await H('acc:addOffline', 'x'); } catch (e) { bad = e.message; }
  check('аккаунты: слишком короткий ник отклонён', /3–16/.test(bad || ''), bad);
  const alexId = L.list[1].id; const r = await H('acc:select', alexId);
  check('аккаунты: выбор по id, view для автономного = null', r.list.active === alexId && r.view === null, r);
  L = await H('acc:move', alexId, -1); check('аккаунты: перемещение выше', L.list.map(a => a.name).join() === 'Alex_1,Steve');
  const raw = JSON.parse(fs.readFileSync(path.join(tmp, '.nexora', 'accounts.json'), 'utf8')); check('аккаунты сохранены в accounts.json (v1, активный Alex_1)', raw.v === 1 && raw.active === alexId && raw.list.length === 2, raw);
  const rm = await H('acc:remove', alexId); check('аккаунты: удаление активного выбирает соседа', rm.list.list.length === 1 && rm.list.active === rm.list.list[0].id);
  await H('acc:select', null); let none = null;
  try { await handlers['launch'](null, { pid: 'p1', id: '1.21', ram: 2048 }); } catch (e) { none = e.message; }
  check('запуск без аккаунта по умолчанию: понятная ошибка сразу, без загрузок', none === 'Выберите аккаунт по умолчанию' && !reqs.some(r => r.url.includes('piston-meta')), none);
  check('после ошибки сборка не «залипла» в списке запущенных', !T.running.has('p1'));
  const ts0 = (await H('dl:state')).tasks.filter(t => t.title === 'Minecraft 1.21'); check('неудачный запуск виден в окне загрузок с причиной', ts0.length === 1 && ts0[0].state === 'error' && ts0[0].error === 'Выберите аккаунт по умолчанию' && !ts0[0].retryable, ts0);
  await H('acc:select', rm.list.list[0].id);

  // ===== трей =====
  setCfg({ trayOnLaunch: false }); T.gameStarted();
  check('трей: настройка выключена → окно не прячется', win.hides === 0 && trays.length === 0);
  setCfg({ trayOnLaunch: true }); T.running.set('p1', {}); T.gameStarted(); T.gameStarted();
  check('трей: игра запущена → окно спрятано, значок создан один раз, из панели задач убрано', win.hidden && win.hides === 1 && trays.length === 1 && win.skip === true && T.hidden());
  check('трей: меню «Открыть лаунчер» / «Выход» (по-русски)', trays[0].menu.filter(x => x.label).map(x => x.label).join() === 'Открыть лаунчер,Выход');
  T.gameStopped();
  check('трей: пока идёт другая игра, окно не возвращается', win.hidden);
  T.running.clear(); T.gameStopped();
  check('трей: игра закрыта → окно показано, значок убран, в панели задач вернулось', !win.hidden && win.skip === false && trays[0].destroyed && !T.hidden() && T.tray() === null);
  setCfg({ trayOnLaunch: true, trayRestore: false }); T.running.set('p1', {}); T.gameStarted(); T.running.clear(); T.gameStopped();
  check('трей: «не показывать после закрытия» → остаётся в трее', win.hidden && T.hidden() && trays.length === 2 && !trays[1].destroyed);
  trays[1].handlers.click();
  check('трей: клик по значку открывает окно и убирает значок', !win.hidden && trays[1].destroyed && !T.hidden());

  // ===== загрузки: пауза, лимит, повтор, список задач =====
  H('dl:clear'); fs.rmSync(path.join(T.kdir('p1', 'mods'), 'root2-1.jar'), { force: true }); fs.rmSync(path.join(T.kdir('p1', 'mods'), 'a-1.jar'), { force: true });
  const mdir2 = T.kdir('p1', 'mods'); reqs.length = 0; sent.length = 0;
  await H('dl:pause'); let doneP = false;
  const instP = H('mr:install', { pid: 'p1', kind: 'mods', projectId: 'ROOT2', mc: '1.21', loader: 'Fabric', skip: ['A'] }).then(() => { doneP = true; });
  await new Promise(r => setTimeout(r, 250));
  check('пауза: установка стоит, на CDN запросов нет, файла нет', !doneP && !reqs.some(r => r.url.includes('cdn.modrinth.com')) && !fs.existsSync(path.join(mdir2, 'root2-1.jar')), reqs.map(r => r.url));
  const st1 = await H('dl:state'); check('пауза: состояние paused=true, задача активна', st1.paused === true && st1.tasks.some(t => t.state === 'active'), st1);
  await H('dl:resume'); await instP;
  check('возобновление: установка завершилась', doneP && fs.existsSync(path.join(mdir2, 'root2-1.jar')));
  const st2 = await H('dl:state'); const tk = st2.tasks.find(t => t.title === 'Установка: root2-1.jar');
  check('в списке задач «Установка: root2-1.jar» завершена', tk && tk.state === 'done' && tk.total === 40 && tk.done === 40, tk);
  check('окну уходят события dlq', sent.some(([c]) => c === 'dlq'));
  // лимит скорости: 300 Б двумя кусками при ~1 КБ/с
  fs.rmSync(path.join(mdir2, 'root2-1.jar'), { force: true }); fs.rmSync(path.join(mdir2, 'root-1.0.jar'), { force: true });
  await H('dl:limit', 0.001); check('лимит применён (≈1048 Б/с)', (await H('dl:state')).limit === Math.round(0.001 * 1048576));
  const tL = Date.now(); await H('mr:install', { pid: 'p1', kind: 'mods', projectId: 'ROOT', mc: '1.21', loader: 'Fabric', skip: ['LIB', 'NEW'] }); const dtL = Date.now() - tL;
  check('лимит замедляет скачивание 300 Б (не быстрее ~140 мс)', dtL >= 120, dtL);
  await H('dl:limit', 0); check('лимит 0 — без ограничения', (await H('dl:state')).limit === 0);
  // повтор при ошибке
  for (const n of ['root-1.0.jar', 'root2-1.jar']) fs.rmSync(path.join(mdir2, n), { force: true });
  failCdn = true; let errI = null; try { await H('mr:install', { pid: 'p1', kind: 'mods', projectId: 'ROOT2', mc: '1.21', loader: 'Fabric', skip: ['A'] }); } catch (e) { errI = e.message; }
  const failedT = (await H('dl:state')).tasks.find(t => t.state === 'error' && t.title === 'Установка: root2-1.jar');
  check('сбой CDN: после 3 попыток ошибка, задача помечена «error» и доступна для повтора', /503/.test(errI || '') && failedT && failedT.retryable && failedT.tries === 2, { errI, failedT });
  failCdn = false; check('повтор из окна запускает операцию заново', (await H('dl:retry', failedT.id)) === true);
  await new Promise(r => setTimeout(r, 500));
  check('после повтора файл на месте, упавшая задача заменена новой завершённой', fs.existsSync(path.join(mdir2, 'root2-1.jar')) && !(await H('dl:state')).tasks.some(t => t.id === failedT.id) && (await H('dl:state')).tasks.some(t => t.title === 'Установка: root2-1.jar' && t.state === 'done'));
  check('«Повторить» для несуществующей/активной задачи — false', (await H('dl:retry', 99999)) === false);
  H('dl:clear'); check('очистка убирает завершённые', (await H('dl:state')).tasks.length === 0);

  // ===== помощник по Java =====
  const isWin = process.platform === 'win32';
  mojangDown = false; const a1 = await H('java:assist', '1.21.4');
  check('помощник: для 1.21.4 нужна Java 21 (версию игры определили по оценке, сеть Mojang недоступна)', a1.need === 21 && a1.source === 'estimate', { need: a1.need, source: a1.source });
  check('помощник: предложен рантайм Mojang 21.0.7 (delta)', a1.supported && a1.runtime && a1.runtime.major === 21 && a1.runtime.component === 'java-runtime-delta' && a1.runtime.name === '21.0.7', a1.runtime);
  check('помощник: для 1.16.5 — Java 8, для 1.20.1 — 17, для 26.1 — 25', (await H('java:assist', '1.16.5')).need === 8 && (await H('java:assist', '1.20.1')).need === 17 && (await H('java:assist', '26.1')).need === 25);
  check('помощник: мусорный id версии не ломает', (await H('java:assist', '../../etc')).need === 17);
  check('помощник: у найденных Java есть оценка fit', a1.found.every(j => ['exact', 'newer', 'older'].includes(j.fit) && j.major > 0));
  T.dropRt(); mojangDown = true; const a2 = await H('java:assist', '1.21.4');
  check('помощник: Mojang недоступен → offline=true, рантайма нет, но список и версия есть', a2.offline === true && a2.runtime === null && a2.need === 21, { offline: a2.offline, runtime: a2.runtime }); mojangDown = false; T.dropRt();
  if (!isWin) {
    sent.length = 0; reqs.length = 0;
    const dj = await H('java:download', '1.21.4'); const jdir = path.join(tmp, '.nexora', 'java', 'mojang-java-runtime-delta');
    check('скачивание Java: установлена в ROOT/java/mojang-…, версия 21, исполняемая', dj.major === 21 && dj.path.startsWith(jdir) && fs.existsSync(path.join(jdir, 'bin', 'java')) && (fs.statSync(path.join(jdir, 'bin', 'java')).mode & 0o100) !== 0, dj);
    check('скачивание Java: временной папки нет', !fs.existsSync(path.join(tmp, '.nexora', 'java-tmp', 'mojang-java-runtime-delta')));
    check('скачивание Java: прогресс в байтах и задача «Java 21 (Mojang)» завершена', evs('java').some(e => e.unit === 'bytes' && e.total === JAVA_SH.length + MODS.length) && (await H('dl:state')).tasks.some(t => t.title === 'Java 21 (Mojang)' && t.state === 'done'));
    const lst = await H('java:list'); check('новая Java появилась в общем списке', lst.some(j => j.path === dj.path && j.major === 21));
    const a3 = await H('java:assist', '1.21.4'); check('после установки помощник рекомендует её (fit=exact)', a3.recommended === dj.path && a3.found.find(j => j.path === dj.path).fit === 'exact', { rec: a3.recommended });
    reqs.length = 0; const dj2 = await H('java:download', '1.21.4'); check('повторное скачивание не обращается к сети', dj2.path === dj.path && !reqs.some(r => r.url.includes('piston-data')));
  }

  // ===== статистика запущенных игр =====
  const mem = await T.procMem(process.pid);
  check('процесс: память читается (' + process.platform + ')', mem > 1e6 || (isWin && mem >= 0) , mem);
  const child = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(()=>{},4000)']);
  await new Promise(r => setTimeout(r, 400)); // дать процессу запуститься
  T.running.set('pS', child); T.started.set('pS', Date.now() - 65000); sent.length = 0; await T.sendStats();
  const gs = sent.filter(([c]) => c === 'gstats').pop(); const g1 = gs && gs[1].pS;
  check('gstats: у запущенной сборки есть память и время старта', g1 && g1.mem > 1e6 && g1.since > 0, gs);
  T.running.set('pNull', null); sent.length = 0; await T.sendStats();
  check('gstats: сборка, которая ещё стартует (процесса нет), пропускается', !sent.filter(([c]) => c === 'gstats').pop()[1].pNull);
  child.kill(); T.running.delete('pS'); T.running.delete('pNull'); T.started.delete('pS');
  console.log('\nИТОГ: ' + pass + ' прошло, ' + fail + ' не прошло');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('СБОЙ СТЕНДА', e); fs.rmSync(path.join(PROJ, '.main.test.js'), { force: true }); process.exit(2); });
