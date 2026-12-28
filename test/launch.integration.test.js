'use strict';
// Запуск игры целиком: версии разных типов (с подставным Mojang и «Java» из shell-скрипта), процесс игры, трей, масштаб.
// На Windows пропускается (поддельная Java — shell-скрипт).
if (process.platform === 'win32') { console.log('пропуск: тест использует shell-скрипт вместо Java'); process.exit(0); }
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), Module = require('module'), realCp = require('child_process');
const PROJ = path.join(__dirname, '..');
let pass = 0, fail = 0;
const check = (name, cond, extra) => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' — ' + JSON.stringify(extra) : '')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- подставной electron ----------
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-launch-')), ROOT = path.join(tmp, '.nexora');
const sent = [], handlers = {}, appOn = {}, trays = [], notes = [], spawns = [], reqs = [];
let quits = 0, nextReady = null;
const makeWin = () => ({ hidden: false, skip: null, zoom: [], hs: {}, ons: {},
  webContents: { send: (ch, o) => sent.push([ch, o]), setWindowOpenHandler() {}, on(ev, f) { this.owner.hs[ev] = f; }, getURL: () => 'file:///x', setZoomFactor(f) { this.owner.zoom.push(f); }, setVisualZoomLevelLimits() {}, owner: null },
  hide() { this.hidden = true; }, show() { this.hidden = false; }, focus() {}, isDestroyed: () => false, isMinimized: () => false, restore() {}, setSkipTaskbar(v) { this.skip = v; }, loadFile() {}, once() {}, on(ev, f) { this.ons[ev] = f; } });
let win = null; const newWin = () => { win = makeWin(); win.webContents.owner = win; return win; };
class BrowserWindow { constructor() { return newWin(); } }
class Tray { constructor() { this.destroyed = false; this.h = {}; trays.push(this); } setToolTip() {} on(e, f) { this.h[e] = f; } setContextMenu(m) { this.menu = m; } destroy() { this.destroyed = true; } }
class Notification { constructor(o) { this.o = o; } show() { notes.push(this.o); } static isSupported() { return true; } }
const electron = {
  app: { getPath: () => tmp, getVersion: () => '9.9.9', whenReady: () => ({ then: f => { nextReady = f; } }), on(ev, f) { appOn[ev] = f; }, requestSingleInstanceLock: () => true, quit() { quits++; }, isPackaged: false, getAppPath: () => PROJ, getLocale: () => 'ru-RU' },
  BrowserWindow, Tray, Notification, Menu: { buildFromTemplate: t => t }, ipcMain: { handle: (ch, fn) => { handlers[ch] = fn; } },
  dialog: {}, shell: { openExternal() {} }, clipboard: {}, nativeTheme: { shouldUseDarkColors: false },
  nativeImage: { createFromPath: () => ({ resize: () => ({}) }), createFromBuffer: () => ({}) },
  safeStorage: { isEncryptionAvailable: () => true, encryptString: s => Buffer.from('ENC:' + s), decryptString: b => Buffer.from(b).toString().slice(4) },
  net: { fetch: (u, o) => mockFetch(String(u), o || {}) }, session: { defaultSession: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {} } },
};
const origLoad = Module._load;
Module._load = function (req) {
  if (req === 'electron') return electron;
  if (req === 'child_process') return { ...realCp, spawn: (cmd, args, opts) => { spawns.push({ cmd, args, opts }); return realCp.spawn(cmd, args, opts); } };
  return origLoad.apply(this, arguments);
};

