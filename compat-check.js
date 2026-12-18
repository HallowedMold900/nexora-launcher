'use strict';
/* Проверка совместимости модов: читает описания из jar (Fabric, Quilt, Forge, NeoForge) и ищет типичные причины краша при запуске. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

/* ---------- zip: читаем только оглавление и нужные файлы ---------- */
function openZip(size, readAt) {
  const tl = Math.min(size, 65557), tail = readAt(size - tl, tl);
  let e = tail.length - 22; while (e >= 0 && tail.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  const n = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
  if (cdOff === 0xffffffff) throw new Error('zip64');
  const cd = readAt(cdOff, cdSize), ents = new Map(); let p = 0;
  for (let i = 0; i < n && p + 46 <= cd.length && cd.readUInt32LE(p) === 0x02014b50; i++) {
    const nl = cd.readUInt16LE(p + 28), el = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32);
    ents.set(cd.toString('utf8', p + 46, p + 46 + nl), { method: cd.readUInt16LE(p + 10), cs: cd.readUInt32LE(p + 20), us: cd.readUInt32LE(p + 24), lo: cd.readUInt32LE(p + 42) });
    p += 46 + nl + el + cl;
  }
  return {
    names: () => [...ents.keys()], has: n => ents.has(n),
    read(name, limit = 32 * 1024 * 1024) {
      const x = ents.get(name); if (!x || x.us > limit) return null;
      const lh = readAt(x.lo, 30), ds = x.lo + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28), raw = readAt(ds, x.cs);
      return x.method === 8 ? zlib.inflateRawSync(raw) : x.method === 0 ? raw : null;
    }
  };
}
const zipOfBuffer = b => openZip(b.length, (o, l) => b.subarray(o, o + l));
function zipOfFile(file) {
  const fd = fs.openSync(file, 'r');
  try { return { z: openZip(fs.fstatSync(fd).size, (o, l) => { const b = Buffer.alloc(l); fs.readSync(fd, b, 0, l, o); return b; }), done: () => fs.closeSync(fd) }; } catch (e) { fs.closeSync(fd); throw e; }
}
// Для файла читаем всё, что нужно, пока дескриптор открыт
function withZipFile(file, f) { const { z, done } = zipOfFile(file); try { return f(z); } finally { done(); } }

