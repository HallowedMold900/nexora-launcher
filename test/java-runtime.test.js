'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const J = require('../java-runtime');
const sha = b => crypto.createHash('sha1').update(b).digest('hex');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nx-java-'));

test('мажорная версия из имени', () => {
  assert.equal(J.majorFromName('21.0.7'), 21); assert.equal(J.majorFromName('17.0.8'), 17); assert.equal(J.majorFromName('1.8.0_462'), 8);
  assert.equal(J.majorFromName('25'), 25); assert.equal(J.majorFromName(''), 0); assert.equal(J.majorFromName('abc'), 0);
});

test('ключ платформы в индексе Mojang', () => {
  assert.equal(J.platformKey('win32', 'x64'), 'windows-x64'); assert.equal(J.platformKey('win32', 'arm64'), 'windows-arm64'); assert.equal(J.platformKey('win32', 'ia32'), 'windows-x86');
  assert.equal(J.platformKey('darwin', 'arm64'), 'mac-os-arm64'); assert.equal(J.platformKey('darwin', 'x64'), 'mac-os');
  assert.equal(J.platformKey('linux', 'x64'), 'linux'); assert.equal(J.platformKey('linux', 'ia32'), 'linux-i386');
  assert.equal(J.platformKey('linux', 'arm64'), null); assert.equal(J.platformKey('freebsd', 'x64'), null);
});

test('какая Java нужна, если версионного json нет', () => {
  const t = { '1.8.9': 8, '1.12.2': 8, '1.16.5': 8, '1.17': 16, '1.17.1': 16, '1.18.2': 17, '1.19.4': 17, '1.20.1': 17, '1.20.4': 17, '1.20.5': 21, '1.20.6': 21, '1.21': 21, '1.21.4': 21, '26.1': 25, '27.2.1': 25, 'мусор': 17, '': 17 };
  for (const [v, n] of Object.entries(t)) assert.equal(J.heuristicMajor(v), n, v);
});

const index = { 'windows-x64': {
  'jre-legacy': [{ version: { name: '8.0.462' }, manifest: { url: 'u8', sha1: 'a', size: 1 } }],
  'java-runtime-alpha': [{ version: { name: '16.0.1.9.1' }, manifest: { url: 'u16', sha1: 'a', size: 1 } }],
  'java-runtime-gamma': [{ version: { name: '17.0.8' }, manifest: { url: 'u17', sha1: 'a', size: 1 } }],
  'java-runtime-gamma-snapshot': [{ version: { name: '17.0.1' }, manifest: { url: 'us', sha1: 'a', size: 1 } }],
  'java-runtime-delta': [{ version: { name: '21.0.7' }, manifest: { url: 'u21', sha1: 'a', size: 1 } }],
  'java-runtime-epsilon': [{ version: { name: '25.0.1' }, manifest: { url: 'u25', sha1: 'a', size: 1 } }],
  'minecraft-java-exe': [{ version: { name: '1.0.0' }, manifest: { url: 'ux' } }],
  'java-runtime-empty': [] }, linux: {} };

test('выбор рантайма: точное совпадение, иначе ближайший новее; снимки и exe пропускаются', () => {
  assert.equal(J.pickRuntime(index, 'windows-x64', 21).component, 'java-runtime-delta');
  assert.equal(J.pickRuntime(index, 'windows-x64', 17).component, 'java-runtime-gamma');
  assert.equal(J.pickRuntime(index, 'windows-x64', 8).component, 'jre-legacy');
  assert.equal(J.pickRuntime(index, 'windows-x64', 18).major, 21); // 18 нет — берём ближайший новее
  assert.equal(J.pickRuntime(index, 'windows-x64', 25).major, 25);
  assert.equal(J.pickRuntime(index, 'windows-x64', 30), null);
  assert.equal(J.pickRuntime(index, 'linux', 17), null); assert.equal(J.pickRuntime(index, null, 17), null); assert.equal(J.pickRuntime(null, 'linux', 17), null);
});

// ---- установка ----
const BIN = Buffer.from('JAVA-BINARY'), LIBB = Buffer.from('lib-data'), JAR = Buffer.from('modules');
const manifest = { files: {
  'bin': { type: 'directory' }, 'lib': { type: 'directory' },
  'bin/java': { type: 'file', executable: true, downloads: { raw: { url: 'x/java', sha1: sha(BIN), size: BIN.length } } },
  'lib/libjvm.so': { type: 'file', downloads: { raw: { url: 'x/libjvm', sha1: sha(LIBB), size: LIBB.length } } },
  'lib/modules': { type: 'file', downloads: { raw: { url: 'x/modules', sha1: sha(JAR), size: JAR.length } } },
  'lib/alias': { type: 'link', target: 'libjvm.so' } } };
const bodies = { 'x/java': BIN, 'x/libjvm': LIBB, 'x/modules': JAR };
const pool = async (items, n, fn) => { await Promise.all(items.map(fn)); };
const mkDeps = (over = {}) => ({ fetchJson: async () => manifest, pool, downloadFile: async (u, d, cb) => { fs.writeFileSync(d, bodies[u]); cb(bodies[u].length); }, ...over });

test('установка: файлы, исполняемый бит, ссылка, прогресс; временная папка исчезает', async () => {
  const root = tmp(), dest = path.join(root, 'java', 'mojang-21'), tdir = path.join(root, 'java-tmp', 'mojang-21'), ev = [];
  await J.installRuntime({ manifest: { url: 'm' } }, dest, tdir, mkDeps({ onProgress: (d, t) => ev.push([d, t]) }));
  assert.equal(fs.readFileSync(path.join(dest, 'bin', 'java')).toString(), 'JAVA-BINARY');
  if (process.platform !== 'win32') { assert.ok(fs.statSync(path.join(dest, 'bin', 'java')).mode & 0o100, 'нет исполняемого бита'); assert.equal(fs.readlinkSync(path.join(dest, 'lib', 'alias')), 'libjvm.so'); }
  assert.equal(fs.existsSync(tdir), false);
  const total = BIN.length + LIBB.length + JAR.length; assert.equal(ev[ev.length - 1][0], total); assert.equal(ev[0][1], total);
});

