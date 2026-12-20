'use strict';
/* Консоль игры, проверка совместимости модов, темы и фон.
   Скрипт подключается раньше renderer.js: глобалами оттуда ($, tr, snack, profiles, ACC_COL…) пользуется только внутри функций. */

const FEAT_I18N = {
  'Поиск': ['Search', 'Пошук'],
  'Будут удалены и все файлы сборки: миры, моды, скриншоты. Отменить это нельзя.': ['All files of this profile (worlds, mods, screenshots) will be deleted too. This cannot be undone.', 'Також буде видалено всі файли збірки: світи, моди, скриншоти. Це не можна скасувати.'], 'Консоль': ['Console', 'Консоль'], 'Консоль игры': ['Game console', 'Консоль гри'], 'Запуск': ['Session', 'Запуск'],
  'Все': ['All', 'Усі'], 'Инфо': ['Info', 'Інфо'], 'Предупреждения': ['Warnings', 'Попередження'], 'Ошибки': ['Errors', 'Помилки'],
  'Поиск по логу': ['Search the log', 'Пошук у логу'], 'Автопрокрутка': ['Auto-scroll', 'Автопрокрутка'], 'Вывод игры': ['Game output', 'Вивід гри'], 'Уровень сообщений': ['Message level', 'Рівень повідомлень'],
  'Копировать': ['Copy', 'Копіювати'], 'Очистить': ['Clear', 'Очистити'], 'Открыть latest.log': ['Open latest.log', 'Відкрити latest.log'], 'Папка с логом': ['Log folder', 'Тека з логом'],
  'Загрузить на mclo.gs': ['Upload to mclo.gs', 'Завантажити на mclo.gs'], 'Закрыть': ['Close', 'Закрити'], 'Копировать ссылку': ['Copy link', 'Копіювати посилання'], 'Открыть': ['Open', 'Відкрити'],
  'Пока пусто. Вывод игры появится здесь после запуска.': ['Nothing yet. Game output will appear here after launch.', 'Поки порожньо. Вивід гри з’явиться тут після запуску.'],
  'Файл latest.log не найден: эта сборка ещё не запускалась.': ['latest.log not found: this instance has not been launched yet.', 'Файл latest.log не знайдено: цю збірку ще не запускали.'],
  '{0} из {1} строк': ['{0} of {1} lines', '{0} з {1} рядків'], 'Скопировано': ['Copied', 'Скопійовано'], 'Загрузка…': ['Uploading…', 'Завантаження…'],
  'Загрузить лог на mclo.gs?': ['Upload the log to mclo.gs?', 'Завантажити лог на mclo.gs?'],
  'Лог станет доступен всем, у кого есть ссылка. Токены, имя пользователя и пути к домашней папке будут скрыты, но проверьте, что в логе нет ничего личного.': ['Anyone with the link will be able to read the log. Tokens, your user name and home folder paths are hidden, but make sure the log has nothing private.', 'Лог буде доступний усім, хто має посилання. Токени, ім’я користувача та шляхи до домашньої теки приховано, але переконайтеся, що в логу немає особистого.'],
  'Загрузить': ['Upload', 'Завантажити'], 'Ссылка скопирована': ['Link copied', 'Посилання скопійовано'], 'Не удалось загрузить лог': ['Could not upload the log', 'Не вдалося завантажити лог'],
  'Игра закрылась с кодом {0}. Откройте консоль, чтобы разобраться.': ['The game exited with code {0}. Open the console to see why.', 'Гра закрилася з кодом {0}. Відкрийте консоль, щоб розібратися.'],
  'Совместимость модов': ['Mod compatibility', 'Сумісність модів'], 'Проверить совместимость': ['Check compatibility', 'Перевірити сумісність'], 'Проверить снова': ['Check again', 'Перевірити знову'],
  'Всё равно запустить': ['Launch anyway', 'Усе одно запустити'], 'Запустить': ['Launch', 'Запустити'], 'Отмена': ['Cancel', 'Скасувати'], 'Проверка…': ['Checking…', 'Перевірка…'],
  'Проверять моды перед запуском': ['Check mods before launch', 'Перевіряти моди перед запуском'], 'Проблем не найдено': ['No problems found', 'Проблем не знайдено'],
  'Проверено модов: {0}': ['Mods checked: {0}', 'Перевірено модів: {0}'], 'Ошибки: {0}': ['Errors: {0}', 'Помилки: {0}'], 'Предупреждения: {0}': ['Warnings: {0}', 'Попередження: {0}'],
  'Заметки': ['Notes', 'Примітки'], 'Сборка': ['Instance', 'Збірка'], 'Включить': ['Enable', 'Увімкнути'], 'Выключить': ['Disable', 'Вимкнути'], 'Выключить: {0}': ['Disable: {0}', 'Вимкнути: {0}'], 'Включить: {0}': ['Enable: {0}', 'Увімкнути: {0}'],
  'Найти в каталоге': ['Find in catalog', 'Знайти в каталозі'], 'Не удалось проверить моды': ['Could not check the mods', 'Не вдалося перевірити моди'],
  'Мод для {0}, а в сборке {1}: он не загрузится': ['Made for {0}, but the instance uses {1}: it will not load', 'Мод для {0}, а в збірці {1}: він не завантажиться'],
  'Нужен мод «{1}»': ['Requires the mod “{1}”', 'Потрібен мод «{1}»'], 'Нужен мод «{1}» ({2})': ['Requires the mod “{1}” ({2})', 'Потрібен мод «{1}» ({2})'],
  'Нужен мод «{1}», но он выключен': ['Requires the mod “{1}”, but it is disabled', 'Потрібен мод «{1}», але він вимкнений'],
  'Нужен «{1}» версии {2}, а установлена {3}': ['Requires “{1}” {2}, but {3} is installed', 'Потрібен «{1}» версії {2}, а встановлено {3}'],
  'Рассчитан на Minecraft {1}, а в сборке {2}': ['Made for Minecraft {1}, but the instance uses {2}', 'Розрахований на Minecraft {1}, а в збірці {2}'],
  'Нужен {1} {2}, а в сборке {3}': ['Requires {1} {2}, but the instance has {3}', 'Потрібен {1} {2}, а в збірці {3}'],
  'Несовместим с модом «{1}»': ['Incompatible with the mod “{1}”', 'Несумісний з модом «{1}»'], 'Может конфликтовать с модом «{1}»': ['May conflict with the mod “{1}”', 'Може конфліктувати з модом «{1}»'],
  'Мод «{0}» установлен несколько раз (ещё: {1})': ['The mod “{0}” is installed more than once (also: {1})', 'Мод «{0}» встановлено кілька разів (ще: {1})'],
  'Известный конфликт: «{0}» и «{1}»': ['Known conflict: “{0}” and “{1}”', 'Відомий конфлікт: «{0}» і «{1}»'],
  'В сборке Vanilla моды не загружаются': ['Mods are not loaded in a Vanilla instance', 'У збірці Vanilla моди не завантажуються'],
  'Нет описания мода: похоже на библиотеку или не мод': ['No mod description: looks like a library or not a mod', 'Немає опису мода: схоже на бібліотеку або не мод'],
  'Не удалось прочитать описание мода: возможно, файл повреждён': ['Could not read the mod description: the file may be damaged', 'Не вдалося прочитати опис мода: файл можливо пошкоджено'],
  'Темы и персонализация': ['Themes and personalization', 'Теми та персоналізація'], 'Готовая тема сразу меняет цвет, скругления и шрифт. Всё можно донастроить ниже.': ['A preset changes the color, corners and font at once. You can fine-tune everything below.', 'Готова тема одразу змінює колір, заокруглення та шрифт. Усе можна донастроїти нижче.'],
  'Готовые темы': ['Presets', 'Готові теми'], 'Скругления': ['Corners', 'Заокруглення'], 'Острые': ['Sharp', 'Гострі'], 'Обычные': ['Default', 'Звичайні'], 'Круглые': ['Round', 'Круглі'],
  'Шрифт': ['Font', 'Шрифт'], 'Системный': ['System', 'Системний'], 'Моно': ['Mono', 'Моно'], 'Фон': ['Background', 'Тло'], 'Выбрать картинку…': ['Choose image…', 'Обрати картинку…'], 'Убрать': ['Remove', 'Прибрати'],
  'Размытие': ['Blur', 'Розмиття'], 'Затемнение': ['Dimming', 'Затемнення'], 'Уменьшить анимации': ['Reduce animations', 'Зменшити анімації'], 'Свой CSS': ['Custom CSS', 'Власний CSS'],
  'Применяется поверх темы. Если интерфейс сломался, нажмите «Сбросить оформление».': ['Applied on top of the theme. If the interface breaks, press “Reset appearance”.', 'Застосовується поверх теми. Якщо інтерфейс зламався, натисніть «Скинути оформлення».'],
  'Скопировать тему': ['Copy theme', 'Копіювати тему'], 'Вставить тему': ['Paste theme', 'Вставити тему'], 'Сбросить оформление': ['Reset appearance', 'Скинути оформлення'],
  'Океан': ['Ocean', 'Океан'], 'Хвоя': ['Pine', 'Хвоя'], 'Закат': ['Sunset', 'Захід'], 'Сакура': ['Sakura', 'Сакура'], 'Сталь': ['Steel', 'Сталь'], 'Ночь': ['Night', 'Ніч'], 'Терминал': ['Terminal', 'Термінал'],
  'Код темы скопирован': ['Theme code copied', 'Код теми скопійовано'], 'В буфере нет кода темы': ['No theme code in the clipboard', 'У буфері немає коду теми'], 'Тема применена': ['Theme applied', 'Тему застосовано'],
  'Применить тему?': ['Apply this theme?', 'Застосувати тему?'], 'Тема содержит собственный CSS. Применяйте только темы из надёжных источников.': ['This theme contains custom CSS. Only apply themes from sources you trust.', 'Тема містить власний CSS. Застосовуйте лише теми з надійних джерел.'],
  'Применить': ['Apply', 'Застосувати'], 'Сбросить оформление?': ['Reset appearance?', 'Скинути оформлення?'], 'Цвет, скругления, шрифт, фон и свой CSS вернутся к значениям по умолчанию.': ['Color, corners, font, background and custom CSS will return to defaults.', 'Колір, заокруглення, шрифт, тло та власний CSS повернуться до типових.'],
  'Сбросить': ['Reset', 'Скинути'], 'Не удалось выбрать картинку': ['Could not set the image', 'Не вдалося обрати картинку']
};

