'use strict';
/*
 * Java для Nexora Launcher: какая версия нужна игре и установка официального рантайма Mojang.
 * Без зависимостей от Electron — сеть и запись файлов передаются снаружи (так модуль проверяется тестами).
 * Индекс рантаймов: платформа → компонент → [{ version: { name }, manifest: { url, sha1, size } }]
 * Манифест компонента: { files: { путь: { type: file|directory|link, executable, target, downloads: { raw: { url, sha1, size } } } } }
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const RUNTIME_INDEX_URL = 'https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json';

// «21.0.7» → 21, «1.8.0_462» → 8
const majorFromName = name => { const p = String(name || '').split(/[._+-]/); const n = +(p[0] === '1' ? p[1] : p[0]); return Number.isFinite(n) && n > 0 ? n : 0; };

// Ключ платформы в индексе Mojang; null — Mojang не публикует рантайм для этой платформы (например, Linux на ARM)
function platformKey(platform = process.platform, arch = process.arch) {
  if (platform === 'win32') return arch === 'arm64' ? 'windows-arm64' : arch === 'ia32' ? 'windows-x86' : 'windows-x64';
  if (platform === 'darwin') return arch === 'arm64' ? 'mac-os-arm64' : 'mac-os';
  if (platform === 'linux') return arch === 'x64' ? 'linux' : arch === 'ia32' ? 'linux-i386' : null;
  return null;
}

// Если версионного json игры нет под рукой: 1.16- → 8, 1.17 → 16, 1.18–1.20.4 → 17, 1.20.5–1.21.x → 21, 26.x и новее → 25.
// Беты, альфы и классика (b1.7.3, a1.2.6, c0.30_01c, rd-132211, inf-…) → 8. Снапшоты вида 24w14a: до 21w19a → 8, до 21w44a → 16, до 24w14a → 17, дальше → 21.
function heuristicMajor(mc) {
  mc = String(mc || '');
  if (/^(a|b|c|inf|rd)[\d-]/i.test(mc)) return 8;
  const s = /^(\d{2})w(\d{2})/.exec(mc);
  if (s) { const y = +s[1], w = +s[2]; return y > 24 || (y === 24 && w >= 14) ? 21 : y > 21 || (y === 21 && w >= 44) ? 17 : y === 21 && w >= 19 ? 16 : 8; }
  const m = mc.match(/^(\d+)\.(\d+)(?:\.(\d+))?/); if (!m) return 17;
  const a = +m[1], b = +m[2], c = +m[3] || 0;
  if (a >= 26) return 25;
  if (a !== 1) return 17;
  return b <= 16 ? 8 : b === 17 ? 16 : (b < 20 || (b === 20 && c < 5)) ? 17 : 21;
}

// Подходящий рантайм: точное совпадение мажорной версии, иначе ближайший более новый
function pickRuntime(index, key, need) {
  const plat = index && key ? index[key] : null; if (!plat) return null;
  const all = [];
  for (const [component, list] of Object.entries(plat)) {
    const e = Array.isArray(list) ? list[0] : null;
    if (!e || !e.manifest || !e.manifest.url || component === 'minecraft-java-exe' || component.endsWith('-snapshot')) continue;
    const major = majorFromName(e.version && e.version.name); if (major) all.push({ component, major, name: e.version.name, manifest: e.manifest });
  }
  return all.filter(x => x.major >= need).sort((a, b) => (a.major !== need) - (b.major !== need) || a.major - b.major)[0] || null;
}

const sha1OfFile = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
const inside = (base, p) => { const r = path.resolve(base, p); return r === path.resolve(base) || r.startsWith(path.resolve(base) + path.sep) ? r : null; };

/*
 * Ставит рантайм: сначала во временную папку tmpDir, затем переименование в destDir (недокачанная Java никогда не окажется в списке найденных).
 * deps: { fetchJson(url), downloadFile(url, dest, onBytes), pool(items, n, fn), onProgress(done, total, label) }
 */
async function installRuntime(entry, destDir, tmpDir, deps) {
  const allow = deps.allowUrl || (() => true);
  if (!allow(entry.manifest.url)) throw new Error('Недопустимый адрес манифеста Java');
  const manifest = await deps.fetchJson(entry.manifest.url), files = manifest && manifest.files;
  if (!files || typeof files !== 'object') throw new Error('Некорректный манифест Java');
  fs.rmSync(tmpDir, { recursive: true, force: true }); fs.mkdirSync(tmpDir, { recursive: true });
  const dirs = [], regular = [], links = [];
  for (const [rel, f] of Object.entries(files)) {
    const target = inside(tmpDir, rel); if (!target) throw new Error('Недопустимый путь в манифесте Java: ' + rel);
    if (f.type === 'directory') dirs.push(target);
    else if (f.type === 'link') links.push([target, f.target]);
    else if (f.type === 'file' && f.downloads && f.downloads.raw) { if (!allow(f.downloads.raw.url)) throw new Error('Недопустимый адрес файла Java'); regular.push({ target, raw: f.downloads.raw, exec: !!f.executable }); }
  }
  for (const d of dirs) fs.mkdirSync(d, { recursive: true });
  const total = regular.reduce((s, x) => s + (x.raw.size || 0), 0); let done = 0;
  try {
    await deps.pool(regular, 8, async x => {
      for (let attempt = 1; ; attempt++) {
        let got = 0;
        try {
          fs.mkdirSync(path.dirname(x.target), { recursive: true });
          await deps.downloadFile(x.raw.url, x.target, n => { got += n; done += n; deps.onProgress && deps.onProgress(Math.max(0, done), total, path.basename(x.target)); });
          if (x.raw.sha1 && sha1OfFile(x.target) !== x.raw.sha1) throw new Error('Контрольная сумма не совпала: ' + path.basename(x.target));
          if (x.exec) fs.chmodSync(x.target, 0o755);
          return;
        } catch (e) {
          done -= got; fs.rmSync(x.target, { force: true });
          if (attempt >= 3) throw e;
        }
      }
    });
    for (const [target, to] of links) { // ссылки нужны на macOS/Linux; на Windows их нет или они не критичны
      try { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.symlinkSync(to, target); } catch {}
    }
    fs.rmSync(destDir, { recursive: true, force: true }); fs.mkdirSync(path.dirname(destDir), { recursive: true });
    fs.renameSync(tmpDir, destDir);
  } catch (e) { fs.rmSync(tmpDir, { recursive: true, force: true }); throw e; }
  return destDir;
}

module.exports = { RUNTIME_INDEX_URL, majorFromName, platformKey, heuristicMajor, pickRuntime, installRuntime, sha1OfFile };
