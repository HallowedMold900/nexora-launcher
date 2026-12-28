'use strict';
// Проверки исправленных багов запуска и лаунчера: main.js с подставным electron, сетью и «Java». Сети не требует.
if (process.platform === 'win32') { console.log('пропуск: тест использует shell-скрипт вместо Java'); process.exit(0); }
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), Module = require('module');
const PROJ = path.join(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-fix-')), ROOT = path.join(tmp, '.nexora');
const sha1 = b => crypto.createHash('sha1').update(b).digest('hex'), sleep = ms => new Promise(r => setTimeout(r, ms));

const sent = [], handlers = {};
let ready, openPaths = [];
const win = { webContents: { send: (c, o) => sent.push([c, o]), setWindowOpenHandler() {}, on() {}, getURL: () => 'file:///x', setZoomFactor() {} }, hide() {}, show() {}, focus() {}, isDestroyed: () => false, isMinimized: () => false, restore() {}, setSkipTaskbar() {}, loadFile() {}, once() {}, on() {} };
let net = async () => { throw new Error('net not set'); };
const electron = {
  app: { getPath: () => tmp, getVersion: () => '9.9.9', whenReady: () => ({ then: f => { ready = f; } }), on() {}, requestSingleInstanceLock: () => true, quit() {}, isPackaged: false, getAppPath: () => PROJ, getLocale: () => 'ru-RU' },
  BrowserWindow: class { constructor() { return win; } }, Tray: class {}, Menu: { buildFromTemplate: t => t }, ipcMain: { handle: (c, f) => { handlers[c] = f; } },
  dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: openPaths }) }, shell: { openExternal() {} }, clipboard: {}, nativeTheme: { shouldUseDarkColors: false },
  nativeImage: { createFromPath: () => ({ resize: () => ({}) }), createFromBuffer: () => ({ isEmpty: () => true }) },
  safeStorage: { isEncryptionAvailable: () => true, encryptString: s => Buffer.from(s), decryptString: b => Buffer.from(b).toString() },
  net: { fetch: (u, o) => net(String(u), o || {}) }, session: { defaultSession: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {} } },
};
const load = Module._load; Module._load = function (r) { return r === 'electron' ? electron : load.apply(this, arguments); };
const f = path.join(PROJ, '.main.fix.js');
const names = ['merge', 'allowed', 'pickJava', 'zipWrite', 'inst', 'running', 'NET', 'hashStore'];
fs.writeFileSync(f, fs.readFileSync(path.join(PROJ, 'main.js'), 'utf8') + '\nmodule.exports.__t = {' + names.map(n => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`).join(',') + '};\n');
const T = require(f).__t;
test.after(() => { fs.rmSync(f, { force: true }); T.hashStore.close(); });

/* ---------- подставная сеть ---------- */
const json = (o, status = 200) => ({ ok: status < 400, status, json: async () => o, text: async () => typeof o === 'string' ? o : JSON.stringify(o), headers: { get: () => null } });
const bytes = b => ({ ok: true, status: 200, headers: { get: () => String(b.length) }, arrayBuffer: async () => b, body: { getReader: () => { let d = false; return { read: async () => d ? { done: true } : (d = true, { done: false, value: b }), cancel() {} }; } } });
const FILES = new Map(), META = new Map(), reqs = [];
const file = (url, content) => { const b = Buffer.from(content); FILES.set(url, b); return { url, sha1: sha1(b), size: b.length }; };
const online = async url => { reqs.push(url); if (META.has(url)) return json(META.get(url)); if (FILES.has(url)) return bytes(FILES.get(url)); return json({}, 404); };
const offline = async () => { throw new Error('getaddrinfo ENOTFOUND'); };

const L = 'https://libraries.minecraft.net/', P = 'https://piston-meta.mojang.com/v1/';
const libOf = (name, p, rules) => ({ name, downloads: { artifact: { path: p, ...file(L + p, 'LIB ' + p) } }, ...(rules ? { rules } : {}) });
const notOsx = [{ action: 'allow' }, { action: 'disallow', os: { name: 'osx' } }], onlyOsx = [{ action: 'allow', os: { name: 'osx' } }];
const ASSET = Buffer.from('asset-content'), AH = sha1(ASSET), assetRel = AH.slice(0, 2) + '/' + AH;
FILES.set('https://resources.download.minecraft.net/' + assetRel, ASSET);
const versions = [];
function addVersion(id, extra = {}) {
  const idx = P + 'idx/' + id + '.json', url = P + 'v/' + id + '.json';
  META.set(idx, { objects: { 'a/b.ogg': { hash: AH, size: ASSET.length } } });
  const j = { id, type: 'release', mainClass: 'Main', assetIndex: { id, url: idx }, downloads: { client: file(P + 'c/' + id + '.jar', 'CLIENT ' + id) }, minecraftArguments: '--username ${auth_player_name} --accessToken ${auth_access_token}', libraries: [], ...extra };
  META.set(url, j); versions.push({ id, type: 'release', url });
  META.set('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json', { versions });
  return j;
}
const LWJGL = [libOf('org.lwjgl.lwjgl:lwjgl:2.9.4', 'org/lwjgl/lwjgl/lwjgl/2.9.4/lwjgl-2.9.4.jar', notOsx), libOf('org.lwjgl.lwjgl:lwjgl:2.9.2', 'org/lwjgl/lwjgl/lwjgl/2.9.2/lwjgl-2.9.2.jar', onlyOsx)];
addVersion('1.12.2', { libraries: LWJGL });
addVersion('1.7.10', { libraries: LWJGL });
for (const id of ['1.20.1', '26.2']) addVersion(id, { javaVersion: { majorVersion: 21 } });
const logXml = file(P + 'log/client-1.12.xml', '<Configuration/>');
addVersion('1.16.5', { logging: { client: { argument: '-Dlog4j.configurationFile=${path}', file: { id: 'client-1.12.xml', ...logXml }, type: 'log4j2-xml' } } });

/* ---------- «Java» ---------- */
const fake = (dir, ver) => { const j = path.join(ROOT, 'java', dir, 'bin', 'java'); fs.mkdirSync(path.dirname(j), { recursive: true });
  fs.writeFileSync(j, `#!/bin/sh
case "$1" in -XshowSettings*|-version) echo 'openjdk version "${ver}"' >&2; echo '    os.arch = amd64' >&2; exit 0;; esac
if [ "$1" = "-jar" ]; then
  echo run >> "$4/installer-runs"; mkdir -p "$4/versions/1.20.1-forge-47.3.0"
  echo '{"id":"1.20.1-forge-47.3.0","mainClass":"Forge","libraries":[],"arguments":{"jvm":["-cp","\${classpath}"],"game":[]}}' > "$4/versions/1.20.1-forge-47.3.0/1.20.1-forge-47.3.0.json"
  [ -f "$4/installer-fail" ] && exit 1; exit 0
fi
printf '%s\\n' "$@" > args.txt
if [ -f output.sh ]; then . ./output.sh; fi
sleep 0.1
`, { mode: 0o755 }); };
fake('j8', '1.8.0_462'); fake('j21', '21.0.2');

const H = (c, ...a) => handlers[c](null, ...a);
const gameDir = pid => T.inst(pid);
async function play(pid, o) {
  fs.rmSync(path.join(gameDir(pid), 'args.txt'), { force: true });
  await H('launch', { pid, ram: 1024, loader: 'Vanilla', java: 'auto', ...o });
  const t = Date.now(); while (T.running.has(pid) && Date.now() - t < 5000) await sleep(30);
  return fs.readFileSync(path.join(gameDir(pid), 'args.txt'), 'utf8').split('\n').slice(0, -1);
}
const cpOf = a => a[a.indexOf('-cp') + 1];

test.before(async () => { net = online; await ready(); });

test('1-2: merge не выбрасывает варианты библиотек для разных ОС', () => {
  const m = T.merge({ libraries: LWJGL }, { libraries: [{ name: 'a:b:1' }] });
  assert.deepEqual(m.libraries.map(l => l.name).filter(n => n.includes('lwjgl')), LWJGL.map(l => l.name));
});
test('1: Fabric 1.12.2 получает LWJGL в classpath', async () => {
  META.set('https://meta.fabricmc.net/v2/versions/loader/1.12.2', [{ loader: { version: '1', stable: true } }]);
  META.set('https://meta.fabricmc.net/v2/versions/loader/1.12.2/1/profile/json', { id: 'fabric-1.12.2', mainClass: 'Knot', libraries: [] });
  assert.match(cpOf(await play('fab', { id: '1.12.2', loader: 'Fabric' })), /lwjgl-2\.9\.4\.jar/);
});

test('3: старый Forge (1.7.10) ставится без --installClient, ссылка с суффиксом', async () => {
  const full = '1.7.10-10.13.4.1614-1.7.10';
  META.set('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json', { promos: { '1.7.10-recommended': '10.13.4.1614' } });
  META.set('https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml', `<v><version>${full}</version></v>`);
  const profile = { install: { path: `net.minecraftforge:forge:${full}`, filePath: 'forge-universal.jar' }, versionInfo: { id: 'x', mainClass: 'net.minecraft.launchwrapper.Launch', minecraftArguments: '--tweakClass FML', libraries: [
    { name: `net.minecraftforge:forge:${full}`, url: 'http://files.minecraftforge.net/maven/' }, { name: 'net.minecraft:launchwrapper:1.12', serverreq: true },
    { name: 'server:only:1', clientreq: false }] } };
  file(L + 'net/minecraft/launchwrapper/1.12/launchwrapper-1.12.jar', 'LW');
  FILES.set(`https://maven.minecraftforge.net/net/minecraftforge/forge/${full}/forge-${full}-installer.jar`, T.zipWrite([{ name: 'install_profile.json', data: Buffer.from(JSON.stringify(profile)) }, { name: 'forge-universal.jar', data: Buffer.from('UNIVERSAL') }]));
  const a = await play('old', { id: '1.7.10', loader: 'Forge' });
  assert.match(cpOf(a), new RegExp(`forge-${full}\\.jar`)); assert.match(cpOf(a), /launchwrapper-1\.12\.jar/); assert.doesNotMatch(cpOf(a), /only-1\.jar/);
  assert.ok(a.includes('--tweakClass')); assert.ok(!fs.existsSync(path.join(ROOT, 'installer-runs')));
});

