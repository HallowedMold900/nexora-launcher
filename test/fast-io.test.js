'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { writeFileAtomic, listFiles, hashStream, mapLimit, HashStore, JsonCache } = require('../fast-io');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nx-fio-'));
const sha1 = b => crypto.createHash('sha1').update(b).digest('hex');
const WORKER = path.join(__dirname, '..', 'hash-worker.js');

test('атомарная запись: нет временных файлов, старое содержимое заменяется целиком', async () => {
  const d = tmp(), f = path.join(d, 'sub', 'a.json');
  await writeFileAtomic(f, '{"a":1}'); await writeFileAtomic(f, '{"a":2}');
  assert.equal(fs.readFileSync(f, 'utf8'), '{"a":2}'); assert.deepEqual(fs.readdirSync(path.dirname(f)), ['a.json']);
});

test('listFiles и mapLimit', async () => {
  const d = tmp(); fs.writeFileSync(path.join(d, 'a.jar'), '1'); fs.writeFileSync(path.join(d, 'b.txt'), '2'); fs.mkdirSync(path.join(d, 'c.jar'));
  assert.deepEqual(await listFiles(d, /\.jar$/), ['a.jar']); assert.deepEqual(await listFiles(path.join(d, 'no'), /./), []);
  let cur = 0, max = 0; const r = await mapLimit([1, 2, 3, 4, 5, 6], 2, async x => { max = Math.max(max, ++cur); await new Promise(r => setTimeout(r, 5)); cur--; return x * 2; });
  assert.deepEqual(r, [2, 4, 6, 8, 10, 12]); assert.ok(max <= 2);
});

test('потоковый хэш совпадает с хэшем всего файла (и для файла больше одного блока)', async () => {
  const d = tmp(), f = path.join(d, 'big.bin'), b = crypto.randomBytes(3 * 1048576 + 17); fs.writeFileSync(f, b);
  assert.equal(await hashStream(f), sha1(b));
});

test('HashStore: попадания в кэш, перезапуск читает кэш с диска, изменение файла сбрасывает запись', async () => {
  const d = tmp(), cf = path.join(d, 'cache', 'h.json'), a = path.join(d, 'a.jar'), b = path.join(d, 'b.jar'); fs.writeFileSync(a, 'AAA'); fs.writeFileSync(b, 'BBB');
  let s = new HashStore({ file: cf, workers: 0 });
  assert.deepEqual(await s.many([a, b, path.join(d, 'none.jar')]), [sha1('AAA'), sha1('BBB'), null]); assert.equal(s.stats.miss, 2);
  await s.many([a, b]); assert.equal(s.stats.hit, 2); await s.flush(); assert.ok(fs.existsSync(cf));
  s = new HashStore({ file: cf, workers: 0 });
  assert.equal(await s.get(a), sha1('AAA')); assert.equal(s.stats.hit, 1); assert.equal(s.stats.miss, 0);
  fs.writeFileSync(a, 'AAAA-changed'); fs.utimesSync(a, new Date(), new Date(Date.now() + 5000));
  assert.equal(await s.get(a), sha1('AAAA-changed')); assert.equal(s.stats.miss, 1);
  fs.writeFileSync(cf, '{broken'); s = new HashStore({ file: cf, workers: 0 }); assert.equal(await s.get(b), sha1('BBB'));
});

test('HashStore: большая пачка считается воркерами и даёт те же хэши', async () => {
  const d = tmp(), files = [], want = [];
  for (let i = 0; i < 20; i++) { const f = path.join(d, i + '.jar'), c = crypto.randomBytes(200000 + i); fs.writeFileSync(f, c); files.push(f); want.push(sha1(c)); }
  const s = new HashStore({ file: path.join(d, 'h.json'), workerFile: WORKER, workers: 3, workerMinFiles: 8 });
  assert.deepEqual(await s.many(files), want); assert.ok(s.stats.worker > 0, 'воркеры не использовались'); s.close();
});

test('HashStore: нет файла воркера — молча считаем сами', async () => {
  const d = tmp(), files = []; for (let i = 0; i < 10; i++) { const f = path.join(d, i + '.jar'); fs.writeFileSync(f, 'x' + i); files.push(f); }
  const s = new HashStore({ file: path.join(d, 'h.json'), workerFile: path.join(d, 'no-such-worker.js'), workers: 2, workerMinFiles: 2 });
  assert.deepEqual(await s.many(files), files.map((_, i) => sha1('x' + i))); assert.equal(s.stats.worker, 0); s.close();
});

test('HashStore: кэш ограничен по размеру', async () => {
  const d = tmp(), files = []; for (let i = 0; i < 30; i++) { const f = path.join(d, i + '.jar'); fs.writeFileSync(f, 'y' + i); files.push(f); }
  const s = new HashStore({ file: path.join(d, 'h.json'), workers: 0, maxEntries: 20 }); await s.many(files); await s.flush();
  assert.ok(Object.keys(JSON.parse(fs.readFileSync(path.join(d, 'h.json'), 'utf8')).e).length <= 20);
});

test('JsonCache: запись, чтение, нет файла', async () => {
  const c = new JsonCache(path.join(tmp(), 'cache')); assert.equal(await c.read('v.json'), null);
  await c.write('v.json', [{ id: '1.21' }]); const r = await c.read('v.json'); assert.deepEqual(r.data, [{ id: '1.21' }]); assert.ok(Date.now() - r.mtime < 5000);
});