test('до конца установки Java не видна в целевой папке', async () => {
  const root = tmp(), dest = path.join(root, 'java', 'm'), tdir = path.join(root, 'tmp', 'm'); let seen = null;
  await J.installRuntime({ manifest: { url: 'm' } }, dest, tdir, mkDeps({ downloadFile: async (u, d, cb) => { seen = seen || fs.existsSync(dest); fs.writeFileSync(d, bodies[u]); cb(1); } }));
  assert.equal(seen, false); assert.ok(fs.existsSync(dest));
});

test('битая контрольная сумма: повтор, затем ошибка; ничего не остаётся', async () => {
  const root = tmp(), dest = path.join(root, 'java', 'm'), tdir = path.join(root, 'tmp', 'm'); let calls = 0;
  await assert.rejects(J.installRuntime({ manifest: { url: 'm' } }, dest, tdir, mkDeps({ downloadFile: async (u, d, cb) => { calls++; fs.writeFileSync(d, 'испорчено'); cb(9); } })), /Контрольная сумма/);
  assert.ok(calls >= 3); assert.equal(fs.existsSync(dest), false); assert.equal(fs.existsSync(tdir), false);
});

test('разовый сбой скачивания лечится повтором', async () => {
  const root = tmp(), dest = path.join(root, 'java', 'm'), tdir = path.join(root, 'tmp', 'm'); let fails = 0;
  await J.installRuntime({ manifest: { url: 'm' } }, dest, tdir, mkDeps({ downloadFile: async (u, d, cb) => { if (u === 'x/java' && fails++ < 1) throw new Error('обрыв'); fs.writeFileSync(d, bodies[u]); cb(bodies[u].length); } }));
  assert.ok(fs.existsSync(path.join(dest, 'bin', 'java'))); assert.equal(fails, 2);
});

test('путь вне папки в манифесте отвергается', async () => {
  const root = tmp(), bad = { files: { '../evil': { type: 'file', downloads: { raw: { url: 'x/java', sha1: sha(BIN), size: 1 } } } } };
  await assert.rejects(J.installRuntime({ manifest: { url: 'm' } }, path.join(root, 'd'), path.join(root, 't'), mkDeps({ fetchJson: async () => bad })), /Недопустимый путь/);
  assert.equal(fs.existsSync(path.join(root, 'evil')), false);
  await assert.rejects(J.installRuntime({ manifest: { url: 'm' } }, path.join(root, 'd'), path.join(root, 't'), mkDeps({ fetchJson: async () => ({}) })), /манифест/);
});

test('повторная установка заменяет прежнюю папку', async () => {
  const root = tmp(), dest = path.join(root, 'java', 'm'), tdir = path.join(root, 'tmp', 'm'); fs.mkdirSync(dest, { recursive: true }); fs.writeFileSync(path.join(dest, 'старое'), '1');
  await J.installRuntime({ manifest: { url: 'm' } }, dest, tdir, mkDeps());
  assert.equal(fs.existsSync(path.join(dest, 'старое')), false); assert.ok(fs.existsSync(path.join(dest, 'bin', 'java')));
});

test('адреса вне разрешённого списка отвергаются (манифест и файлы)', async () => {
  const root = tmp(), allow = u => /^https:\/\/[a-z0-9.-]+\.mojang\.com\//i.test(u);
  await assert.rejects(J.installRuntime({ manifest: { url: 'https://evil.example/m.json' } }, path.join(root, 'd'), path.join(root, 't'), mkDeps({ allowUrl: allow })), /адрес манифеста/);
  await assert.rejects(J.installRuntime({ manifest: { url: 'https://piston-data.mojang.com/m.json' } }, path.join(root, 'd'), path.join(root, 't'), mkDeps({ allowUrl: allow })), /адрес файла/); // в тестовом манифесте адреса вида x/java
  const good = { files: { bin: { type: 'directory' }, 'bin/java': { type: 'file', executable: true, downloads: { raw: { url: 'https://piston-data.mojang.com/x/java', sha1: sha(BIN), size: BIN.length } } } } };
  await J.installRuntime({ manifest: { url: 'https://piston-data.mojang.com/m.json' } }, path.join(root, 'd2'), path.join(root, 't2'), mkDeps({ allowUrl: allow, fetchJson: async () => good, downloadFile: async (u, d, cb) => { fs.writeFileSync(d, BIN); cb(1); } }));
  assert.ok(fs.existsSync(path.join(root, 'd2', 'bin', 'java')));
});

test('какая Java нужна старым и снапшотным версиям', () => {
  const t = { 'b1.7.3': 8, 'a1.2.6': 8, 'c0.30_01c': 8, 'rd-132211': 8, 'inf-20100618': 8, '1.8.9': 8, '1.12.2': 8,
    '13w01a': 8, '20w14a': 8, '21w18a': 8, '21w19a': 16, '21w43a': 16, '21w44a': 17, '23w51b': 17, '24w13a': 17, '24w14a': 21, '25w02a': 21,
    '1.20.4-pre1': 17, '1.21.4-rc1': 21, '1.14 Pre-Release 1': 8 };
  for (const [v, n] of Object.entries(t)) assert.equal(J.heuristicMajor(v), n, v);
});
