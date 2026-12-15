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

module.exports = { splitArgs };