// ---------- подставной Mojang ----------
const json = (o, status = 200) => ({ ok: status < 400, status, json: async () => o, text: async () => JSON.stringify(o), headers: { get: () => null } });
const bytes = buf => ({ ok: true, status: 200, headers: { get: k => k === 'content-length' ? String(buf.length) : null }, arrayBuffer: async () => buf, body: { getReader: () => { let d = false; return { read: async () => d ? { done: true } : (d = true, { done: false, value: buf }), cancel() {} }; } } });
const P1 = 'https://piston-meta.mojang.com/v1/packages/', LIB = 'https://libraries.minecraft.net/';
const zipWriteRef = { fn: null };
const nativesZip = () => zipWriteRef.fn([{ name: 'META-INF/MANIFEST.MF', data: Buffer.from('Manifest') }, { name: 'liblwjgl.so', data: Buffer.from('LWJGL-NATIVE') }, { name: 'sub/libopenal.so', data: Buffer.from('OPENAL') }, { name: 'sub/', data: Buffer.alloc(0) }]);
const lib = (name, p) => ({ name, downloads: { artifact: { path: p, url: LIB + p } } });
const natLib = { name: 'org.lwjgl.lwjgl:lwjgl-platform:2.9.4', natives: { linux: 'natives-linux', windows: 'natives-windows', osx: 'natives-osx' }, extract: { exclude: ['META-INF/'] },
  downloads: { classifiers: Object.fromEntries(['linux', 'windows', 'osx'].map(o => ['natives-' + o, { path: `org/lwjgl/lwjgl-platform/2.9.4/lwjgl-platform-2.9.4-natives-${o}.jar`, url: LIB + `org/lwjgl/lwjgl-platform/2.9.4/lwjgl-platform-2.9.4-natives-${o}.jar` }])) } };
const objs = { 'icons/icon_16x16.png': 'ab11', 'sound3/x.ogg': 'cd22' }, assetData = n => Buffer.from('ASSET:' + n), hashOf = n => crypto.createHash('sha1').update(assetData(n)).digest('hex');
const idxOf = extra => ({ objects: Object.fromEntries(Object.keys(objs).map(n => [n, { hash: hashOf(n), size: assetData(n).length }])), ...extra });
const VERS = {
  '1.21.4': { type: 'release', json: { id: '1.21.4', type: 'release', mainClass: 'net.minecraft.client.main.Main', javaVersion: { majorVersion: 21 }, assetIndex: { id: '19', url: P1 + 'idx/19.json' }, downloads: { client: { url: P1 + 'c/1.21.4.jar' } },
    libraries: [lib('com.example:modern:1', 'com/example/modern/1/modern-1.jar')], arguments: { jvm: ['-Djava.library.path=${natives_directory}', '-cp', '${classpath}'], game: ['--username', '${auth_player_name}', '--gameDir', '${game_directory}', { rules: [{ action: 'allow', features: { has_custom_resolution: true } }], value: ['--width', '${resolution_width}'] }] } }, idx: idxOf({}) },
  '1.12.2': { type: 'release', json: { id: '1.12.2', type: 'release', mainClass: 'net.minecraft.client.main.Main', assetIndex: { id: '1.12', url: P1 + 'idx/1.12.json' }, downloads: { client: { url: P1 + 'c/1.12.2.jar' } },
    minecraftArguments: '--username ${auth_player_name} --version ${version_name} --gameDir ${game_directory} --assetsDir ${assets_root} --assetIndex ${assets_index_name} --uuid ${auth_uuid} --accessToken ${auth_access_token} --userType ${user_type} --versionType ${version_type}',
    libraries: [lib('com.mojang:netty:1.6', 'com/mojang/netty/1.6/netty-1.6.jar'), natLib, { ...lib('foo:osxonly:1', 'foo/osxonly/1/osxonly-1.jar'), rules: [{ action: 'allow', os: { name: 'osx' } }] }] }, idx: idxOf({}) },
  '1.6.4': { type: 'release', json: { id: '1.6.4', type: 'release', mainClass: 'net.minecraft.client.main.Main', assetIndex: { id: 'legacy', url: P1 + 'idx/legacy.json' }, downloads: { client: { url: P1 + 'c/1.6.4.jar' } },
    minecraftArguments: '--username ${auth_player_name} --session ${auth_session} --gameDir ${game_directory} --assetsDir ${game_assets}', libraries: [natLib] }, idx: idxOf({ virtual: true }) },
  'b1.7.3': { type: 'old_beta', json: { id: 'b1.7.3', type: 'old_beta', mainClass: 'net.minecraft.client.Minecraft', assetIndex: { id: 'pre-1.6', url: P1 + 'idx/pre-1.6.json' }, downloads: { client: { url: P1 + 'c/b1.7.3.jar' } },
    minecraftArguments: '${auth_player_name} ${auth_session} --gameDir ${game_directory} --assetsDir ${game_assets}', libraries: [natLib] }, idx: idxOf({ map_to_resources: true }) },
  'a1.2.6': { type: 'old_alpha', json: { id: 'a1.2.6', type: 'old_alpha', mainClass: 'net.minecraft.client.Minecraft', assetIndex: { id: 'pre-1.6', url: P1 + 'idx/pre-1.6.json' }, downloads: { client: { url: P1 + 'c/a1.2.6.jar' } }, minecraftArguments: '${auth_player_name} ${auth_session}', libraries: [] }, idx: idxOf({ map_to_resources: true }) },
};
function mockFetch(url) {
  reqs.push(url); const u = new URL(url);
  if (url.endsWith('/version_manifest_v2.json')) return Promise.resolve(json({ versions: [...Object.entries(VERS).map(([id, v]) => ({ id, type: v.type, url: P1 + 'v/' + id + '.json', releaseTime: '2020-01-01T00:00:00+00:00' })), { id: 'junk', type: 'weird', url: 'x' }, { type: 'release' }] }));
  let m;
  if ((m = url.match(/\/v1\/packages\/v\/(.+)\.json$/))) return Promise.resolve(VERS[m[1]] ? json(VERS[m[1]].json) : json({}, 404));
  if ((m = url.match(/\/v1\/packages\/idx\/(.+)\.json$/))) { const e = Object.values(VERS).find(v => v.json.assetIndex.url === url); return Promise.resolve(e ? json(e.idx) : json({}, 404)); }
  if (url.includes('/v1/packages/c/')) return Promise.resolve(bytes(Buffer.from('JAR:' + url)));
  if (u.hostname === 'libraries.minecraft.net') return Promise.resolve(bytes(url.includes('natives-') ? nativesZip() : Buffer.from('LIB:' + u.pathname)));
  if (u.hostname === 'resources.download.minecraft.net') return Promise.resolve(bytes(assetData(Object.keys(objs).find(n => u.pathname.endsWith(hashOf(n))) || u.pathname)));
  return Promise.resolve(json({}, 404));
}
// «Java»: shell-скрипт; на запрос свойств (-XshowSettings…) отвечает версией, иначе записывает аргументы в args.txt в текущей папке и «играет» FAKE_JAVA_SLEEP секунд
const fakeJava = (dir, ver) => { const f = path.join(ROOT, 'java', dir, 'bin', 'java'); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `#!/bin/sh\ncase "$1" in -XshowSettings*|-version) echo 'openjdk version "${ver}"' >&2; echo '    os.arch = amd64' >&2; echo '    java.vendor = Fake' >&2; exit 0;; esac\nprintf '%s\\n' "$@" > args.txt\necho started\nsleep "\${FAKE_JAVA_SLEEP:-0.3}"\n`, { mode: 0o755 }); return f; };

