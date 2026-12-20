'use strict';
/*
 * Разбор строки аргументов JVM из настроек: "-Xss1M -Dname=\"значение с пробелом\" '-Dpath=C:\Program Files\x'".
 * Пробелы разделяют аргументы; двойные и одинарные кавычки собирают текст с пробелами в один аргумент (кавычки убираются).
 * Обратный слеш — обычный символ (пути Windows), кроме \" — это литеральная кавычка.
 * Незакрытая кавычка не ошибка: аргумент берёт остаток строки.
 */
const MAX_ARGS = 200, MAX_LEN = 4096;

function splitArgs(str) {
  if (str == null) return [];
  str = String(str).slice(0, 20000);
  const out = []; let cur = '', has = false, q = null;
  const push = () => { if (has && out.length < MAX_ARGS) out.push(cur.slice(0, MAX_LEN)); cur = ''; has = false; };
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === '\\' && str[i + 1] === '"') { cur += '"'; has = true; i++; continue; }
    if (q) { if (c === q) q = null; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; has = true; continue; }
    if (/\s/.test(c)) { push(); continue; }
    if (c === '\0') continue;
    cur += c; has = true;
  }
  push();
  return out;
}

/*
 * У Forge и NeoForge в JVM-аргументах есть -DignoreList=…,${version_name}.jar: эти файлы загрузчик не берёт в модульный путь.
 * После слияния с ванильной версией version_name — это имя Forge-версии («1.20.1-forge-47.3.1»), а в classpath лежит
 * ванильный клиент («1.20.1.jar»). Он не попадает в список игнорируемых, становится модулем «_1._20._1» и конфликтует
 * с модулем minecraft: «Modules minecraft and _1._20._1 export package …». Добавляем имя реального jar клиента в список.
 */
function ignoreClientJar(arg, clientJarFile) {
  const P = '-DignoreList=';
  if (typeof arg !== 'string' || !arg.startsWith(P) || !clientJarFile) return arg;
  const items = arg.slice(P.length).split(',');
  return items.includes(clientJarFile) ? arg : P + [...items, clientJarFile].join(',');
}

module.exports = { splitArgs, ignoreClientJar };