test('4: прерванная установка Forge повторяется при следующем запуске', async () => {
  META.set('https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json', { promos: { '1.20.1-recommended': '47.3.0' } });
  FILES.set('https://maven.minecraftforge.net/net/minecraftforge/forge/1.20.1-47.3.0/forge-1.20.1-47.3.0-installer.jar', T.zipWrite([{ name: 'install_profile.json', data: Buffer.from(JSON.stringify({ spec: 1, version: '1.20.1-forge-47.3.0' })) }]));
  const runs = () => fs.existsSync(path.join(ROOT, 'installer-runs')) ? fs.readFileSync(path.join(ROOT, 'installer-runs'), 'utf8').split('\n').filter(Boolean).length : 0;
  fs.writeFileSync(path.join(ROOT, 'installer-fail'), '');
  await assert.rejects(H('launch', { pid: 'forge', id: '1.20.1', loader: 'Forge', ram: 1024, java: 'auto' }));
  fs.rmSync(path.join(ROOT, 'installer-fail'));
  await play('forge', { id: '1.20.1', loader: 'Forge' }); assert.equal(runs(), 2);
  await play('forge', { id: '1.20.1', loader: 'Forge' }); assert.equal(runs(), 2, 'успешная установка не повторяется');
});

test('5-6: другая версия мода заменяет старую, выключенная зависимость скачивается, глубина зависимостей не ограничена', async () => {
  const mods = path.join(T.inst('mods'), 'mods'); fs.mkdirSync(mods, { recursive: true });
  const known = {}, put = (n, body, proj) => { fs.writeFileSync(path.join(mods, n), body); known[sha1(body)] = { project_id: proj }; };
  put('root-old.jar', 'old-root', 'R'); put('dep1.jar.disabled', 'old-dep', 'D1');
  const ver = (n, dep) => { file('https://cdn.modrinth.com/' + n, n); return [{ files: [{ primary: true, filename: n, url: 'https://cdn.modrinth.com/' + n, size: n.length }], dependencies: dep ? [{ project_id: dep, dependency_type: 'required' }] : [] }]; };
  const V = { R: ver('root-new.jar', 'D1'), D1: ver('dep1.jar', 'D2'), D2: ver('dep2.jar', 'D3'), D3: ver('dep3.jar') };
  net = async url => { const u = new URL(url), m = /^\/v2\/project\/(\w+)\/version$/.exec(u.pathname); if (m) return json(V[m[1]]); if (u.pathname === '/v2/version_files') return json(known); return online(url); };
  try {
    await H('mr:install', { pid: 'mods', kind: 'mods', projectId: 'R', mc: '1.20.1', loader: 'Fabric' });
    assert.deepEqual(fs.readdirSync(mods).sort(), ['dep1.jar', 'dep2.jar', 'dep3.jar', 'root-new.jar']);
  } finally { net = online; }
});

