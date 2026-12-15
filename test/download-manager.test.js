'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { DownloadManager } = require('../download-manager');

// управляемые часы: sleep просто сдвигает время
const clock = () => { let t = 1000; return { now: () => t, sleep: async ms => { t += ms; }, adv: ms => { t += ms; }, get t() { return t; } }; };

test('без ограничений куски проходят сразу', async () => {
  const c = clock(), d = new DownloadManager({ now: c.now, sleep: c.sleep });
  const t0 = c.t; for (let i = 0; i < 5; i++) await d.chunk(1 << 20);
  assert.equal(c.t, t0);
});

test('лимит скорости: 5 кусков по 20 КБ при 200 КБ/с занимают 400 мс', async () => {
  const c = clock(), d = new DownloadManager({ now: c.now, sleep: c.sleep }); d.setLimit(200000);
  const t0 = c.t; for (let i = 0; i < 5; i++) await d.chunk(20000);
  assert.equal(c.t - t0, 400);
});

test('лимит общий для параллельных загрузок', async () => {
  const c = clock(), d = new DownloadManager({ now: c.now, sleep: c.sleep }); d.setLimit(200000);
  const t0 = c.t, one = async () => { for (let i = 0; i < 3; i++) await d.chunk(20000); };
  await Promise.all([one(), one()]);
  assert.equal(c.t - t0, 500); // 6 кусков по 100 мс, первый без ожидания
});

test('setLimit(0) и мусорные значения снимают ограничение', () => {
  const d = new DownloadManager(); d.setLimit(1000); assert.equal(d.limit, 1000);
  d.setLimit(0); assert.equal(d.limit, 0); d.setLimit(-5); assert.equal(d.limit, 0); d.setLimit('abc'); assert.equal(d.limit, 0);
});

test('пауза держит загрузку до возобновления', async () => {
  const d = new DownloadManager(); d.pause(); let passed = false;
  const p = d.chunk(10).then(() => { passed = true; });
  await new Promise(r => setTimeout(r, 40)); assert.equal(passed, false);
  d.resume(); await p; assert.equal(passed, true);
});

test('пауза, поставленная во время ожидания лимита, тоже действует', async () => {
  const d = new DownloadManager({ sleep: async () => { d.pause(); } }); d.setLimit(10); // первый кусок «ждёт» и ставит паузу
  await d.chunk(5); let n = 0; const p = d.chunk(5).then(() => { n++; });
  await new Promise(r => setTimeout(r, 30)); assert.equal(n, 0); d.resume(); await p; assert.equal(n, 1);
});

test('повторные pause/resume безопасны', async () => {
  const d = new DownloadManager(); d.resume(); d.pause(); d.pause(); assert.equal(d.paused, true); d.resume(); d.resume(); assert.equal(d.paused, false);
  await d.chunk(1);
});

test('скорость считается по последним 3 секундам', async () => {
  const c = clock(), d = new DownloadManager({ now: c.now, sleep: c.sleep });
  await d.chunk(3000); c.adv(1000); await d.chunk(3000); c.adv(1000);
  assert.equal(d.speed(), 3000); // 6000 Б за 2 с
  c.adv(5000); assert.equal(d.speed(), 0);
});

test('задачи: прогресс, завершение, ошибка', () => {
  const ev = []; const d = new DownloadManager({ emit: s => ev.push(s) });
  const a = d.start('Мод', { unit: 'bytes' }); a.update(50, 100, 'x.jar');
  let s = d.snapshot(); assert.equal(s.active, 1); assert.deepEqual([s.tasks[0].done, s.tasks[0].total, s.tasks[0].label], [50, 100, 'x.jar']);
  a.finish(); s = d.snapshot(); assert.equal(s.tasks[0].state, 'done'); assert.equal(s.tasks[0].done, 100); assert.equal(s.active, 0);
  a.update(1, 5); assert.equal(d.snapshot().tasks[0].done, 100); // завершённую не трогаем
  const b = d.start('Игра'); b.fail(new Error('нет сети')); s = d.snapshot();
  assert.equal(s.tasks[1].state, 'error'); assert.equal(s.tasks[1].error, 'нет сети'); assert.equal(s.tasks[1].retryable, false);
  assert.ok(ev.length >= 4);
});

