'use strict';
/* Распознаёт частые причины падения Minecraft по тексту лога или crash-репорта. Возвращает [{id, args}]:
   тексты объяснений лежат в окне лаунчера, чтобы переводиться на все языки. Порядок правил — от точных к общим. */
const uniq = a => [...new Set(a)];
const clean = s => String(s).trim().slice(0, 120);
const all = (t, re) => [...t.matchAll(re)];

const RULES = [
  t => {
    const m = /ResolutionException: Modules (\S+) and (\S+) export package (\S+) to module (\S+)/.exec(t); if (!m) return null;
    const vanilla = [m[1], m[2]].some(x => x === 'minecraft') && [m[1], m[2]].some(x => /^_?\d+(\._?\d+)+$/.test(x));
    return vanilla ? { id: 'vanilla-module', args: [] } : { id: 'split-package', args: [clean(m[1]), clean(m[2]), clean(m[3])] };
  },
  t => (/OutOfMemoryError|There is insufficient memory for the Java Runtime/.test(t) ? { id: 'oom', args: [] } : null),
  t => (/Could not reserve enough space for .*object heap|Invalid maximum heap size|exceeds the maximum representable size/.test(t) ? { id: 'heap-too-big', args: [] } : null),
  t => { const m = /UnsupportedClassVersionError[\s\S]{0,400}?class file version (\d+)/.exec(t); return m ? { id: 'java-old', args: [String(+m[1] - 44)] } : null; },
  t => { const m = /Unrecognized (?:VM )?option:? ['"]?([^\s'"]+)/.exec(t); return m ? { id: 'bad-jvm-arg', args: [clean(m[1])] } : null; },
  t => { // Forge / NeoForge: таблица отсутствующих зависимостей
    const L = all(t, /Mod ID: '([^']+)', Requested by: '([^']+)', Expected range: '([^']*)', Actual version: '([^']*)'/g);
    return L.length ? uniq(L.map(m => JSON.stringify(m[4] === '[MISSING]' ? { id: 'dep-missing', args: [m[2], m[1], m[3]] } : { id: 'dep-version', args: [m[2], m[1], m[3], m[4]] }))).slice(0, 5).map(JSON.parse) : null;
  },
  t => { // Fabric / Quilt
    const L = all(t, /Mod '([^']+)' \([^)]*\) [^\n]*? requires ([^\n]*?) of (?:mod )?'?([^',\n]+?)'?(?: \([^)]*\))?, which is missing!/g);
    return L.length ? L.slice(0, 5).map(m => ({ id: 'dep-missing', args: [m[1], clean(m[3]), clean(m[2])] })) : null;
  },
  t => (/DuplicateModsFoundException|Found duplicate mods|Duplicate mod(?:s)? (?:ID|found)/i.test(t) ? { id: 'duplicate', args: [(/Mod ID: '([^']+)' from mod files/.exec(t) || [])[1] || ''] } : null),
  t => {
    if (!/Mixin apply (?:for mod \S+ )?failed|MixinTransformerError|MixinApplyError|InvalidInjectionException/.test(t)) return null;
    const m = /Mixin apply for mod (\S+) failed|from mod ([\w-]+)/.exec(t); return { id: 'mixin', args: [clean((m && (m[1] || m[2])) || '')] };
  },
  t => (/Pixel format not accelerated|GLFW error 65542|The driver does not appear to support OpenGL|Failed to create (?:the )?(?:GLFW )?window/.test(t) ? { id: 'opengl', args: [] } : null),
  t => { const m = /EXCEPTION_ACCESS_VIOLATION[\s\S]{0,1500}?Problematic frame:\s*\n#?\s*C\s+\[([^\]+]+)/.exec(t); return m ? { id: 'native-crash', args: [clean(m[1])] } : /EXCEPTION_ACCESS_VIOLATION|SIGSEGV/.test(t) ? { id: 'native-crash', args: ['?'] } : null; }
];
// Общие признаки: показываются только если точная причина не найдена
const GENERIC = [
  t => { const m = /(?:NoClassDefFoundError|ClassNotFoundException): ([\w/.$]+)/.exec(t); return m ? { id: 'class-missing', args: [clean(m[1].replace(/\//g, '.'))] } : null; },
  t => { const m = /(?:NoSuchMethodError|NoSuchFieldError): ['"]?([^\n'"]+)/.exec(t); return m ? { id: 'mod-mismatch', args: [clean(m[1])] } : null; }
];

function explain(text) {
  const t = String(text || '').slice(-600000), run = rules => rules.flatMap(r => r(t) || []);
  const found = run(RULES);
  return found.length ? found.slice(0, 6) : run(GENERIC);
}
module.exports = { explain };