(async () => {
  const mainSrc = fs.readFileSync(path.join(PROJ, 'main.js'), 'utf8') + '\nmodule.exports.__t = { running, started, saveRunning, adoptRunning, zipWrite, procMem, hidden: () => hiddenToTray, reason: () => trayReason, tray: () => tray, gameStopped, inst };\n';
  const f = path.join(PROJ, '.main.launch.js'); fs.writeFileSync(f, mainSrc);
  const loadMain = () => { delete require.cache[f]; nextReady = null; for (const k of Object.keys(appOn)) delete appOn[k]; return require(f).__t; };
  let T = loadMain();
  zipWriteRef.fn = T.zipWrite; fakeJava('fake8', '1.8.0_462'); fakeJava('fake21', '21.0.2');
  await nextReady();
  const H = (ch, ...a) => handlers[ch](null, ...a);
  const cfgPath = path.join(ROOT, 'launcher.json'), setCfg = c => { fs.mkdirSync(ROOT, { recursive: true }); fs.writeFileSync(cfgPath, JSON.stringify(c)); };
  const waitFile = async (p, ms = 4000) => { const t = Date.now(); while (!fs.existsSync(p) && Date.now() - t < ms) await sleep(30); return fs.existsSync(p); };
  const argsOf = async pid => { const p = path.join(T.inst(pid), 'args.txt'); if (!(await waitFile(p))) throw new Error('Игра не записала аргументы. spawn: ' + JSON.stringify(spawns.slice(-1)).slice(0, 400) + ' лог: ' + JSON.stringify(sent.filter(([c]) => c === 'log').slice(-4))); await sleep(50); return fs.readFileSync(p, 'utf8').split('\n').slice(0, -1); };
  const stopAll = async () => { for (const [, p] of [...T.running]) { try { p && p.kill && p.kill(); } catch {} } await sleep(500); T.running.clear(); };
  const runGame = async o => { process.env.FAKE_JAVA_SLEEP = '0.3'; await H('launch', { pid: 'pg', ram: 1024, loader: 'Vanilla', java: 'auto', ...o }); const a = await argsOf('pg'); await sleep(700); return a; };
  const rmArgs = pid => fs.rmSync(path.join(T.inst(pid), 'args.txt'), { force: true });

  // ===== список версий =====
  const vs = await H('versions');
  check('список версий: все типы, мусорные записи отброшены', vs.length === 5 && ['release', 'old_beta', 'old_alpha'].every(t => vs.some(v => v.type === t)) && vs.every(v => v.id && v.type), vs.map(v => v.id));
  const n0 = reqs.length; await H('versions'); check('список версий кэшируется (второй вызов без сети)', reqs.length === n0);

  // ===== новая версия (обычный формат) =====
  const gdir = T.inst('pg'); let a = await runGame({ id: '1.21.4', ww: 900, wh: 600 });
  check('1.21.4 (новый формат): аргументы из описания версии, без лишнего -Djava.library.path', a[0] === '-Xmx1024M' && a.filter(x => x.startsWith('-Djava.library.path')).length === 1 && a.includes('net.minecraft.client.main.Main') && a.includes('--username') && a.includes('Steve'), a);
  check('1.21.4: classpath содержит библиотеку и клиент', a[a.indexOf('-cp') + 1].includes('modern-1.jar') && a[a.indexOf('-cp') + 1].endsWith('1.21.4.jar'));
  const sp = spawns.filter(s => /fake21/.test(s.cmd)).pop();
  check('Java 21 выбрана для версии с javaVersion=21', !!sp);
  check('игра запущена отдельным процессом (detached), окно игры не скрыто', sp && sp.opts.detached === true && sp.opts.windowsHide === false && sp.opts.cwd === gdir, sp && sp.opts);

  // ===== старый релиз 1.12.2: natives, minecraftArguments =====
  rmArgs('pg'); a = await runGame({ id: '1.12.2', ww: 900, wh: 600, jvm: '-Dtest="a b"' });
  const n12 = path.join(ROOT, 'versions', '1.12.2', 'natives'), cp12 = a[a.indexOf('-cp') + 1] || '';
  check('1.12.2: Java 8 выбрана автоматически (в описании нет javaVersion)', spawns.filter(s => /fake8/.test(s.cmd) && s.args.includes('net.minecraft.client.main.Main')).length >= 1);
  check('1.12.2: добавлены -Djava.library.path=<natives> и -cp, пользовательский аргумент с пробелом цел', a.includes('-Djava.library.path=' + n12) && a.includes('-Dtest=a b') && a.includes('-cp'), a);
  check('1.12.2: natives распакованы (без META-INF и каталогов), включая вложенные папки', fs.readFileSync(path.join(n12, 'liblwjgl.so'), 'utf8') === 'LWJGL-NATIVE' && fs.existsSync(path.join(n12, 'sub', 'libopenal.so')) && !fs.existsSync(path.join(n12, 'META-INF')), fs.readdirSync(n12));
  check('1.12.2: в classpath только netty и клиент — natives-jar и библиотека для macOS не попали', cp12.includes('netty-1.6.jar') && !cp12.includes('natives') && !cp12.includes('osxonly') && cp12.endsWith('1.12.2.jar'), cp12);
  check('1.12.2: библиотека для macOS не скачивалась, native-jar для Linux скачан, остальные ОС — нет', !reqs.some(u => u.includes('osxonly')) && reqs.some(u => u.includes('natives-linux')) && !reqs.some(u => u.includes('natives-windows') || u.includes('natives-osx')));
  const i = a.indexOf('net.minecraft.client.main.Main');
  check('1.12.2: аргументы игры из minecraftArguments подставлены (имя, uuid, токен 0, тип legacy, каталоги)', a[i + 1] === '--username' && a[i + 2] === 'Steve' && a[a.indexOf('--accessToken') + 1] === '0' && a[a.indexOf('--userType') + 1] === 'legacy' && a[a.indexOf('--gameDir') + 1] === gdir && a[a.indexOf('--assetIndex') + 1] === '1.12' && a[a.indexOf('--versionType') + 1] === 'release' && /^[0-9a-f-]{36}$/.test(a[a.indexOf('--uuid') + 1]), a.slice(i));
  check('1.12.2: размер окна передан (версия новее 1.8)', a.slice(-4).join(' ') === '--width 900 --height 600', a.slice(-4));

  // ===== 1.6.4: «виртуальные» ассеты =====
  rmArgs('pg'); a = await runGame({ id: '1.6.4' });
  const virt = path.join(ROOT, 'assets', 'virtual', 'legacy');
  check('1.6.4: ассеты разложены по обычным именам в assets/virtual/legacy, и --assetsDir ведёт туда', fs.existsSync(path.join(virt, 'icons', 'icon_16x16.png')) && fs.existsSync(path.join(virt, 'sound3', 'x.ogg')) && a[a.indexOf('--assetsDir') + 1] === virt && a[a.indexOf('--session') + 1].startsWith('token:0:'), a.slice(-8));
  check('1.6.4: --width для версии старше 1.8 не передаётся', !a.includes('--width'));

  // ===== бета: ресурсы в папку игры, без параметров окна =====
  rmArgs('pg'); a = await runGame({ id: 'b1.7.3', ww: 900, wh: 600, fullscreen: true });
  const res = path.join(gdir, 'resources'), bi = a.indexOf('net.minecraft.client.Minecraft');
  check('бета b1.7.3: ресурсы скопированы в resources сборки по обычным именам', fs.readFileSync(path.join(res, 'icons', 'icon_16x16.png'), 'utf8').startsWith('ASSET:') && fs.existsSync(path.join(res, 'sound3', 'x.ogg')));
  check('бета: аргументы — имя, session=token:0:<uuid без дефисов>, gameDir, assetsDir=resources', a[bi + 1] === 'Steve' && /^token:0:[0-9a-f]{32}$/.test(a[bi + 2]) && a[bi + 4] === gdir && a[bi + 6] === res, a.slice(bi));
  check('бета: параметры окна и полный экран не передаются (их там нет)', !a.includes('--width') && !a.includes('--fullscreen'));
  check('для беты нужна Java 8: помощник по Java это знает', (await H('java:assist', 'b1.7.3')).need === 8);

  // ===== альфа + загрузчик =====
  let err = null; await H('launch', { pid: 'pg2', id: 'a1.2.6', ram: 1024, loader: 'Fabric', java: 'auto' }).catch(e => { err = e.message; });
  check('альфа/бета с загрузчиком: понятная ошибка, запись о запуске снята', /не поддерживают альфа/.test(err || '') && !T.running.has('pg2'), err);
  rmArgs('pg'); a = await runGame({ id: 'a1.2.6' });
  check('альфа a1.2.6 без загрузчика запускается', a.includes('net.minecraft.client.Minecraft'));

  // ===== игра переживает лаунчер: running.json и подхват =====
  rmArgs('pg'); process.env.FAKE_JAVA_SLEEP = '6'; await H('launch', { pid: 'pg', id: '1.12.2', ram: 1024, loader: 'Vanilla', java: 'auto' }); await argsOf('pg');
  const live = T.running.get('pg'); const saved = JSON.parse(fs.readFileSync(path.join(ROOT, 'running.json'), 'utf8'));
  check('запущенная игра записана в running.json (id, pid, время старта)', saved.length === 1 && saved[0].id === 'pg' && saved[0].pid === live.pid && saved[0].since > 0, saved);
  const gamePid = live.pid;
  for (const k of Object.keys(handlers)) delete handlers[k]; const T2 = loadMain(); await nextReady(); sent.length = 0; // «перезапуск лаунчера»: новый экземпляр модуля, игра жива
  await sleep(300);
  const h2 = T2.running.get('pg');
  check('после перезапуска лаунчера игра подхвачена: запись есть, процесс тот же', h2 && h2.adopted === true && h2.pid === gamePid && T2.started.get('pg') === saved[0].since, h2 && h2.pid);
  win.hs['did-finish-load'](); check('окно получает список запущенных сборок после загрузки', sent.some(([c, v]) => c === 'running' && v.includes('pg')));
  const H2 = (ch, ...a) => handlers[ch](null, ...a); let e2 = null; await H2('launch', { pid: 'pg', id: '1.12.2', ram: 1024, loader: 'Vanilla', java: 'auto' }).catch(e => { e2 = e.message; });
  check('вторую копию той же сборки запустить нельзя («уже запущена»)', e2 === 'Эта сборка уже запущена', e2);
  sent.length = 0; await H2('game:stop', 'pg'); await sleep(2600);
  check('«Стоп» завершает подхваченную игру; лаунчер замечает это и снимает запись', !T2.running.has('pg') && sent.some(([c, v]) => c === 'running' && v.length === 0) && JSON.parse(fs.readFileSync(path.join(ROOT, 'running.json'), 'utf8')).length === 0);
  fs.writeFileSync(path.join(ROOT, 'running.json'), JSON.stringify([{ id: 'ghost', pid: 999999, since: 1 }, { id: 'me', pid: process.pid, since: 1 }, { id: 5, pid: 'x' }, null]));
  check('в running.json мёртвые, чужие (не Java) и повреждённые записи не подхватываются', (await T2.adoptRunning()) === 0 && !T2.running.has('ghost') && !T2.running.has('me') && JSON.parse(fs.readFileSync(path.join(ROOT, 'running.json'), 'utf8')).length === 0);
  T = T2; await stopAll();

  // ===== закрытие окна во время игры =====
  setCfg({}); const ev = () => ({ prevented: false, preventDefault() { this.prevented = true; } });
  const closeEv = ev(); win.ons.close(closeEv);
  check('окно закрыто, игры нет: лаунчер закрывается как обычно (событие не отменяется)', closeEv.prevented === false && !T.hidden());
  T.running.set('pk', { pid: process.pid, kill() {} }); T.started.set('pk', Date.now());
  const c2 = ev(); win.ons.close(c2);
  check('окно закрыто во время игры: лаунчер не закрывается, а уходит в трей', c2.prevented === true && win.hidden && T.hidden() && T.reason() === 'close' && trays.length >= 1 && win.skip === true);
  check('показано уведомление «лаунчер свёрнут в трей, игра продолжает работать»', notes.length === 1 && /свёрнут в трей/.test(notes[0].body), notes);
  const lastTray = trays[trays.length - 1];
  check('в меню трея: «Открыть лаунчер» и «Выход (игра продолжит работать)»', lastTray.menu.filter(x => x.label).map(x => x.label).join('|') === 'Открыть лаунчер|Выход (игра продолжит работать)', lastTray.menu.map(x => x.label));
  win.ons.close(ev()); check('повторные закрытия не плодят уведомления', notes.length === 1);
  T.running.delete('pk'); T.gameStopped(); await sleep(1800);
  check('игра завершилась, лаунчер был закрыт пользователем: лаунчер выходит сам (после паузы для сохранения времени игры)', quits === 1, quits);
  quits = 0; setCfg({ trayQuit: false }); T.running.set('pk', { pid: process.pid, kill() {} }); win.hidden = false; lastTray.h.click && lastTray.h.click();
  win.ons.close(ev()); T.running.delete('pk'); T.gameStopped(); await sleep(1800);
  check('при trayQuit=false лаунчер остаётся в трее после выхода из игры', quits === 0 && T.hidden());
  const tr2 = trays[trays.length - 1]; tr2.h.click(); check('клик по значку открывает окно и убирает значок', !win.hidden && tr2.destroyed && !T.hidden() && T.reason() === null);
  T.running.set('pk', { pid: process.pid, kill() {} }); appOn['before-quit'](); const c5 = ev(); win.ons.close(c5);
  check('выход (before-quit) при запущенной игре не блокируется закрытием окна', c5.prevented === false); T.running.clear();

  // ===== масштаб =====
  win.zoom.length = 0; setCfg({ uiScale: 125 }); win.hs['did-finish-load']();
  check('при загрузке окна применяется сохранённый масштаб (125% → 1.25)', win.zoom.pop() === 1.25);
  setCfg({ uiScale: 5000 }); win.hs['did-finish-load'](); check('некорректный масштаб из конфига → 100%', win.zoom.pop() === 1);
  const zs = []; for (const v of [130, 10, 500, 'abc', 0]) zs.push(await H('ui:zoom', v));
  check('ui:zoom ограничивает масштаб 50–200%, мусор → 100%', JSON.stringify(zs) === '[1.3,0.5,2,1,1]', zs);
  check('применённый масштаб передан окну', win.zoom.slice(-5).join() === '1.3,0.5,2,1,1', win.zoom);

  fs.rmSync(f, { force: true });
  console.log('\nИТОГ: ' + pass + ' прошло, ' + fail + ' не прошло');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('СБОЙ СТЕНДА', e); fs.rmSync(path.join(PROJ, '.main.launch.js'), { force: true }); process.exit(2); });