/* ---------- версии и диапазоны ---------- */
function parseVer(s) {
  const m = /^v?(\d+(?:\.\d+)*)(?:[-+_](.*))?$/.exec(String(s ?? '').trim());
  if (!m || /\$\{/.test(String(s))) return null;
  return { n: m[1].split('.').map(Number), pre: m[2] && /^[A-Za-z]/.test(m[2]) ? m[2] : '' };
}
function cmpVer(a, b) {
  const k = Math.max(a.n.length, b.n.length);
  for (let i = 0; i < k; i++) { const d = (a.n[i] || 0) - (b.n[i] || 0); if (d) return d < 0 ? -1 : 1; }
  if (a.pre === b.pre) return 0; if (!a.pre) return 1; if (!b.pre) return -1; return a.pre < b.pre ? -1 : 1;
}
/* null — версию или диапазон разобрать не удалось: такую проверку пропускаем, чтобы не плодить ложные ошибки */
function fabricMatch(version, range) {
  if (Array.isArray(range)) { const r = range.map(x => fabricMatch(version, x)); return r.includes(true) ? true : r.every(x => x === null) ? null : r.includes(null) ? null : false; }
  const v = parseVer(version); if (!v) return null;
  const alts = String(range ?? '*').split('||'); let unknown = false;
  for (const alt of alts) {
    const parts = alt.trim().split(/\s+/).filter(Boolean); let ok = true;
    for (const part of parts) {
      const m = /^(>=|<=|>|<|=|~|\^)?(.*)$/.exec(part), op = m[1] || '=', body = m[2];
      if (body === '*' || body === '' || body === 'x') continue;
      const wild = /^(\d+(?:\.\d+)*)(?:\.[xX*])?$/.exec(body), pv = parseVer(body.replace(/\.[xX*]$/, ''));
      if (!pv) { unknown = true; continue; }
      const len = pv.n.length, hasWild = /[xX*]$/.test(body) || (op === '=' && len < 3 && wild);
      const up = (idx) => ({ n: [...pv.n.slice(0, idx), (pv.n[idx] || 0) + 1], pre: '' });
      let r;
      if (op === '>=') r = cmpVer(v, pv) >= 0; else if (op === '<=') r = hasWild ? cmpVer(v, up(len - 1)) < 0 : cmpVer(v, pv) <= 0;
      else if (op === '>') r = hasWild ? cmpVer(v, up(len - 1)) >= 0 : cmpVer(v, pv) > 0; else if (op === '<') r = cmpVer(v, pv) < 0;
      else if (op === '~') r = cmpVer(v, pv) >= 0 && cmpVer(v, up(Math.min(len, 2) - 1)) < 0;
      else if (op === '^') r = cmpVer(v, pv) >= 0 && cmpVer(v, up(pv.n[0] === 0 && len > 1 ? 1 : 0)) < 0;
      else r = hasWild ? cmpVer(v, pv) >= 0 && cmpVer(v, up(len - 1)) < 0 : cmpVer(v, pv) === 0;
      if (!r) { ok = false; break; }
    }
    if (ok) return unknown ? null : true;
  }
  return unknown ? null : false;
}
/* Maven-диапазоны Forge/NeoForge: [1.20.1,1.21), (,2.0], [47,), одиночная версия — «подойдёт любая» */
function mavenMatch(version, range) {
  const v = parseVer(version); if (!v) return null;
  const r = String(range ?? '').trim(); if (!r) return true;
  const re = /([\[(])\s*([^,\])]*?)\s*(?:,\s*([^\])]*?)\s*)?([\])])/g; let m, any = false;
  while ((m = re.exec(r))) {
    any = true;
    const [, lo, a, b, hi] = m, A = a ? parseVer(a) : null, B = b === undefined ? (hi === ']' ? A : null) : (b ? parseVer(b) : null);
    if ((a && !A) || (b && !B)) return null;
    let ok = true;
    if (A) { const c = cmpVer(v, A); if (lo === '[' ? c < 0 : c <= 0) ok = false; }
    if (B && b !== undefined) { const c = cmpVer(v, B); if (hi === ']' ? c > 0 : c >= 0) ok = false; }
    if (b === undefined && hi === ']' && A && cmpVer(v, A) !== 0) ok = false; // [1.2] — ровно эта версия
    if (ok) return true;
  }
  return any ? false : true;
}

