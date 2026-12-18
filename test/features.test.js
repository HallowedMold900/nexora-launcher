'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { cleanUI, encodeTheme, decodeTheme, levelVisible, PRESETS, FEAT_I18N, UI_DEF } = require('../renderer/features');
const html = fs.readFileSync(path.join(__dirname, '../renderer/index.html'), 'utf8'), feat = fs.readFileSync(path.join(__dirname, '../renderer/features.js'), 'utf8');

test('фильтр уровней работает как «не ниже»', () => {
  assert.ok(levelVisible('D', 'all') && !levelVisible('D', 'I')); assert.ok(levelVisible('I', 'I') && !levelVisible('I', 'W'));
  assert.ok(levelVisible('W', 'W') && levelVisible('E', 'W') && !levelVisible('W', 'E'));
});

test('настройки оформления: мусор заменяется значениями по умолчанию, числа ограничиваются', () => {
  assert.deepEqual(cleanUI(null), UI_DEF); assert.deepEqual(cleanUI('x'), UI_DEF);
  const u = cleanUI({ radius: 'huge', font: 'comic', motion: 1, bgBlur: 999, bgDim: -5, css: 'a'.repeat(30000), bgUrl: 'https://evil.example/x.png' });
  assert.equal(u.radius, 'default'); assert.equal(u.font, 'roboto'); assert.equal(u.motion, true); assert.equal(u.bgBlur, 30); assert.equal(u.bgDim, 0); assert.equal(u.css.length, 20000); assert.equal(u.bgUrl, '');
  assert.equal(cleanUI({ bgUrl: 'file:///C:/Users/a/bg-1.png' }).bgUrl, 'file:///C:/Users/a/bg-1.png');
  assert.equal(cleanUI({ bgUrl: 'file:///x/a"); background:url(evil' }).bgUrl, '');
});

test('код темы: туда и обратно, кириллица в CSS, отказ на мусоре', () => {
  const t = { acc: '#00C853', amo: true, radius: 'sharp', font: 'mono', motion: true, bgBlur: 7, bgDim: 60, css: '.x::after{content:"Привет"}' };
  const code = encodeTheme(t); assert.match(code, /^nxt1:[A-Za-z0-9+/=]+$/);
  assert.deepEqual(decodeTheme(code), t);
  assert.equal(decodeTheme('nxt1:@@@'), null); assert.equal(decodeTheme('hello'), null); assert.equal(decodeTheme(''), null);
  assert.equal(decodeTheme('nxt1:' + Buffer.from(JSON.stringify({ acc: 'red', radius: 'x' })).toString('base64')).acc, '');
});

test('готовые темы: уникальные имена, корректные цвета, все названия переведены', () => {
  assert.equal(new Set(PRESETS.map(p => p.n)).size, PRESETS.length);
  for (const p of PRESETS) { assert.ok(p.acc === '' || /^#[0-9A-F]{6}$/i.test(p.acc)); if (p.n !== 'Nexora') assert.ok(FEAT_I18N[p.n], p.n); }
});

test('переводы: у каждой строки есть en и uk, плейсхолдеры совпадают', () => {
  for (const [k, v] of Object.entries(FEAT_I18N)) {
    assert.equal(v.length, 2, k); assert.ok(v[0] && v[1], k);
    const ph = s => (s.match(/\{\d\}/g) || []).sort().join(); assert.equal(ph(v[0]), ph(k), k); assert.equal(ph(v[1]), ph(k), k);
  }
});

test('каждый $("#id") и ключ перевода из features.js есть в разметке', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]).concat([...feat.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])));
  const used = [...feat.matchAll(/\$\('(#[A-Za-z][\w-]*)'\)/g)].map(m => m[1].slice(1)).filter(x => x !== 'userCss');
  assert.deepEqual([...new Set(used)].filter(u => !ids.has(u)), []);
  // видимые подписи новых блоков должны быть в таблице переводов (applyLang переводит текстовые узлы по точному совпадению)
  for (const id of ['condlg', 'kdlg', 'themeCard']) {
    const start = html.indexOf('id="' + id + '"'), end = [html.indexOf('\n      <div class="card">', start), html.indexOf('\n<div class="dlg"', start)].filter(x => x > 0).sort((a, b) => a - b)[0], chunk = html.slice(start, end);
    const texts = [...chunk.matchAll(/>([^<>]{2,})</g)].map(m => m[1].trim()).filter(t => /[А-Яа-я]/.test(t));
    assert.deepEqual(texts.filter(t => !FEAT_I18N[t] && !(t in {})), [], id);
  }
});

test('диалоги консоли и проверки стоят в разметке раньше окна подтверждения (порядок слоёв и Esc)', () => {
  const at = id => html.indexOf('id="' + id + '"'); assert.ok(at('condlg') < at('cdlg') && at('kdlg') < at('cdlg'));
});
