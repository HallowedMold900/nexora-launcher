'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { GameConsole, parseLevel, tailLines, sanitize, uploadMclogs } = require('../game-console');

test('уровни: vanilla, Forge, Fabric, стек-трейс наследует уровень', () => {
  assert.equal(parseLevel('[12:00:00] [Render thread/INFO]: Hello', false), 'I');
  assert.equal(parseLevel('[12Dec2026 12:00:00.123] [main/WARN] [net.x/]: hmm', false), 'W');
  assert.equal(parseLevel('[12:00:00] [main/ERROR] (FabricLoader) boom', false), 'E');
  assert.equal(parseLevel('[12:00:00] [main/DEBUG]: x', false), 'D');
  assert.equal(parseLevel('\tat net.minecraft.Foo.bar(Foo.java:1)', false, 'E'), 'E');
  assert.equal(parseLevel('Caused by: java.lang.Boom', false, 'W'), 'E');
  assert.equal(parseLevel('WARNING: restricted method', true), 'W');
  assert.equal(parseLevel('java.lang.NoClassDefFoundError: x', true), 'E');
});

test('консоль: делит чанки на строки, собирает пакеты, дописывает хвост без \\n', async () => {
  const got = [], c = new GameConsole({ emit: b => got.push(b), delay: 5 });
  c.start('p1', 'Тест');
  c.write('p1', '[12:00:00] [main/INFO]: a\n[12:00:00] [main/WA', false);
  c.write('p1', 'RN]: b\r\nхвост', false);
  c.end('p1', 'Игра закрыта');
  const lines = c.get('p1').lines;
  assert.deepEqual(lines.map(l => l.s), ['[12:00:00] [main/INFO]: a', '[12:00:00] [main/WARN]: b', 'хвост', 'Игра закрыта']);
  assert.deepEqual(lines.map(l => l.lv), ['I', 'W', 'I', 'I']);
  assert.deepEqual(lines.map(l => l.n), [1, 2, 3, 4]);
  assert.equal(c.get('p1').live, false);
  assert.equal(got.flat().length >= 1, true);
});

test('консоль: лимит строк и вытеснение старых завершённых сессий', () => {
  const c = new GameConsole({ max: 3, delay: 1 });
  c.start('a', 'A'); for (let i = 0; i < 10; i++) c.write('a', 'x' + i + '\n', false);
  assert.deepEqual(c.get('a').lines.map(l => l.s), ['x7', 'x8', 'x9']);
  for (let i = 0; i < 12; i++) { c.start('s' + i, 'S'); c.end('s' + i); }
  assert.ok(c.list().length <= 8);
  assert.equal(c.get('nope'), null);
});

test('tailLines читает конец файла и размечает уровни', () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nx-con-')), 'latest.log');
  fs.writeFileSync(f, '[1] [main/INFO]: a\n[2] [main/ERROR]: b\n\tat x\n');
  assert.deepEqual(tailLines(f).map(l => l.lv), ['I', 'E', 'E']);
  assert.equal(tailLines(f + 'x'), null);
});

test('sanitize скрывает токены, домашнюю папку, имя пользователя и e-mail', () => {
  const s = sanitize('Args: --accessToken abc123def456 --username Bob\nC:\\Users\\alice\\AppData\\x /home/alice/.nexora\nmail a.b@c.org jwt eyJhbGciOi.eyJzdWIiOi.SflKxwRJSM', { home: '/home/alice', user: 'alice' });
  assert.ok(!/abc123def456|a\.b@c\.org|eyJhbGciOi|\/home\/alice/.test(s), s);
  assert.ok(s.includes('C:\\Users\\<user>\\AppData') && s.includes('<home>/.nexora') && s.includes('--username Bob'));
});

test('mclo.gs: запрос, ответ, ошибки и проверка адреса', async () => {
  let req; const ok = async (u, o) => { req = { u, o }; return { status: 200, json: async () => ({ success: true, id: 'abc', url: 'https://mclo.gs/abc' }) }; };
  const r = await uploadMclogs('line1\nline2', { fetchFn: ok, ua: 'T' });
  assert.equal(r.url, 'https://mclo.gs/abc'); assert.equal(req.u, 'https://api.mclo.gs/1/log');
  assert.equal(new URLSearchParams(req.o.body).get('content'), 'line1\nline2');
  await assert.rejects(uploadMclogs('  ', { fetchFn: ok }), /пуст/);
  await assert.rejects(uploadMclogs('x', { fetchFn: async () => ({ status: 400, json: async () => ({ success: false, error: 'Content is empty' }) }) }), /Content is empty/);
  await assert.rejects(uploadMclogs('x', { fetchFn: async () => ({ status: 200, json: async () => ({ success: true, url: 'https://evil.example/x' }) }) }), /неожиданный/);
  const big = Array.from({ length: 30000 }, (_, i) => 'l' + i).join('\n'); await uploadMclogs(big, { fetchFn: ok });
  assert.equal(new URLSearchParams(req.o.body).get('content').split('\n').length, 25000);
});