/* ---------- TOML (достаточно для mods.toml) ---------- */
function parseToml(text) {
  const root = {}; let cur = root, multi = null;
  const target = (p, arr) => { let o = root; const ks = p.split('.').map(s => s.trim().replace(/^["']|["']$/g, ''));
    ks.forEach((k, i) => { const last = i === ks.length - 1; if (last && arr) { (o[k] = Array.isArray(o[k]) ? o[k] : []).push(o = {}); } else { const nx = o[k]; o = Array.isArray(nx) ? nx[nx.length - 1] : (o[k] ??= {}); } }); return o; };
  for (let raw of String(text).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (multi) { if (raw.includes(multi)) multi = null; continue; }
    const line = raw.trim(); if (!line || line[0] === '#') continue;
    let m;
    if ((m = /^\[\[([^\]]+)\]\]\s*(#.*)?$/.exec(line))) { cur = target(m[1], true); continue; }
    if ((m = /^\[([^\]]+)\]\s*(#.*)?$/.exec(line))) { cur = target(m[1], false); continue; }
    if (!(m = /^([\w."'-]+)\s*=\s*(.*)$/.exec(line))) continue;
    const key = m[1].replace(/^["']|["']$/g, ''); let val = m[2].trim();
    if (val.startsWith('"""') || val.startsWith("'''")) { const q = val.slice(0, 3); if (!val.slice(3).includes(q)) multi = q; cur[key] = ''; continue; }
    if (val[0] === '"' || val[0] === "'") { const q = val[0]; let i = 1, s = ''; while (i < val.length && val[i] !== q) { if (q === '"' && val[i] === '\\') { s += val[i + 1] ?? ''; i += 2; } else s += val[i++]; } cur[key] = s; }
    else { val = val.replace(/\s+#.*$/, ''); cur[key] = val === 'true' ? true : val === 'false' ? false : /^-?\d+$/.test(val) ? +val : val; }
  }
  return root;
}

function parseJson(buf) {
  let t = buf.toString('utf8').replace(/^\uFEFF/, '');
  try { return JSON.parse(t); } catch { /* Fabric терпит комментарии и лишние запятые */ }
  t = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1');
  return JSON.parse(t);
}

/* ---------- чтение описания мода ---------- */
const asArr = x => (x == null ? [] : Array.isArray(x) ? x : [x]);
const idOf = x => (typeof x === 'string' ? x : x && x.id);
function fabricMod(j) {
  const dep = o => Object.entries(o || {}).map(([id, range]) => ({ id, range }));
  return { id: j.id, version: j.version, name: j.name || j.id, provides: asArr(j.provides).map(idOf).filter(Boolean),
    depends: dep(j.depends), breaks: dep(j.breaks), conflicts: dep(j.conflicts) };
}
function quiltMod(j) {
  const q = j.quilt_loader || {}, rng = d => (typeof d === 'string' ? { id: d } : { id: d.id, range: d.versions, optional: d.optional, unless: d.unless });
  const keep = d => d.id && !d.unless && (d.range == null || typeof d.range === 'string' || Array.isArray(d.range));
  return { id: q.id, version: q.version, name: (q.metadata && q.metadata.name) || q.id, provides: asArr(q.provides).map(idOf).filter(Boolean),
    depends: asArr(q.depends).map(rng).filter(keep), breaks: asArr(q.breaks).map(rng).filter(keep), conflicts: [] };
}
function tomlMods(t, manifestVersion) {
  const fix = v => (typeof v === 'string' && /\$\{file\.jarVersion\}/.test(v) ? manifestVersion || null : v);
  return asArr(t.mods).filter(m => m && m.modId).map(m => {
    const deps = asArr(t.dependencies && t.dependencies[m.modId]), o = { id: m.modId, version: fix(m.version), name: m.displayName || m.modId, provides: [], depends: [], breaks: [], conflicts: [] };
    for (const d of deps) {
      if (!d || !d.modId || /^server$/i.test(d.side || '')) continue; // серверные зависимости клиенту не нужны
      const type = String(d.type || (d.mandatory === false ? 'optional' : d.mandatory === true ? 'required' : 'required')).toLowerCase(), e = { id: d.modId, range: d.versionRange };
      if (type === 'required') o.depends.push(e); else if (type === 'incompatible') o.breaks.push(e); else if (type === 'discouraged') o.conflicts.push(e);
    }
    return o;
  });
}
function manifestVer(z) { const b = z.has('META-INF/MANIFEST.MF') && z.read('META-INF/MANIFEST.MF', 1 << 20); const m = b && /^Implementation-Version:\s*(.+?)\s*$/m.exec(b.toString('utf8')); return m ? m[1] : null; }

/* kinds: что нашли в jar; ids: идентификаторы вложенных jar (jar-in-jar) */
function readJar(z, depth = 0) {
  const info = { kinds: {}, nested: [] };
  try {
    if (z.has('fabric.mod.json')) { const j = parseJson(z.read('fabric.mod.json')); if (j && j.id) info.kinds.fabric = [fabricMod(j)]; }
    if (z.has('quilt.mod.json')) { const j = parseJson(z.read('quilt.mod.json')); if (j && j.quilt_loader && j.quilt_loader.id) info.kinds.quilt = [quiltMod(j)]; }
    const mv = manifestVer(z);
    if (z.has('META-INF/neoforge.mods.toml')) info.kinds.neoforge = tomlMods(parseToml(z.read('META-INF/neoforge.mods.toml').toString('utf8')), mv);
    if (z.has('META-INF/mods.toml')) info.kinds.forge = tomlMods(parseToml(z.read('META-INF/mods.toml').toString('utf8')), mv);
    if (z.has('mcmod.info')) { let j = parseJson(z.read('mcmod.info')); j = Array.isArray(j) ? j : asArr(j && j.modList); const L = j.filter(x => x && x.modid).map(x => ({ id: x.modid, version: x.version, name: x.name || x.modid, provides: [], depends: [], breaks: [], conflicts: [] })); if (L.length) info.kinds.legacy = L; }
  } catch (e) { info.error = String(e.message || e); }
  if (depth < 2) {
    const inner = z.names().filter(n => /^META-INF\/(jars|jarjar)\/[^/]+\.jar$/.test(n)).slice(0, 64);
    for (const n of inner) {
      try { const b = z.read(n, 24 * 1024 * 1024); if (!b) continue; const sub = readJar(zipOfBuffer(b), depth + 1);
        for (const list of Object.values(sub.kinds)) for (const m of list) info.nested.push({ id: m.id, version: m.version, provides: m.provides });
        info.nested.push(...sub.nested); } catch { /* повреждённый вложенный jar не мешает проверке */ }
    }
  }
  return info;
}

const cache = new Map();
function readModFile(file) {
  const st = fs.statSync(file), key = file + '|' + st.size + '|' + st.mtimeMs, c = cache.get(key); if (c) return c;
  let info; try { info = withZipFile(file, z => readJar(z)); } catch (e) { info = { kinds: {}, nested: [], error: 'zip' }; }
  if (cache.size > 2000) cache.clear(); cache.set(key, info); return info;
}

/* ---------- анализ ---------- */
const BUILTIN = new Set(['minecraft', 'java', 'fabricloader', 'quilt_loader', 'forge', 'neoforge', 'fml', 'javafml', 'lowcodefml', 'mixin']);
const KNOWN_CONFLICTS = [['optifabric', 'sodium'], ['optifabric', 'iris'], ['rubidium', 'embeddium']];
const KIND_NAME = { fabric: 'Fabric', quilt: 'Quilt', forge: 'Forge', neoforge: 'NeoForge', legacy: 'Forge' };
const pref = (loader, mc) => {
  const v = parseVer(mc), old = v && cmpVer(v, parseVer('1.20.2')) < 0;
  return ({ Fabric: ['fabric'], Quilt: ['quilt', 'fabric'], Forge: ['forge', 'legacy'], NeoForge: old ? ['neoforge', 'forge'] : ['neoforge'] })[loader] || [];
};
const forgeVersion = lv => { const m = String(lv || '').match(/\d+(?:\.\d+)+/g); return m ? m[m.length - 1] : null; };
const rangeText = r => (Array.isArray(r) ? r.join(' | ') : String(r ?? '')).trim();

async function analyze({ dir, mc, loader, lv }) {
  const out = { loader, mc, mods: 0, issues: [] }, add = (sev, code, f, args = [], fix) => out.issues.push({ sev, code, file: f, args: args.map(String), fix });
  let names = []; try { names = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile() && /\.jar(\.disabled)?$/i.test(e.name)).map(e => e.name).sort(); } catch { return out; }
  const files = []; let i = 0;
  for (const n of names) {
    if (++i % 25 === 0) await new Promise(r => setImmediate(r));
    const on = !/\.disabled$/i.test(n); let info; try { info = readModFile(path.join(dir, n)); } catch { info = { kinds: {}, nested: [], error: 'read' }; }
    files.push({ name: n, on, info });
  }
  out.mods = files.filter(f => f.on).length;
  if (loader === 'Vanilla' || !loader) { if (out.mods) add('warn', 'vanilla', null); return out; }
  const order = pref(loader, mc), providers = new Map(), disabledProv = new Map();
  const reg = (map, id, rec) => { if (!id) return; (map.get(id) || map.set(id, []).get(id)).push(rec); };
  for (const f of files) {
    const kind = order.find(k => f.info.kinds[k]);
    if (!kind) {
      if (f.on) { const found = Object.keys(f.info.kinds); if (found.length) add('error', 'wrong-loader', f.name, [[...new Set(found.map(k => KIND_NAME[k]))].join(' / '), loader], { type: 'toggle' }); else if (f.info.error) add('warn', 'bad-meta', f.name); else add('info', 'no-meta', f.name); }
      continue;
    }
    f.kind = kind; f.mods = f.info.kinds[kind];
    const map = f.on ? providers : disabledProv;
    for (const m of f.mods) { reg(map, m.id, { file: f.name, version: m.version, top: true }); for (const p of m.provides) reg(map, p, { file: f.name, version: m.version, top: false }); }
    for (const nst of f.info.nested) { reg(map, nst.id, { file: f.name, version: nst.version, nested: true }); for (const p of nst.provides || []) reg(map, p, { file: f.name, version: nst.version, nested: true }); }
  }
  const match = (kind, ver, range) => (kind === 'fabric' || kind === 'quilt' ? fabricMatch(ver, range) : mavenMatch(ver, range));
  const lvVer = loader === 'Fabric' || loader === 'Quilt' ? lv : forgeVersion(lv);
  for (const f of files) {
    if (!f.on || !f.mods) continue;
    for (const m of f.mods) {
      const title = m.name || m.id;
      for (const d of m.depends) {
        if (d.optional) continue;
        if (d.id === 'minecraft') { if (match(f.kind, mc, d.range) === false) add('error', 'mc-version', f.name, [title, rangeText(d.range), mc]); continue; }
        if (d.id === 'fabricloader' || d.id === 'quilt_loader' || d.id === 'forge' || d.id === 'neoforge') {
          const mine = { fabricloader: 'Fabric', quilt_loader: 'Quilt', forge: 'Forge', neoforge: 'NeoForge' }[d.id];
          if (mine === loader && lvVer && match(f.kind, lvVer, d.range) === false) add('warn', 'loader-version', f.name, [title, mine, rangeText(d.range), lvVer]);
          continue;
        }
        if (BUILTIN.has(d.id)) continue;
        const have = providers.get(d.id);
        if (!have) { const off = disabledProv.get(d.id); if (off) add('error', 'dep-disabled', f.name, [title, d.id], { type: 'toggle', file: off[0].file }); else add('error', 'dep-missing', f.name, [title, d.id, rangeText(d.range)], { type: 'catalog', q: d.id }); continue; }
        if (d.range != null && !have.some(h => h.file === f.name && h.top) ) {
          const res = have.map(h => match(f.kind, h.version, d.range));
          if (!res.includes(true) && !res.includes(null)) add('error', 'dep-version', f.name, [title, d.id, rangeText(d.range), have[0].version ?? '?'], { type: 'catalog', q: d.id });
        }
      }
      for (const [list, sev, code] of [[m.breaks, 'error', 'breaks'], [m.conflicts, 'warn', 'conflicts']]) for (const b of list) {
        const have = (providers.get(b.id) || []).filter(h => h.file !== f.name);
        if (have.length && (b.range == null || have.some(h => match(f.kind, h.version, b.range) !== false))) add(sev, code, f.name, [title, b.id], { type: 'toggle', file: have[0].file });
      }
    }
  }
  for (const [id, list] of providers) { // дубликаты: один и тот же мод в нескольких jar
    const top = [...new Set(list.filter(h => h.top).map(h => h.file))];
    if (top.length > 1) for (const fl of top) add('error', 'duplicate', fl, [id, top.filter(x => x !== fl).join(', ')], { type: 'toggle' });
  }
  for (const [a, b] of KNOWN_CONFLICTS) if (providers.has(a) && providers.has(b)) add('warn', 'known-conflict', providers.get(a)[0].file, [a, b], { type: 'toggle', file: providers.get(b)[0].file });
  const rank = { error: 0, warn: 1, info: 2 }; out.issues.sort((x, y) => rank[x.sev] - rank[y.sev] || String(x.file).localeCompare(String(y.file)));
  return out;
}

module.exports = { analyze, parseToml, fabricMatch, mavenMatch, parseVer, cmpVer, openZip, zipOfBuffer, readJar };