/* ---------- Чистые функции (проверяются тестами) ---------- */
const RANK = { D: 0, I: 1, W: 2, E: 3 }, MINLV = { all: 0, I: 1, W: 2, E: 3 };
const UI_DEF = { radius: 'default', font: 'roboto', motion: false, bgUrl: '', bgBlur: 12, bgDim: 45, css: '' };
const clampN = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
function cleanUI(o) {
  o = o && typeof o === 'object' ? o : {};
  return {
    radius: ['sharp', 'default', 'round'].includes(o.radius) ? o.radius : 'default', font: ['roboto', 'system', 'mono'].includes(o.font) ? o.font : 'roboto', motion: !!o.motion,
    bgUrl: typeof o.bgUrl === 'string' && /^file:\/\/\/?[^"'()\s\\]+$/.test(o.bgUrl) ? o.bgUrl : '', bgBlur: clampN(o.bgBlur, 0, 30, 12), bgDim: clampN(o.bgDim, 0, 90, 45), css: String(o.css || '').slice(0, 20000)
  };
}
/* Код темы для обмена: nxt1:<base64 от JSON>. Фон-картинка не передаётся, это файл на вашем компьютере. */
function encodeTheme(t) {
  const j = JSON.stringify({ acc: t.acc || '', amo: !!t.amo, radius: t.radius, font: t.font, motion: !!t.motion, bgBlur: t.bgBlur, bgDim: t.bgDim, css: t.css || '' });
  const b = new TextEncoder().encode(j); let s = ''; for (const x of b) s += String.fromCharCode(x);
  return 'nxt1:' + btoa(s);
}
function decodeTheme(code) {
  const m = /^nxt1:([A-Za-z0-9+/=]+)$/.exec(String(code || '').trim()); if (!m) return null;
  try {
    const bin = atob(m[1]), j = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))), u = cleanUI(j);
    return { acc: /^#[0-9a-f]{6}$/i.test(j.acc) ? j.acc : '', amo: !!j.amo, radius: u.radius, font: u.font, motion: u.motion, bgBlur: u.bgBlur, bgDim: u.bgDim, css: u.css };
  } catch { return null; }
}
const PRESETS = [
  { n: 'Nexora', acc: '', amo: false }, { n: 'Океан', acc: '#0288D1', amo: false }, { n: 'Хвоя', acc: '#2E7D32', amo: false }, { n: 'Закат', acc: '#E8710A', amo: false },
  { n: 'Сакура', acc: '#C2185B', amo: false, radius: 'round' }, { n: 'Сталь', acc: '#546E7A', amo: false, radius: 'sharp' }, { n: 'Ночь', acc: '#7C4DFF', amo: true },
  { n: 'Терминал', acc: '#00C853', amo: true, radius: 'sharp', font: 'mono' }
];
const levelVisible = (lv, min) => RANK[lv] >= MINLV[min];

