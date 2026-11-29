'use strict';
/*
 * Хранилище аккаунтов Nexora Launcher.
 * Не зависит от Electron: шифрование, генерация id и uuid автономных аккаунтов передаются снаружи,
 * поэтому модуль можно проверить обычными тестами (npm test).
 *
 * Типы записей:
 *   ms      — Microsoft:  { id, type, name, uuid, skins, capes, refresh, token, exp }
 *   ely     — Ely.by:     { id, type, name, uuid, clientToken, token, oauth, exp, refresh }
 *   offline — автономный: { id, type, name, uuid }
 * Секреты (refresh, token) на диске лежат в зашифрованном виде; token Microsoft не сохраняется вовсе.
 */
const fs = require('fs'), path = require('path');

const NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const TYPES = ['ms', 'ely', 'offline'];

function ser(a, enc) {
  if (a.type === 'ms') return { id: a.id, type: 'ms', name: a.name, uuid: a.uuid, skins: a.skins || [], capes: a.capes || [], refresh: enc(a.refresh || '') };
  if (a.type === 'ely') return { id: a.id, type: 'ely', name: a.name, uuid: a.uuid, clientToken: a.clientToken, token: enc(a.token || ''), oauth: !!a.oauth, exp: a.exp || 0, refresh: a.refresh ? enc(a.refresh) : '' };
  return { id: a.id, type: 'offline', name: a.name, uuid: a.uuid };
}

function des(j, dec) {
  if (!j || !TYPES.includes(j.type) || !j.name) return null;
  if (j.type === 'ms') return { ...j, skins: j.skins || [], capes: j.capes || [], refresh: dec(j.refresh), token: null, exp: 0 };
  if (j.type === 'ely') return { ...j, token: dec(j.token), refresh: j.refresh ? dec(j.refresh) : '' };
  return { ...j };
}

function createStore({ file, enc, dec, newId, offlineUuid, legacy }) {
  let list = [], active = null;

  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + '.tmp'; // сначала во временный файл, потом переименование: сбой записи не оставит пустой список
    fs.writeFileSync(tmp, JSON.stringify({ v: 1, active, list: list.map(a => ser(a, enc)) }));
    fs.renameSync(tmp, file);
  }

  // Перенос со старого формата: account.json (Microsoft), ely.json, active.json и ник автономного режима
  function migrate() {
    const L = (typeof legacy === 'function' ? legacy() : legacy) || {}, out = [];
    let ms = null, el = null, off = null;
    try { if (L.ms && L.ms.refresh) { ms = { ...des({ ...L.ms, type: 'ms' }, dec), id: newId() }; out.push(ms); } } catch { ms = null; }
    try { if (L.ely && L.ely.token) { el = { ...des({ ...L.ely, type: 'ely' }, dec), id: newId() }; out.push(el); } } catch { el = null; }
    const nick = String(L.nick || '').trim();
    if (NAME_RE.test(nick) && (!out.length || L.active === 'offline')) off = { id: newId(), type: 'offline', name: nick, uuid: offlineUuid(nick) };
    else if (!out.length) off = { id: newId(), type: 'offline', name: 'Steve', uuid: offlineUuid('Steve') };
    if (off) out.push(off);
    list = out;
    active = (L.active === 'ely' && el) ? el.id : (L.active === 'ms' && ms) ? ms.id : (L.active === 'offline' && off) ? off.id : (ms || el || off || {}).id || null;
    save();
  }

  function load() {
    let raw = null;
    try { raw = fs.readFileSync(file, 'utf8'); } catch {}
    if (raw !== null) {
      try {
        const j = JSON.parse(raw); list = [];
        for (const x of j.list || []) { try { const a = des(x, dec); if (a && a.id) list.push(a); } catch {} } // запись, которую не удалось расшифровать, пропускаем
        active = list.some(a => a.id === j.active) ? j.active : null;
        return;
      } catch { try { fs.renameSync(file, file + '.bad'); } catch {} } // файл повреждён — сохраняем копию и начинаем заново
    }
    migrate();
  }

  const get = id => list.find(a => a.id === id) || null;

  // Добавляет аккаунт или обновляет уже существующий с тем же uuid (повторный вход не плодит дубликатов)
  function upsert(rec, makeActive = true) {
    rec = { ...rec };
    const i = rec.uuid ? list.findIndex(x => x.type === rec.type && x.uuid === rec.uuid) : -1;
    if (i >= 0) { rec.id = list[i].id; list[i] = rec; } else { rec.id = rec.id || newId(); list.push(rec); }
    if (makeActive || !active) active = rec.id;
    save(); return rec;
  }

  function addOffline(name) {
    name = String(name || '').trim();
    if (!NAME_RE.test(name)) throw new Error('Ник: 3–16 символов, только латиница, цифры и _');
    if (list.some(a => a.type === 'offline' && a.name.toLowerCase() === name.toLowerCase())) throw new Error('Такой автономный аккаунт уже есть');
    const rec = { id: newId(), type: 'offline', name, uuid: offlineUuid(name) };
    list.push(rec); if (!active) active = rec.id;
    save(); return rec;
  }

  function select(id) {
    if (id !== null && !get(id)) throw new Error('Аккаунт не найден');
    active = id; save();
  }

  function remove(id) {
    const i = list.findIndex(a => a.id === id); if (i < 0) return;
    list.splice(i, 1);
    if (active === id) active = list.length ? list[Math.min(i, list.length - 1)].id : null; // берём соседний, чтобы запуск продолжал работать
    save();
  }

  function move(id, dir) {
    const i = list.findIndex(a => a.id === id), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]]; save();
  }

  return { load, save, get, upsert, addOffline, select, remove, move, all: () => list, activeId: () => active, active: () => get(active) };
}

module.exports = { createStore, NAME_RE };