test('7: NeoForge находит сборки для 26.x, бета — если стабильной нет', async () => {
  META.set('https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge', { versions: ['21.1.5', '26.1.2.3-beta', '26.1.2.4', '26.2.0.1-beta', '26.2.0.0-alpha.1+snapshot-1'] });
  assert.deepEqual(await H('loader:versions', 'NeoForge', '26.1.2'), ['26.1.2.4', '26.1.2.3-beta']);
  assert.deepEqual(await H('loader:versions', 'NeoForge', '26.2'), ['26.2.0.1-beta']);
  assert.deepEqual(await H('loader:versions', 'NeoForge', '1.21.1'), ['21.1.5']);
});

test('8: уже запускавшаяся версия запускается без сети, и с аккаунтом Microsoft тоже', async () => {
  await play('off', { id: '1.12.2' });
  net = offline;
  try {
    assert.match(cpOf(await play('off', { id: '1.12.2' })), /1\.12\.2\.jar/);
    fs.writeFileSync(path.join(ROOT, 'accounts.json'), JSON.stringify({ v: 1, active: 'm', list: [{ id: 'm', type: 'ms', name: 'Alex', uuid: 'abc', refresh: 'p:r' }] }));
    await ready();
    const a = await play('off', { id: '1.12.2' }); assert.equal(a[a.indexOf('--username') + 1], 'Alex');
  } finally { net = online; fs.rmSync(path.join(ROOT, 'accounts.json'), { force: true }); await ready(); }
});