test('повтор: замыкание запускается, упавшая задача убирается из списка', async () => {
  const d = new DownloadManager(); let ran = 0;
  const t = d.start('Обновление', { retry: async () => { ran++; } }); t.fail('сбой');
  assert.equal(d.snapshot().tasks[0].retryable, true);
  assert.equal(d.retry(t.id), true); await new Promise(r => setImmediate(r));
  assert.equal(ran, 1); assert.equal(d.snapshot().tasks.length, 0);
  assert.equal(d.retry(t.id), false); assert.equal(d.retry(999), false);
  const u = d.start('Активная', { retry: () => {} }); assert.equal(d.retry(u.id), false); // повторять можно только упавшее
});

test('повтор из замыкания, которое само падает, не роняет процесс', async () => {
  const d = new DownloadManager(); const t = d.start('X', { retry: async () => { throw new Error('опять'); } }); t.fail('1');
  d.retry(t.id); await new Promise(r => setImmediate(r));
});

test('сообщения о повторных попытках видны в задаче', () => {
  const d = new DownloadManager(); const t = d.start('Игра'); t.retrying('lib.jar', 2, 3, 'ECONNRESET');
  const s = d.snapshot().tasks[0]; assert.equal(s.tries, 1); assert.match(s.label, /2\/3.*lib\.jar/); assert.equal(s.warn, 'ECONNRESET');
  t.finish(); assert.equal(d.snapshot().tasks[0].warn, '');
});

test('список ограничен, активные задачи не вытесняются; «очистить» оставляет активные', () => {
  const d = new DownloadManager({ keep: 3 }); const act = d.start('активная');
  for (let i = 0; i < 6; i++) d.start('т' + i).finish();
  const s = d.snapshot(); assert.ok(s.tasks.length <= 4); assert.ok(s.tasks.some(x => x.id === act.id));
  d.clear(); assert.deepEqual(d.snapshot().tasks.map(x => x.id), [act.id]);
});

test('события: смена состояния уходит сразу, частые обновления прореживаются, последнее не теряется', async () => {
  const ev = []; const d = new DownloadManager({ emit: s => ev.push(s) });
  const t = d.start('A'); const base = ev.length;
  for (let i = 1; i <= 50; i++) t.update(i, 50);
  assert.ok(ev.length - base < 5, 'слишком много событий: ' + (ev.length - base));
  await new Promise(r => setTimeout(r, 220));
  assert.equal(ev[ev.length - 1].tasks[0].done, 50);
  d.pause(); assert.equal(ev[ev.length - 1].paused, true);
});

test('ошибка в обработчике событий не ломает загрузку', async () => {
  const d = new DownloadManager({ emit: () => { throw new Error('окно закрыто'); } }); d.start('X').update(1, 2); await d.chunk(1);
});

test('ленивая задача: без скачивания в списке её нет, при активации появляется с последним прогрессом', () => {
  const d = new DownloadManager(); const l = d.lazy('Minecraft 1.21', { unit: 'percent' });
  l.update(30, 100, 'Загрузка библиотек'); l.finish();
  assert.equal(d.snapshot().tasks.length, 0); assert.equal(l.active, false);
  const l2 = d.lazy('Minecraft 1.21', { unit: 'percent' }); l2.update(42, 100, 'Загрузка ассетов'); l2.activate();
  const s = d.snapshot().tasks[0]; assert.equal(s.done, 42); assert.equal(s.label, 'Загрузка ассетов'); assert.equal(l2.active, true);
  l2.update(80, 100, 'x'); assert.equal(d.snapshot().tasks[0].done, 80); l2.finish(); assert.equal(d.snapshot().tasks[0].state, 'done');
});

test('ленивая задача: ошибка до активации не создаёт строку, после — показывается; повтор активирует сам', () => {
  const d = new DownloadManager(); d.lazy('A').fail(new Error('нет аккаунта')); assert.equal(d.snapshot().tasks.length, 0);
  const l = d.lazy('B'); l.activate(); l.fail(new Error('обрыв')); assert.equal(d.snapshot().tasks[0].state, 'error');
  const l3 = d.lazy('C'); l3.retrying('f.jar', 2, 3, 'ECONNRESET'); assert.equal(d.snapshot().tasks.length, 2); assert.equal(d.snapshot().tasks[1].tries, 1);
});
