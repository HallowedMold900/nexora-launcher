'use strict';
/* Консоль игры, проверка совместимости модов, темы и фон.
   Скрипт подключается раньше renderer.js: глобалами оттуда ($, tr, snack, profiles, ACC_COL…) пользуется только внутри функций. */

const FEAT_I18N = {
  'Поиск': ['Search', 'Пошук'], 'Сборка для установки': ['Target profile', 'Збірка для встановлення'],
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

/* Причины крашей (идентификаторы из crash-explain.js): заголовок и что сделать */
const CRASH = {
  'vanilla-module': ['Конфликт ванильного клиента с Forge', 'Это ошибка запуска в лаунчере, а не в модах. Обновите лаунчер и запустите сборку снова.'],
  'split-package': ['Два мода содержат одинаковый код', 'Модули {0} и {1} оба содержат пакет {2}. Удалите один из этих модов или обновите оба.'],
  'oom': ['Игре не хватило памяти', 'Увеличьте выделенную память в настройках сборки (для модпаков обычно 4–8 ГБ) и закройте лишние программы.'],
  'heap-too-big': ['Выделено слишком много памяти', 'Java не может выделить столько памяти. Уменьшите значение и проверьте, что установлена 64-битная Java.'],
  'java-old': ['Нужна более новая Java', 'Игре или моду нужна Java {0}. Выберите её в настройках сборки или скачайте через помощник Java.'],
  'bad-jvm-arg': ['Неверный аргумент JVM', 'Java не знает аргумент {0}. Уберите его из поля JVM-аргументов.'],
  'dep-missing': ['Не хватает мода {1}', 'Мод {0} требует {1} ({2}). Установите его из каталога.'],
  'dep-version': ['Неподходящая версия {1}', 'Мод {0} требует {1} версии {2}, а установлена {3}.'],
  'duplicate': ['Один мод установлен дважды', 'Удалите лишнюю копию мода {0}. Файлы покажет проверка совместимости на вкладке «Моды».'],
  'mixin': ['Мод не смог изменить код игры (Mixin)', 'Вероятный виновник: {0}. Обновите или выключите его: обычно это версия не для вашей игры или конфликт с другим модом.'],
  'opengl': ['Проблема с видеодрайвером', 'Обновите драйвер видеокарты. На ноутбуке с двумя видеокартами назначьте для Java дискретную.'],
  'native-crash': ['Сбой вне Java: драйвер или системная библиотека', 'Упала библиотека {0}. Обновите драйверы и отключите оверлеи (запись экрана, счётчик FPS).'],
  'class-missing': ['Не хватает мода или библиотеки', 'Не найден класс {0}. Проверьте совместимость модов: вероятно, не установлена зависимость или мод от другой версии.'],
  'mod-mismatch': ['Версии модов не подходят друг другу', 'Не найден метод или поле {0}. Обновите моды или откатите недавно обновлённый.']
};
Object.assign(FEAT_I18N, Object.fromEntries([
  ['Конфликт ванильного клиента с Forge', 'The vanilla client conflicts with Forge', 'Конфлікт ванільного клієнта з Forge'],
  ['Это ошибка запуска в лаунчере, а не в модах. Обновите лаунчер и запустите сборку снова.', 'This is a launcher bug, not a mod problem. Update the launcher and start the profile again.', 'Це помилка запуску в лаунчері, а не в модах. Оновіть лаунчер і запустіть збірку знову.'],
  ['Два мода содержат одинаковый код', 'Two mods contain the same code', 'Два моди містять однаковий код'],
  ['Модули {0} и {1} оба содержат пакет {2}. Удалите один из этих модов или обновите оба.', 'Modules {0} and {1} both contain the package {2}. Remove one of these mods or update both.', 'Модулі {0} і {1} обидва містять пакет {2}. Видаліть один із цих модів або оновіть обидва.'],
  ['Игре не хватило памяти', 'The game ran out of memory', 'Грі забракло пам’яті'],
  ['Увеличьте выделенную память в настройках сборки (для модпаков обычно 4–8 ГБ) и закройте лишние программы.', 'Give the profile more memory (modpacks usually need 4–8 GB) and close other programs.', 'Збільште виділену пам’ять у налаштуваннях збірки (для модпаків зазвичай 4–8 ГБ) і закрийте зайві програми.'],
  ['Выделено слишком много памяти', 'Too much memory is allocated', 'Виділено забагато пам’яті'],
  ['Java не может выделить столько памяти. Уменьшите значение и проверьте, что установлена 64-битная Java.', 'Java cannot reserve that much memory. Lower the value and make sure you use 64-bit Java.', 'Java не може виділити стільки пам’яті. Зменште значення та перевірте, що встановлена 64-бітна Java.'],
  ['Нужна более новая Java', 'A newer Java is required', 'Потрібна новіша Java'],
  ['Игре или моду нужна Java {0}. Выберите её в настройках сборки или скачайте через помощник Java.', 'The game or a mod needs Java {0}. Pick it in the profile settings or download it with the Java helper.', 'Грі або моду потрібна Java {0}. Виберіть її в налаштуваннях збірки або завантажте через помічник Java.'],
  ['Неверный аргумент JVM', 'Invalid JVM argument', 'Неправильний аргумент JVM'],
  ['Java не знает аргумент {0}. Уберите его из поля JVM-аргументов.', 'Java does not know the argument {0}. Remove it from the JVM arguments field.', 'Java не знає аргумент {0}. Приберіть його з поля JVM-аргументів.'],
  ['Не хватает мода {1}', 'The mod {1} is missing', 'Бракує мода {1}'],
  ['Мод {0} требует {1} ({2}). Установите его из каталога.', 'The mod {0} requires {1} ({2}). Install it from the catalog.', 'Мод {0} потребує {1} ({2}). Встановіть його з каталогу.'],
  ['Неподходящая версия {1}', 'Wrong version of {1}', 'Невідповідна версія {1}'],
  ['Мод {0} требует {1} версии {2}, а установлена {3}.', 'The mod {0} requires {1} {2}, but {3} is installed.', 'Мод {0} потребує {1} версії {2}, а встановлено {3}.'],
  ['Один мод установлен дважды', 'A mod is installed twice', 'Один мод встановлено двічі'],
  ['Удалите лишнюю копию мода {0}. Файлы покажет проверка совместимости на вкладке «Моды».', 'Remove the extra copy of the mod {0}. The compatibility check on the Mods tab shows the files.', 'Видаліть зайву копію мода {0}. Файли покаже перевірка сумісності на вкладці «Моди».'],
  ['Мод не смог изменить код игры (Mixin)', 'A mod failed to patch the game (Mixin)', 'Мод не зміг змінити код гри (Mixin)'],
  ['Вероятный виновник: {0}. Обновите или выключите его: обычно это версия не для вашей игры или конфликт с другим модом.', 'Likely culprit: {0}. Update or disable it: usually it is built for another game version or conflicts with another mod.', 'Ймовірний винуватець: {0}. Оновіть або вимкніть його: зазвичай це версія не для вашої гри або конфлікт з іншим модом.'],
  ['Проблема с видеодрайвером', 'Graphics driver problem', 'Проблема з відеодрайвером'],
  ['Обновите драйвер видеокарты. На ноутбуке с двумя видеокартами назначьте для Java дискретную.', 'Update your graphics driver. On a laptop with two GPUs, assign the dedicated one to Java.', 'Оновіть драйвер відеокарти. На ноутбуці з двома відеокартами призначте для Java дискретну.'],
  ['Сбой вне Java: драйвер или системная библиотека', 'Crash outside Java: driver or system library', 'Збій поза Java: драйвер або системна бібліотека'],
  ['Упала библиотека {0}. Обновите драйверы и отключите оверлеи (запись экрана, счётчик FPS).', 'The library {0} crashed. Update drivers and turn off overlays (screen recording, FPS counter).', 'Впала бібліотека {0}. Оновіть драйвери та вимкніть оверлеї (запис екрана, лічильник FPS).'],
  ['Не хватает мода или библиотеки', 'A mod or library is missing', 'Бракує мода або бібліотеки'],
  ['Не найден класс {0}. Проверьте совместимость модов: вероятно, не установлена зависимость или мод от другой версии.', 'Class {0} was not found. Check mod compatibility: probably a dependency is missing or a mod is for another version.', 'Не знайдено клас {0}. Перевірте сумісність модів: ймовірно, не встановлена залежність або мод від іншої версії.'],
  ['Версии модов не подходят друг другу', 'Mod versions do not match', 'Версії модів не пасують одна одній'],
  ['Не найден метод или поле {0}. Обновите моды или откатите недавно обновлённый.', 'Method or field {0} was not found. Update the mods or roll back the one you updated recently.', 'Не знайдено метод або поле {0}. Оновіть моди або відкотіть нещодавно оновлений.'],
  ['Объяснить ошибку', 'Explain the error', 'Пояснити помилку'], ['Что случилось', 'What happened', 'Що сталося'],
  ['Знакомых причин не найдено. Загрузите лог на mclo.gs и покажите ссылку тому, кто помогает.', 'No known cause found. Upload the log to mclo.gs and share the link with whoever is helping you.', 'Відомих причин не знайдено. Завантажте лог на mclo.gs і покажіть посилання тому, хто допомагає.'],
  ['Обновление модов', 'Mod updates', 'Оновлення модів'], ['Выбрать все', 'Select all', 'Вибрати все'], ['Обновить выбранные ({0})', 'Update selected ({0})', 'Оновити вибрані ({0})'], ['Что изменилось в {0}', 'What changed in {0}', 'Що змінилося в {0}'], ['Автор не описал изменения.', 'The author did not describe the changes.', 'Автор не описав зміни.'],
  ['Что нового', 'What’s new', 'Що нового'], ['Понятно', 'Got it', 'Зрозуміло'], ['Копируем сборку…', 'Copying the profile…', 'Копіюємо збірку…']
].map(([k, en, uk]) => [k, [en, uk]])));

/* ---------- Чистые функции (проверяются тестами) ---------- */
function cmpVersion(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0 ? -1 : 1; } return 0; }
/* Записи, которые пользователь ещё не видел. Если прошлой версии нет (обновление со старого лаунчера) — только текущая. */
const newsSince = (log, seen, current) => log.filter(e => cmpVersion(e.v, current) <= 0 && (seen ? cmpVersion(e.v, seen) > 0 : e.v === current));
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
  const CON = { id: null, mode: 'live', lines: [], view: [], lv: 'all', q: '', auto: true, last: 0, nW: 0, nE: 0, sessions: [], raf: 0, prog: false, stick: false, link: '', crashed: false, running: 0, tok: 0, crashId: null };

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
    const i = val.indexOf(':'), tok = ++CON.tok; CON.mode = val.slice(0, i); CON.id = val.slice(i + 1); reset(); $('#conSess').value = val; $('#conLink').hidden = true; $('#conWhy').hidden = true;
    try {
      // быстрое переключение сборок: ответ устаревшего запроса не должен попасть в новый список
      if (CON.mode === 'live') { const s = await api.conGet(CON.id); if (s && tok === CON.tok) addLines(s.lines); }
      else { const r = await api.conLatest(CON.id); if (r && r.lines && tok === CON.tok) addLines(r.lines); }
    } catch (e) { if (tok === CON.tok) snack(errText(e)); }
    sched(true); paint();
    if (tok === CON.tok && CON.mode === 'live' && CON.crashId === CON.id) explainShow(true);
  }
  async function explainShow(auto) {
    const box = $('#conWhy'), tok = CON.tok; if (!CON.id) return;
    let res = []; try { res = await api.crashExplain({ id: CON.id, mode: CON.mode }) || []; } catch (e) { if (!auto) snack(errText(e)); return; }
    if (tok !== CON.tok) return;
    if (!res.length && auto) return;
    box.hidden = false;
    box.innerHTML = `<div class="whyhead"><strong>${esc(tr('Что случилось'))}</strong><button class="btn t" data-close>${esc(tr('Закрыть'))}</button></div>`
      + (res.length ? res.map(r => { const [title, advice] = CRASH[r.id] || [r.id, '']; return `<div class="why"><b>${esc(T(title, ...r.args.map(a => a || '?')))}</b><p>${esc(T(advice, ...r.args.map(a => a || '?')))}</p></div>`; }).join('')
        : `<p>${esc(tr('Знакомых причин не найдено. Загрузите лог на mclo.gs и покажите ссылку тому, кто помогает.'))}</p>`);
    sched(true); // панель уменьшила область лога: снова прокручиваем к последней строке
  }
  async function onCrash(id, code) {
    CON.crashId = id;
    let res = []; try { res = await api.crashExplain({ id, mode: 'live' }) || []; } catch { /* останется обычная подсказка */ }
    if (res.length && !document.querySelector('.dlg.on')) conOpen(); // причина понятна: сразу показываем объяснение
    else snack(T('Игра закрылась с кодом {0}. Откройте консоль, чтобы разобраться.', code));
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
    const v = CON.crashId && CON.sessions.some(s => s.id === CON.crashId) ? 'live:' + CON.crashId : defaultSession(); if (v) await conSelect(v); else { reset(); sched(true); paint(); }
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
    $('#conExplain').onclick = () => explainShow(false);
    $('#conWhy').onclick = e => { if (e.target.closest('[data-close]')) { $('#conWhy').hidden = true; if (CON.crashId === CON.id) CON.crashId = null; } };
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
      if (!ev.user && ev.code !== '0' && ev.code !== '—') { CON.crashed = true; badge(); onCrash(ev.id, ev.code); }
    });
    api.on("running", list => { CON.running = list.length; if (CON.running && CON.crashed) { CON.crashed = false; } badge(); });
  }

  /* ================= Диалоги: фокус остаётся внутри, после закрытия возвращается ================= */
  const FOCUSABLE = 'button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  const shown = e => e.getClientRects().length > 0;
  function bindDialogs() {
    const opener = new WeakMap(), items = d => [...d.querySelectorAll(FOCUSABLE)].filter(shown);
    const obs = new MutationObserver(list => {
      for (const m of list) {
        const d = m.target, was = (m.oldValue || '').split(/\s+/).includes('on'), now = d.classList.contains('on');
        if (now && !was) {
          opener.set(d, document.activeElement);
          setTimeout(() => { if (d.contains(document.activeElement)) return; const t = d.querySelector('#cNo') || items(d)[0]; if (t) t.focus(); }, 30); // в окне подтверждения фокус на «Отмена»
        } else if (!now && was) { const o = opener.get(d); opener.delete(d); if (o && o.isConnected && o !== document.body) o.focus(); }
      }
    });
    $$('.dlg').forEach(d => obs.observe(d, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }));
    document.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const open = $$('.dlg.on'), d = open[open.length - 1]; if (!d) return;
      const f = items(d); if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (!d.contains(a)) { e.preventDefault(); first.focus(); } else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
    });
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

  /* ================= Обновление модов со списком изменений ================= */
  const U = { p: null, items: [] };
  const kb = n => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil((n || 0) / 1024) + ' KB');
  function updCount() {
    const n = $$('#uList input[data-i]').filter(x => x.checked).length;
    $('#uGo').textContent = T('Обновить выбранные ({0})', n); $('#uGo').disabled = !n; $('#uAll').checked = n === U.items.length;
  }
  function updatesOpen(p, items) {
    U.p = p; U.items = items;
    $('#uList').innerHTML = items.map((f, i) => `<div class="ui"><label><input type="checkbox" data-i="${i}" checked style="accent-color:var(--primary)"><span><b>${esc(f.title || f.name)}</b><small>${esc(f.update.from || f.name)} → ${esc(f.update.to || f.update.newName)} · ${kb(f.update.size)}</small></span></label>`
      + `<details><summary>${esc(T('Что изменилось в {0}', f.update.to || ''))}</summary><pre>${esc(f.update.changelog || tr('Автор не описал изменения.'))}</pre></details></div>`).join('');
    updCount(); $('#udlg').classList.add('on');
  }
  function bindUpdates() {
    $('#uClose').onclick = () => $('#udlg').classList.remove('on');
    $('#uList').onchange = updCount;
    $('#uAll').onchange = e => { $$('#uList input[data-i]').forEach(x => { x.checked = e.target.checked; }); updCount(); };
    $('#uGo').onclick = async () => {
      const list = $$('#uList input[data-i]').filter(x => x.checked).map(x => U.items[+x.dataset.i]).map(f => ({ name: f.name, newName: f.update.newName, url: f.update.url, size: f.update.size }));
      $('#udlg').classList.remove('on');
      try { await api.mrApply(U.p.id, list); snack('Готово'); } catch (e) { snack(errText(e)); }
      loadList(); loadCounts();
    };
  }

  /* ================= Копия сборки ================= */
  let copying = false;
  async function copyProfile(i) {
    const p = profiles[i]; if (!p || copying) return; copying = true; snack('Копируем сборку…');
    try {
      const id = 'p' + Date.now().toString(36); await api.profileCopy(p.id, id);
      const base = p.n + ' ' + tr('(копия)'); let n = base, k = 2; while (profiles.some(x => x.n === n)) n = base + ' ' + k++;
      const at = profiles.indexOf(p); profiles.splice(at + 1, 0, { ...p, id, n, pin: false, played: 0, last: 0 }); if (cur > at) cur++;
      persist(); renderProfiles(); renderHome(); snack('Сборка скопирована');
    } catch (e) { snack(errText(e)); } finally { copying = false; }
  }

  /* ================= Что нового ================= */
  let SEEN = '';
  function newsShow(list) {
    const lang = document.documentElement.lang;
    $('#nList').innerHTML = list.map(e => `<h3>${esc(e.v)}</h3><ul>${(e[lang] || e.en || e.ru).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('');
    $('#ndlg').classList.add('on');
  }
  async function news(c) {
    let v; try { v = (await api.appVersion()).version; } catch { return; }
    const list = c.wizardDone ? newsSince(CHANGELOG, c.seenVersion, v) : []; SEEN = v;
    if (c.seenVersion !== v) persist();
    if (list.length && !document.querySelector('.dlg.on')) newsShow(list);
  }
  function bindNews() {
    $('#nClose').onclick = () => $('#ndlg').classList.remove('on');
    $('#newsOpen').onclick = () => newsShow(CHANGELOG);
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
      SEEN = c.seenVersion || ''; bindConsole(); bindCompat(); bindTheme(); bindUpdates(); bindNews(); bindDialogs();
    },
    theme() { applyUI(); renderPresets(); }, // вызывается, когда акцент и AMOLED уже прочитаны из настроек
    data() { return { ...UI }; },
    compatOpen, preLaunch, conOpen, updatesOpen, copyProfile, news, seen: () => SEEN,
    /* Скелетоны: мерцающие заглушки на время загрузки данных */
    busy(sels, on) { for (const q of sels) { const e = $(q); if (e) { e.toggleAttribute('aria-busy', on); e.classList.toggle('skel', on); } } },
    skelRows(el, n = 6) { if (el) el.innerHTML = Array.from({ length: n }, () => '<div class="skrow" aria-hidden="true"><i></i><b></b><s></s></div>').join(''); }
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = { CRASH, newsSince, cmpVersion, cleanUI, encodeTheme, decodeTheme, levelVisible, PRESETS, FEAT_I18N, UI_DEF };