test('9: повреждённые клиент, библиотека и ассет скачиваются заново', async () => {
  await play('sum', { id: '1.12.2' });
  const files = [path.join(ROOT, 'versions/1.12.2/1.12.2.jar'), path.join(ROOT, 'libraries', LWJGL[0].downloads.artifact.path), path.join(ROOT, 'assets/objects', assetRel)];
  const good = files.map(x => fs.readFileSync(x, 'utf8'));
  fs.writeFileSync(files[0], 'x'); fs.writeFileSync(files[1], 'X'.repeat(good[1].length)); fs.writeFileSync(files[2], '');
  await play('sum', { id: '1.12.2' });
  assert.deepEqual(files.map(x => fs.readFileSync(x, 'utf8')), good);
});

test('10: конфиг log4j из описания версии применяется, XML в консоли превращается в обычные строки', async () => {
  fs.mkdirSync(gameDir('log'), { recursive: true });
  fs.writeFileSync(path.join(gameDir('log'), 'output.sh'), `cat <<'X'
<log4j:Event logger="a" timestamp="1700000000000" level="WARN" thread="Render thread">
  <log4j:Message><![CDATA[Привет из игры]]></log4j:Message>
</log4j:Event>
X
`);
  const a = await play('log', { id: '1.16.5' });
  const cfg = a.find(x => x.startsWith('-Dlog4j.configurationFile='));
  assert.ok(cfg && cfg.split('=')[1].startsWith('file:') && fs.readFileSync(require('url').fileURLToPath(cfg.split('=')[1]), 'utf8') === '<Configuration/>', String(cfg));
  assert.ok(a.includes('-Dlog4j2.formatMsgNoLookups=true'));
  const lines = (await H('con:get', 'log')).lines, l = lines.find(x => x.s.includes('Привет из игры'));
  assert.match(l.s, /^\[\d\d:\d\d:\d\d\] \[Render thread\/WARN\]: Привет из игры$/); assert.equal(l.lv, 'W');
  assert.ok(!lines.some(x => x.s.includes('log4j:')));
});

