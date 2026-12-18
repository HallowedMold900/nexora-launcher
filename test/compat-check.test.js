'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const { analyze, parseToml, fabricMatch, mavenMatch } = require('../compat-check');

function crc32(b) { let c, t = crc32.t || (crc32.t = Array.from({ length: 256 }, (_, n) => { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; })); c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function zip(files) {
  const parts = [], cds = []; let off = 0;
  for (const [name, data] of Object.entries(files)) {
    const d = Buffer.isBuffer(data) ? data : Buffer.from(data), cd = zlib.deflateRawSync(d), nb = Buffer.from(name), crc = crc32(d);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(cd.length, 18); lh.writeUInt32LE(d.length, 22); lh.writeUInt16LE(nb.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc, 16); c.writeUInt32LE(cd.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
    parts.push(lh, nb, cd); cds.push(c, nb); off += 30 + nb.length + cd.length;
  }
  const cdb = Buffer.concat(cds), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(cds.length / 2, 8); e.writeUInt16LE(cds.length / 2, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cdb, e]);
}
const fab = (id, o = {}) => zip({ 'fabric.mod.json': JSON.stringify({ schemaVersion: 1, id, version: o.version || '1.0.0', name: o.name || id, depends: o.depends, breaks: o.breaks, provides: o.provides, jars: o.jars }) , ...(o.extra || {}) });
const dirWith = files => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-mods-')); for (const [n, b] of Object.entries(files)) fs.writeFileSync(path.join(d, n), b); return d; };
const codes = r => r.issues.map(i => i.code + ':' + i.file);

test('диапазоны Fabric и Maven', () => {
  assert.equal(fabricMatch('1.20.1', '>=1.20 <1.21'), true); assert.equal(fabricMatch('1.21', '>=1.20 <1.21'), false);
  assert.equal(fabricMatch('1.20.4', '1.20.x'), true); assert.equal(fabricMatch('1.19.4', '~1.20'), false);
  assert.equal(fabricMatch('1.20.1', ['1.19.x', '1.20.x']), true); assert.equal(fabricMatch('1.20.1', '*'), true);
  assert.equal(fabricMatch('1.20.1', '^2.0.0'), false); assert.equal(fabricMatch('24w14a', '>=1.20'), null);
  assert.equal(mavenMatch('1.20.1', '[1.20,1.21)'), true); assert.equal(mavenMatch('1.21', '[1.20,1.21)'), false);
  assert.equal(mavenMatch('47.2.0', '[47,)'), true); assert.equal(mavenMatch('46.0', '[47,)'), false);
  assert.equal(mavenMatch('1.0', '[1.0]'), true); assert.equal(mavenMatch('1.1', '[1.0]'), false);
  assert.equal(mavenMatch('1.2', '1.0'), true); assert.equal(mavenMatch('3', '[1,2),[3,4)'), true);
});

test('TOML: mods, dependencies, многострочные строки', () => {
  const t = parseToml('modLoader="javafml"\n[[mods]]\nmodId="a"\nversion="1.0" # c\ndescription=\'\'\'\nline [x]\n\'\'\'\n[[dependencies.a]]\nmodId="b"\nmandatory=true\nversionRange="[1,2)"\n[[dependencies.a]]\nmodId="c"\ntype="incompatible"\n');
  assert.equal(t.mods[0].version, '1.0'); assert.equal(t.dependencies.a.length, 2); assert.equal(t.dependencies.a[1].type, 'incompatible');
});

test('Fabric: чистая сборка без замечаний, jar-in-jar закрывает зависимость', async () => {
  const api = fab('fabric-api', { jars: [{ file: 'META-INF/jars/mod-x.jar' }], extra: { 'META-INF/jars/mod-x.jar': fab('fabric-api-base') } });
  const d = dirWith({ 'a.jar': fab('a', { depends: { minecraft: '~1.20.1', fabricloader: '>=0.14', 'fabric-api': '*', 'fabric-api-base': '*' } }), 'api.jar': api });
  const r = await analyze({ dir: d, mc: '1.20.1', loader: 'Fabric', lv: '0.15.11' });
  assert.deepEqual(r.issues, []); assert.equal(r.mods, 2);
});

test('Fabric: нет зависимости, выключена, не та версия, не та версия игры, loader', async () => {
  const d = dirWith({
    'a.jar': fab('a', { depends: { b: '*' } }), 'c.jar': fab('c', { depends: { d: '>=2' } }), 'd.jar.disabled': fab('d'),
    'e.jar': fab('e', { depends: { f: '>=2' } }), 'f.jar': fab('f', { version: '1.0.0' }),
    'g.jar': fab('g', { depends: { minecraft: '>=1.21' } }), 'h.jar': fab('h', { depends: { fabricloader: '>=0.16' } })
  });
  const r = await analyze({ dir: d, mc: '1.20.1', loader: 'Fabric', lv: '0.15.0' }), c = codes(r);
  assert.ok(c.includes('dep-missing:a.jar')); assert.ok(c.includes('dep-disabled:c.jar')); assert.ok(c.includes('dep-version:e.jar'));
  assert.ok(c.includes('mc-version:g.jar')); assert.ok(c.includes('loader-version:h.jar'));
  assert.deepEqual(r.issues.find(i => i.code === 'dep-disabled').fix, { type: 'toggle', file: 'd.jar.disabled' });
  assert.equal(r.issues.find(i => i.code === 'dep-missing').fix.q, 'b');
});

test('дубликаты, breaks, известный конфликт, чужой загрузчик, jar без описания', async () => {
  const toml = zip({ 'META-INF/mods.toml': '[[mods]]\nmodId="forgemod"\nversion="1"\n' });
  const d = dirWith({ 'x1.jar': fab('x'), 'x2.jar': fab('x', { version: '2' }), 'p.jar': fab('p', { breaks: { q: '*' } }), 'q.jar': fab('q'),
    'o.jar': fab('optifabric'), 's.jar': fab('sodium'), 'f.jar': toml, 'lib.jar': zip({ 'a.txt': 'x' }) });
  const r = await analyze({ dir: d, mc: '1.20.1', loader: 'Fabric' }), c = codes(r);
  assert.ok(c.includes('duplicate:x1.jar') && c.includes('duplicate:x2.jar')); assert.ok(c.includes('breaks:p.jar'));
  assert.ok(c.includes('known-conflict:o.jar')); assert.ok(c.includes('wrong-loader:f.jar')); assert.ok(c.includes('no-meta:lib.jar'));
  assert.equal(r.issues[0].sev, 'error'); assert.equal(r.issues.at(-1).sev, 'info');
});

test('Forge/NeoForge: mods.toml, версия игры и зависимости; NeoForge 1.21 не принимает mods.toml', async () => {
  const forge = (dep) => zip({ 'META-INF/mods.toml': `modLoader="javafml"\nloaderVersion="[47,)"\n[[mods]]\nmodId="fm"\nversion="1.0"\n[[dependencies.fm]]\nmodId="minecraft"\nmandatory=true\nversionRange="[1.20.1,1.21)"\n${dep || ''}` });
  const d = dirWith({ 'fm.jar': forge('[[dependencies.fm]]\nmodId="need"\nmandatory=true\nversionRange="[2,)"\n') });
  let r = await analyze({ dir: d, mc: '1.20.1', loader: 'Forge', lv: '1.20.1-47.2.0' });
  assert.deepEqual(codes(r), ['dep-missing:fm.jar']);
  r = await analyze({ dir: d, mc: '1.19.2', loader: 'Forge', lv: '43.2.0' }); assert.ok(codes(r).includes('mc-version:fm.jar'));
  r = await analyze({ dir: d, mc: '1.21.1', loader: 'NeoForge', lv: '21.1.172' }); assert.deepEqual(codes(r), ['wrong-loader:fm.jar']);
  r = await analyze({ dir: d, mc: '1.20.1', loader: 'NeoForge', lv: '47.1.0' }); assert.ok(!codes(r).includes('wrong-loader:fm.jar'));
});

test('Vanilla и пустая/несуществующая папка', async () => {
  const d = dirWith({ 'a.jar': fab('a') });
  assert.deepEqual(codes(await analyze({ dir: d, mc: '1.20.1', loader: 'Vanilla' })), ['vanilla:null']);
  assert.deepEqual((await analyze({ dir: path.join(d, 'no'), mc: '1.20.1', loader: 'Fabric' })).issues, []);
});
