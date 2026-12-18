'use strict';
// Статические проверки связности файлов: ничего не требует Electron и сети.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const main = read('main.js'), pre = read('preload.js'), html = read('renderer/index.html'), js = read('renderer/renderer.js') + '\n' + read('renderer/features.js'), pkg = JSON.parse(read('package.json'));

test('каждый $("#id") из renderer.js есть в разметке или в шаблонах JS', () => {
  const ids = new Set([...(html + js).matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const used = new Set([...js.matchAll(/\$\("#([A-Za-z][\w-]*)"\)/g)].map(m => m[1]));
  assert.deepEqual([...used].filter(u => !ids.has(u)), []);
});

test('каждый метод api.* из интерфейса есть в preload, каждый канал preload обработан в main.js', () => {
  const exposed = Object.fromEntries([...pre.matchAll(/(\w+):\s*inv\('([^']+)'\)/g)].map(m => [m[1], m[2]]));
  const handled = new Set([...main.matchAll(/ipcMain\.handle\('([^']+)'/g)].map(m => m[1]));
  const keys = new Set([...pre.matchAll(/(?:^|[,{]\s*)(\w+)\s*:/gm)].map(m => m[1])); // все свойства api, включая вспомогательные (pathOf)
  const used = new Set([...js.matchAll(/\bapi\.(\w+)/g)].map(m => m[1]));
  assert.deepEqual([...used].filter(u => u !== 'on' && !keys.has(u) && !/^mcsrvstat$/.test(u)), []);
  assert.deepEqual(Object.entries(exposed).filter(([, c]) => !handled.has(c)).map(([k]) => k), []);
});

test('события main → окно имеют подписчиков и наоборот', () => {
  const sent = new Set([...main.matchAll(/webContents\.send\('([^']+)'/g)].map(m => m[1]));
  const listened = new Set([...js.matchAll(/api\.on\("([^"]+)"/g)].map(m => m[1]));
  assert.deepEqual([...sent].filter(x => !listened.has(x)), []); assert.deepEqual([...listened].filter(x => !sent.has(x)), []);
});

test('CSP: скрипты только из файла, встроенных скриптов и обработчиков событий нет', () => {
  const meta = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html); assert.ok(meta, 'нет CSP');
  const dir = n => (meta[1].split(';').map(s => s.trim()).find(s => s.startsWith(n + ' ')) || '');
  assert.match(meta[1], /default-src 'none'/); assert.ok(dir('script-src').includes("'self'")); assert.ok(!/unsafe-inline|unsafe-eval|https?:/.test(dir('script-src')), dir('script-src'));
  assert.match(meta[1], /connect-src 'none'/); assert.match(meta[1], /object-src 'none'/); assert.match(meta[1], /frame-src 'none'/);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]; assert.ok(scripts.length >= 1);
  for (const s of scripts) { assert.match(s[1], /\bsrc="[^"]+"/); assert.equal(s[2].trim(), ''); }
  assert.deepEqual([...(html + js).matchAll(/\son[a-z]+\s*=\s*["']/g)].map(m => m[0]), [], 'встроенные обработчики событий запрещены CSP');
  assert.ok(!/\beval\s*\(|new Function\s*\(/.test(js));
});

test('main.js: аргументы JVM разбираются splitArgs, защита окна включена', () => {
  assert.ok(main.includes('...splitArgs(jvm)')); assert.ok(!/jvm[^\n]*\.split\(/.test(main));
  for (const s of ['setWindowOpenHandler', "'will-navigate'", 'setPermissionRequestHandler', 'sandbox: true', 'contextIsolation: true', 'nodeIntegration: false']) assert.ok(main.includes(s), s);
});

test('в сборку electron-builder попали все локальные модули и страница', () => {
  const files = new Set(pkg.build.files), need = [...main.matchAll(/require\('\.\/([\w-]+)'\)/g)].map(m => m[1] + '.js');
  assert.ok(need.length >= 4); assert.deepEqual(need.filter(f => !files.has(f)), []);
  for (const f of ['main.js', 'preload.js', 'renderer/**/*', 'package.json', 'build/icon.png']) assert.ok(files.has(f), f);
  assert.ok(fs.existsSync(path.join(root, 'renderer', 'renderer.js')));
});