test('13: 32-битная Java не выбирается на 64-битной системе', () => {
  const list = [{ path: 'x86', major: 21, arch: 'x86' }, { path: 'x64', major: 25, arch: 'amd64' }];
  assert.equal(T.pickJava(list, 21).path, 'x64'); assert.equal(T.pickJava([list[0]], 21), undefined);
});

test('14: правила с os.version учитываются', () => {
  const cur = process.platform === 'darwin' ? 'osx' : 'linux';
  assert.equal(T.allowed([{ action: 'allow', os: { name: cur, version: '^no-such-version' } }]), false);
  assert.equal(T.allowed([{ action: 'allow', os: { name: cur, version: '.' } }]), true);
});

test('15: запуск можно отменить, а молчащий сервер не держит лаунчер вечно', async () => {
  addVersion('1.19', { libraries: [libOf('slow:lib:1', 'slow/lib/1/lib-1.jar')] });
  net = url => url.endsWith('lib-1.jar') ? new Promise(() => {}) : online(url);
  try {
    const p = H('launch', { pid: 'slow', id: '1.19', ram: 1024, loader: 'Vanilla', java: 'auto' }), res = assert.rejects(p, /Запуск отменён/);
    await sleep(300); await H('launch:cancel', 'slow'); await res; assert.ok(!T.running.has('slow'));
    const old = { ...T.NET }; T.NET.connect = 50;
    try { await assert.rejects(H('launch', { pid: 'slow', id: '1.19', ram: 1024, loader: 'Vanilla', java: 'auto' }), /Сетевая ошибка/); } finally { Object.assign(T.NET, old); }
  } finally { net = online; }
});

test('16: повреждённый launcher.json восстанавливается из копии', async () => {
  await H('cfg:set', { profiles: [{ id: 'one' }] }); await H('cfg:set', { profiles: [{ id: 'two' }] });
  fs.writeFileSync(path.join(ROOT, 'launcher.json'), '{"profi');
  assert.deepEqual(await H('cfg:get'), { profiles: [{ id: 'one' }] });
});

test('17-18: вывод игры идёт пачками, разрезанные UTF-8 символы не ломаются', async () => {
  fs.mkdirSync(gameDir('out'), { recursive: true });
  fs.writeFileSync(path.join(gameDir('out'), 'output.sh'), "printf '\\320'; sleep 0.2; printf '\\237\\n'\ni=0; while [ $i -lt 300 ]; do echo line$i; i=$((i+1)); done\n");
  sent.length = 0; await play('out', { id: '1.12.2' }); await sleep(300);
  const batches = sent.filter(([c]) => c === 'gamelog').map(x => x[1]), all = batches.join('\n');
  assert.ok(all.includes('П') && all.includes('line299') && !all.includes('\uFFFD'), all.slice(0, 80)); assert.ok(batches.length < 20, String(batches.length));
});

test('21: нечитаемый servers.dat не затирается', async () => {
  const f = path.join(T.inst('srv'), 'servers.dat'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, 'broken');
  await assert.rejects(async () => H('srv:add', 'srv', 'n', 'ip'), /servers\.dat/);
  assert.equal(fs.readFileSync(f, 'utf8'), 'broken');
});

test('22: client-overrides имеет приоритет над overrides', async () => {
  const z = path.join(tmp, 'p.mrpack'), e = (name, s) => ({ name, data: Buffer.from(s) });
  fs.writeFileSync(z, T.zipWrite([e('modrinth.index.json', JSON.stringify({ name: 'p', files: [], dependencies: { minecraft: '1.20.1' } })), e('client-overrides/options.txt', 'client'), e('overrides/options.txt', 'common')]));
  openPaths = [z]; await H('profile:import', 'pack');
  assert.equal(fs.readFileSync(path.join(T.inst('pack'), 'options.txt'), 'utf8'), 'client');
});

test('окно игры не прячется: процесс игры запускается без windowsHide', () => {
  const src = fs.readFileSync(path.join(PROJ, 'main.js'), 'utf8'), call = src.match(/spawn\(java, args, \{[^}]*\}/);
  assert.ok(call && !/windowsHide:\s*true/.test(call[0]), String(call && call[0]));
});