const Feat = (() => {
  const MAXL = 20000, ROWH = 20;
  const T = (k, ...a) => a.reduce((s, v, i) => s.split('{' + i + '}').join(v), tr(k));
  let UI = { ...UI_DEF };
  const CON = { id: null, mode: 'live', lines: [], view: [], lv: 'all', q: '', auto: true, last: 0, nW: 0, nE: 0, sessions: [], raf: 0, prog: false, stick: false, link: '', crashed: false, running: 0 };

  /* ================= Консоль игры ================= */
  const match = l => levelVisible(l.lv, CON.lv) && (!CON.q || l.s.toLowerCase().includes(CON.q));
  const count = (l, d) => { if (l.lv === 'W') CON.nW += d; else if (l.lv === 'E') CON.nE += d; };
  function reset() { CON.lines = []; CON.view = []; CON.last = 0; CON.nW = 0; CON.nE = 0; }
  function refilter() { CON.view = CON.lines.filter(match); }
  function recount() { CON.nW = CON.nE = 0; for (const l of CON.lines) count(l, 1); }
  function hl(s) {
    if (!CON.q) return esc(s);
    const low = s.toLowerCase(); let out = '', i = 0, j;
    while ((j = low.indexOf(CON.q, i)) >= 0) { out += esc(s.slice(i, j)) + '<mark>' + esc(s.slice(j, j + CON.q.length)) + '</mark>'; i = j + CON.q.length; }
    return out + esc(s.slice(i));
  }
  function sched(stick) { if (stick) CON.stick = true; if (!CON.raf) CON.raf = requestAnimationFrame(paint); }
  function paint() {
    CON.raf = 0; const v = $('#conView'), n = CON.view.length;
    $('#conSp').style.height = n * ROWH + 'px';
    if (CON.stick && CON.auto) { CON.prog = true; v.scrollTop = v.scrollHeight; requestAnimationFrame(() => { CON.prog = false; }); }
    CON.stick = false;
    const a = Math.max(0, Math.floor(v.scrollTop / ROWH) - 15), b = Math.min(n, Math.ceil((v.scrollTop + v.clientHeight) / ROWH) + 15), rows = $('#conRows');
    rows.style.transform = 'translateY(' + a * ROWH + 'px)';
    let h = ''; for (let i = a; i < b; i++) { const l = CON.view[i]; h += '<div class="cl l' + l.lv + '"><span class="cn">' + l.n + '</span><span class="ct">' + hl(l.s) + '</span></div>'; }
    rows.innerHTML = h;
    v.classList.toggle('empty', !n);
    $('#conW').textContent = CON.nW || ''; $('#conE').textContent = CON.nE || '';
    $('#conCnt').textContent = T('{0} из {1} строк', n, CON.lines.length);
    $('#conEmpty').textContent = CON.lines.length ? '' : tr(CON.mode === 'live' ? 'Пока пусто. Вывод игры появится здесь после запуска.' : 'Файл latest.log не найден: эта сборка ещё не запускалась.');
  }
  function addLines(arr) {
    for (const l of arr) { if (l.n <= CON.last) continue; CON.last = l.n; CON.lines.push(l); count(l, 1); if (match(l)) CON.view.push(l); }
    if (CON.lines.length > MAXL + 500) { CON.lines.splice(0, CON.lines.length - MAXL); recount(); refilter(); }
    sched(true);
  }
  async function conList() {
    CON.sessions = await api.conList();
    const live = CON.sessions.slice().reverse().map(s => `<option value="live:${esc(s.id)}">${esc(s.name)}${s.live ? ' ●' : ''}</option>`).join('');
    const files = (typeof profiles !== 'undefined' ? profiles : []).map(p => `<option value="file:${esc(p.id)}">${esc(p.n)} · latest.log</option>`).join('');
    $('#conSess').innerHTML = (live ? `<optgroup label="${esc(tr('Запуск'))}">${live}</optgroup>` : '') + (files ? `<optgroup label="latest.log">${files}</optgroup>` : '');
    const want = (CON.mode + ':' + CON.id); if (CON.id && [...$('#conSess').options].some(o => o.value === want)) $('#conSess').value = want;
  }
  async function conSelect(val) {
    const i = val.indexOf(':'); CON.mode = val.slice(0, i); CON.id = val.slice(i + 1); reset(); $('#conSess').value = val; $('#conLink').hidden = true;
    try {
      if (CON.mode === 'live') { const s = await api.conGet(CON.id); if (s) addLines(s.lines); }
      else { const r = await api.conLatest(CON.id); if (r && r.lines) addLines(r.lines); }
    } catch (e) { snack(errText(e)); }
    sched(true); paint();
  }
  function defaultSession() {
    const run = typeof RUN !== 'undefined' ? [...RUN] : [], cp = typeof profiles !== 'undefined' && profiles[cur] ? profiles[cur].id : null, by = id => CON.sessions.find(s => s.id === id);
    const pick = run.find(by) || (cp && by(cp) && cp) || (CON.sessions.length ? CON.sessions[CON.sessions.length - 1].id : null);
    return pick ? 'live:' + pick : cp ? 'file:' + cp : null;
  }
  async function conOpen() {
    CON.crashed = false; $('#conBtn').classList.remove('attn'); badge();
    $('#condlg').classList.add('on');
    try { await conList(); } catch (e) { snack(errText(e)); }
    const v = defaultSession(); if (v) await conSelect(v); else { reset(); sched(true); paint(); }
    $('#conView').focus();
  }
  function badge() {
    const b = $('#conBadge'), btn = $('#conBtn'); btn.classList.toggle('run', CON.running > 0 && !CON.crashed);
    if (CON.crashed) { b.hidden = false; b.textContent = '!'; btn.classList.add('attn'); } else if (CON.running > 0) { b.hidden = false; b.textContent = CON.running; } else b.hidden = true;
  }
  async function conUpload() {
    if (!CON.id) return;
    const r = await askConfirm(tr('Загрузить лог на mclo.gs?'), tr('Лог станет доступен всем, у кого есть ссылка. Токены, имя пользователя и пути к домашней папке будут скрыты, но проверьте, что в логе нет ничего личного.'), null, tr('Загрузить'));
    if (!r) return;
    const btn = $('#conUp'), old = btn.textContent; btn.disabled = true; btn.textContent = tr('Загрузка…');
    try {
      const res = await api.conUpload({ id: CON.id, mode: CON.mode }); CON.link = res.url;
      $('#conUrl').textContent = res.url; $('#conLink').hidden = false;
      try { await api.clipWrite(res.url); snack('Ссылка скопирована'); } catch { /* ссылка и так показана ниже */ }
    } catch (e) { snack(tr('Не удалось загрузить лог') + ': ' + tr(errText(e))); }
    btn.disabled = false; btn.textContent = old;
  }
  function bindConsole() {
    $('#conBtn').onclick = conOpen;
    $('#conClose').onclick = () => { $('#condlg').classList.remove('on'); $('#conBtn').focus(); };
    $('#conSess').onchange = e => conSelect(e.target.value);
    $('#conLv').onclick = e => { const b = e.target.closest('button[data-lv]'); if (!b) return; CON.lv = b.dataset.lv; $$('#conLv button').forEach(x => x.setAttribute('aria-pressed', x === b)); refilter(); sched(true); };
    let qt; $('#conQ').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { CON.q = e.target.value.trim().toLowerCase(); refilter(); sched(false); }, 120); };
    $('#conAuto').onchange = e => { CON.auto = e.target.checked; if (CON.auto) sched(true); };
    const v = $('#conView');
    v.onscroll = () => { sched(false); if (CON.prog) return; const end = v.scrollTop + v.clientHeight >= v.scrollHeight - 30; if (end !== CON.auto) { CON.auto = end; $('#conAuto').checked = end; } };
    $('#condlg').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#conQ').focus(); $('#conQ').select(); } });
    $('#conCopy').onclick = async () => { try { await api.clipWrite(CON.view.map(l => l.s).join('\n')); snack('Скопировано'); } catch (e) { snack(errText(e)); } };
    $('#conClear').onclick = async () => { if (CON.mode === 'live' && CON.id) { try { await api.conClear(CON.id); } catch { /* нечего чистить */ } } reset(); $('#conLink').hidden = true; sched(false); };
    $('#conLoad').onclick = () => { if (CON.id) conSelect('file:' + CON.id); };
    $('#conFolder').onclick = () => { if (CON.id) api.conOpenLog(CON.id).catch(e => snack(errText(e))); };
    $('#conUp').onclick = conUpload;
    $('#conCopyUrl').onclick = async () => { try { await api.clipWrite(CON.link); snack('Ссылка скопирована'); } catch (e) { snack(errText(e)); } };
    $('#conOpenUrl').onclick = () => api.openUrl(CON.link);
    api.on("con:lines", ev => {
      if (!$('#condlg').classList.contains('on')) return;
      if (!CON.sessions.some(s => s.id === ev.id)) conList().catch(() => {});
      if (CON.mode !== 'live' || CON.id !== ev.id || !ev.lines.length) return;
      if (ev.lines[0].n === 1 && CON.last > 0) { conSelect('live:' + CON.id); return; } // та же сборка запущена заново
      addLines(ev.lines);
    });
    api.on("con:ended", ev => {
      if ($('#condlg').classList.contains('on')) conList().catch(() => {});
      if (!ev.user && ev.code !== '0' && ev.code !== '—') { CON.crashed = true; badge(); snack(T('Игра закрылась с кодом {0}. Откройте консоль, чтобы разобраться.', ev.code)); }
    });
    api.on("running", list => { CON.running = list.length; if (CON.running && CON.crashed) { CON.crashed = false; } badge(); });
  }

  /* ================= Проверка совместимости ================= */
  const K = { p: null, res: null, pre: false, done: null };
  const KMSG = {
    'wrong-loader': 'Мод для {0}, а в сборке {1}: он не загрузится', 'dep-disabled': 'Нужен мод «{1}», но он выключен', 'dep-version': 'Нужен «{1}» версии {2}, а установлена {3}',
    'mc-version': 'Рассчитан на Minecraft {1}, а в сборке {2}', 'loader-version': 'Нужен {1} {2}, а в сборке {3}', 'breaks': 'Несовместим с модом «{1}»', 'conflicts': 'Может конфликтовать с модом «{1}»',
    'duplicate': 'Мод «{0}» установлен несколько раз (ещё: {1})', 'known-conflict': 'Известный конфликт: «{0}» и «{1}»', 'vanilla': 'В сборке Vanilla моды не загружаются',
    'no-meta': 'Нет описания мода: похоже на библиотеку или не мод', 'bad-meta': 'Не удалось прочитать описание мода: возможно, файл повреждён'
  };
  function kmsg(i) {
    if (i.code === 'dep-missing') return i.args[2] && i.args[2] !== '*' ? T('Нужен мод «{1}» ({2})', ...i.args) : T('Нужен мод «{1}»', ...i.args);
    return T(KMSG[i.code] || i.code, ...i.args);
  }
  const short = (s, n = 26) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  function kfix(i) {
    const f = i.fix; if (!f) return '';
    if (f.type === 'catalog') return `<button class="btn t" data-k="catalog" data-q="${esc(f.q)}">${esc(tr('Найти в каталоге'))}</button>`;
    const file = f.file || i.file, off = /\.disabled$/i.test(file), other = file !== i.file;
    const label = other ? T(off ? 'Включить: {0}' : 'Выключить: {0}', short(file.replace(/\.disabled$/i, ''))) : tr(off ? 'Включить' : 'Выключить');
    return `<button class="btn t" data-k="toggle" data-f="${esc(file)}" title="${esc(file)}">${esc(label)}</button>`;
  }
  function compatRender() {
    const r = K.res, by = s => r.issues.filter(i => i.sev === s), E = by('error'), W = by('warn'), N = by('info');
    $('#kSum').innerHTML = (E.length ? `<span class="kpill e">✕ ${esc(T('Ошибки: {0}', E.length))}</span>` : '') + (W.length ? `<span class="kpill w">! ${esc(T('Предупреждения: {0}', W.length))}</span>` : '')
      + (!E.length && !W.length ? `<span class="kpill ok">✓ ${esc(tr('Проблем не найдено'))}</span>` : '') + `<span class="kpill">${esc(T('Проверено модов: {0}', r.mods))}</span>`;
    const grp = (list, title, cls, ic) => list.length ? `<div class="kgroup">${esc(tr(title))}</div>` + list.map(i => `<div class="ki ${cls}" data-file="${esc(i.file || '')}"><span class="kic" aria-hidden="true">${ic}</span><div class="fn">${esc(i.file || tr('Сборка'))}</div><div class="fx">${kfix(i)}</div><div class="kmsg">${esc(kmsg(i))}</div></div>`).join('') : '';
    $('#kList').innerHTML = grp(E, 'Ошибки', 'e', '✕') + grp(W, 'Предупреждения', 'w', '!') + grp(N, 'Заметки', 'i', 'i');
    if (K.pre) $('#kGo').textContent = tr(E.length ? 'Всё равно запустить' : 'Запустить');
  }
  async function compatRefresh() {
    $('#kSum').innerHTML = `<span class="kpill">${esc(tr('Проверка…'))}</span>`;
    try { K.res = await api.compatCheck(K.p.id, { mc: K.p.v, loader: K.p.l, lv: K.p.lv || '' }); compatRender(); }
    catch (e) { $('#kSum').innerHTML = ''; $('#kList').innerHTML = `<p class="sub">${esc(tr('Не удалось проверить моды'))}: ${esc(tr(errText(e)))}</p>`; }
  }
  function compatShow(p, pre) {
    K.p = p; K.pre = pre; $('#kGo').hidden = !pre; $('#kClose').textContent = tr(pre ? 'Отмена' : 'Закрыть');
    $('#kSub').textContent = `${p.n} · ${p.l}${p.lv ? ' ' + p.lv : ''} · Minecraft ${p.v}`;
    $('#kdlg').classList.add('on'); $('#kClose').focus();
  }
  async function compatOpen(p) { compatShow(p, false); K.res = null; await compatRefresh(); }
  /* Перед запуском: диалог появляется только при ошибках. Возвращает true, если запускать можно. */
  async function preLaunch(p) {
    if (!p || p.l === 'Vanilla' || !$('#precheck').checked) return true;
    let res; try { res = await api.compatCheck(p.id, { mc: p.v, loader: p.l, lv: p.lv || '' }); } catch { return true; } // проверка не должна мешать игре
    if (!res.issues.some(i => i.sev === 'error')) return true;
    compatShow(p, true); K.res = res; compatRender();
    return new Promise(done => { K.done = done; });
  }
  function compatClose(go) { $('#kdlg').classList.remove('on'); if (K.done) { const d = K.done; K.done = null; d(!!go); } }
  function bindCompat() {
    $('#kClose').onclick = () => compatClose(false); $('#kGo').onclick = () => compatClose(true); $('#kAgain').onclick = compatRefresh;
    $('#kList').onclick = async e => {
      const b = e.target.closest('button[data-k]'); if (!b) return;
      if (b.dataset.k === 'catalog') { const q = b.dataset.q; compatClose(false); openCatalog(K.p.id, 'mods'); setTimeout(() => { const i = $('#bq'); if (i) { i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); } }, 120); return; }
      b.disabled = true;
      try { await api.instToggle(K.p.id, b.dataset.f); if (typeof loadList === 'function') loadList(); } catch (er) { snack(errText(er)); }
      await compatRefresh();
    };
  }

  /* ================= Темы и персонализация ================= */
  function dots(p) {
    const acc = p.acc || '#6750A4', [h] = typeof hexHsl === 'function' ? hexHsl(acc) : [256];
    return `<span class="dots" aria-hidden="true"><i style="background:${p.amo ? '#0b0b0b' : 'hsl(' + Math.round(h) + ' 40% 93%)'}"></i><i style="background:${acc}"></i></span>`;
  }
  const presetOn = p => (p.acc || '').toLowerCase() === (ACC_COL || '').toLowerCase() && !!p.amo === !!AMOLED && (p.radius || 'default') === UI.radius && (p.font || 'roboto') === UI.font;
  function renderPresets() { $('#presets').innerHTML = PRESETS.map((p, i) => `<button class="pr" data-i="${i}" aria-pressed="${presetOn(p)}">${dots(p)}<span>${esc(p.n === 'Nexora' ? p.n : tr(p.n))}</span></button>`).join(''); }
  function applyUI() {
    const R = document.documentElement;
    R.style.setProperty('--rk', { sharp: .3, default: 1, round: 1.4 }[UI.radius]);
    UI.font === 'roboto' ? R.removeAttribute('data-font') : R.setAttribute('data-font', UI.font);
    UI.motion ? R.setAttribute('data-motion', 'off') : R.removeAttribute('data-motion');
    if (UI.bgUrl) { R.style.setProperty('--bg-img', `url("${UI.bgUrl}")`); R.style.setProperty('--bg-blur', UI.bgBlur + 'px'); R.style.setProperty('--bg-dim', UI.bgDim / 100); R.classList.add('has-bg'); }
    else { R.classList.remove('has-bg'); R.style.removeProperty('--bg-img'); }
    let st = $('#userCss'); if (!st) { st = document.createElement('style'); st.id = 'userCss'; document.head.append(st); } st.textContent = UI.css;
    $$('#uiRadius button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === UI.radius)); $$('#uiFont button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === UI.font));
    $('#uiMotion').checked = UI.motion; $('#bgSet').hidden = !UI.bgUrl; $('#bgClear').hidden = !UI.bgUrl;
    $('#bgBlur').value = UI.bgBlur; $('#bgBlurV').textContent = UI.bgBlur; $('#bgDim').value = UI.bgDim; $('#bgDimV').textContent = UI.bgDim + '%';
    if (document.activeElement !== $('#uiCss')) $('#uiCss').value = UI.css;
  }
  function bindTheme() {
    $('#presets').onclick = e => {
      const b = e.target.closest('button[data-i]'); if (!b) return; const p = PRESETS[+b.dataset.i];
      ACC_COL = p.acc; AMOLED = !!p.amo; UI.radius = p.radius || 'default'; UI.font = p.font || 'roboto';
      $('#amoled').checked = AMOLED; applyTheme(); renderAccents(); applyUI(); renderPresets(); persist();
    };
    const seg = (id, key) => { $(id).onclick = e => { const b = e.target.closest('button[data-v]'); if (!b) return; UI[key] = b.dataset.v; applyUI(); renderPresets(); persist(); }; };
    seg('#uiRadius', 'radius'); seg('#uiFont', 'font');
    $('#uiMotion').onchange = e => { UI.motion = e.target.checked; applyUI(); persist(); };
    $('#bgPick').onclick = async () => { try { const u = await api.bgPick(); if (u) { UI.bgUrl = cleanUI({ bgUrl: u }).bgUrl; applyUI(); persist(); } } catch (e) { snack(tr('Не удалось выбрать картинку') + ': ' + tr(errText(e))); } };
    $('#bgClear').onclick = async () => { try { await api.bgClear(); } catch { /* файл мог быть уже удалён */ } UI.bgUrl = ''; applyUI(); persist(); };
    for (const [id, key, suffix] of [['#bgBlur', 'bgBlur', ''], ['#bgDim', 'bgDim', '%']]) {
      $(id).oninput = e => { UI[key] = +e.target.value; $(id + 'V').textContent = UI[key] + suffix; applyUI(); }; $(id).onchange = () => persist();
    }
    let ct; $('#uiCss').oninput = e => { UI.css = e.target.value.slice(0, 20000); applyUI(); clearTimeout(ct); ct = setTimeout(persist, 500); };
    $('#thExport').onclick = async () => { try { await api.clipWrite(encodeTheme({ acc: ACC_COL, amo: AMOLED, ...UI })); snack('Код темы скопирован'); } catch (e) { snack(errText(e)); } };
    $('#thImport').onclick = async () => {
      let t; try { t = decodeTheme(await api.clipRead()); } catch { t = null; }
      if (!t) { snack('В буфере нет кода темы'); return; }
      if (t.css && !await askConfirm(tr('Применить тему?'), tr('Тема содержит собственный CSS. Применяйте только темы из надёжных источников.'), null, tr('Применить'))) return;
      ACC_COL = t.acc; AMOLED = t.amo; Object.assign(UI, { radius: t.radius, font: t.font, motion: t.motion, bgBlur: t.bgBlur, bgDim: t.bgDim, css: t.css });
      $('#amoled').checked = AMOLED; applyTheme(); renderAccents(); applyUI(); renderPresets(); persist(); snack('Тема применена');
    };
    $('#thReset').onclick = async () => {
      if (!await askConfirm(tr('Сбросить оформление?'), tr('Цвет, скругления, шрифт, фон и свой CSS вернутся к значениям по умолчанию.'), null, tr('Сбросить'))) return;
      try { await api.bgClear(); } catch { /* нечего удалять */ }
      ACC_COL = ''; AMOLED = false; UI = { ...UI_DEF }; $('#amoled').checked = false; applyTheme(); renderAccents(); applyUI(); renderPresets(); persist();
    };
    // акцент и AMOLED меняются в старом блоке «Оформление»: подсветку готовых тем обновляем после него
    $('#accents').addEventListener('click', () => setTimeout(renderPresets)); $('#accents').addEventListener('change', () => setTimeout(renderPresets)); $('#amoled').addEventListener('change', renderPresets);
  }

  return {
    init(c) {
      Object.assign(I18N, FEAT_I18N); UI = { ...UI_DEF, ...cleanUI(c.ui) }; $('#precheck').checked = c.precheck !== false;
      bindConsole(); bindCompat(); bindTheme();
    },
    theme() { applyUI(); renderPresets(); }, // вызывается, когда акцент и AMOLED уже прочитаны из настроек
    data() { return { ...UI }; },
    compatOpen, preLaunch, conOpen,
    /* Скелетоны: мерцающие заглушки на время загрузки данных */
    busy(sels, on) { for (const q of sels) { const e = $(q); if (e) { e.toggleAttribute('aria-busy', on); e.classList.toggle('skel', on); } } },
    skelRows(el, n = 6) { if (el) el.innerHTML = Array.from({ length: n }, () => '<div class="skrow" aria-hidden="true"><i></i><b></b><s></s></div>').join(''); }
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = { cleanUI, encodeTheme, decodeTheme, levelVisible, PRESETS, FEAT_I18N, UI_DEF };
