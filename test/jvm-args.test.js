'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { splitArgs } = require('../jvm-args');

test('обычные аргументы по пробелам, лишние пробелы, табы и переводы строк', () => {
  assert.deepEqual(splitArgs('-XX:+UseG1GC -Xss1M'), ['-XX:+UseG1GC', '-Xss1M']);
  assert.deepEqual(splitArgs('  -a \t -b\r\n-c  '), ['-a', '-b', '-c']);
  assert.deepEqual(splitArgs(''), []); assert.deepEqual(splitArgs('   '), []); assert.deepEqual(splitArgs(null), []); assert.deepEqual(splitArgs(undefined), []);
});

test('кавычки собирают аргумент с пробелами (двойные и одинарные)', () => {
  assert.deepEqual(splitArgs('-Dname="значение с пробелом" -Xss1M'), ['-Dname=значение с пробелом', '-Xss1M']);
  assert.deepEqual(splitArgs(`-Dp='C:\\Program Files\\Java' -x`), ['-Dp=C:\\Program Files\\Java', '-x']);
  assert.deepEqual(splitArgs('"-Dfoo=a b"'), ['-Dfoo=a b']);
  assert.deepEqual(splitArgs('-Dx="a b"c'), ['-Dx=a bc']);
});

test('вложенные кавычки другого вида и экранированная кавычка', () => {
  assert.deepEqual(splitArgs(`-Da="it's fine" -Db='say "hi"'`), ["-Da=it's fine", '-Db=say "hi"']);
  assert.deepEqual(splitArgs('-Dq=a\\"b'), ['-Dq=a"b']);
});

test('пути Windows: обратные слеши остаются как есть', () => {
  assert.deepEqual(splitArgs('-Dfile=C:\\Users\\me\\x.txt'), ['-Dfile=C:\\Users\\me\\x.txt']);
  assert.deepEqual(splitArgs('"-javaagent:C:\\my dir\\agent.jar=opt"'), ['-javaagent:C:\\my dir\\agent.jar=opt']);
});

test('незакрытая кавычка берёт остаток строки, пустые кавычки дают пустой аргумент', () => {
  assert.deepEqual(splitArgs('-a "b c'), ['-a', 'b c']);
  assert.deepEqual(splitArgs('-Dx="" -y'), ['-Dx=', '-y']);
  assert.deepEqual(splitArgs('"" -y'), ['', '-y']);
});

test('нулевые байты отбрасываются, число и длина аргументов ограничены', () => {
  assert.deepEqual(splitArgs('-a\0b -c'), ['-ab', '-c']);
  assert.equal(splitArgs(Array.from({ length: 500 }, (_, i) => '-D' + i).join(' ')).length, 200);
  assert.equal(splitArgs('-D' + 'x'.repeat(10000))[0].length, 4096);
});

test('ignoreClientJar: имя ванильного jar добавляется в -DignoreList (крэш Forge «Modules minecraft and _1._20._1 export package»)', () => {
  const { ignoreClientJar } = require('../jvm-args');
  const forge = '-DignoreList=bootstraplauncher,securejarhandler,asm,fmlcore,forge-,1.20.1-forge-47.3.1.jar';
  assert.equal(ignoreClientJar(forge, '1.20.1.jar'), forge + ',1.20.1.jar');
  assert.equal(ignoreClientJar(forge + ',1.20.1.jar', '1.20.1.jar'), forge + ',1.20.1.jar'); // не дублируем
  for (const a of ['-Xmx2G', '-DlibraryDirectory=/x', '-DignoreListX=a', 'net.minecraftforge.bootstrap.Main']) assert.equal(ignoreClientJar(a, '1.20.1.jar'), a);
  assert.equal(ignoreClientJar(forge, ''), forge); assert.equal(ignoreClientJar(undefined, 'x.jar'), undefined);
});
