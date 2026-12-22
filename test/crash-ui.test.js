'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { explain } = require('../crash-explain');
const { taskbarProgress, restoreBounds } = require('../shell-ui');
const { CRASH, newsSince, FEAT_I18N } = require('../renderer/features');
const ids = t => explain(t).map(r => r.id);

test('краш Forge из-за ванильного jar в модульном пути (реальный лог пользователя)', () => {
  const log = 'Exception in thread "main"\njava.lang.module.ResolutionException: Modules minecraft and _1._20._1 export package com.mojang.blaze3d.platform to module create_things_and_misc\n\tat java.base/java.lang.module.Resolver.resolveFail(Resolver.java:901)';
  assert.deepEqual(ids(log), ['vanilla-module']);
  assert.deepEqual(explain('java.lang.module.ResolutionException: Modules a and b export package x.y to module c'), [{ id: 'split-package', args: ['a', 'b', 'x.y'] }]);
});
test('память, Java, аргументы, видеодрайвер, нативный сбой', () => {
  assert.deepEqual(ids('java.lang.OutOfMemoryError: Java heap space'), ['oom']);
  assert.deepEqual(ids('Could not reserve enough space for 8388608KB object heap'), ['heap-too-big']);
  assert.deepEqual(explain('java.lang.UnsupportedClassVersionError: a/B has been compiled by a more recent version of the Java Runtime (class file version 65.0)'), [{ id: 'java-old', args: ['21'] }]);
  assert.deepEqual(explain("Unrecognized VM option 'UseFoo'"), [{ id: 'bad-jvm-arg', args: ['UseFoo'] }]);
  assert.deepEqual(ids('GLFW error 65542: WGL: The driver does not appear to support OpenGL'), ['opengl']);
  assert.deepEqual(explain('# EXCEPTION_ACCESS_VIOLATION (0xc0000005)\n# Problematic frame:\n# C  [nvoglv64.dll+0x1234]'), [{ id: 'native-crash', args: ['nvoglv64.dll'] }]);
});
test('зависимости Forge и Fabric, дубликаты, mixin; общие признаки только без точной причины', () => {
  assert.deepEqual(explain("\tMod ID: 'create', Requested by: 'addon', Expected range: '[0.5,)', Actual version: '[MISSING]'"), [{ id: 'dep-missing', args: ['addon', 'create', '[0.5,)'] }]);
  assert.deepEqual(ids("Mod ID: 'geckolib', Requested by: 'm', Expected range: '[4,)', Actual version: '3.1'"), ['dep-version']);
  assert.deepEqual(explain("\t - Mod 'Sodium Extra' (sodium-extra) 0.5 requires any version of sodium, which is missing!"), [{ id: 'dep-missing', args: ['Sodium Extra', 'sodium', 'any version'] }]);
  assert.deepEqual(ids('net.minecraftforge.fml.loading.moddiscovery.DuplicateModsFoundException'), ['duplicate']);
  assert.deepEqual(explain('Mixin apply for mod coolmod failed x\njava.lang.NoSuchMethodError: foo'), [{ id: 'mixin', args: ['coolmod'] }]);
  assert.deepEqual(explain('java.lang.NoClassDefFoundError: net/foo/Bar'), [{ id: 'class-missing', args: ['net.foo.Bar'] }]);
  assert.deepEqual(explain('[main/INFO]: Stopping!'), []);
});
test('для каждой причины из crash-explain есть текст и переводы', () => {
  const src = require('fs').readFileSync(require.resolve('../crash-explain'), 'utf8');
  for (const id of new Set([...src.matchAll(/id: '([a-z-]+)'/g)].map(m => m[1]))) { assert.ok(CRASH[id], id); for (const k of CRASH[id]) assert.ok(FEAT_I18N[k], k); }
});
test('прогресс на панели задач', () => {
  assert.equal(taskbarProgress({ tasks: [] }).value, -1);
  assert.equal(taskbarProgress({ tasks: [{ state: 'done', done: 1, total: 1 }] }).value, -1);
  assert.equal(taskbarProgress({ tasks: [{ state: 'active', done: 25, total: 100 }, { state: 'active', done: 75, total: 100 }] }).value, 0.5);
  assert.equal(taskbarProgress({ tasks: [{ state: 'active', total: 0 }] }).mode, 'indeterminate');
  assert.equal(taskbarProgress({ paused: true, tasks: [{ state: 'active', done: 1, total: 2 }] }).mode, 'paused');
});
test('положение окна: восстанавливается только в пределах подключённых мониторов', () => {
  const area = [{ x: 0, y: 0, width: 1920, height: 1040 }];
  assert.deepEqual(restoreBounds(null, area), { width: 1100, height: 720, maximized: false });
  assert.deepEqual(restoreBounds({ x: 100, y: 50, width: 1300, height: 800, maximized: true }, area), { width: 1300, height: 800, maximized: true, x: 100, y: 50 });
  const gone = restoreBounds({ x: 3000, y: 50, width: 1300, height: 800 }, area); assert.equal(gone.x, undefined); assert.equal(gone.width, 1300);
  assert.equal(restoreBounds({ width: 10, height: 10 }, area).width, 720);
});
test('что нового: только непросмотренные версии не новее текущей', () => {
  const log = [{ v: '0.7.0' }, { v: '0.6.0' }, { v: '0.5.0' }], v = (s, c) => newsSince(log, s, c).map(e => e.v);
  assert.deepEqual(v('0.5.0', '0.6.0'), ['0.6.0']); assert.deepEqual(v('0.6.0', '0.6.0'), []);
  assert.deepEqual(v(undefined, '0.6.0'), ['0.6.0']); assert.deepEqual(v('0.5.0', '0.7.0'), ['0.7.0', '0.6.0']);
});
