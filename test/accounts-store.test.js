'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { createStore } = require('../accounts-store');

const enc = t => 'e:' + Buffer.from(t).toString('base64'), dec = t => Buffer.from(t.slice(2), 'base64').toString();
const offlineUuid = n => crypto.createHash('md5').update('OfflinePlayer:' + n).digest('hex');
let n = 0; const newId = () => 'id' + (++n);
const mk = (legacy, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-acc-'))) => {
  const file = path.join(dir, 'accounts.json');
  const s = createStore({ file, enc, dec, newId, offlineUuid, legacy }); s.load(); return { s, file, dir };
};

test('первый запуск: создаётся автономный Steve и он выбран', () => {
  const { s } = mk(() => ({}));
  assert.equal(s.all().length, 1);
  assert.equal(s.active().name, 'Steve'); assert.equal(s.active().type, 'offline');
});

test('перенос: Microsoft + Ely, активный Ely; лишний автономный не создаётся', () => {
  const { s } = mk(() => ({ ms: { name: 'A', uuid: 'u1', skins: [], capes: [], refresh: enc('rt') }, ely: { name: 'B', uuid: 'u2', clientToken: 'ct', token: enc('tk'), oauth: false }, active: 'ely', nick: 'Steve' }));
  assert.deepEqual(s.all().map(a => a.type), ['ms', 'ely']);
  assert.equal(s.active().type, 'ely');
  assert.equal(s.all()[0].refresh, 'rt'); assert.equal(s.all()[1].token, 'tk');
});

test('перенос: если раньше был выбран автономный режим, ник становится аккаунтом', () => {
  const { s } = mk(() => ({ ms: { name: 'A', uuid: 'u1', refresh: enc('rt') }, active: 'offline', nick: 'Player_1' }));
  assert.deepEqual(s.all().map(a => a.type), ['ms', 'offline']);
  assert.equal(s.active().name, 'Player_1');
});

test('перенос: некорректный ник не превращается в аккаунт', () => {
  const { s } = mk(() => ({ nick: 'a b' }));
  assert.equal(s.active().name, 'Steve');
});

test('повторный вход с тем же uuid обновляет запись, а не дублирует', () => {
  const { s } = mk(() => ({}));
  const a = s.upsert({ type: 'ms', name: 'Old', uuid: 'U', refresh: 'r1', skins: [] });
  const b = s.upsert({ type: 'ms', name: 'New', uuid: 'U', refresh: 'r2', skins: [] });
  assert.equal(a.id, b.id); assert.equal(s.all().filter(x => x.type === 'ms').length, 1);
  assert.equal(s.get(a.id).name, 'New'); assert.equal(s.activeId(), a.id);
});

test('автономный аккаунт: проверка ника и дубликатов', () => {
  const { s } = mk(() => ({}));
  assert.throws(() => s.addOffline('ab'), /3–16/);
  assert.throws(() => s.addOffline('имя'), /3–16/);
  assert.throws(() => s.addOffline('a'.repeat(17)), /3–16/);
  const r = s.addOffline('TEST');
  assert.equal(r.uuid, offlineUuid('TEST'));
  assert.throws(() => s.addOffline('test'), /уже есть/);
  assert.equal(s.activeId() !== r.id, true); // активным остаётся прежний
});

test('удаление активного выбирает соседа; удаление последнего — null', () => {
  const { s } = mk(() => ({}));
  const a = s.addOffline('AAA'), b = s.addOffline('BBB');
  s.select(b.id); s.remove(b.id);
  assert.equal(s.activeId(), a.id);
  for (const x of [...s.all()]) s.remove(x.id);
  assert.equal(s.activeId(), null); assert.equal(s.all().length, 0);
});

test('порядок: перемещение вверх и вниз, границы не ломаются', () => {
  const { s } = mk(() => ({}));
  const a = s.all()[0], b = s.addOffline('BBB'), c = s.addOffline('CCC');
  s.move(a.id, -1); assert.deepEqual(s.all().map(x => x.name), ['Steve', 'BBB', 'CCC']);
  s.move(c.id, 1); assert.deepEqual(s.all().map(x => x.name), ['Steve', 'BBB', 'CCC']);
  s.move(c.id, -1); assert.deepEqual(s.all().map(x => x.name), ['Steve', 'CCC', 'BBB']);
  s.move(a.id, 1); assert.deepEqual(s.all().map(x => x.name), ['CCC', 'Steve', 'BBB']);
});

test('выбор: «без аккаунта по умолчанию» и неизвестный id', () => {
  const { s } = mk(() => ({}));
  s.select(null); assert.equal(s.active(), null);
  assert.throws(() => s.select('нет такого'), /не найден/);
});

test('на диске секреты зашифрованы, после перезагрузки данные те же', () => {
  const { s, file, dir } = mk(() => ({}));
  s.upsert({ type: 'ms', name: 'M', uuid: 'U1', refresh: 'СЕКРЕТ-REFRESH', token: 'ТОКЕН-MS', skins: [{ url: 'x' }] });
  s.upsert({ type: 'ely', name: 'E', uuid: 'U2', clientToken: 'c', token: 'СЕКРЕТ-ELY' });
  const raw = fs.readFileSync(file, 'utf8');
  for (const bad of ['СЕКРЕТ-REFRESH', 'ТОКЕН-MS', 'СЕКРЕТ-ELY']) assert.equal(raw.includes(bad), false, bad);
  const s2 = createStore({ file, enc, dec, newId, offlineUuid, legacy: () => ({}) }); s2.load();
  assert.deepEqual(s2.all().map(a => [a.type, a.name]), s.all().map(a => [a.type, a.name]));
  assert.equal(s2.all().find(a => a.type === 'ms').refresh, 'СЕКРЕТ-REFRESH');
  assert.equal(s2.all().find(a => a.type === 'ms').token, null);
  assert.equal(s2.activeId(), s.activeId());
  assert.equal(fs.existsSync(file + '.tmp'), false);
});

test('повреждённый файл откладывается в .bad, список создаётся заново', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-acc-')), file = path.join(dir, 'accounts.json');
  fs.writeFileSync(file, '{не json');
  const { s } = mk(() => ({}), dir);
  assert.equal(fs.existsSync(file + '.bad'), true); assert.equal(s.active().name, 'Steve');
});

test('запись, которую не удалось расшифровать, пропускается, остальные живы', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-acc-')), file = path.join(dir, 'accounts.json');
  fs.writeFileSync(file, JSON.stringify({ v: 1, active: 'k1', list: [{ id: 'k1', type: 'offline', name: 'Okay', uuid: 'x' }, { id: 'k2', type: 'ms', name: 'Bad', uuid: 'y', refresh: 'мусор' }] }));
  const s = createStore({ file, enc, dec: t => { if (!t.startsWith('e:')) throw new Error('decrypt'); return dec(t); }, newId, offlineUuid }); s.load();
  assert.deepEqual(s.all().map(a => a.name), ['Okay']); assert.equal(s.active().name, 'Okay');
});
