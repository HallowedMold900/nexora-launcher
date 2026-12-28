const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const T0=performance.now(),SPLASH_MIN_MS=700; // заставка показывается не меньше этого времени, остальное грузится уже под ней и после неё
function splashMsg(k){const e=$("#splashTxt");if(e)e.textContent=tr(k)}
function hideSplash(){const e=$("#splash");if(!e||e.classList.contains("hide"))return;e.classList.add("hide");setTimeout(()=>e.remove(),700)}
setTimeout(hideSplash,15000);
let curView="home",LANG="ru";
const ICONS={Vanilla:"M12 2 3 7v10l9 5 9-5V7z",Fabric:"M3 6l9-3 9 3-9 3zM3 10l9 3 9-3v4l-9 3-9-3zm0 7l9 3 9-3v2l-9 3-9-3z",Forge:"M3 5h14c0 3-2 4-5 4v3h4l2 3v3H6v-3l2-3h4V9C8 9 5 8 3 5z",NeoForge:"M4 21V3h3l10 13V3h3v18h-3L7 8v13z",Quilt:"M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z"};
const LOADERS=Object.keys(ICONS);
const REMOTE={};
const icon=l=>REMOTE[l]||`<svg class="loc" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[l]||ICONS.Vanilla}"/></svg>`;
const fmtMem=mb=>(Math.round(mb/1024*100)/100)+" "+tr("ГБ");
const updMem=()=>{$("#ramV").textContent=fmtMem(+$("#ram").value||0)};
// Ключ — русский текст, значения: [English, Українська]
const I18N={
"Главная":["Home","Головна"],"Сборки":["Profiles","Збірки"],"Настройки":["Settings","Налаштування"],
"Основная навигация":["Main navigation","Основна навігація"],
"Выберите сборку и запускайте игру":["Pick a profile and play","Оберіть збірку та грайте"],
"Версии, загрузчики и параметры":["Versions, loaders and options","Версії, завантажувачі та параметри"],
"Память, Java и оформление":["Memory, Java and appearance","Пам’ять, Java та оформлення"],
"Играть":["Play","Грати"],"Загрузка…":["Loading…","Завантаження…"],"Игра запущена":["Game started","Гру запущено"],
"Подготовка…":["Preparing…","Підготовка…"],"Лаунчер готов к работе.":["Launcher is ready.","Лаунчер готовий до роботи."],
"Ваши сборки":["Your profiles","Ваші збірки"],"Создать":["Create","Створити"],"Параметры сборки":["Profile options","Параметри збірки"],
"Название":["Name","Назва"],"Версия Minecraft":["Minecraft version","Версія Minecraft"],"Загрузчик":["Loader","Завантажувач"],
"Сохранить":["Save","Зберегти"],"Память":["Memory","Пам’ять"],"Выделенная ОЗУ":["Allocated RAM","Виділена пам’ять"],
"Выделенная ОЗУ (МБ)":["Allocated RAM (MB)","Виділена пам’ять (МБ)"],
"Введите значение в МБ, например 2560. Для сборок с модами обычно хватает 4096–6144.":["Enter a value in MB, e.g. 2560. Modded profiles usually need 4096–6144.","Введіть значення в МБ, наприклад 2560. Для збірок із модами зазвичай досить 4096–6144."],
"Автоматически (рекомендуется)":["Automatic (recommended)","Автоматично (рекомендовано)"],
"Версия Java":["Java version","Версія Java"],"Аргументы JVM":["JVM arguments","Аргументи JVM"],
"Язык":["Language","Мова"],"Системный":["System","Системна"],"Оформление":["Appearance","Оформлення"],
"Системная":["System","Системна"],"Светлая":["Light","Світла"],"Тёмная":["Dark","Темна"],"Тема":["Theme","Тема"],
"Вход в аккаунт":["Sign in","Вхід в акаунт"],"Ник для офлайн-режима":["Offline mode nickname","Нік для офлайн-режиму"],
"Войти через Microsoft":["Sign in with Microsoft","Увійти через Microsoft"],"Отмена":["Cancel","Скасувати"],
"Сохранить ник":["Save nickname","Зберегти нік"],"Сборка сохранена":["Profile saved","Збірку збережено"],
"Сборка создана":["Profile created","Збірку створено"],"Новая сборка":["New profile","Нова збірка"],
"Ник сохранён: ":["Nickname saved: ","Нік збережено: "],
"Вход через Microsoft появится после одобрения Mojang":["Microsoft sign-in will be available once Mojang approves the app","Вхід через Microsoft з’явиться після схвалення Mojang"],
"Не удалось запустить, подробности в консоли":["Launch failed, see the console","Не вдалося запустити, деталі в консолі"],
"Нет сети: список версий не обновлён":["Offline: version list not updated","Немає мережі: список версій не оновлено"],
"Запуск отменён":["Launch cancelled","Запуск скасовано"],"Проверка файлов":["Verifying files","Перевірка файлів"],
"Нет сети: игра запущена в автономном режиме":["No network: the game was started offline","Немає мережі: гру запущено в автономному режимі"],
"Не удалось скачать настройки log4j: защита от Log4Shell не применена":["Could not download the log4j config: Log4Shell protection was not applied","Не вдалося завантажити налаштування log4j: захист від Log4Shell не застосовано"],
"Не удалось прочитать servers.dat: файл повреждён или занят":["Could not read servers.dat: the file is damaged or in use","Не вдалося прочитати servers.dat: файл пошкоджений або зайнятий"],
"Файл повреждён при скачивании: {0}":["Downloaded file is corrupted: {0}","Файл пошкоджено під час завантаження: {0}"],
"Ошибка: ":["Error: ","Помилка: "],"ГБ":["GB","ГБ"],"Добавить Java":["Add Java","Додати Java"],
"Каталог":["Catalog","Каталог"],"Моды, ресурсы и шейдеры из Modrinth":["Mods, resource packs and shaders from Modrinth","Моди, ресурси та шейдери з Modrinth"],"Устанавливать в сборку":["Install to profile","Встановлювати в збірку"],
"Ресурсы":["Resources","Ресурси"],"Шейдеры":["Shaders","Шейдери"],"Поиск":["Search","Пошук"],"Сортировка":["Sort","Сортування"],"Популярные":["Popular","Популярні"],"По релевантности":["Most relevant","За релевантністю"],
"Новые":["Newest","Нові"],"Обновлённые":["Recently updated","Оновлені"],"Только для моей сборки":["Only for my profile","Лише для моєї збірки"],"Показать ещё":["Show more","Показати ще"],
"Установлено":["Installed","Встановлено"],"Версия":["Version","Версія"],"Нет подходящих версий":["No compatible versions","Немає сумісних версій"],"Открыть на Modrinth":["Open on Modrinth","Відкрити на Modrinth"],
"Ничего не найдено":["Nothing found","Нічого не знайдено"],"Сначала создайте сборку":["Create a profile first","Спершу створіть збірку"],"Найти в каталоге":["Find in catalog","Знайти в каталозі"],
"По имени":["By name","За назвою"],"По дате":["By date","За датою"],"По размеру":["By size","За розміром"],"Выбрано":["Selected","Вибрано"],"Включить":["Enable","Увімкнути"],"Выключить":["Disable","Вимкнути"],
"Снять выделение":["Clear selection","Зняти виділення"],"Выбрать все":["Select all","Вибрати всі"],"Обновить":["Update","Оновити"],"Отпустите, чтобы добавить в":["Drop to add to","Відпустіть, щоб додати до"],
"Копировать":["Copy","Копіювати"],"Открыть в программе":["Open in viewer","Відкрити в програмі"],"Скопировано":["Copied","Скопійовано"],"Назад":["Back","Назад"],"Вперёд":["Next","Далі"],
"Плащ":["Cape","Плащ"],"Сеть":["Network","Мережа"],"Проверка доступа к серверам Mojang, Fabric, Modrinth, Microsoft и Ely.by.":["Checks access to Mojang, Fabric, Modrinth, Microsoft and Ely.by servers.","Перевірка доступу до серверів Mojang, Fabric, Modrinth, Microsoft та Ely.by."],
"Проверить соединение":["Check connection","Перевірити з’єднання"],"мс":["ms","мс"],"Сетевая ошибка: {0}":["Network error: {0}","Мережева помилка: {0}"],
"Если что-то недоступно: проверьте интернет, VPN или прокси и антивирус (проверка HTTPS-трафика).":["If something is unreachable: check your internet, VPN/proxy and antivirus (HTTPS scanning).","Якщо щось недоступне: перевірте інтернет, VPN або проксі та антивірус (перевірка HTTPS-трафіку)."],"Войти через браузер":["Sign in via browser","Увійти через браузер"],"Подтвердите вход в браузере…":["Confirm sign-in in your browser…","Підтвердіть вхід у браузері…"],
"или по логину и паролю:":["or with username and password:","або за логіном і паролем:"],"Порт для входа занят":["The sign-in port is busy","Порт для входу зайнятий"],"Ely.by OAuth не настроен":["Ely.by OAuth is not configured","Ely.by OAuth не налаштовано"],
"Не удалось войти через Ely.by":["Ely.by sign-in failed","Не вдалося увійти через Ely.by"],"Недавние сборки":["Recent profiles","Нещодавні збірки"],"Последний запуск":["Last launch","Останній запуск"],"Время в игре":["Play time","Час у грі"],"никогда":["never","ніколи"],
"ч":["h","год"],"мин":["min","хв"],"Список":["List","Список"],"Плитки":["Tiles","Плитки"],"Закрепить":["Pin","Закріпити"],"Есть обновления":["Updates available","Є оновлення"],
"Картинка сборки":["Profile image","Картинка збірки"],"Выбрать картинку…":["Choose image…","Обрати картинку…"],"Акцентный цвет":["Accent color","Акцентний колір"],"Чёрный фон (AMOLED)":["Black background (AMOLED)","Чорний фон (AMOLED)"],"Не удалось загрузить скин":["Couldn’t load the skin","Не вдалося завантажити скін"],
"Плащи доступны только для аккаунта Microsoft":["Capes are only available for Microsoft accounts","Плащі доступні лише для акаунта Microsoft"],
"Ely.by не принял скин напрямую: открыта страница Ely.by, загрузите файл там":["Ely.by didn’t accept the skin directly: the Ely.by page is open, upload the file there","Ely.by не прийняв скін напряму: відкрито сторінку Ely.by, завантажте файл там"],"Аккаунты":["Accounts","Акаунти"],"Офлайн":["Offline","Офлайн"],"Войти через Ely.by":["Sign in with Ely.by","Увійти через Ely.by"],
"Логин или e-mail Ely.by":["Ely.by username or e-mail","Логін або e-mail Ely.by"],"Пароль":["Password","Пароль"],"Код двухфакторной защиты":["Two-factor code","Код двофакторного захисту"],"Войти":["Sign in","Увійти"],
"Нужен код двухфакторной защиты Ely.by":["Ely.by two-factor code required","Потрібен код двофакторного захисту Ely.by"],"Неверный логин или пароль Ely.by":["Wrong Ely.by username or password","Невірний логін або пароль Ely.by"],
"На аккаунте Ely.by нет профиля":["No profile on this Ely.by account","На акаунті Ely.by немає профілю"],"Сессия Ely.by истекла, войдите заново":["Ely.by session expired, sign in again","Сесія Ely.by завершилась, увійдіть знову"],
"Не удалось скачать authlib-injector":["Couldn’t download authlib-injector","Не вдалося завантажити authlib-injector"],"Смена скина доступна только для аккаунта Microsoft":["Skin change is only available for Microsoft accounts","Зміна скіна доступна лише для акаунта Microsoft"],
"Память (МБ)":["Memory (MB)","Пам’ять (МБ)"],"Как в настройках лаунчера":["Same as launcher settings","Як у налаштуваннях лаунчера"],"Свои аргументы JVM (заменяют глобальные)":["Custom JVM arguments (replace global)","Власні аргументи JVM (замінюють глобальні)"],
"Ширина окна":["Window width","Ширина вікна"],"Высота окна":["Window height","Висота вікна"],"Полный экран":["Fullscreen","Повний екран"],
"Экспорт в .mrpack":["Export to .mrpack","Експорт у .mrpack"],"Моды не из Modrinth будут вложены в архив":["Mods not from Modrinth will be bundled in the archive","Моди не з Modrinth буде вкладено в архів"],"вложено":["bundled","вкладено"],
"Модпаки":["Modpacks","Модпаки"],"Установить сборку":["Install modpack","Встановити збірку"],"В этой версии нет файла .mrpack":["This version has no .mrpack file","У цій версії немає файлу .mrpack"],"Загрузка настроек…":["Loading settings…","Завантаження налаштувань…"],"Загрузка версий…":["Loading versions…","Завантаження версій…"],"Поиск Java…":["Looking for Java…","Пошук Java…"],"В лаунчере":["In the launcher","У лаунчері"],"Выбирает сборку":["Choosing a profile","Обирає збірку"],"Готовится к запуску":["Preparing to launch","Готується до запуску"],"Играет":["Playing","Грає"],
"Показывать мою активность в Discord":["Show my activity in Discord","Показувати мою активність у Discord"],"Не удалось скачать файлов: ":["Files that failed to download: ","Не вдалося завантажити файлів: "],"Применить плащ":["Apply cape","Застосувати плащ"],"Плащ изменён":["Cape changed","Плащ змінено"],"Без плаща":["No cape","Без плаща"],
"Войдите через Microsoft, чтобы увидеть плащи":["Sign in with Microsoft to see your capes","Увійдіть через Microsoft, щоб побачити плащі"],"Войдите через Microsoft, чтобы сменить плащ":["Sign in with Microsoft to change the cape","Увійдіть через Microsoft, щоб змінити плащ"],
"История скинов":["Skin history","Історія скінів"],"Скины, которые вы применяли. Нажмите, чтобы посмотреть и вернуть.":["Skins you’ve applied. Click one to preview and restore it.","Скіни, які ви застосовували. Натисніть, щоб переглянути й повернути."],
"Ярлык на рабочем столе":["Desktop shortcut","Ярлик на робочому столі"],"Ярлык создан на рабочем столе":["Shortcut created on the desktop","Ярлик створено на робочому столі"],
"Обновления":["Updates","Оновлення"],"Скачать":["Download","Завантажити"],"Перезапустить и установить":["Restart and install","Перезапустити й встановити"],"Проверка…":["Checking…","Перевірка…"],
"Доступна версия":["Version available:","Доступна версія:"],"Обновление готово к установке":["Update is ready to install","Оновлення готове до встановлення"],"У вас последняя версия":["You’re up to date","У вас остання версія"],
"Обновления работают только в установленной версии":["Updates only work in the installed version","Оновлення працюють лише в встановленій версії"],"Предпросмотр установки":["Install preview","Попередній перегляд встановлення"],"Будет скачано":["To download","Буде завантажено"],"уже есть":["already installed","вже є"],
"Зависимости (установятся автоматически)":["Dependencies (installed automatically)","Залежності (встановляться автоматично)"],
"Рекомендуется (не установится автоматически)":["Recommended (not installed automatically)","Рекомендовано (не встановиться автоматично)"],
"Нет подходящей версии для зависимости":["No compatible version for this dependency","Немає сумісної версії для залежності"],
"Несовместимо с этим модом":["Incompatible with this mod","Несумісно з цим модом"],"Своя картинка…":["Custom image…","Власна картинка…"],"Не удалось открыть картинку":["Couldn’t open the image","Не вдалося відкрити картинку"],
"Скины":["Skins","Скіни"],"Скин":["Skin","Скін"],"3D-превью и смена скина":["3D preview and skin change","3D-перегляд і зміна скіна"],"Модель рук":["Arm model","Модель рук"],
"Классическая":["Classic","Класична"],"Тонкая":["Slim","Тонка"],"Выбрать файл…":["Choose file…","Обрати файл…"],"Применить к аккаунту":["Apply to account","Застосувати до акаунта"],
"Выберите файл скина или войдите через Microsoft":["Choose a skin file or sign in with Microsoft","Оберіть файл скіна або увійдіть через Microsoft"],"Скин изменён":["Skin changed","Скін змінено"],
"Скин аккаунта":["Account skin","Скін акаунта"],"Локальный файл (ещё не применён)":["Local file (not applied yet)","Локальний файл (ще не застосовано)"],
"Остановить":["Stop","Зупинити"],"Вы вошли как":["Signed in as","Ви увійшли як"],"Вы вошли как ":["Signed in as ","Ви увійшли як "],"Выйти":["Sign out","Вийти"],"Закрыть":["Close","Закрити"],
"Ожидание входа…":["Waiting for sign-in…","Очікування входу…"],"Введите этот код на странице Microsoft (она откроется в браузере):":["Enter this code on the Microsoft page (it opens in your browser):","Введіть цей код на сторінці Microsoft (вона відкриється в браузері):"],
"Вы вышли из аккаунта":["Signed out","Ви вийшли з акаунта"],"Вход отменён":["Sign-in cancelled","Вхід скасовано"],"Время ожидания входа истекло":["Sign-in timed out","Час очікування входу минув"],
"Сессия истекла, войдите заново":["Session expired, sign in again","Сесія завершилась, увійдіть знову"],"Не удалось войти в Xbox Live":["Xbox Live sign-in failed","Не вдалося увійти в Xbox Live"],
"У аккаунта нет профиля Xbox. Создайте его на xbox.com":["This account has no Xbox profile. Create one at xbox.com","В акаунта немає профілю Xbox. Створіть його на xbox.com"],
"Xbox Live недоступен в вашей стране":["Xbox Live is not available in your country","Xbox Live недоступний у вашій країні"],
"Детскому аккаунту нужно разрешение родителей в семье Xbox":["A child account needs parental permission in Xbox Family","Дитячому акаунту потрібен дозвіл батьків у родині Xbox"],
"Приложение ещё не одобрено Mojang (Invalid app registration)":["The app is not approved by Mojang yet (Invalid app registration)","Застосунок ще не схвалено Mojang (Invalid app registration)"],
"На этом аккаунте нет Minecraft Java Edition":["This account doesn’t own Minecraft: Java Edition","На цьому акаунті немає Minecraft: Java Edition"],
"Не удалось начать вход Microsoft":["Couldn’t start Microsoft sign-in","Не вдалося почати вхід Microsoft"],"Войдите через Microsoft, чтобы сменить скин":["Sign in with Microsoft to change the skin","Увійдіть через Microsoft, щоб змінити скін"],
"Сначала выберите файл скина":["Choose a skin file first","Спершу оберіть файл скіна"],"Файл должен быть PNG 64×64 или 64×32":["The file must be a 64×64 or 64×32 PNG","Файл має бути PNG 64×64 або 64×32"],
"Для модов выберите загрузчик, а не Vanilla":["Pick a loader (not Vanilla) for mods","Для модів оберіть завантажувач, а не Vanilla"],"Это не архив сборки Nexora":["This is not a Nexora profile archive","Це не архів збірки Nexora"],
"Версия загрузчика":["Loader version","Версія завантажувача"],"Цвет":["Color","Колір"],"Значок":["Icon","Значок"],"Сбросить":["Reset","Скинути"],"Экспорт сборки":["Export profile","Експорт збірки"],
"Дублировать":["Duplicate","Дублювати"],"Включить миры":["Include worlds","Включити світи"],"Экспортировать":["Export","Експортувати"],"(копия)":["(copy)","(копія)"],"Сборка скопирована":["Profile duplicated","Збірку скопійовано"],
"Импорт":["Import","Імпорт"],"Каталог Modrinth":["Modrinth catalog","Каталог Modrinth"],"Проверить обновления":["Check for updates","Перевірити оновлення"],"Найти":["Search","Знайти"],
"Установить":["Install","Встановити"],"Установка…":["Installing…","Встановлення…"],"Установлено файлов: ":["Files installed: ","Встановлено файлів: "],"Все моды актуальны":["All mods are up to date","Усі моди актуальні"],
"Обновить все":["Update all","Оновити все"],"Добавлено файлов: ":["Files added: ","Додано файлів: "],"Готово":["Done","Готово"],"Сборок пока нет":["No profiles yet","Збірок поки немає"],"Создать сборку":["Create profile","Створити збірку"],"Изменить":["Edit","Змінити"],"Удалить":["Delete","Видалити"],"Запущено":["Running","Запущено"],
"Изменение сборки":["Edit profile","Редагування збірки"],"Версия, моды, миры и другое":["Version, mods, worlds and more","Версія, моди, світи та інше"],
"← Назад к сборкам":["← Back to profiles","← Назад до збірок"],"Версия / Загрузчик":["Version / Loader","Версія / Завантажувач"],"Моды":["Mods","Моди"],
"Наборы ресурсов":["Resource packs","Набори ресурсів"],"Наборы шейдеров":["Shader packs","Набори шейдерів"],"Миры":["Worlds","Світи"],"Серверы":["Servers","Сервери"],
"Скриншоты":["Screenshots","Скриншоти"],"Добавить файлы":["Add files","Додати файли"],"Открыть папку":["Open folder","Відкрити папку"],"Здесь пока пусто":["Nothing here yet","Тут поки порожньо"],
"Адрес":["Address","Адреса"],"Добавить":["Add","Додати"],"Удалить сборку:":["Delete profile:","Видалити збірку:"],"Удалить:":["Delete:","Видалити:"],
"Удалить также файлы сборки (миры, моды, скриншоты)":["Also delete profile files (worlds, mods, screenshots)","Також видалити файли збірки (світи, моди, скриншоти)"],
"Нельзя удалить последнюю сборку":["You can’t delete the last profile","Не можна видалити останню збірку"],"Сначала закройте игру":["Close the game first","Спочатку закрийте гру"],
"Сборка удалена":["Profile deleted","Збірку видалено"],"Эта сборка уже запущена":["This profile is already running","Ця збірка вже запущена"],"МБ":["MB","МБ"],"КБ":["KB","КБ"],"Обновить список":["Refresh list","Оновити список"],"Это не Java: {0}":["Not a Java executable: {0}","Це не Java: {0}"],"Это не Java":["This is not a Java executable","Це не Java"],"Найдено Java: {0}":["Java found: {0}","Знайдено Java: {0}"],
"Описание версии":["Version info","Опис версії"],"Загрузка клиента":["Downloading client","Завантаження клієнта"],
"Загрузка библиотек":["Downloading libraries","Завантаження бібліотек"],"Загрузка ассетов":["Downloading assets","Завантаження ресурсів"],
"Установка загрузчика":["Installing loader","Встановлення завантажувача"],"Запуск игры":["Starting game","Запуск гри"],
"Версия не найдена":["Version not found","Версію не знайдено"],
"Версии старше 1.19 пока не поддерживаются":["Versions older than 1.19 are not supported yet","Версії старші за 1.19 поки не підтримуються"],
"Java не найдена. Нужна Java {0}":["Java not found. Java {0} is required","Java не знайдено. Потрібна Java {0}"],
"Загрузчик {0} недоступен для этой версии":["{0} is not available for this version","Завантажувач {0} недоступний для цієї версії"],
"Некорректная версия Minecraft в сборке: {0}":["Invalid Minecraft version in the pack: {0}","Некоректна версія Minecraft у збірці: {0}"],
"Выбранная Java не найдена в списке. Обновите список Java в настройках":["The selected Java is not in the list. Refresh the Java list in settings","Обрану Java не знайдено у списку. Оновіть список Java в налаштуваннях"],
"Некорректный объём памяти":["Invalid memory amount","Некоректний обсяг пам'яті"],
"Учётные записи":["Accounts","Облікові записи"],
"Имя пользователя":["Username","Ім'я користувача"],
"Тип":["Type","Тип"],
"Статус":["Status","Статус"],
"Готов":["Ready","Готовий"],
"Требуется вход":["Sign-in required","Потрібен вхід"],
"Автономная":["Offline","Автономний"],
"Добавить автономную":["Add offline","Додати автономний"],
"Установить по умолчанию":["Set as default","Зробити типовим"],
"Не использовать по умолчанию":["Don't use by default","Не використовувати типово"],
"Переместить выше":["Move up","Перемістити вище"],
"Переместить ниже":["Move down","Перемістити нижче"],
"Управление скинами":["Manage skins","Керування скінами"],
"Ник автономного аккаунта":["Offline account nickname","Нік автономного облікового запису"],
"Аккаунт добавлен":["Account added","Обліковий запис додано"],
"Аккаунт удалён":["Account removed","Обліковий запис видалено"],
"Удалить аккаунт:":["Remove account:","Видалити обліковий запис:"],
"По умолчанию":["Default","Типовий"],
"Нет аккаунта":["No account","Немає облікового запису"],
"Нет аккаунтов. Добавьте автономную запись или войдите через Microsoft.":["No accounts. Add an offline account or sign in with Microsoft.","Немає облікових записів. Додайте автономний або увійдіть через Microsoft."],
"Выберите аккаунт по умолчанию":["Choose a default account","Виберіть обліковий запис за замовчуванням"],
"Ник: 3–16 символов, только латиница, цифры и _":["Nickname: 3–16 characters, Latin letters, digits and _ only","Нік: 3–16 символів, лише латиниця, цифри та _"],
"Такой автономный аккаунт уже есть":["This offline account already exists","Такий автономний запис уже є"],
"Аккаунт не найден":["Account not found","Обліковий запис не знайдено"],
"Прятать лаунчер в трей при запуске игры":["Hide the launcher to the tray when the game starts","Ховати лаунчер у трей під час запуску гри"],
"Показывать лаунчер снова, когда игра закроется":["Show the launcher again when the game closes","Показувати лаунчер знову, коли гру закрито"],
"уже установлен":["already installed","уже встановлено"],
"Актуален":["Up to date","Актуальний"],
"Есть обновление":["Update available","Є оновлення"],
"Нет версии под эту сборку":["No version for this instance","Немає версії для цієї збірки"],
"Неизвестен (нет на Modrinth)":["Unknown (not on Modrinth)","Невідомий (немає на Modrinth)"],
"Не удалось проверить":["Couldn't check","Не вдалося перевірити"],
"Установка":["Installing","Встановлення"],
"Обновление":["Updating","Оновлення"],
"Скачивание сборки":["Downloading pack","Завантаження збірки"],
"Установка файлов":["Installing files","Встановлення файлів"],
"Лаунчер":["Launcher","Лаунчер"],
"Лаунчер и Minecraft":["Launcher and Minecraft","Лаунчер і Minecraft"],
"Окно игры":["Game window","Вікно гри"],
"Размер окна по умолчанию. В настройках сборки можно задать свой.":["Default window size. A pack can set its own in its settings.","Типовий розмір вікна. У налаштуваннях збірки можна задати свій."],
"Зависимости (отметьте, что скачать)":["Dependencies (tick what to download)","Залежності (позначте, що завантажити)"],
"Загрузки":["Downloads","Завантаження"],
"Пауза":["Pause","Пауза"],
"Продолжить":["Resume","Продовжити"],
"Лимит скорости":["Speed limit","Ліміт швидкості"],
"Без ограничений":["Unlimited","Без обмежень"],
"МБ/с":["MB/s","МБ/с"],
"/с":["/s","/с"],
"Очистить завершённые":["Clear finished","Очистити завершені"],
"Нет загрузок":["No downloads","Немає завантажень"],
"Повторить":["Retry","Повторити"],
"повтор":["retry","повтор"],
"Обновление модов":["Updating mods","Оновлення модів"],
"Модпак":["Modpack","Модпак"],
"Импорт сборки":["Importing pack","Імпорт збірки"],
"Стоп":["Stop","Стоп"],
"Помощник по Java":["Java assistant","Помічник з Java"],
"Проверяем Java…":["Checking Java…","Перевіряємо Java…"],
"Подходит":["Suitable","Підходить"],
"Новее нужной":["Newer than needed","Новіша за потрібну"],
"Слишком старая":["Too old","Занадто стара"],
"Подходящая Java не найдена":["No suitable Java found","Відповідну Java не знайдено"],
"Подходящая Java найдена":["Suitable Java found","Відповідну Java знайдено"],
"Выбрать файл Java…":["Choose Java file…","Вибрати файл Java…"],
"Скачать Java":["Download Java","Завантажити Java"],
"Нет связи с Mojang: скачать Java не получится":["Can’t reach Mojang: Java can’t be downloaded","Немає зв’язку з Mojang: Java не завантажити"],
"Нужная версия Java уже есть":["The required Java is already installed","Потрібна версія Java вже є"],
"Скачиваем Java… ход загрузки — в окне «Загрузки»":["Downloading Java… progress is in the Downloads window","Завантажуємо Java… перебіг — у вікні «Завантаження»"],
"Java установлена":["Java installed","Java встановлено"],
"Java выбрана":["Java selected","Java вибрано"],
"Выберите Java из списка":["Choose Java from the list","Виберіть Java зі списку"],
"Применить":["Apply to","Застосувати до"],
"Использовать выбранную":["Use selected","Використати обрану"],
"Ко всем сборкам":["All profiles","Усі збірки"],
"Только к сборке":["Only profile","Лише збірка"],
"Мастер настройки…":["Setup wizard…","Майстер налаштування…"],
"Пропустить":["Skip","Пропустити"],
"Далее":["Next","Далі"],
"Аккаунт":["Account","Обліковий запис"],
"Сборка":["Profile","Збірка"],
"Аккаунт не выбран":["No account selected","Обліковий запис не вибрано"],
"Другие аккаунты…":["Other accounts…","Інші облікові записи…"],
"Создайте или выберите аккаунт":["Create or choose an account","Створіть або виберіть обліковий запис"],
"Версия игры":["Game version","Версія гри"],
"Версии в списке":["Versions in the list","Версії у списку"],
"Какие версии показывать, когда выбираете версию игры.":["Which versions to show when choosing the game version.","Які версії показувати під час вибору версії гри."],
"Релизы":["Releases","Релізи"],
"Снапшоты":["Snapshots","Снапшоти"],
"Беты":["Betas","Бети"],
"Альфы":["Alphas","Альфи"],
"снапшот":["snapshot","снапшот"],
"бета":["beta","бета"],
"альфа":["alpha","альфа"],
"Текущая версия":["Current version","Поточна версія"],
"Беты и альфы — самые старые версии (2010–2011). Они запускаются без загрузчиков модов и могут работать нестабильно.":["Betas and alphas are the oldest versions (2010–2011). They run without mod loaders and may be unstable.","Бети та альфи — найстаріші версії (2010–2011). Вони запускаються без завантажувачів модів і можуть працювати нестабільно."],
"Должен быть выбран хотя бы один тип версий":["At least one version type must be selected","Потрібно вибрати хоча б один тип версій"],
"Загрузчики не поддерживают альфа- и бета-версии":["Mod loaders don’t support alpha and beta versions","Завантажувачі не підтримують альфа- та бета-версії"],
"Для бет и альф загрузчик отключён: выбран Vanilla":["Loaders are off for betas and alphas: Vanilla selected","Для бет і альф завантажувач вимкнено: вибрано Vanilla"],
"Масштаб интерфейса":["Interface scale","Масштаб інтерфейсу"],
"Размер элементов":["Element size","Розмір елементів"],
"Сбросить масштаб":["Reset scale","Скинути масштаб"],
"Ctrl и + / − / 0":["Ctrl and + / − / 0","Ctrl і + / − / 0"],
"Если закрыть окно лаунчера во время игры, он свернётся в трей, а игра продолжит работать.":["If you close the launcher window during a game, it minimizes to the tray and the game keeps running.","Якщо закрити вікно лаунчера під час гри, він згорнеться в трей, а гра продовжить працювати."],
"Закрыть лаунчер, когда игра завершится":["Quit the launcher when the game ends","Закрити лаунчер, коли гра завершиться"],
"Не удалось установить загрузчик (код {0})":["Loader installation failed (code {0})","Не вдалося встановити завантажувач (код {0})"],
"Игра закрыта, код {0}":["Game closed, code {0}","Гру закрито, код {0}"]};
function tr(s){
  if(s==null)return s;s=String(s);const i=s.indexOf("|"),k=i<0?s:s.slice(0,i);
  if(!(k in I18N))return s;
  let r=LANG==="ru"?k:I18N[k][LANG==="en"?0:1];
  return i<0?r:r.replace("{0}",s.slice(i+1));
}
function applyLang(){
  document.documentElement.lang=LANG;
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){
    if(n.parentNode.closest("script,style"))continue;
    const o=n._o??(n._o=n.nodeValue),k=o.trim();
    if(k in I18N)n.nodeValue=o.replace(k,tr(k));else if(n._o!==n.nodeValue)n.nodeValue=n._o;
  }
  $$("[aria-label]").forEach(e=>{e._l??=e.getAttribute("aria-label");e.setAttribute("aria-label",tr(e._l))});
}
function setLang(v,init){
  const l=(navigator.language||"en").toLowerCase();
  LANG=v==="auto"||!v?(l.startsWith("ru")?"ru":l.startsWith("uk")?"uk":"en"):v;
  $("#lang").value=v||"auto";applyLang();
  if(!init){show(curView);renderProfiles();fillForm();renderHome()}
}
let JAVA_PENDING=null; // выбранная Java из настроек, пока список ещё не загружен (иначе сохранение настроек сбросило бы её на «авто»)
const curJava=()=>JAVA_PENDING??$("#java").value;
function applyJava(list,keep){
  const s=$("#java");keep??=curJava();
  [...s.options].slice(1).forEach(o=>o.remove());
  for(const j of list){const o=document.createElement("option");o.value=j.path;o.textContent=`Java ${j.major} (${j.version}${j.vendor?", "+j.vendor:""}, ${j.arch})`;o.title=j.path;s.append(o)}
  if([...s.options].some(o=>o.value===keep))s.value=keep;
}
async function loadJava(sel,force){
  const keep=sel??curJava();
  let list=[];try{list=await api.java(force)}catch(e){}
  applyJava(list,keep);JAVA_PENDING=null;
  log(tr("Найдено Java: {0}|"+list.length));
}
function renderLoaders(sel){
  const lock=isOldVer(profiles[cur]&&profiles[cur].v); // у бет и альф загрузчиков нет
  $("#loader").innerHTML=LOADERS.map(l=>`<button data-l="${l}" aria-pressed="${l===sel}"${lock&&l!=="Vanilla"?` disabled title="${esc(tr("Загрузчики не поддерживают альфа- и бета-версии"))}"`:""}>${icon(l)}${l}</button>`).join("");
  }
const versions=["1.21.4","1.21.1","1.20.4","1.20.1","1.19.4","1.18.2","1.16.5","1.12.2","1.8.9"];
// Все версии из манифеста Mojang и какие из них показывать (настройка «Версии в списке»)
let ALLV=[],VTMAP=new Map(),VTYPES={release:true,snapshot:false,old_beta:false,old_alpha:false};
const VT_ORDER=["release","snapshot","old_beta","old_alpha"],VT_NAMES={release:"Релизы",snapshot:"Снапшоты",old_beta:"Беты",old_alpha:"Альфы"},VT_ONE={snapshot:"снапшот",old_beta:"бета",old_alpha:"альфа"};
const VT_BOX={release:"#vtRelease",snapshot:"#vtSnapshot",old_beta:"#vtBeta",old_alpha:"#vtAlpha"},VT_CNT={release:"#vtcRelease",snapshot:"#vtcSnapshot",old_beta:"#vtcBeta",old_alpha:"#vtcAlpha"};
const vType=id=>VTMAP.get(id)||"release";
const isOldVer=id=>vType(id)==="old_beta"||vType(id)==="old_alpha"; // для бет и альф загрузчики недоступны
function rebuildVersions(){
  VTMAP=new Map(ALLV.map(v=>[v.id,v.type]));
  if(!ALLV.length)return;
  const list=VT_ORDER.filter(t=>VTYPES[t]).flatMap(t=>ALLV.filter(v=>v.type===t).map(v=>v.id));
  versions.splice(0,versions.length,...(list.length?list:ALLV.filter(v=>v.type==="release").map(v=>v.id)));
}
// <option> с группами «Релизы / Снапшоты / Беты / Альфы»; текущая версия остаётся в списке, даже если её тип скрыт
function versionOptions(current){
  const mk=id=>`<option value="${esc(id)}"${id===current?" selected":""}>${esc(id)}${vType(id)!=="release"?" · "+tr(VT_ONE[vType(id)]||""):""}</option>`;
  if(!ALLV.length)return(!current||versions.includes(current)?versions:[current,...versions]).map(mk).join("");
  const set=new Set(versions),groups=VT_ORDER.map(t=>[t,versions.filter(id=>vType(id)===t)]).filter(g=>g[1].length);
  const extra=current&&!set.has(current)?`<optgroup label="${esc(tr("Текущая версия"))}">${mk(current)}</optgroup>`:"";
  return extra+groups.map(([t,ids])=>`<optgroup label="${esc(tr(VT_NAMES[t]))}">${ids.map(mk).join("")}</optgroup>`).join("");
}
let profiles=[];
// Раньше лаунчер сам создавал три сборки. Нетронутые (ни разу не запускались и не менялись) убираем один раз.
const OLD_DEFAULTS=[["Выживание","1.21.4","Vanilla"],["Сборка с модами","1.20.1","Fabric"],["Классика PvP","1.8.9","Forge"]];
const untouchedDefault=p=>OLD_DEFAULTS.some(d=>p.n===d[0]&&p.v===d[1]&&p.l===d[2])&&!(p.last||p.played||p.img||p.col||p.pin||p.ram||p.jvm||p.java||p.lv||p.ww||p.wh||p.fullscreen);
let cur=0,running=false;
const titles={home:["Главная","Выберите сборку и запускайте игру"],profiles:["Сборки","Версии, загрузчики и параметры"],settings:["Настройки","Лаунчер и Minecraft"],edit:["Изменение сборки","Версия, моды, миры и другое"],skins:["Скины","3D-превью и смена скина"],browse:["Каталог","Моды, ресурсы и шейдеры из Modrinth"]};

function snack(t){const s=$("#snack");s.textContent=tr(t);s.classList.add("on");clearTimeout(snack.t);snack.t=setTimeout(()=>s.classList.remove("on"),2600)}
function log(t){const l=$("#log");l.textContent=(l.textContent+"\n"+t).slice(-150000);l.scrollTop=l.scrollHeight}

function show(v){curView=v;if(v==="skins")setTimeout(skinShow);if(v==="browse")setTimeout(browseShow);
  $$(".view").forEach(e=>e.classList.toggle("on",e.id==="v-"+v));
  $$(".nb").forEach(b=>b.dataset.v===(v==="edit"?"profiles":v)?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  $("#title").textContent=tr(titles[v][0]);$("#subtitle").textContent=tr(titles[v][1]);
}
$$(".nb").forEach(b=>b.onclick=()=>show(b.dataset.v));

const fmtDur=ms=>{const m=Math.floor(ms/60000),h=Math.floor(m/60);return h?`${h} ${tr("ч")} ${m%60} ${tr("мин")}`:`${m} ${tr("мин")}`};
function relTime(ts){
  const f=new Intl.RelativeTimeFormat(LANG==="ru"?"ru":LANG==="uk"?"uk":"en",{numeric:"auto"}),d=(Date.now()-ts)/1000;
  return d<60?f.format(0,"second"):d<3600?f.format(-Math.round(d/60),"minute"):d<86400?f.format(-Math.round(d/3600),"hour"):f.format(-Math.round(d/86400),"day");
}
function renderRecent(){
  $("#recentWrap").style.display=profiles.length>1?"":"none";
  const L=profiles.map((p,i)=>({p,i})).sort((a,b)=>(b.p.last||0)-(a.p.last||0)).slice(0,8);
  $("#recent").innerHTML=L.map(({p,i})=>`<button class="rc" data-i="${i}" aria-pressed="${i===cur}"><span class="pic"${p.col&&!p.img?` style="background:${p.col};color:#fff"`:""}>${p.img?`<img src="${esc(p.img)}" alt="">`:icon(p.l)}</span><span class="grow"><strong>${esc(p.n)}</strong><small>${esc(p.v)} · ${esc(p.l)}${RUN.has(p.id)?` · <span class="live">${tr("Запущено")}</span>`:""}</small></span></button>`).join("");
}
function renderHome(){
  queueMicrotask(updPlay);
  const p=profiles[cur];
  $(".hero").style.setProperty("--hero-img",p&&p.img?`url("${p.img}")`:"none");
  if(!p){$("#hName").textContent=tr("Сборок пока нет");$("#hMeta").innerHTML="";$("#hStat").textContent="";$("#hPic").innerHTML="";$("#recentWrap").style.display="none";return}
  $("#hName").textContent=p.n;
  $("#hPic").innerHTML=p.img?`<img src="${esc(p.img)}" alt="">`:icon(p.l);
  $("#hPic").style.background=p.col&&!p.img?p.col:"";
  $("#hMeta").innerHTML=`<span class="chip">${esc(p.v)}</span><span class="chip">${icon(p.l)}${esc(p.l)}${p.lv?" "+esc(p.lv):""}</span><span class="chip">${fmtMem(+(p.ram||$("#ram").value)||0)}</span>`;
  $("#hStat").textContent=RUN.has(p.id)?liveText(p.id):tr("Последний запуск")+": "+(p.last?relTime(p.last):tr("никогда"))+" · "+tr("Время в игре")+": "+fmtDur(p.played||0);
  renderRecent();
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
// Имя папки сборки из названия. В Windows нельзя CON, PRN, AUX, NUL, COM1–9, LPT1–9 (даже с расширением), а точка или пробел в конце отбрасываются
const WIN_RESERVED=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const slug=s=>{let t=(s||"").replace(/[^\w.-]+/g,"_").replace(/^\.+$/,"_").replace(/[. ]+$/,m=>"_".repeat(m.length));if(WIN_RESERVED.test(t))t="_"+t;return t||"p"};
function ensureIds(){const u=new Set();profiles.forEach(p=>{let id=p.id||slug(p.n);while(u.has(id))id+="_";p.id=id;u.add(id)})}
let RUN=new Set(),editTab="ver";
const errText=e=>String(e.message).replace(/^Error invoking remote method '[^']*': (Error: )?/,"");
function updPlay(){updPresence();if(running)return;const e=!profiles.length,r=RUN.has(profiles[cur]?.id);$("#play").disabled=false;$("#play").classList.toggle("stop",r);$("#playTxt").textContent=tr(e?"Создать сборку":r?"Остановить":"Играть")}
let PV="list",PQ="";
function renderProfiles(){
  const q=PQ.toLowerCase();
  const L=profiles.map((p,i)=>({p,i})).filter(x=>!q||x.p.n.toLowerCase().includes(q)).sort((a,b)=>!!b.p.pin-!!a.p.pin);
  $("#plist").innerHTML=L.map(({p,i})=>`<div class="prof${PV==="grid"?" tile":""}" data-i="${i}" aria-pressed="${i===cur}"><span class="pic"${p.col&&!p.img?` style="background:${p.col};color:#fff"`:""}>${p.img?`<img src="${esc(p.img)}" alt="">`:icon(p.l)}</span><span class="grow"><strong>${esc(p.n)}</strong><small>${esc(p.v)} · ${esc(p.l)}${RUN.has(p.id)?` · <span class="live" data-id="${esc(p.id)}">${esc(liveText(p.id))}</span>`:""}</small></span><span class="pa">${RUN.has(p.id)?`<button class="btn t stopb" data-a="stop">${tr("Стоп")}</button>`:""}<button class="btn t ic${p.pin?" on":""}" data-a="pin" title="${tr("Закрепить")}" aria-label="${tr("Закрепить")}"><svg viewBox="0 0 24 24"><path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg></button><button class="btn t" data-a="copy" title="${tr("Дублировать")}">${tr("Дублировать")}</button><button class="btn t" data-a="edit">${tr("Изменить")}</button><button class="btn t" data-a="del">${tr("Удалить")}</button></span></div>`).join("")||`<p class="sub">${tr("Здесь пока пусто")}</p>`;
}
function applyPV(){$("#plist").classList.toggle("grid",PV==="grid");$$("#pview button").forEach(x=>x.setAttribute("aria-pressed",x.dataset.m===PV))}
$("#pview").onclick=e=>{const b=e.target.closest("button");if(!b)return;PV=b.dataset.m;applyPV();renderProfiles();persist()};
$("#pq").oninput=e=>{PQ=e.target.value;renderProfiles()};
$("#plist").onclick=e=>{
  const row=e.target.closest(".prof");if(!row)return;
  const i=+row.dataset.i,a=e.target.closest("button")?.dataset.a;
  if(a==="pin"){profiles[i].pin=!profiles[i].pin;persist();renderProfiles();return}
  if(a==="stop"){api.stop(profiles[i].id);return}
  cur=i;
  if(a==="del"){delProfile(i);return}
  if(a==="copy"){Feat.copyProfile(i);return}
  persist();renderProfiles();renderHome();
  if(a==="edit")openEdit("ver");
};
function askConfirm(title,text,chk,yes){return new Promise(res=>{
  $("#cYes").textContent=yes||tr("Удалить");$("#cTitle").textContent=title;$("#cText").textContent=text;$("#cChk").checked=false;
  $("#cChkW").style.display=chk?"flex":"none";if(chk)$("#cChkT").textContent=chk;
  const d=$("#cdlg"),done=v=>{d.classList.remove("on");res(v)};
  $("#cNo").onclick=()=>done(null);$("#cYes").onclick=()=>done({files:$("#cChk").checked});d.classList.add("on")})}
async function delProfile(i){
  const p=profiles[i];
  if(RUN.has(p.id)){snack("Сначала закройте игру");return}
  // Файлы сборки (миры, моды, скриншоты) удаляются всегда, поэтому в окне подтверждения прямо сказано, что будет удалено
  if(!await askConfirm(tr("Удалить сборку:"),"«"+p.n+"». "+tr("Будут удалены и все файлы сборки: миры, моды, скриншоты. Отменить это нельзя.")))return;
  try{await api.instDelete(p.id,true)}catch(e){snack(errText(e));return}
  profiles.splice(i,1);if(i<cur)cur--;if(cur>=profiles.length)cur=Math.max(0,profiles.length-1);
  persist();renderProfiles();renderHome();snack("Сборка удалена");
}
$("#addP").onclick=()=>{profiles.push({id:"p"+Date.now().toString(36),n:tr("Новая сборка"),v:versions[0],l:"Vanilla"});cur=profiles.length-1;persist();renderProfiles();renderHome();openEdit("ver")};
$("#editBack").onclick=()=>show("profiles");

const TABS=[["ver","Версия / Загрузчик"],["settings","Настройки"],["mods","Моды"],["resourcepacks","Наборы ресурсов"],["shaderpacks","Наборы шейдеров"],["worlds","Миры"],["servers","Серверы"],["screenshots","Скриншоты"]];
function openEdit(t){editTab=t||"ver";show("edit");renderEdit()}
let CNT={},UPDN=0,CNTP=null;
function renderTabsBar(){
  $("#tabs").innerHTML=TABS.map(([k,l])=>`<button data-k="${k}" aria-pressed="${k===editTab}">${tr(l)}${CNT[k]!=null&&k!=="ver"&&k!=="settings"?`<span class="cnt">${CNT[k]}</span>`:""}${k==="mods"&&UPDN>0?`<i class="dot" title="${tr("Есть обновления")}"></i>`:""}</button>`).join("");
}
async function loadCounts(){
  const p=profiles[cur];if(!p)return;
  try{CNT=await api.instCounts(p.id)}catch(e){CNT={}}
  if(curView==="edit")renderTabsBar();
}
function renderEdit(){
  const p=profiles[cur];$("#editName").textContent=p.n;
  if(CNTP!==p.id){CNT={};UPDN=0;CNTP=p.id}
  renderTabsBar();renderTab();loadCounts();
  api.mrIdentify(p.id,"mods",p.v,p.l).then(m=>{if(profiles[cur]===p){UPDN=m.filter(x=>x.update).length;renderTabsBar()}}).catch(()=>{});
}
$("#tabs").onclick=e=>{const b=e.target.closest("button");if(b){editTab=b.dataset.k;renderTabsBar();renderTab();fx($("#tabBody"))}};
function fillForm(){if(curView==="edit")renderEdit()}
function setP(patch){if(("v"in patch||"l"in patch)&&!("lv"in patch))patch.lv="";Object.assign(profiles[cur],patch);persist();renderProfiles();renderHome();$("#editName").textContent=profiles[cur].n}
const fmtSize=n=>n==null?"":n>1048576?(n/1048576).toFixed(1)+" "+tr("МБ"):Math.ceil(n/1024)+" "+tr("КБ");
async function renderTab(){
  const p=profiles[cur],body=$("#tabBody"),k=editTab,empty=`<p class="sub">${tr("Здесь пока пусто")}</p>`;
  if(k==="ver"){
    body.innerHTML=`<div class="field"><label>${tr("Название")}</label><input type="text" id="pn" value="${esc(p.n)}"></div><div class="field"><label>${tr("Версия Minecraft")}</label><select id="pv">${versionOptions(p.v)}</select></div><div class="field"><label>${tr("Загрузчик")}</label><div class="lgs" id="loader" role="group"></div></div><div class="col${p.l!=="Vanilla"?" open":""}" id="plvW"><div class="coli"><div class="field"><label>${tr("Версия загрузчика")}</label><select id="plv"></select></div></div></div>
<div class="field"><label>${tr("Цвет")}</label><div class="lgs">${COLORS.map(c=>`<button class="sw" data-act="col" data-v="${c}" style="background:${c}" aria-pressed="${c===p.col}" aria-label="${c}"></button>`).join("")}<button data-act="col" data-v="">${tr("Сбросить")}</button></div></div>
<div class="field"><label>${tr("Картинка сборки")}</label><div class="lgs">${p.img?`<span class="pic" style="width:44px;height:44px;border-radius:12px"><img src="${esc(p.img)}" alt=""></span>`:""}<button data-act="img">${tr("Выбрать картинку…")}</button>${p.img?`<button data-act="imgreset">${tr("Сбросить")}</button>`:""}</div></div>
<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="export">${tr("Экспорт сборки")}</button><button class="btn" data-act="mrexport">${tr("Экспорт в .mrpack")}</button><button class="btn t" data-act="dup">${tr("Дублировать")}</button><button class="btn t" data-act="shortcut">${tr("Ярлык на рабочем столе")}</button></div>`;
    renderLoaders(p.l);loadLV();return;
  }
  if(k==="settings"){
    let jl=[];try{jl=await api.java()}catch(e){}
    if(k!==editTab)return;
    body.innerHTML=`<div class="field"><label>${tr("Память (МБ)")}</label><input type="text" inputmode="numeric" id="sRam" value="${p.ram||""}" placeholder="${esc($("#ram").value)}"><small class="sub">${p.ram?fmtMem(p.ram):tr("Как в настройках лаунчера")}</small></div>
<div class="field"><label>Java</label><select id="sJava"><option value="">${tr("Как в настройках лаунчера")}</option><option value="auto">${tr("Автоматически (рекомендуется)")}</option>${jl.map(j=>`<option value="${esc(j.path)}">Java ${j.major} (${esc(j.version)}${j.vendor?", "+esc(j.vendor):""})</option>`).join("")}</select></div>
<div class="field"><label>${tr("Свои аргументы JVM (заменяют глобальные)")}</label><input type="text" id="sJvm" value="${esc(p.jvm||"")}" placeholder="${esc($("#jvm").value)}"></div>
<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end"><div class="field" style="margin:0;width:120px"><label>${tr("Ширина окна")}</label><input type="text" inputmode="numeric" id="sW" value="${p.ww||""}"></div><div class="field" style="margin:0;width:120px"><label>${tr("Высота окна")}</label><input type="text" inputmode="numeric" id="sH" value="${p.wh||""}"></div><label style="display:flex;gap:6px;align-items:center;padding-bottom:10px"><input type="checkbox" id="sFs" ${p.fullscreen?"checked":""} style="accent-color:var(--primary)"><span>${tr("Полный экран")}</span></label></div>`;
    $("#sJava").value=p.java||"";return;
  }
  if(k==="servers"){
    let L;try{L=await api.srvList(p.id)}catch(e){if(k===editTab)body.innerHTML=`<p>${esc(tr(errText(e)))}</p>`;return}
    if(k!==editTab)return;
    body.innerHTML=`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px"><div class="field" style="margin:0;flex:1;min-width:140px"><label>${tr("Название")}</label><input type="text" id="sn"></div><div class="field" style="margin:0;flex:1;min-width:160px"><label>${tr("Адрес")}</label><input type="text" id="si" placeholder="mc.example.com"></div><button class="btn" data-act="srvadd">${tr("Добавить")}</button></div>`+
      (L.length?L.map((s,i)=>`<div class="frow"><img src="${esc(s.icon||"https://api.mcsrvstat.us/icon/"+encodeURI(s.ip))}" width="40" height="40" alt="" style="border-radius:8px;flex:none;image-rendering:pixelated" data-hide-on-error><span class="grow"><strong>${esc(s.name)}</strong> <small>${esc(s.ip)}</small></span><button class="btn t" data-act="srvrm" data-i="${i}">${tr("Удалить")}</button></div>`).join(""):empty);
    return;
  }
  const add=fileKinds.includes(k);
  SEL.clear();LST=[];META={};FQ="";FS="name";
  body.innerHTML=`<div class="tb">${add?`<button class="btn" data-act="add">${tr("Добавить файлы")}</button><button class="btn" data-act="catalog">${tr("Найти в каталоге")}</button>`:""}<button class="btn t" data-act="open">${tr("Открыть папку")}</button></div>${k==="screenshots"?"":`<div class="tb"><div class="field" style="margin:0;flex:1;min-width:160px"><input type="text" id="fq" placeholder="${tr("Поиск")}" aria-label="${tr("Поиск")}"></div><div class="field" style="margin:0"><select id="fs" aria-label="${tr("Сортировка")}"><option value="name">${tr("По имени")}</option><option value="date">${tr("По дате")}</option><option value="size">${tr("По размеру")}</option></select></div></div>`}<div id="bulk"></div><div id="flist"></div>`;
  loadList(true);
}
let LST=[],SEL=new Set(),META={},FQ="",FS="name",META_LOADING=false;
const ST_TXT={latest:["Актуален","ok"],update:["Есть обновление","up"],nover:["Нет версии под эту сборку","wn"],unknown:["Неизвестен (нет на Modrinth)","wn"],error:["Не удалось проверить","wn"]};
const stChip=m=>{if(!m)return META_LOADING?`<span class="sk" style="width:76px;height:22px;flex:none;border-radius:11px"></span>`:"";const t=ST_TXT[m.status];return t?`<span class="chip st ${t[1]}" title="${esc(tr(t[0]))}">${esc(tr(t[0]))}</span>`:""};
const fileKinds=["mods","resourcepacks","shaderpacks"];
async function loadList(fresh){
  const p=profiles[cur],k=editTab;if(!$("#flist"))return;
  const skT=setTimeout(()=>{if(k===editTab)Feat.skelRows($("#flist"),6)},160); // показываем заглушку только если список грузится заметно долго
  let L;try{L=await api.instList(p.id,k)}finally{clearTimeout(skT)}if(k!==editTab||!$("#flist"))return;
  LST=L;META_LOADING=fileKinds.includes(k)&&L.length>0;loadCounts();[...SEL].forEach(n=>{if(!L.some(f=>f.name===n))SEL.delete(n)});
  if(fresh){const b=$("#flist");b.classList.add("anim");setTimeout(()=>b.classList.remove("anim"),600)}
  drawList();
  if(fileKinds.includes(k)&&L.length)api.mrIdentify(p.id,k,p.v,p.l).then(m=>{if(k!==editTab||profiles[cur]!==p)return;META=Object.fromEntries(m.map(x=>[x.name,x]));META_LOADING=false;if(k==="mods"){UPDN=m.filter(x=>x.update).length;renderTabsBar()}drawList()}).catch(()=>{META_LOADING=false;drawList()});
}
function drawList(){
  const box=$("#flist");if(!box)return;const k=editTab,empty=`<p class="sub">${tr("Здесь пока пусто")}</p>`;
  if(k==="screenshots"){box.innerHTML=LST.length?`<div class="shots">${LST.slice(0,60).map((f,i)=>`<img loading="lazy" src="${esc(f.url)}" alt="" data-act="shot" data-i="${i}" title="${esc(f.name)}">`).join("")}</div>`:empty;return}
  const q=FQ.toLowerCase();
  const L=LST.filter(f=>!q||(f.label+" "+(META[f.name]?.title||"")).toLowerCase().includes(q)).sort({name:(a,b)=>a.label.localeCompare(b.label),date:(a,b)=>b.mtime-a.mtime,size:(a,b)=>(b.size||0)-(a.size||0)}[FS]);
  const ups=LST.filter(f=>META[f.name]?.update);
  $("#bulk").innerHTML=(SEL.size?`<div class="tb"><strong>${tr("Выбрано")}: ${SEL.size}</strong>${k==="mods"?`<button class="btn t" data-act="bon">${tr("Включить")}</button><button class="btn t" data-act="boff">${tr("Выключить")}</button>`:""}<button class="btn t" data-act="bdel">${tr("Удалить")}</button><button class="btn t" data-act="bclr">${tr("Снять выделение")}</button></div>`:"")
    +(LST.length?`<div class="tb"><button class="btn t" data-act="ball">${tr("Выбрать все")}</button>${k==="mods"?`<button class="btn t" data-act="compat">${tr("Проверить совместимость")}</button>`:""}${ups.length?`<button class="btn" data-act="updall">${tr("Обновить все")} (${ups.length})</button>`:""}</div>`:"");
  box.innerHTML=L.length?L.map(f=>{const m=META[f.name];return `<div class="frow"><input type="checkbox" data-act="sel" data-name="${esc(f.name)}" ${SEL.has(f.name)?"checked":""} aria-label="select">${m?.icon||f.icon?`<img src="${esc(m?.icon||f.icon)}" width="40" height="40" alt="" style="border-radius:8px;flex:none;image-rendering:${f.icon?"pixelated":"auto"}">`:k==="worlds"?`<span class="wph"></span>`:""}<span class="grow" title="${esc(f.name)}"><strong>${esc(m?.title||f.label)}</strong>${m?.title?`<br><small>${esc(f.label)}</small>`:""}</span>${stChip(m)}${m?.update?`<button class="btn" data-act="upd1" data-name="${esc(f.name)}">${tr("Обновить")}</button>`:""}<small>${k==="worlds"?new Date(f.mtime).toLocaleDateString(LANG==="ru"?"ru-RU":LANG==="uk"?"uk-UA":"en-US"):fmtSize(f.size)}</small>${k==="mods"?`<input type="checkbox" class="tg" data-act="toggle" data-name="${esc(f.name)}" ${f.disabled?"":"checked"} aria-label="on">`:""}<button class="btn t" data-act="rm" data-name="${esc(f.name)}">${tr("Удалить")}</button></div>`}).join(""):empty;
}
$("#tabBody").onclick=async e=>{
  const p=profiles[cur],lb=e.target.closest("#loader button");
  if(lb){setP({l:lb.dataset.l});renderLoaders(lb.dataset.l);loadLV();return}
  const el=e.target.closest("[data-act]");if(!el)return;
  const a=el.dataset.act,n=el.dataset.name;
  try{
    if(a==="add")await api.instAdd(p.id,editTab);
    else if(a==="open")await api.instOpen(p.id,editTab==="servers"?null:editTab);
    else if(a==="toggle")await api.instToggle(p.id,n);
    else if(a==="shot"){openViewer(+el.dataset.i);return}
    else if(a==="rm"){if(!await askConfirm(tr("Удалить:"),n))return;await api.instRm(p.id,editTab,n)}
    else if(a==="srvadd"){const ip=$("#si").value.trim();if(!ip)return;await api.srvAdd(p.id,$("#sn").value.trim()||ip,ip)}
    else if(a==="srvrm")await api.srvRm(p.id,+el.dataset.i);
    else if(a==="catalog"){openCatalog(p.id,editTab);return}
    else if(a==="sel"){el.checked?SEL.add(n):SEL.delete(n);drawList();return}
    else if(a==="compat"){Feat.compatOpen(p);return}
    else if(a==="ball"){const all=LST.every(f=>SEL.has(f.name));LST.forEach(f=>all?SEL.delete(f.name):SEL.add(f.name));drawList();return}
    else if(a==="bclr"){SEL.clear();drawList();return}
    else if(a==="bon"||a==="boff"){for(const f of LST)if(SEL.has(f.name)&&f.disabled===(a==="bon"))await api.instToggle(p.id,f.name);SEL.clear()}
    else if(a==="bdel"){if(!await askConfirm(tr("Удалить:"),tr("Выбрано")+": "+SEL.size))return;for(const f of [...SEL])await api.instRm(p.id,editTab,f);SEL.clear()}
    else if(a==="upd1"){const m=META[n];await api.mrApply(p.id,[{name:n,newName:m.update.newName,url:m.update.url,size:m.update.size}])}
    else if(a==="updall"){Feat.updatesOpen(p,LST.filter(f=>META[f.name]?.update).map(f=>({name:f.name,title:META[f.name].title||f.label,update:META[f.name].update})));return}
    else if(a==="col")setP({col:el.dataset.v||undefined})
    else if(a==="imgreset")setP({img:undefined})
    else if(a==="img"){const u=await api.iconPick();if(!u)return;setP({img:u})}
    else if(a==="export"){const r=await askConfirm(tr("Экспорт сборки"),p.n,tr("Включить миры"),tr("Экспортировать"));if(!r)return;if(await api.profileExport(p.id,{n:p.n,v:p.v,l:p.l,lv:p.lv||"",col:p.col,img:p.img},r.files))snack("Готово")}
    else if(a==="dup"){await Feat.copyProfile(cur)}
    else if(a==="shortcut"){await api.shortcutCreate(p.id,p.n,p.img);snack("Ярлык создан на рабочем столе")}
    else if(a==="mrexport"){const r=await askConfirm(tr("Экспорт в .mrpack"),p.n+" — "+tr("Моды не из Modrinth будут вложены в архив"),tr("Включить миры"),tr("Экспортировать"));if(!r)return;snack("Загрузка…");const o=await api.mrpackExport(p.id,{n:p.n,v:p.v,l:p.l,lv:p.lv||""},r.files);if(o)snack(tr("Готово")+" · Modrinth: "+o.files+", "+tr("вложено")+": "+o.bundled)}
  }catch(er){snack(errText(er))}
  (editTab==="servers"||editTab==="ver"?renderTab:loadList)();loadCounts();
};
$("#tabBody").onchange=e=>{
  if(e.target.id==="pn")setP({n:e.target.value.trim()||tr("Новая сборка")});
  if(e.target.id==="pv"){const lock=isOldVer(e.target.value)&&profiles[cur].l!=="Vanilla";setP(lock?{v:e.target.value,l:"Vanilla"}:{v:e.target.value});if(lock)snack(tr("Для бет и альф загрузчик отключён: выбран Vanilla"));renderLoaders(profiles[cur].l);loadLV()}
  if(e.target.id==="plv")setP({lv:e.target.value});
  if(e.target.id==="fs"){FS=e.target.value;drawList()}
  {const id=e.target.id,v=e.target.value;
    if(id==="sRam"){setP({ram:parseInt(v.replace(/\D/g,""))||undefined});renderTab()}
    else if(id==="sJava")setP({java:v||undefined});
    else if(id==="sJvm")setP({jvm:v.trim()||undefined});
    else if(id==="sW"||id==="sH")setP({[id==="sW"?"ww":"wh"]:parseInt(v)||undefined});
    else if(id==="sFs")setP({fullscreen:e.target.checked||undefined})}
};
$("#tabBody").onkeydown=e=>{if(e.key==="Enter"&&e.target.id==="cq")$('[data-act="csearch"]').click()};
$("#tabBody").oninput=e=>{if(e.target.id==="fq"){FQ=e.target.value;drawList()}};
let dc=0;
const dropOK=()=>curView==="edit"&&fileKinds.includes(editTab);
addEventListener("dragenter",e=>{if(!dropOK()||![...(e.dataTransfer?.types||[])].includes("Files"))return;dc++;$("#dropHint").classList.add("on");$("#dropTxt").textContent=tr("Отпустите, чтобы добавить в")+" «"+tr(TABS.find(t=>t[0]===editTab)[1])+"»"});
addEventListener("dragleave",()=>{if(--dc<=0){dc=0;$("#dropHint").classList.remove("on")}});
addEventListener("dragover",e=>e.preventDefault());
addEventListener("drop",async e=>{e.preventDefault();dc=0;$("#dropHint").classList.remove("on");if(!dropOK()||!e.dataTransfer.files.length)return;
  try{const n=await api.instCopy(profiles[cur].id,editTab,[...e.dataTransfer.files].map(f=>api.pathOf(f)));snack(tr("Добавлено файлов: ")+n);loadList()}catch(er){snack(errText(er))}});
async function loadLV(){
  const p=profiles[cur],sel=$("#plv");if(!sel)return;
  $("#plvW").classList.toggle("open",p.l!=="Vanilla");if(p.l==="Vanilla")return;
  let L=[];try{L=await api.loaderVersions(p.l,p.v)}catch(e){}
  if(!$("#plv"))return;
  sel.innerHTML=`<option value="">${tr("Автоматически (рекомендуется)")}</option>`+L.map(v=>`<option>${v}</option>`).join("");sel.value=p.lv||"";
}

/* Запуск */
api.on("progress",(st,p)=>{$("#pStage").textContent=tr(st);$("#pPct").textContent=Math.floor(p)+"%";$("#barI").style.width=p+"%"});
api.on("log",t=>log(tr(t)));
api.on("gamelog",log); // вывод игры не переводим: в нём могут быть «|» и фигурные скобки
let launching=null; // сборка, запуск которой сейчас идёт: та же кнопка отменяет его
$("#play").onclick=async()=>{
  if(running){if(launching)api.launchCancel(launching);return}const p=profiles[cur];if(!p){$("#addP").click();return}if(RUN.has(p.id)){api.stop(p.id);return}
    running=true;$("#play").disabled=true;updPresence();$("#playTxt").textContent=tr("Загрузка…");$("#prog").classList.add("on");
  try{if(!await Feat.preLaunch(p)){running=false;$("#play").disabled=false;updPlay();$("#prog").classList.remove("on");return}}catch{}
  launching=p.id;$("#play").disabled=false;$("#play").classList.add("stop");$("#playTxt").textContent=tr("Отмена");
  try{await api.launch({id:p.v,pid:p.id,name:p.n,ram:Math.max(512,+(p.ram||$("#ram").value)||4096),jvm:p.jvm?p.jvm:$("#jvm").value,loader:p.l,lver:p.lv||"",java:p.java||curJava(),ww:p.ww||+$("#gW").value||undefined,wh:p.wh||+$("#gH").value||undefined,fullscreen:!!(p.fullscreen||$("#gFs").checked)});$("#playTxt").textContent=tr("Игра запущена");START[p.id]=Date.now();p.last=Date.now();persist();renderHome()}
  catch(e){if(errText(e)==="Запуск отменён"){snack(tr(errText(e)));$("#playTxt").textContent=tr(errText(e))}else{log(tr("Ошибка: ")+tr(errText(e)));if(/аккаунт по умолчанию/.test(errText(e))){snack(tr(errText(e)));accOpen()}else if(/^Java не найдена\. Нужна Java/.test(errText(e))){snack(tr(errText(e)));javaHelperOpen(p.v,{scope:"p"})}else snack("Не удалось запустить, подробности в консоли")}}
  launching=null;$("#play").disabled=true;$("#play").classList.remove("stop");
  setTimeout(()=>{running=false;$("#play").disabled=false;updPlay();$("#prog").classList.remove("on");$("#barI").style.width="0"},2000)};
async function persist(){await api.setConfig({profiles,cur,wizardDone:WIZ_DONE,defaultsCleaned:true,dlLimit:DL_LIMIT,verTypes:VTYPES,uiScale:UI_SCALE,trayQuit:$("#trayQuit").checked,gw:$("#gW").value,gh:$("#gH").value,gfs:$("#gFs").checked,trayOnLaunch:$("#trayOn").checked,trayRestore:$("#trayBack").checked,ram:$("#ram").value,jvm:$("#jvm").value,java:curJava(),lang:$("#lang").value,rpc:$("#rpcOn").checked,theme:document.documentElement.dataset.theme||"auto",pview:PV,accent:ACC_COL,amoled:AMOLED,precheck:$("#precheck").checked,ui:Feat.data(),seenVersion:Feat.seen(),v:2})}

/* Настройки */
$("#ram").oninput=e=>{e.target.value=e.target.value.replace(/\D/g,"");updMem();renderHome();persist()};
$$("#theme button").forEach(b=>b.onclick=()=>{
  $$("#theme button").forEach(x=>x.setAttribute("aria-pressed",x===b));
  const t=b.dataset.t;t==="auto"?document.documentElement.removeAttribute("data-theme"):document.documentElement.dataset.theme=t;persist();
});

/* Аккаунт */
let ACC=null,TEXH=64;
const COLORS=["#6750A4","#B3261E","#E8710A","#2E7D32","#0B8043","#1A73E8","#C2185B","#5F6368"];
const dlg=$("#dlg");
let ACCS={active:null,list:[]},ASEL=null;
const ATYPE={ms:"Microsoft",ely:"Ely.by",offline:"Автономная"};
const actRec=()=>ACCS.list.find(a=>a.id===ACCS.active)||null;
/* Аватарка = лицо 8×8 + слой шапки/волос (он чуть крупнее лица, как в игре), без сглаживания */
const HEADS=new Map();
function procHead(name){
  const k="p:"+name;if(HEADS.has(k))return HEADS.get(k);
  let n=0;for(const ch of String(name))n=(n*31+ch.charCodeAt(0))>>>0;
  const hair=`hsl(${n%360} 35% 28%)`,skin=["#C79A7B","#E0B99B","#9C6B4E","#F1C9A8"][(n>>>8)%4];
  const c=document.createElement("canvas");c.width=c.height=72;const x=c.getContext("2d");
  x.fillStyle=skin;x.fillRect(4,4,64,64);
  x.fillStyle=hair;x.fillRect(4,4,64,16);x.fillRect(4,20,8,8);x.fillRect(60,20,8,8);
  x.fillStyle="#fff";x.fillRect(12,36,16,8);x.fillRect(44,36,16,8);
  x.fillStyle="#3B3B6B";x.fillRect(20,36,8,8);x.fillRect(44,36,8,8);
  x.fillStyle="rgba(0,0,0,.28)";x.fillRect(28,52,16,8);
  const u=c.toDataURL();HEADS.set(k,u);return u;
}
function skinToHead(img){
  const s=img.naturalWidth/64,H=img.naturalHeight;if(!(s>=1)||H<32*s)return null;
  const c=document.createElement("canvas");c.width=c.height=72;const x=c.getContext("2d");x.imageSmoothingEnabled=false;
  x.drawImage(img,8*s,8*s,8*s,8*s,4,4,64,64);
  let hat=true;
  if(H<64*s){ // старый формат 64×32: игра отбрасывает слой шапки, если он целиком непрозрачный
    const t=document.createElement("canvas");t.width=32*s;t.height=16*s;const tx=t.getContext("2d");
    tx.drawImage(img,32*s,0,32*s,16*s,0,0,32*s,16*s);const d=tx.getImageData(0,0,t.width,t.height).data;
    hat=false;for(let i=3;i<d.length;i+=4)if(d[i]<128){hat=true;break}
  }
  if(hat)x.drawImage(img,40*s,8*s,8*s,8*s,0,0,72,72);
  return c.toDataURL();
}
async function headFor(a){
  const key=a.skin&&a.skin.url?a.skin.url:null;
  if(key&&HEADS.has(key))return HEADS.get(key);
  if(!key)return procHead(a.name);
  try{
    const d=await api.imgFetch(key);
    const u=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(skinToHead(im));im.onerror=rej;im.src=d});
    if(u){HEADS.set(key,u);return u}
  }catch(e){}
  return procHead(a.name);
}
function setAvatar(el,a){
  if(!a){el.classList.remove("hd");el.textContent="?";return}
  el.classList.add("hd");
  let im=el.querySelector("img");if(!im){el.textContent="";im=document.createElement("img");im.alt="";el.appendChild(im)}
  const key=a.id+"|"+(a.skin&&a.skin.url||"");el.dataset.k=key;im.src=procHead(a.name);
  headFor(a).then(u=>{if(el.dataset.k===key)im.src=u});
}
const chip=()=>{const a=actRec();$("#nick").textContent=a?a.name:tr("Нет аккаунта");setAvatar($("#av"),a)};
async function accLoad(){try{ACCS=await api.accList()}catch(e){}chip()}
function setAcc(a){ACC=a}
const aSt=a=>a.state==="expired"?"⚠ "+tr("Требуется вход"):tr("Готов");
function accRender(){
  const L=ACCS.list;if(!L.some(a=>a.id===ASEL))ASEL=ACCS.active||(L[0]||{}).id||null;
  $("#accList").innerHTML=`<div class="ah" aria-hidden="true"><span></span><span></span><span>${tr("Имя пользователя")}</span><span>${tr("Тип")}</span><span>${tr("Статус")}</span></div>`
    +(L.length?L.map(a=>`<div class="ar${a.id===ASEL?" sel":""}${a.id===ACCS.active?" def":""}" data-id="${esc(a.id)}" role="row" tabindex="0"><input type="checkbox" class="adef" ${a.id===ACCS.active?"checked":""} aria-label="${esc(tr("По умолчанию"))}"><img class="ahd" data-id="${esc(a.id)}" src="${procHead(a.name)}" alt=""><span class="an" title="${esc(a.name)}">${esc(a.name)}</span><span class="at">${esc(tr(ATYPE[a.type]))}</span><span class="as ${esc(a.state)}">${esc(aSt(a))}</span></div>`).join("")
    :`<p class="sub" style="padding:16px">${tr("Нет аккаунтов. Добавьте автономную запись или войдите через Microsoft.")}</p>`);
  $$("#accList .ahd").forEach(im=>{const a=L.find(x=>x.id===im.dataset.id);if(a)headFor(a).then(u=>{if(im.isConnected)im.src=u})});
  const i=L.findIndex(a=>a.id===ASEL),s=L[i],isDef=!!s&&s.id===ACCS.active,dis=(id,v)=>{$(id).disabled=!!v};
  dis("#abRef",!s||s.type==="offline");dis("#abDel",!s);dis("#abDef",!s||isDef);dis("#abUndef",!isDef);
  dis("#abUp",i<=0);dis("#abDn",i<0||i>=L.length-1);dis("#abSkin",!s||s.type==="offline");
}
async function accOpen(){
  for(const id of ["#msBox","#elyBox","#offBox"])$(id).style.display="none";
  $("#accList").innerHTML=`<div class="ah" aria-hidden="true"><span></span><span></span><span>${tr("Имя пользователя")}</span><span>${tr("Тип")}</span><span>${tr("Статус")}</span></div>`+[0,1].map(()=>`<div class="ar" aria-hidden="true"><span></span><span class="sk" style="width:32px;height:32px"></span><span class="sk" style="height:14px;width:60%"></span><span class="sk" style="height:12px;width:70%"></span><span class="sk" style="height:12px;width:60%"></span></div>`).join("");
  dlg.classList.add("on");await accLoad();ASEL=ACCS.active;accRender();
}
async function accSetDef(id){
  const r=await api.accSelect(id);ACCS=r.list;setAcc(r.view);SK.picked=false;chip();persist();accRender();
}
const accMv=async d=>{try{ACCS=await api.accMove(ASEL,d)}catch(e){snack(errText(e))}accRender()};
$("#acct").onclick=accOpen;
$("#accClose").onclick=()=>{api.authCancel();dlg.classList.remove("on")};
$("#accList").onclick=async e=>{
  const row=e.target.closest(".ar");if(!row||!row.dataset.id)return;
  ASEL=row.dataset.id;
  if(e.target.classList.contains("adef")){try{await accSetDef(e.target.checked?row.dataset.id:null)}catch(er){snack(errText(er));accRender()}return}
  accRender();
};
$("#accList").onkeydown=e=>{
  const row=e.target.closest(".ar");if(!row||!row.dataset.id)return;
  const L=ACCS.list,i=L.findIndex(a=>a.id===row.dataset.id);
  if(e.key==="Enter"||e.key===" "){if(e.target.classList.contains("adef"))return;e.preventDefault();ASEL=row.dataset.id;accRender()}
  else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const j=Math.max(0,Math.min(L.length-1,i+(e.key==="ArrowDown"?1:-1)));ASEL=L[j].id;accRender();const n=$(`#accList .ar[data-id="${CSS.escape(ASEL)}"]`);if(n)n.focus()}
};
$("#abMs").onclick=()=>msLogin();
$("#abEly").onclick=()=>{$("#msBox").style.display="none";$("#elyBox").style.display="";$("#elyTW").style.display="none";$("#elyState").textContent="";$("#elyOState").textContent="";api.elyInfo().then(i=>{$("#elyOW").style.display=i.oauth?"":"none"}).catch(()=>{});$("#elyU").focus()};
$("#abOff").onclick=()=>{const b=$("#offBox"),open=b.style.display==="none";b.style.display=open?"":"none";$("#offState").textContent="";if(open)$("#offN").focus()};
$("#offGo").onclick=async()=>{
  try{ACCS=await api.accAddOffline($("#offN").value);$("#offN").value="";$("#offBox").style.display="none";snack(tr("Аккаунт добавлен"));chip();persist();ASEL=ACCS.list[ACCS.list.length-1].id;accRender()}
  catch(e){$("#offState").textContent=tr(errText(e))}
};
$("#offN").onkeydown=e=>{if(e.key==="Enter")$("#offGo").click()};
$("#abRef").onclick=async()=>{
  $("#abRef").disabled=true;
  try{ACCS=await api.accRefresh(ASEL);snack(tr("Готово"))}catch(e){snack(tr(errText(e)));await accLoad()}
  chip();accRender();
};
$("#abDel").onclick=async()=>{
  const a=ACCS.list.find(x=>x.id===ASEL);if(!a)return;
  if(!await askConfirm(tr("Удалить аккаунт:"),a.name))return;
  try{const r=await api.accRemove(a.id);ACCS=r.list;setAcc(r.view);SK.picked=false;chip();persist();snack(tr("Аккаунт удалён"))}catch(e){snack(errText(e))}
  accRender();
};
$("#abDef").onclick=()=>accSetDef(ASEL).catch(e=>snack(errText(e)));
$("#abUndef").onclick=()=>accSetDef(null).catch(e=>snack(errText(e)));
$("#abUp").onclick=()=>accMv(-1);$("#abDn").onclick=()=>accMv(1);
$("#abSkin").onclick=async()=>{try{if(ASEL!==ACCS.active)await accSetDef(ASEL);api.authCancel();dlg.classList.remove("on");show("skins")}catch(e){snack(errText(e))}};
api.on("authcode",c=>{$("#msCode").textContent=c.code});
async function afterLogin(a){setAcc(a);SK.picked=false;await accLoad();ASEL=ACCS.active;persist();snack(tr("Вы вошли как ")+a.name);accRender()}
async function msLogin(){
  $("#elyBox").style.display="none";$("#msBox").style.display="";$("#msCode").textContent="…";$("#msState").textContent=tr("Ожидание входа…");
  try{const a=await api.authLogin();$("#msBox").style.display="none";await afterLogin(a)}
  catch(e){const t=tr(errText(e));$("#msState").textContent=t;log(t)}
}
$("#elyGo").onclick=async()=>{
  $("#elyGo").disabled=true;$("#elyState").textContent=tr("Проверка…");
  try{
    const a=await api.elyLogin({username:$("#elyU").value.trim(),password:$("#elyP").value,totp:$("#elyT").value.trim()});
    $("#elyP").value="";$("#elyT").value="";$("#elyBox").style.display="none";await afterLogin(a);
  }catch(e){const m=errText(e);if(m==="Нужен код двухфакторной защиты Ely.by")$("#elyTW").style.display="";$("#elyState").textContent=tr(m)}
  finally{$("#elyGo").disabled=false}
};
$("#elyOauth").onclick=async()=>{
  $("#elyOauth").disabled=true;$("#elyOState").textContent=tr("Подтвердите вход в браузере…");
  try{const a=await api.elyOAuth();$("#elyBox").style.display="none";await afterLogin(a)}
  catch(e){$("#elyOState").textContent=tr(errText(e))}
  finally{$("#elyOauth").disabled=false}
};
dlg.onclick=e=>{if(e.target===dlg){api.authCancel();dlg.classList.remove("on")}};
// Escape закрывает самое верхнее открытое окно (порядок в документе = порядок наложения); остальные остаются
const ESC_DLG={
  cdlg:()=>$("#cNo").click(),
  condlg:()=>$("#conClose").click(),
  kdlg:()=>$("#kClose").click(),
  udlg:()=>$("#uClose").click(),
  ndlg:()=>$("#nClose").click(),
  ldlg:()=>$("#lNo").click(),
  jdlg:()=>$("#jClose").click(),
  qdlg:()=>$("#qClose").click(),
  pdlg:()=>$("#pdlg").classList.remove("on"),
  dlg:()=>$("#accClose").click(),
  wdlg:()=>$("#wdlg").classList.remove("on"), // мастер закрывается до следующего запуска; насовсем — кнопкой «Пропустить»
};
document.onkeydown=e=>{
  if(e.key!=="Escape"||e.defaultPrevented||e.isComposing)return;
  const open=$$(".dlg.on"),top=open[open.length-1],f=top&&ESC_DLG[top.id];
  if(f){e.preventDefault();f()}
};
// Картинка, которая не загрузилась (например, значок сервера), просто прячется
document.addEventListener("error",e=>{const t=e.target;if(t&&t.tagName==="IMG"&&t.hasAttribute("data-hide-on-error"))t.style.visibility="hidden"},true);
$("#impP").onclick=async()=>{
  try{const id="p"+Date.now().toString(36),m=await api.profileImport(id);if(!m)return;
    profiles.push({id,n:String(m.n||"").slice(0,60)||tr("Новая сборка"),v:/^\d{1,2}\.\d{1,2}(\.\d{1,2})?$/.test(String(m.v))?String(m.v):"1.21",l:LOADERS.includes(m.l)?m.l:"Vanilla",lv:String(m.lv||""),col:/^#[0-9a-f]{6}$/i.test(m.col)?m.col:undefined,img:/^data:image\/png;base64,[A-Za-z0-9+\/=]{1,300000}$/.test(m.img||"")?m.img:undefined});
    cur=profiles.length-1;persist();renderProfiles();renderHome();snack(m.failed&&m.failed.length?tr("Не удалось скачать файлов: ")+m.failed.length:"Готово")}catch(e){snack(errText(e))}finally{$("#impStat").textContent=""}
};

/* Автозапуск по ярлыку и обновления */
let PS={},START={};
function updPresence(){
  if(!$("#rpcOn").checked){api.presence(null);return}
  const pl=profiles.find(p=>RUN.has(p.id));
  if(!pl){api.presence({details:tr("В лаунчере"),state:tr("Выбирает сборку")});return}
  const t=running&&pl.id===profiles[cur]?.id;
  api.presence({details:tr(t?"Готовится к запуску":"Играет")+": "+pl.n,state:`${pl.v} · ${pl.l}`,start:t?undefined:(PS[pl.id]||=Date.now())});
}
$("#rpcOn").onchange=()=>{persist();updPresence()};
api.on("impprog",o=>{const t=tr("Импорт")+": "+o.done+" / "+o.total;$("#impStat").textContent=t;$("#bStat").textContent=t});
function autoLaunch(pid){
  const i=profiles.findIndex(p=>p.id===pid);if(i<0||RUN.has(pid)||running)return;
  cur=i;persist();renderProfiles();renderHome();show("home");setTimeout(()=>$("#play").click(),300);
}
let UP={state:""},UPMAN=false;
function updUi(){
  const s=UP.state,T={none:tr("У вас последняя версия"),checking:tr("Проверка…"),available:tr("Доступна версия")+" "+(UP.version||""),downloading:tr("Загрузка…")+" "+(UP.percent||0)+"%",downloaded:tr("Обновление готово к установке"),error:tr("Ошибка: ")+(UP.message||""),dev:tr("Обновления работают только в установленной версии")};
  $("#updTxt").textContent=T[s]||"";
  const act=s==="available"||s==="downloaded";
  $("#updGo").style.display=act?"":"none";$("#updGo").textContent=tr(s==="downloaded"?"Перезапустить и установить":"Скачать");
  $("#updBanner").style.display=["available","downloading","downloaded"].includes(s)?"":"none";
  $("#bannerTxt").textContent=T[s]||"";$("#bannerBtn").style.display=s==="downloading"?"none":"";$("#bannerBtn").textContent=$("#updGo").textContent;
}
function updAct(){
  if(UP.state==="available"){api.updDownload();UP={state:"downloading",percent:0};updUi()}
  else if(UP.state==="downloaded")api.updInstall();
}
$("#updGo").onclick=$("#bannerBtn").onclick=updAct;
$("#updCheck").onclick=async()=>{UPMAN=true;UP={state:"checking"};updUi();const r=await api.updCheck();if(r.state!=="checking"){UP=r;updUi()}};
api.on("upd",u=>{if(u.state==="error"&&!UPMAN)return;UP=u;updUi()});

$("#recent").onclick=e=>{const b=e.target.closest(".rc");if(!b)return;cur=+b.dataset.i;persist();renderProfiles();renderHome()};

/* Оформление: акцентный цвет и AMOLED */
let ACC_COL="",AMOLED=false;
const ACCENTS=["#6750A4","#1A73E8","#00897B","#2E7D32","#E8710A","#C62828","#C2185B"];
function hexHsl(hex){
  const r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5,7),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;
  let h=0;if(d){h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360}
  const l=(mx+mn)/2;return[h,d?d/(1-Math.abs(2*l-1)):0];
}
function applyTheme(){
  let st=$("#accentStyle");if(!st){st=document.createElement("style");st.id="accentStyle";document.head.append(st)}
  if(!ACC_COL&&!AMOLED){st.textContent="";return}
  let [h,sat]=ACC_COL?hexHsl(ACC_COL):[256,.34];sat=Math.min(.75,Math.max(.3,sat));
  const H=Math.round(h),S=Math.round(sat*100),S2=Math.round(sat*45),c=(a,l)=>`hsl(${H} ${a}% ${l}%)`;
  const light=`--primary:${c(S,40)};--on-primary:#fff;--primary-c:${c(S,90)};--on-primary-c:${c(S,15)};--secondary-c:${c(S2,90)};--on-secondary-c:${c(S2,12)};--surface:${c(25,98)};--sc-low:${c(22,96)};--sc:${c(20,94)};--sc-high:${c(18,92)};--sc-highest:${c(16,90)};--on-surface:${c(10,12)};--on-variant:${c(8,30)};--outline:${c(6,47)};--outline-v:${c(10,80)};`;
  const amo=`--surface:#000;--sc-low:#0b0b0b;--sc:#121212;--sc-high:#1a1a1a;--sc-highest:#222;`;
  const dark=(ACC_COL?`--primary:${c(Math.min(90,S+10),80)};--on-primary:${c(S,20)};--primary-c:${c(S,30)};--on-primary-c:${c(S,90)};--secondary-c:${c(S2,30)};--on-secondary-c:${c(S2,90)};--on-surface:${c(12,90)};--on-variant:${c(10,80)};--outline:${c(6,60)};--outline-v:${c(8,30)};`+(AMOLED?"":`--surface:${c(12,8)};--sc-low:${c(11,11)};--sc:${c(10,13)};--sc-high:${c(9,17)};--sc-highest:${c(8,21)};`):"")+(AMOLED?amo:"");
  st.textContent=(ACC_COL?`:root{${light}}`:"")+`@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dark}}}:root[data-theme="dark"]{${dark}}`;
}
function renderAccents(){
  $("#accents").innerHTML=ACCENTS.map(c=>`<button class="sw" data-c="${c}" style="background:${c}" aria-pressed="${c.toLowerCase()===(ACC_COL||"#6750a4").toLowerCase()}" aria-label="${c}"></button>`).join("")
    +`<input type="color" id="accCustom" value="${ACC_COL||"#6750a4"}" aria-label="${tr("Акцентный цвет")}" ><button data-c="">${tr("Сбросить")}</button>`;
}
$("#accents").onclick=e=>{const b=e.target.closest("button[data-c]");if(!b)return;ACC_COL=b.dataset.c==="#6750A4"?"":b.dataset.c;applyTheme();renderAccents();persist()};
$("#accents").oninput=e=>{if(e.target.id==="accCustom"){ACC_COL=e.target.value;applyTheme()}};
$("#accents").onchange=e=>{if(e.target.id==="accCustom"){ACC_COL=e.target.value;applyTheme();renderAccents();persist()}};
$("#amoled").onchange=()=>{AMOLED=$("#amoled").checked;applyTheme();persist()};
document.addEventListener("pointerdown",e=>{
  if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  const el=e.target.closest(".btn,.play,.seg button,.lgs button,.acct,.rc,.nb");if(!el||el.disabled)return;
  const host=el.classList.contains("nb")?el.querySelector(".pill"):el;if(!host)return;
  const r=host.getBoundingClientRect(),d=Math.hypot(Math.max(e.clientX-r.left,r.right-e.clientX),Math.max(e.clientY-r.top,r.bottom-e.clientY))*2;
  const s=document.createElement("span");s.className="rip";s.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;
  host.append(s);s.addEventListener("animationend",()=>s.remove());
});

/* Свои выпадающие списки вместо системных (скруглённые) */
let MENU=null;
function closeMenu(){if(MENU){MENU.remove();MENU=null}}
function openMenu(sel,btn){
  closeMenu();
  const m=document.createElement("div");m.className="msm";m.setAttribute("role","listbox");
  let n=0;
  const add=o=>{const i=n++,d=document.createElement("div");d.className="mso"+(i===sel.selectedIndex?" sel act":"")+(o.disabled?" dis":"");d.textContent=o.textContent;d.dataset.i=i;d.setAttribute("role","option");m.append(d)};
  [...sel.children].forEach(c=>{ // группы <optgroup> показываются заголовками
    if(c.tagName==="OPTGROUP"){const g=document.createElement("div");g.className="msg";g.textContent=c.label;m.append(g);[...c.children].forEach(add)}
    else add(c);
  });
  m.onclick=e=>{const d=e.target.closest(".mso");if(!d||d.classList.contains("dis"))return;sel.selectedIndex=+d.dataset.i;sel.dispatchEvent(new Event("change",{bubbles:true}));closeMenu();btn.focus()};
  document.body.append(m);MENU=m;
  const r=btn.getBoundingClientRect();m.style.minWidth=r.width+"px";
  const room=innerHeight-r.bottom-12,up=room<Math.min(m.scrollHeight,220)&&r.top>room;
  m.style.maxHeight=Math.max(120,Math.min(320,up?r.top-12:room))+"px";
  m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+"px";
  m.style.top=(up?Math.max(8,r.top-m.offsetHeight-4):r.bottom+4)+"px";
  m.querySelector(".sel")?.scrollIntoView({block:"nearest"});
}
function enhanceSelect(sel){
  if(sel._ms)return;sel._ms=true;
  const wrap=document.createElement("div");wrap.className="msel";
  const btn=document.createElement("button");btn.type="button";btn.className="msb";btn.setAttribute("aria-haspopup","listbox");
  sel.parentNode.insertBefore(wrap,sel);wrap.append(btn,sel);sel.classList.add("msh");
  const label=()=>{const o=sel.options[sel.selectedIndex];btn.textContent=o?o.textContent:""};
  const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value");
  Object.defineProperty(sel,"value",{configurable:true,get(){return d.get.call(sel)},set(v){d.set.call(sel,v);label()}});
  new MutationObserver(label).observe(sel,{childList:true,subtree:true,characterData:true});
  sel.addEventListener("change",label);label();
  btn.onclick=e=>{e.stopPropagation();MENU&&MENU._btn===btn?closeMenu():(openMenu(sel,btn),MENU._btn=btn)};
}
document.addEventListener("pointerdown",e=>{if(MENU&&!e.target.closest(".msm,.msb"))closeMenu()},true);
document.addEventListener("scroll",e=>{if(MENU&&!MENU.contains(e.target))closeMenu()},true);
addEventListener("resize",closeMenu);
document.addEventListener("keydown",e=>{
  if(!MENU)return;
  const items=[...MENU.querySelectorAll(".mso:not(.dis)")];let i=items.findIndex(x=>x.classList.contains("act"));
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();items[i]?.classList.remove("act");i=(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length;items[i].classList.add("act");items[i].scrollIntoView({block:"nearest"})}
  else if(e.key==="Enter"&&items[i]){e.preventDefault();items[i].click()}
  else if(e.key==="Escape"){e.stopPropagation();closeMenu()}
},true);
$$("select").forEach(enhanceSelect);
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1){if(n.tagName==="SELECT")enhanceSelect(n);else n.querySelectorAll&&n.querySelectorAll("select").forEach(enhanceSelect)}}).observe(document.body,{childList:true,subtree:true});

$("#netCheck").onclick=async()=>{
  const b=$("#netCheck"),box=$("#netRes");b.disabled=true;box.textContent=tr("Проверка…");
  try{
    const R=await api.netCheck();
    box.innerHTML=R.map(x=>`<div class="frow"><span class="grow">${esc(x.n)}</span><small>${x.ok?x.ms+" "+tr("мс"):esc(x.err)}</small><strong style="color:${x.ok?"var(--primary)":"#B3261E"}">${x.ok?"✓":"✕"}</strong></div>`).join("")+(R.some(x=>!x.ok)?`<p class="sub" style="margin-top:10px">${tr("Если что-то недоступно: проверьте интернет, VPN или прокси и антивирус (проверка HTTPS-трафика).")}</p>`:"");
  }catch(e){box.textContent=errText(e)}
  finally{b.disabled=false}
};

/* Каталог Modrinth */
let B={kind:"mods",offset:0,total:0,cats:new Set(),inst:new Set(),t:0,pref:null},bT;
const fmtNum=n=>n>=1e6?(n/1e6).toFixed(1)+"M":n>=1e3?(n/1e3).toFixed(1)+"K":String(n);
const bProf=()=>profiles.find(p=>p.id===$("#bTarget").value)||profiles[cur];
function openCatalog(pid,kind){B.kind=kind||"mods";B.pref=pid;show("browse")}
function browseShow(){
  const sel=$("#bTarget"),keep=B.pref||sel.value||profiles[cur]?.id;B.pref=null;
  sel.innerHTML=profiles.map(p=>`<option value="${esc(p.id)}">${esc(p.n)}</option>`).join("");if(keep)sel.value=keep;
  $$("#bKind button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===B.kind));bKindUi();
  if(!profiles.length&&B.kind!=="modpacks"){$("#bRes").innerHTML=`<p class="sub">${tr("Сначала создайте сборку")}</p>`;return}
  B.cats.clear();loadCats();bSearch(true);bInstalled();
}
async function loadCats(){
  let L=[];try{L=(await api.mrCategories(B.kind))||[]}catch(e){}
  morph($("#bCats"),()=>{$("#bCats").innerHTML=L.map(c=>`<button data-c="${esc(c)}" aria-pressed="${B.cats.has(c)}">${esc(c.replace(/-/g," "))}</button>`).join("")});
}
const bBtn=id=>B.inst.has(id)?`<button class="btn t" disabled>✓ ${tr("Установлено")}</button>`:`<button class="btn" data-i="${esc(id)}">${tr(B.kind==="modpacks"?"Установить сборку":"Установить")}</button>`;
const bCard=(h,i=0)=>`<div class="bcard in" style="--i:${i%12}" data-id="${esc(h.id)}"><div class="top">${h.icon?`<img src="${esc(h.icon)}" alt="" loading="lazy">`:`<div class="ph">${esc(h.title[0])}</div>`}<div style="min-width:0"><strong>${esc(h.title)}</strong><div class="sub" style="font-size:13px">${esc(h.author)}</div></div></div><div class="d">${esc(h.desc)}</div><div class="m"><span>⬇ ${fmtNum(h.dl)}</span><span class="bb">${bBtn(h.id)}</span></div></div>`;
const skCards=n=>Array.from({length:n},()=>`<div class="bcard skc" aria-hidden="true"><div class="top"><div class="sk" style="width:48px;height:48px;flex:none;border-radius:12px"></div><div style="flex:1;min-width:0"><div class="sk" style="height:14px;width:70%;margin-bottom:8px"></div><div class="sk" style="height:11px;width:40%"></div></div></div><div class="d"><div class="sk" style="height:11px;margin:6px 0"></div><div class="sk" style="height:11px;width:80%"></div></div><div class="m"><div class="sk" style="height:32px;width:100px;border-radius:16px"></div></div></div>`).join("");
async function bSearch(reset){
  const p=bProf();if(!p&&B.kind!=="modpacks")return;const t=++B.t,res=$("#bRes");
  if(reset){B.offset=0;B.total=0;B.retryAt=0;B.fails=0;morph(res,()=>{res.innerHTML=skCards(8)});$("#bMore").style.display="none"}
  else if(!res.querySelector(".skc.more"))res.insertAdjacentHTML("beforeend",skCards(3).replace(/class="bcard skc"/g,'class="bcard skc more"'));
  B.loading=true;
  try{
    const r=await api.mrSearch({kind:B.kind,q:$("#bq").value,mc:p?.v,loader:p?.l,sort:$("#bSort").value,cats:[...B.cats],offset:B.offset,compat:B.kind!=="modpacks"&&$("#bCompat").checked});
    if(t!==B.t)return;
    const html=r.hits.map(bCard).join("");
    morph(res,()=>{
      if(reset)res.innerHTML=html||`<p class="sub">${tr("Ничего не найдено")}</p>`;
      else{$$("#bRes .skc.more").forEach(e=>e.remove());res.insertAdjacentHTML("beforeend",html)}
    });
    B.offset+=r.hits.length;B.total=r.total;B.fails=0;$("#bMore").style.display=B.offset<r.total&&r.hits.length?"":"none";
  }catch(e){
    if(t===B.t){
      if(reset)res.innerHTML=`<p class="sub">${esc(tr(errText(e)))}</p>`;
      else{
        $$("#bRes .skc.more").forEach(x=>x.remove());snack(tr(errText(e)));
        // повторяем сами: через 4 с, затем реже (до 30 с); пока низ списка не у экрана, повтор не нужен
        const d=Math.min(30000,4000*2**(B.fails||0));B.fails=(B.fails||0)+1;B.retryAt=Date.now()+d;setTimeout(bCheck,d+60);
      }
    }
  }finally{if(t===B.t){B.loading=false;bCheck()}}
}
// Подгрузка при прокрутке: когда низ списка близко к экрану, догружаем следующую порцию
function bMoreIf(){
  if(curView!=="browse"||B.loading||!B.total||B.offset>=B.total||(B.retryAt&&Date.now()<B.retryAt))return;
  // пока высота списка анимируется, положение «низа» ещё не настоящее — подождём конца анимации и проверим снова
  const an=$("#bRes").getAnimations().filter(a=>a.playState==="running");
  if(an.length){Promise.all(an.map(a=>a.finished)).then(bCheck,bCheck);return}
  bSearch(false);
}
function bCheck(){requestAnimationFrame(()=>{const s=$("#bMore");if(s.offsetParent&&s.getBoundingClientRect().top<innerHeight+700)bMoreIf()})}
new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))bMoreIf()},{rootMargin:"0px 0px 700px 0px"}).observe($("#bMore"));
async function bInstalled(){
  const p=bProf();B.inst=new Set();if(!p||B.kind==="modpacks")return;
  try{B.inst=new Set((await api.mrIdentify(p.id,B.kind,p.v,p.l)).filter(x=>x.project).map(x=>x.project))}catch(e){}
  $$("#bRes .bcard:not(.skc)").forEach(c=>{c.querySelector(".bb").innerHTML=bBtn(c.dataset.id)});
}
let LRES=null,LPLAN=null;
const lOff=()=>[...$$("#lBody [data-dep]")].filter(c=>!c.checked).map(c=>c.dataset.dep);
// Пересчёт «будет скачано»: отключённая зависимость тянет за собой и свои собственные
function lUpd(){
  const r=LPLAN;if(!r)return;
  const off=new Set(lOff()),root=r.items[0].projectId,ok=new Set([root]),q=[root];
  while(q.length){const a=q.shift();for(const d of (r.edges||{})[a]||[])if(!off.has(d)&&!ok.has(d)){ok.add(d);q.push(d)}}
  const need=r.items.filter(x=>!x.have&&ok.has(x.projectId));
  $("#lSum").textContent=tr("Будет скачано")+": "+need.length+" · "+fmtSize(need.reduce((s,x)=>s+(x.size||0),0));
  $$("#lBody .dep").forEach(el=>{const on=ok.has(el.dataset.id),c=el.querySelector("input");el.classList.toggle("dim",!on);c.disabled=!on&&!off.has(el.dataset.id)});
}
async function bPlan(id,versionId){
  const p=bProf();snack("Загрузка…");
  const r=await api.mrPlan({pid:p.id,kind:B.kind,projectId:id,versionId,mc:p.v,loader:p.l});
  const deps=r.items.slice(1);
  if(!deps.some(x=>!x.have)&&!r.optional.length&&!r.missing.length&&!r.incompatible.length)return{skip:[]};
  const ico=x=>x.icon?`<img src="${esc(x.icon)}" width="32" height="32" alt="" style="border-radius:8px;flex:none">`:"";
  const name=x=>`<span class="grow"><strong>${esc(x.title)}</strong><br><small>${esc(x.filename||"")}</small></span>`;
  const row=x=>`<div class="frow">${ico(x)}${name(x)}${x.size?`<small>${fmtSize(x.size)}</small>`:""}</div>`;
  const depRow=x=>x.have
    ?`<div class="frow"><span style="width:20px;flex:none"></span>${ico(x)}${name(x)}<small>${tr(x.installed?"уже установлен":"уже есть")}</small></div>`
    :`<label class="frow dep" data-id="${esc(x.projectId)}"><input type="checkbox" data-dep="${esc(x.projectId)}" checked>${ico(x)}${name(x)}${x.size?`<small>${fmtSize(x.size)}</small>`:""}</label>`;
  const sec=(t,h)=>h?`<h3 style="font-size:15px;font-weight:500;margin:14px 0 4px">${t}</h3>${h}`:"";
  LPLAN=r;
  $("#lBody").innerHTML=`<h2>${tr("Предпросмотр установки")}</h2><p class="sub" id="lSum"></p>`+row(r.items[0])
    +sec(tr("Зависимости (отметьте, что скачать)"),deps.map(depRow).join(""))
    +sec(tr("Рекомендуется (не установится автоматически)"),r.optional.map(row).join(""))
    +sec(tr("Нет подходящей версии для зависимости"),r.missing.map(row).join(""))
    +sec(tr("Несовместимо с этим модом"),r.incompatible.map(row).join(""))
    +`<div class="acts" style="margin-top:16px"><button class="btn t" id="lNo">${tr("Отмена")}</button><button class="btn" id="lOk">${tr("Установить")}</button></div>`;
  lUpd();$("#ldlg").classList.add("on");
  return new Promise(res=>{LRES=res});
}
$("#lBody").onchange=e=>{if(e.target.closest("[data-dep]"))lUpd()};
$("#ldlg").onclick=e=>{const t=e.target;if(!LRES||!["lOk","lNo","ldlg"].includes(t.id))return;const f=LRES,skip=lOff();LRES=null;LPLAN=null;$("#ldlg").classList.remove("on");f(t.id==="lOk"?{skip}:false)};
async function bInstall(id,versionId,btn){
  if(B.kind==="modpacks")return bModpack(id,versionId,btn);
  const p=bProf();if(btn)btn.disabled=true;
  try{
    const pl=await bPlan(id,versionId);if(!pl){if(btn)btn.disabled=false;return false}
    const r=await api.mrInstall({pid:p.id,kind:B.kind,projectId:id,versionId,mc:p.v,loader:p.l,skip:pl.skip});B.inst.add(id);snack(tr("Установлено файлов: ")+r.length);
    $$("#bRes .bcard:not(.skc)").forEach(c=>{if(c.dataset.id===id)c.querySelector(".bb").innerHTML=bBtn(id)});bInstalled();return true;
  }catch(e){snack(errText(e));if(btn)btn.disabled=false;return false}
}
const bKindUi=()=>{const m=B.kind==="modpacks";$("#bTargetW").classList.toggle("hid",m);$("#bCompatW").classList.toggle("hid",m)};
async function bModpack(id,versionId,btn){
  if(btn)btn.disabled=true;const pid="p"+Date.now().toString(36);
  try{
    const m=await api.mrModpack({projectId:id,versionId,pid});
    profiles.push({id:pid,n:String(m.n||"").slice(0,60)||tr("Новая сборка"),v:/^\d{1,2}\.\d{1,2}(\.\d{1,2})?$/.test(String(m.v))?String(m.v):"1.21",l:LOADERS.includes(m.l)?m.l:"Vanilla",lv:String(m.lv||""),img:/^data:image\/png;base64,[A-Za-z0-9+\/=]{1,300000}$/.test(m.img||"")?m.img:undefined});
    cur=profiles.length-1;persist();renderProfiles();renderHome();
    snack(m.failed&&m.failed.length?tr("Не удалось скачать файлов: ")+m.failed.length:"Сборка создана");return true;
  }catch(e){snack(errText(e));return false}
  finally{if(btn)btn.disabled=false;$("#bStat").textContent=""}
}
async function openProject(id){
  const p=bProf(),d=$("#pdlg"),b=$("#pBody");b.innerHTML=`<div style="display:flex;gap:12px;align-items:center;margin-bottom:12px"><div class="sk" style="width:64px;height:64px;border-radius:14px;flex:none"></div><div style="flex:1"><div class="sk" style="height:18px;width:60%;margin-bottom:8px"></div><div class="sk" style="height:12px;width:35%"></div></div></div><div class="sk" style="height:12px;margin-bottom:8px"></div><div class="sk" style="height:12px;width:75%;margin-bottom:16px"></div><div class="sk" style="height:44px;border-radius:12px"></div>`;d.classList.add("on");
  try{
    const r=await api.mrProject({id,kind:B.kind,mc:p?.v,loader:p?.l,compat:B.kind!=="modpacks"&&$("#bCompat").checked}),has=B.inst.has(r.id);
    b.innerHTML=`<div style="display:flex;gap:12px;align-items:center;margin-bottom:12px">${r.icon?`<img src="${esc(r.icon)}" width="64" height="64" alt="" style="border-radius:14px">`:""}<div><h2 style="margin:0">${esc(r.title)}</h2><div class="sub" style="font-size:13px">⬇ ${fmtNum(r.dl)} · ♥ ${fmtNum(r.follows)}</div></div></div>
<p style="margin-bottom:12px">${esc(r.desc)}</p>
<div class="field"><label>${tr("Версия")}</label><select id="pVer">${r.versions.length?r.versions.map(v=>`<option value="${esc(v.id)}">${esc(v.name)} · ${esc(v.type)} · ${esc(String(v.date).slice(0,10))} · ${esc((v.gv||[]).join(", "))}</option>`).join(""):`<option value="">${tr("Нет подходящих версий")}</option>`}</select></div>
<div class="acts"><button class="btn t" id="pWeb" data-u="https://modrinth.com/${esc(r.type)}/${esc(r.slug)}">${tr("Открыть на Modrinth")}</button><button class="btn t" id="pClose">${tr("Закрыть")}</button><button class="btn" id="pInst" data-id="${esc(r.id)}" ${r.versions.length&&!has?"":"disabled"}>${has?"✓ "+tr("Установлено"):tr("Установить")}</button></div>`;
  }catch(e){b.innerHTML=`<p class="sub">${esc(tr(errText(e)))}</p><div class="acts"><button class="btn t" id="pClose">${tr("Закрыть")}</button></div>`}
}
$("#bq").oninput=()=>{clearTimeout(bT);bT=setTimeout(()=>bSearch(true),350)};
$("#bSort").onchange=$("#bCompat").onchange=()=>bSearch(true);
$("#bTarget").onchange=()=>{bSearch(true);bInstalled()};
$("#bKind").onclick=e=>{const b=e.target.closest("button");if(!b)return;B.kind=b.dataset.k;B.cats.clear();bKindUi();$$("#bKind button").forEach(x=>x.setAttribute("aria-pressed",x===b));loadCats();bSearch(true);bInstalled()};
$("#bCats").onclick=e=>{const b=e.target.closest("button");if(!b)return;const c=b.dataset.c;B.cats.has(c)?B.cats.delete(c):B.cats.add(c);b.setAttribute("aria-pressed",B.cats.has(c));bSearch(true)};
$("#bRes").onclick=e=>{
  const card=e.target.closest(".bcard");if(!card)return;const id=card.dataset.id,btn=e.target.closest("button[data-i]");
  if(btn)bInstall(id,undefined,btn);else if(!e.target.closest("button"))openProject(id);
};
$("#pdlg").onclick=async e=>{
  const t=e.target;
  if(t.id==="pdlg"||t.id==="pClose")$("#pdlg").classList.remove("on");
  else if(t.id==="pWeb")api.openUrl(t.dataset.u);
  else if(t.id==="pInst"){if(await bInstall(t.dataset.id,$("#pVer").value||undefined,t))$("#pdlg").classList.remove("on")}
};

/* Просмотр скриншотов */
let VI=0;
function vShow(){const f=LST[VI];if(!f)return vClose();$("#vImg").src=f.url;$("#vCnt").textContent=(VI+1)+" / "+LST.length}
function openViewer(i){VI=i;$("#viewer").classList.add("on");vShow()}
function vClose(){$("#viewer").classList.remove("on")}
const vGo=d=>{if(!LST.length)return;VI=(VI+d+LST.length)%LST.length;vShow()};
$("#vClose").onclick=vClose;$("#vPrev").onclick=()=>vGo(-1);$("#vNext").onclick=()=>vGo(1);
$("#viewer").onclick=e=>{if(e.target.id==="viewer")vClose()};
$("#vCopy").onclick=async()=>{try{await api.shotCopy(profiles[cur].id,LST[VI].name);snack("Скопировано")}catch(e){snack(errText(e))}};
$("#vOpen").onclick=()=>api.instOpen(profiles[cur].id,"screenshots",LST[VI].name);
$("#vDel").onclick=async()=>{const f=LST[VI];if(!await askConfirm(tr("Удалить:"),f.name))return;await api.instRm(profiles[cur].id,"screenshots",f.name);await loadList();if(!LST.length)vClose();else{VI=Math.min(VI,LST.length-1);vShow()}};
addEventListener("keydown",e=>{if(!$("#viewer").classList.contains("on"))return;if(e.key==="ArrowRight")vGo(1);else if(e.key==="ArrowLeft")vGo(-1);else if(e.key==="Escape")vClose()});

/* Скины: 3D-превью на CSS 3D */
let SK={url:null,slim:false,picked:false,capeId:"",capeUrl:null,capeTouched:false},ang=25,tilt=-10,drag=null;
const SC=8;
function mcBox(w,h,d,u,v,e,img){
  const g=document.createElement("div");g.className="part";
  const face=(tu,tv,tw,th,tf)=>{
    const W=tw+e,H=th+e,f=document.createElement("div");
    f.style.cssText=`width:${W*SC}px;height:${H*SC}px;left:${-W*SC/2}px;top:${-H*SC/2}px;background:url("${img}") ${-tu*SC*W/tw}px ${-tv*SC*H/th}px/${64*SC*W/tw}px ${TEXH*SC*H/th}px no-repeat;transform:${tf}`;
    g.append(f)};
  const D=(d+e)*SC/2,X=(w+e)*SC/2,Y=(h+e)*SC/2;
  face(u+d,v+d,w,h,`translateZ(${D}px)`);
  face(u+2*d+w,v+d,w,h,`rotateY(180deg) translateZ(${D}px)`);
  face(u,v+d,d,h,`rotateY(-90deg) translateZ(${X}px)`);
  face(u+d+w,v+d,d,h,`rotateY(90deg) translateZ(${X}px)`);
  face(u+d,v,w,d,`rotateX(90deg) translateZ(${Y}px)`);
  face(u+d+w,v,w,d,`rotateX(-90deg) translateZ(${Y}px)`);
  return g}
function mcModel(img,slim,legacy,cape){
  TEXH=legacy?32:64;
  const root=document.createElement("div");root.className="mc3";const aw=slim?3:4;
  const rows=[[8,8,8,0,0,0,4,32,0],[8,12,4,16,16,0,14,16,32],[aw,12,4,40,16,-(4+aw/2),14,40,32],
    legacy?[aw,12,4,40,16,4+aw/2,14]:[aw,12,4,32,48,4+aw/2,14,48,48],
    [4,12,4,0,16,-2,26,0,32],legacy?[4,12,4,0,16,2,26]:[4,12,4,16,48,2,26,0,48]];
  for(const [w,h,d,u,v,x,y,ou,ov] of rows)for(const [e,uu,vv] of [[0,u,v],[1,ou,ov]]){
    if(uu==null)continue;
    const b=mcBox(w,h,d,uu,vv,e,img);b.style.transform=`translate3d(${x*SC}px,${(y-16)*SC}px,0)`;root.append(b)}
  if(cape){TEXH=32;const c=mcBox(10,16,1,0,0,0,cape);c.style.transform=`translate3d(0,0,${-2.5*SC}px) rotateY(180deg)`;root.append(c)}
  return root}
// Как в игре: базовые слои (голова, тело, руки, ноги) всегда непрозрачны, прозрачность остаётся только у внешнего слоя
const SKC=new Map();
function prepSkin(url){
  if(SKC.has(url))return SKC.get(url);
  const pr=(async()=>{
    const src=url.startsWith("data:")?url:await api.imgFetch(url);
    return await new Promise((res,rej)=>{
      const im=new Image();
      im.onload=()=>{
        const w=im.naturalWidth,h=im.naturalHeight,k=w/64,legacy=h*2===w,c=document.createElement("canvas");
        c.width=w;c.height=h;const x=c.getContext("2d");x.drawImage(im,0,0);
        const opaque=(sx,sy,sw,sh)=>{const X=Math.round(sx*k),Y=Math.round(sy*k),W=Math.round(sw*k),H=Math.round(sh*k);const d=x.getImageData(X,Y,W,H);for(let i=3;i<d.data.length;i+=4)d.data[i]=255;x.putImageData(d,X,Y)};
        opaque(0,0,32,16);opaque(0,16,64,16);if(!legacy)opaque(16,48,32,16);
        res({url:c.toDataURL("image/png"),legacy});
      };
      im.onerror=()=>rej(new Error("img"));im.src=src;
    });
  })();
  if(SKC.size>12)SKC.clear();
  SKC.set(url,pr);pr.catch(()=>SKC.delete(url));return pr;
}
let skTok=0;
async function buildSkin(){
  const st=$("#stage");
  if(!SK.url){st.innerHTML=`<p class="sub" style="text-align:center;padding-top:140px">${tr("Выберите файл скина или войдите через Microsoft")}</p>`;return}
  const t=++skTok;
  try{const r=await prepSkin(SK.url);if(t!==skTok)return;st.innerHTML="";st.append(mcModel(r.url,SK.slim,r.legacy,SK.capeUrl))}
  catch(e){if(t===skTok)st.innerHTML=`<p class="sub" style="text-align:center;padding-top:140px">${tr("Не удалось загрузить скин")}</p>`}
}
function skinShow(){
  if(ACC&&!SK.picked){const s=ACC.skin;SK.url=s?s.url.replace("http://","https://"):null;SK.slim=s?.variant==="SLIM"}
  $("#skinInfo").textContent=SK.picked?tr("Локальный файл (ещё не применён)"):ACC?tr("Скин аккаунта")+": "+ACC.name:"";
  $$("#variant button").forEach(b=>b.setAttribute("aria-pressed",(b.dataset.v==="slim")===SK.slim));
  if(ACC&&!SK.capeTouched){const c=(ACC.capes||[]).find(x=>x.active);SK.capeId=c?c.id:""}
  SK.capeUrl=capeUrlOf(SK.capeId);renderCapes();loadHist();buildSkin();
}
(function loop(){const m=$(".mc3");if(m&&curView==="skins"){if(!drag)ang+=0.6;m.style.transform=`rotateX(${tilt}deg) rotateY(${ang}deg)`}requestAnimationFrame(loop)})();
$("#stage").onpointerdown=e=>{drag={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)};
$("#stage").onpointermove=e=>{if(!drag)return;ang+=(e.clientX-drag.x)*.8;tilt=Math.max(-60,Math.min(40,tilt-(e.clientY-drag.y)*.4));drag={x:e.clientX,y:e.clientY}};
$("#stage").onpointerup=()=>{drag=null};
$("#variant").onclick=e=>{const b=e.target.closest("button");if(!b)return;SK.slim=b.dataset.v==="slim";$$("#variant button").forEach(x=>x.setAttribute("aria-pressed",x===b));buildSkin()};
$("#skinPick").onclick=async()=>{try{const u=await api.skinPick();if(u){SK.url=u;SK.picked=true;skinShow()}}catch(e){snack(errText(e))}};
$("#skinApply").onclick=async()=>{try{ACC=await api.skinApply(SK.slim?"slim":"classic");SK.picked=false;snack("Скин изменён");skinShow()}catch(e){snack(errText(e))}};
const capeUrlOf=id=>((ACC?.capes||[]).find(c=>c.id===id)?.url||"").replace("http://","https://")||null;
function renderCapes(){
  const box=$("#capes");
  const ms=ACC&&ACC.type==="ms";$("#capeApply").style.display=ms?"":"none";
  if(!ACC){box.innerHTML=`<p class="sub">${tr("Войдите через Microsoft, чтобы увидеть плащи")}</p>`;return}
  if(!ms){box.innerHTML=`<p class="sub">${tr("Плащи доступны только для аккаунта Microsoft")}</p>`;return}
  const th=u=>`<div class="cth" style="background:url('${esc(u.replace("http://","https://"))}') -3px -3px/192px 96px no-repeat"></div>`;
  box.innerHTML=`<button class="cp" data-id="" aria-pressed="${!SK.capeId}"><div class="cth"></div><small>${tr("Без плаща")}</small></button>`+
    (ACC.capes||[]).map(c=>`<button class="cp" data-id="${esc(c.id)}" aria-pressed="${c.id===SK.capeId}">${th(c.url)}<small>${esc(c.alias||"")}</small></button>`).join("");
}
$("#capes").onclick=e=>{const b=e.target.closest("button");if(!b)return;SK.capeId=b.dataset.id;SK.capeTouched=true;SK.capeUrl=capeUrlOf(SK.capeId);renderCapes();buildSkin()};
$("#capeApply").onclick=async()=>{if(!ACC||ACC.type!=="ms"){snack("Плащи доступны только для аккаунта Microsoft");return}try{ACC=await api.capeSet(SK.capeId||null);SK.capeTouched=false;snack("Плащ изменён");skinShow()}catch(e){snack(errText(e))}};
async function loadHist(){
  let H=[];try{H=await api.skinHist()}catch(e){}
  const box=$("#hist");box.innerHTML=H.length?"":`<p class="sub">${tr("Здесь пока пусто")}</p>`;
  const loc=LANG==="ru"?"ru-RU":LANG==="uk"?"uk-UA":"en-US";
  H.forEach(h=>{
    const w=document.createElement("div");w.className="hit";
    const b=document.createElement("button");b.className="hb";b.dataset.id=h.id;
    const hd=document.createElement("div");hd.className="hd";const u=`url("${h.url}")`;
    hd.style.background=`${u} -320px -64px/512px ${h.h*8}px no-repeat, ${u} -64px -64px/512px ${h.h*8}px no-repeat`;
    const d=document.createElement("small");d.textContent=new Date(h.date).toLocaleDateString(loc);
    const v=document.createElement("small");v.textContent=tr(h.variant==="slim"?"Тонкая":"Классическая");
    b.append(hd,d,v);
    const x=document.createElement("button");x.className="btn t";x.dataset.del=h.id;x.textContent=tr("Удалить");
    w.append(b,x);box.append(w);
  });
}
$("#hist").onclick=async e=>{
  const del=e.target.closest("[data-del]"),b=e.target.closest(".hb");
  try{
    if(del){await api.skinHistDel(del.dataset.del);loadHist()}
    else if(b){const r=await api.skinUse(b.dataset.id);SK.url=r.url;SK.slim=r.variant==="slim";SK.picked=true;skinShow()}
  }catch(er){snack(errText(er))}
};


/* Настройки: окно игры и трей */
for(const i of ["#gW","#gH"])$(i).oninput=e=>{e.target.value=e.target.value.replace(/\D/g,"").slice(0,5)};
$("#gW").onchange=$("#gH").onchange=$("#gFs").onchange=persist;
$("#trayOn").onchange=()=>{$("#trayBack").disabled=!$("#trayOn").checked;persist()};
$("#trayBack").onchange=persist;
$("#trayQuit").onchange=persist;
/* Прогресс установки модов, ресурсов, шейдеров и модпаков */
const IPK={install:"Установка",update:"Обновление"};
api.on("instprog",o=>{
  const box=$("#iprog");
  if(o.state==="end"){box.classList.remove("on");$("#ipB").classList.remove("ind");return}
  box.classList.add("on");
  const bytes=o.unit==="bytes",known=o.total>0,pc=known?Math.max(0,Math.min(100,Math.round(o.done/o.total*100))):0,b=$("#ipB");
  b.classList.toggle("ind",!known);b.style.width=known?pc+"%":"";
  $("#ipL").textContent=(IPK[o.id]?tr(IPK[o.id])+": ":"")+tr(o.label||"");
  $("#ipP").textContent=!known?"":bytes?fmtSize(Math.max(0,o.done))+" / "+fmtSize(o.total)+" · "+pc+"%":o.done+" / "+o.total;
});

/* ---- Плавность: появление блоков и смена высоты ---- */
const REDUCE=matchMedia("(prefers-reduced-motion:reduce)").matches;
function fx(el,o={}){if(!el||REDUCE||!el.animate)return;el.animate([{opacity:0,transform:`translateY(${o.y??8}px)`},{opacity:1,transform:"none"}],{duration:o.d||230,easing:"cubic-bezier(.2,0,0,1)"})}
// fn меняет содержимое el; высота при этом плавно доезжает от старой к новой
function morph(el,fn){
  if(!el||REDUCE||!el.animate){fn();return}
  const h0=el.offsetHeight;fn();const h1=el.offsetHeight;
  if(!h0||Math.abs(h1-h0)<4)return;
  el.style.overflow="hidden";
  const a=el.animate([{height:h0+"px"},{height:h1+"px"}],{duration:300,easing:"cubic-bezier(.2,0,0,1)"});
  const done=()=>{el.style.overflow=""};a.onfinish=done;a.oncancel=done;
}

/* ---- Версии в списке: типы ---- */
function vtCounts(){for(const t of VT_ORDER){const el=$(VT_CNT[t]);if(el)el.textContent=ALLV.length?String(ALLV.filter(v=>v.type===t).length):""}}
function vtSync(){for(const t of VT_ORDER)$(VT_BOX[t]).checked=!!VTYPES[t]}
function refreshVersionUi(){
  if($("#wdlg").classList.contains("on")&&W.step===3)wizRender();
  if($("#jdlg").classList.contains("on")){const s=$("#jMc");s.innerHTML=versionOptions(JMC);s.value=JMC}
  if(curView==="edit"&&editTab==="ver")renderTab();
}
for(const t of VT_ORDER)$(VT_BOX[t]).onchange=()=>{
  VTYPES[t]=$(VT_BOX[t]).checked;
  if(!VT_ORDER.some(x=>VTYPES[x])){VTYPES.release=true;vtSync();snack(tr("Должен быть выбран хотя бы один тип версий"))}
  persist();rebuildVersions();refreshVersionUi();
};
/* ---- Масштаб интерфейса ---- */
let UI_SCALE=100;
function setScale(p,save=true){
  p=Math.min(150,Math.max(80,Math.round((+p||100)/5)*5));UI_SCALE=p;$("#scR").value=String(p);$("#scV").textContent=p+"%";
  Promise.resolve(api.uiZoom(p)).catch(()=>{});if(save)persist();
}
$("#scR").oninput=()=>{$("#scV").textContent=$("#scR").value+"%"};
$("#scR").onchange=()=>setScale(+$("#scR").value);
$("#scReset").onclick=()=>setScale(100);
document.addEventListener("keydown",e=>{ // Ctrl/Cmd и +, −, 0 — как в браузере
  if(!(e.ctrlKey||e.metaKey)||e.altKey||e.defaultPrevented)return;
  const d=e.key==="+"||e.key==="="||e.code==="NumpadAdd"?10:e.key==="-"||e.key==="_"||e.code==="NumpadSubtract"?-10:e.key==="0"||e.code==="Numpad0"?0:null;
  if(d===null)return;e.preventDefault();setScale(d===0?100:UI_SCALE+d);
});

/* ---- Загрузки: очередь, пауза, лимит скорости, повтор ---- */
let QS={paused:false,limit:0,speed:0,active:0,tasks:[]},DL_LIMIT=0,WIZ_DONE=false;
const T3=(ru,en,uk)=>LANG==="en"?en:LANG==="uk"?uk:ru;
const qTitle=t=>{const i=t.indexOf(": ");return i>0?tr(t.slice(0,i))+t.slice(i):tr(t)};
const qLabel=l=>String(l||"").replace(/^повтор (\d+\/\d+)/,(_,n)=>tr("повтор")+" "+n);
const qProg=t=>t.unit==="percent"?Math.round(t.done)+"%":t.unit==="bytes"?(t.total?fmtSize(t.done)+" / "+fmtSize(t.total):fmtSize(t.done)):(t.total?t.done+" / "+t.total:"");
const qPct=t=>t.state==="done"?100:t.total>0?Math.max(0,Math.min(100,t.done/t.total*100)):0;
function qLimitOpts(){
  const mb=QS.limit/1048576,vals=[0,1,2,5,10,25];
  if(QS.limit>0&&!vals.some(v=>Math.abs(v-mb)<0.005))vals.push(+mb.toFixed(2));
  $("#qLimit").innerHTML=vals.sort((a,b)=>a-b).map(v=>`<option value="${v}">${v?v+" "+tr("МБ/с"):tr("Без ограничений")}</option>`).join("");
  $("#qLimit").value=String(+mb.toFixed(2)||0);
}
function qRender(){
  const n=QS.active,b=$("#dlBadge");b.hidden=!n;b.textContent=n;$("#dlBtn").classList.toggle("pz",!!QS.paused&&n>0);
  if(!$("#qdlg").classList.contains("on"))return;
  $("#qSpeed").textContent=QS.paused?tr("Пауза"):QS.speed>0?"↓ "+fmtSize(QS.speed)+tr("/с"):"";
  $("#qPause").textContent=tr(QS.paused?"Продолжить":"Пауза");
  if(document.activeElement!==$("#qLimit"))qLimitOpts();
  $("#qList").innerHTML=[...QS.tasks].reverse().map(t=>{
    const st=t.state==="error"?"err":t.state==="done"?"done":"";
    const sub=t.state==="error"?esc(tr(t.error)):t.state==="done"?tr("Готово"):t.warn?`<span class="qwarn">${esc(qLabel(t.label))} · ${esc(t.warn)}</span>`:esc(qLabel(t.label)||(t.state==="active"&&QS.paused?tr("Пауза"):""));
    return `<div class="qrow ${st}" data-id="${t.id}"><div class="qt"><strong title="${esc(t.title)}">${esc(qTitle(t.title))}</strong><span>${t.state==="active"?esc(qProg(t)):""}</span></div><div class="qs">${sub}</div>${t.state==="error"?(t.retryable?`<button class="btn t" data-retry="${t.id}">${tr("Повторить")}</button>`:""):`<div class="bar"><i style="width:${qPct(t).toFixed(1)}%"></i></div>`}</div>`;
  }).join("")||`<p class="sub" style="padding:12px 0">${tr("Нет загрузок")}</p>`;
}
api.on("dlq",s=>{QS=s;qRender()});
$("#dlBtn").onclick=async()=>{try{QS=await api.dlState()}catch(e){}$("#qdlg").classList.add("on");qRender()};
$("#qClose").onclick=()=>$("#qdlg").classList.remove("on");
$("#qdlg").onclick=e=>{if(e.target.id==="qdlg")$("#qdlg").classList.remove("on")};
$("#qPause").onclick=async()=>{try{QS=await(QS.paused?api.dlResume():api.dlPause());qRender()}catch(e){snack(errText(e))}};
$("#qLimit").onchange=async()=>{DL_LIMIT=+$("#qLimit").value||0;try{QS=await api.dlLimit(DL_LIMIT)}catch(e){}persist();qLimitOpts();qRender()};
$("#qClear").onclick=async()=>{try{QS=await api.dlClear();qRender()}catch(e){}};
$("#qList").onclick=async e=>{const b=e.target.closest("[data-retry]");if(!b)return;try{await api.dlRetry(+b.dataset.retry)}catch(er){snack(errText(er))}};

/* ---- Запущенные сборки: время работы и память ---- */
let GST={};
const pad2=n=>String(n).padStart(2,"0");
function fmtClock(ms){const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h}:${pad2(m)}:${pad2(s%60)}`:`${m}:${pad2(s%60)}`}
function liveText(id){const g=GST[id],t0=(g&&g.since)||START[id],parts=[tr("Запущено")];if(t0)parts.push(fmtClock(Date.now()-t0));if(g&&g.mem){const mb=g.mem/1048576;parts.push(mb>=1024?(mb/1024).toFixed(1)+" "+tr("ГБ"):Math.round(mb)+" "+tr("МБ"))}return parts.join(" · ")}
function renderLive(){$$(".live[data-id]").forEach(el=>{el.textContent=liveText(el.dataset.id)});const p=profiles[cur];if(p&&RUN.has(p.id))$("#hStat").textContent=liveText(p.id)}
api.on("gstats",o=>{GST=o;renderLive()});
setInterval(()=>{if(RUN.size)renderLive()},1000);

/* ---- Помощник по Java ---- */
let JSEL=null,JMC=null;
const jd=$("#jdlg");
function javaHelperOpen(mc,opts={}){
  const sel=$("#jMc"),p=profiles[cur];
  JMC=mc||(p&&p.v)||versions[0]||"1.21";
  sel.innerHTML=versionOptions(JMC);sel.value=JMC;
  $("#jScope").innerHTML=`<option value="all">${tr("Ко всем сборкам")}</option>`+(p?`<option value="p">${tr("Только к сборке")} «${esc(p.n)}»</option>`:"");
  $("#jScope").value=opts.scope==="p"&&p?"p":"all";
  JSEL=($("#jScope").value==="p"&&p&&p.java)||(curJava()!=="auto"?curJava():null);
  $("#jState").textContent="";jd.classList.add("on");jRefresh();
}
async function jRefresh(){
  const mc=JMC;
  $("#jList").innerHTML=`<div class="qrow" aria-hidden="true"><div class="sk" style="height:14px;width:60%;margin-bottom:8px"></div><div class="sk" style="height:11px;width:80%"></div></div>`;
  $("#jNeed").textContent=tr("Проверяем Java…");$("#jDl").style.display="none";
  let r;try{r=await api.javaAssist(mc)}catch(e){$("#jNeed").textContent=tr(errText(e));$("#jList").innerHTML="";return}
  if(mc!==JMC)return;
  $("#jNeed").textContent=T3(`Для Minecraft ${mc} нужна Java ${r.need}`,`Minecraft ${mc} needs Java ${r.need}`,`Для Minecraft ${mc} потрібна Java ${r.need}`)+(r.source==="estimate"?T3(" (по оценке: нет связи с Mojang)"," (estimated: Mojang is unreachable)"," (за оцінкою: немає зв’язку з Mojang)"):"");
  if(!r.found.some(j=>j.path===JSEL&&j.fit!=="older"))JSEL=r.recommended;
  const fit=f=>`<span class="fit ${f}">${tr(f==="exact"?"Подходит":f==="newer"?"Новее нужной":"Слишком старая")}</span>`;
  $("#jList").innerHTML=r.found.length?r.found.map(j=>`<label class="frow jrow${j.fit==="older"?" dis":""}"><input type="radio" name="jv" value="${esc(j.path)}" ${j.path===JSEL?"checked":""} ${j.fit==="older"?"disabled":""}><span class="grow"><strong>Java ${j.major}</strong> <small>${esc(j.version)}${j.vendor?" · "+esc(j.vendor):""} · ${esc(j.arch)}</small><br><small>${esc(j.path)}</small></span>${fit(j.fit)}</label>`).join(""):`<p class="sub" style="padding:8px 0">${tr("Подходящая Java не найдена")}</p>`;
  const have=r.found.some(j=>j.fit==="exact"),b=$("#jDl");
  if(!r.supported){b.style.display="none";$("#jState").textContent=T3(`Для этой системы у Mojang нет готовой Java. Установите Java ${r.need} вручную и выберите файл.`,`Mojang has no ready-made Java for this system. Install Java ${r.need} manually and choose the file.`,`Для цієї системи в Mojang немає готової Java. Встановіть Java ${r.need} вручну й виберіть файл.`)}
  else if(r.offline||!r.runtime){b.style.display="none";if(!have)$("#jState").textContent=tr("Нет связи с Mojang: скачать Java не получится")}
  else if(!have){b.style.display="";b.textContent=tr("Скачать Java")+" "+r.runtime.major}
  else $("#jState").textContent=tr("Нужная версия Java уже есть")
}
$("#jMc").onchange=()=>{JMC=$("#jMc").value;$("#jState").textContent="";jRefresh()};
$("#jList").onchange=e=>{if(e.target.name==="jv")JSEL=e.target.value};
$("#jDl").onclick=async()=>{
  const b=$("#jDl");b.disabled=true;$("#jState").textContent=tr("Скачиваем Java… ход загрузки — в окне «Загрузки»");
  try{const r=await api.javaDownload(JMC);await loadJava(null);JSEL=r.path;snack("Java установлена");await jRefresh()}
  catch(e){$("#jState").textContent=tr(errText(e))}
  finally{b.disabled=false}
};
$("#jFile").onclick=async()=>{
  try{const r=await api.javaAdd();if(r){await loadJava(null);JSEL=r.path;await jRefresh()}}
  catch(e){const m=String(e.message),i=m.indexOf("Это не Java");$("#jState").textContent=i>=0?tr(m.slice(i)):errText(e)}
};
$("#jUse").onclick=async()=>{
  if(!JSEL){snack("Выберите Java из списка");return}
  const p=profiles[cur];
  if($("#jScope").value==="p"&&p)p.java=JSEL;
  else{await loadJava(JSEL);$("#java").value=JSEL}
  persist();fillForm();jd.classList.remove("on");snack("Java выбрана")
};
$("#jClose").onclick=()=>jd.classList.remove("on");
jd.onclick=e=>{if(e.target===jd)jd.classList.remove("on")};
$("#javaHelp").onclick=()=>javaHelperOpen();

/* ---- Мастер первого запуска ---- */
const wd=$("#wdlg"),WSTEPS=["Аккаунт","Java","Память","Сборка","Готово"],WLOADERS=["Vanilla","Fabric","Quilt","Forge","NeoForge"];
let W={step:0};
const recommendRam=total=>{const gb=total/1073741824;return gb<=4?2048:gb<=6?3072:gb<=8?4096:gb<=12?5120:6144};
function wizOpen(){W={step:0,name:T3("Моя сборка","My profile","Моя збірка"),loader:"Vanilla",ver:versions[0],ram:null,pid:null};wd.classList.add("on");wizRender()}
function wizClose(){WIZ_DONE=true;persist();wd.classList.remove("on")}
async function wizRender(){
  const s=W.step,my=W.token=(W.token||0)+1;
  $("#wDots").innerHTML=WSTEPS.map((_,i)=>`<i class="${i<=s?"on":""}"></i>`).join("");
  $("#wStepT").textContent=T3(`Шаг ${s+1} из ${WSTEPS.length}`,`Step ${s+1} of ${WSTEPS.length}`,`Крок ${s+1} з ${WSTEPS.length}`)+" · "+tr(WSTEPS[s]);
  $("#wBack").style.visibility=s>0&&s<4?"visible":"hidden";$("#wNext").style.display=s<4?"":"none";$("#wSkip").style.display=s<4?"":"none";
  const html=await WV[s]();if(my!==W.token)return;
  $("#wBody").innerHTML=html;
  if(s===2){$("#wRam").oninput=()=>{$("#wRamV").textContent=fmtMem(+$("#wRam").value)}}
  fx($("#wBody"),{y:10});
  if(s===3){renderWL();wizLV()}
}
async function wizLV(){
  const w=$("#wLvW");if(!w)return;
  const on=W.loader!=="Vanilla";w.classList.toggle("open",on);
  if(!on){W.lv="";return}
  const my=W.lvT=(W.lvT||0)+1;let L=[];
  try{L=(await api.loaderVersions(W.loader,W.ver||versions[0]))||[]}catch(e){}
  const sel=$("#wLv");if(my!==W.lvT||!sel)return;
  sel.innerHTML=`<option value="">${tr("Автоматически (рекомендуется)")}</option>`+L.map(v=>`<option>${esc(v)}</option>`).join("");
  sel.value=L.includes(W.lv)?W.lv:"";W.lv=sel.value;
}
function renderWL(){const lock=isOldVer(W.ver);if(lock&&W.loader!=="Vanilla"){W.loader="Vanilla";W.lv=""}$("#wLoader").innerHTML=WLOADERS.map(l=>`<button data-wl="${l}" aria-pressed="${l===W.loader}"${lock&&l!=="Vanilla"?` disabled title="${esc(tr("Загрузчики не поддерживают альфа- и бета-версии"))}"`:""}>${icon(l)}${l}</button>`).join("")}
const WV=[
  async()=>{
    await accLoad();const a=actRec();
    return `<h2>${tr("Аккаунт")}</h2><p class="sub">${T3("Войдите через Microsoft, чтобы играть на лицензионных серверах, или создайте автономный аккаунт — для одиночной игры и серверов без проверки.","Sign in with Microsoft to play on licensed servers, or create an offline account for singleplayer and servers without authentication.","Увійдіть через Microsoft, щоб грати на ліцензійних серверах, або створіть автономний обліковий запис — для одиночної гри та серверів без перевірки.")}</p>
      <div class="wbox ${a?"ok":"wn"}">${a?`<strong>${esc(a.name)}</strong> · ${esc(tr(ATYPE[a.type]))}`:tr("Аккаунт не выбран")}</div>
      <div class="wbtns"><button class="btn" data-w="ms">${tr("Войти через Microsoft")}</button><button class="btn t" data-w="accs">${tr("Другие аккаунты…")}</button></div>
      <div class="field" style="margin:16px 0 8px"><label for="wNick">${tr("Ник автономного аккаунта")}</label><input type="text" id="wNick" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Steve"></div>
      <div class="wbtns" style="margin-top:0"><button class="btn t" data-w="off">${tr("Добавить автономную")}</button></div><p class="sub" id="wMsg" style="margin-top:6px"></p>`;
  },
  async()=>{
    let r=null;try{r=await api.javaAssist(versions[0])}catch(e){}
    const ok=r&&r.recommended;
    return `<h2>Java</h2><p class="sub">${T3(`Minecraft работает на Java. Для новых версий нужна Java ${r?r.need:21}, для старых — другая. Помощник подберёт и при необходимости скачает нужную.`,`Minecraft runs on Java. New versions need Java ${r?r.need:21}, older ones need a different one. The assistant will pick and, if needed, download the right one.`,`Minecraft працює на Java. Для нових версій потрібна Java ${r?r.need:21}, для старих — інша. Помічник підбере й за потреби завантажить потрібну.`)}</p>
      <div class="wbox ${ok?"ok":"wn"}">${ok?`✔ ${tr("Подходящая Java найдена")}<small>${esc(r.recommended)}</small>`:`⚠ ${tr("Подходящая Java не найдена")}`}</div>
      <div class="wbtns"><button class="btn" data-w="java">${tr("Помощник по Java")}</button></div>`;
  },
  async()=>{
    let si=null;try{si=await api.sysInfo()}catch(e){}
    const total=si?si.totalMem:8589934592,rec=recommendRam(total),max=Math.max(2048,Math.floor(Math.min(total*0.75/1048576,16384)/256)*256),val=Math.min(max,W.ram||rec);
    return `<h2>${tr("Память")}</h2><p class="sub">${T3(`На компьютере ${fmtMem(Math.round(total/1048576))} ОЗУ. Игре советуем ${fmtMem(rec)}: меньше — будут тормоза, больше — нет смысла и мешает системе.`,`This computer has ${fmtMem(Math.round(total/1048576))} of RAM. We suggest ${fmtMem(rec)} for the game: less causes lag, more doesn't help.`,`На комп’ютері ${fmtMem(Math.round(total/1048576))} ОЗП. Грі радимо ${fmtMem(rec)}: менше — гальмування, більше — немає сенсу.`)}</p>
      <div class="row" style="margin:20px 0 6px"><span>${tr("Выделенная ОЗУ")}</span><strong id="wRamV">${fmtMem(val)}</strong></div>
      <input type="range" id="wRam" min="1024" max="${max}" step="256" value="${val}" style="width:100%;accent-color:var(--primary)" aria-label="${esc(tr("Выделенная ОЗУ"))}">`;
  },
  async()=>`<h2>${tr("Сборка")}</h2><p class="sub">${T3("Сборка — это отдельная копия игры со своими модами, мирами и настройками. Первую можно создать сейчас.","A profile is a separate copy of the game with its own mods, worlds and settings. You can create the first one now.","Збірка — це окрема копія гри зі своїми модами, світами й налаштуваннями. Першу можна створити зараз.")}</p>
      <div class="field"><label for="wName">${tr("Название")}</label><input type="text" id="wName" maxlength="60" value="${esc(W.name)}"></div>
      <div class="field"><label for="wVer">${tr("Версия игры")}</label><select id="wVer">${versionOptions(W.ver)}</select></div>
      <div class="field" style="margin:0"><label>${tr("Загрузчик")}</label><div class="lgs" id="wLoader" role="group"></div></div>
      <div class="col" id="wLvW"><div class="coli"><div class="field" style="margin:14px 0 0"><label for="wLv">${tr("Версия загрузчика")}</label><select id="wLv"></select></div></div></div>`,
  async()=>{
    const p=profiles.find(x=>x.id===W.pid)||profiles[cur];let r=null;
    if(p){try{r=await api.javaAssist(p.v)}catch(e){}}
    const a=actRec(),ok=r&&r.recommended;
    return `<h2>${tr("Готово")}</h2>
      <div class="wsum"><span>${tr("Аккаунт")}</span><span>${a?esc(a.name):"—"}</span><span>${tr("Сборка")}</span><span>${p?esc(p.n)+" · "+esc(p.v)+" · "+esc(p.l):"—"}</span><span>${tr("Память")}</span><span>${fmtMem(+$("#ram").value||0)}</span><span>Java</span><span>${ok?"✔ "+r.need:"⚠ "+T3("не найдена","not found","не знайдено")}</span></div>
      ${ok?"":`<div class="wbox wn">${T3(`Для этой сборки нужна Java ${r?r.need:""}. Её можно скачать помощником.`,`This profile needs Java ${r?r.need:""}. The assistant can download it.`,`Для цієї збірки потрібна Java ${r?r.need:""}. Її можна завантажити помічником.`)}</div><div class="wbtns" style="margin-top:0"><button class="btn t" data-w="java2">${tr("Помощник по Java")}</button></div>`}
      <div class="wbtns" style="margin-top:20px"><button class="btn" data-w="play">${tr("Играть")}</button><button class="btn t" data-w="close">${tr("Закрыть")}</button></div>`;
  },
];
function wizCreate(){
  const v=W.ver||versions[0];let p=profiles.find(x=>x.id===W.pid);
  if(p){p.n=W.name;p.v=v;p.l=W.loader;p.lv=W.lv||""}
  else{W.pid="p"+Date.now().toString(36);p={id:W.pid,n:W.name,v,l:W.loader,lv:W.lv||""};profiles.push(p)}
  cur=profiles.indexOf(p);persist();renderProfiles();renderHome();
}
$("#wNext").onclick=async()=>{
  const s=W.step;
  if(s===0&&!actRec()){$("#wMsg").textContent=tr("Создайте или выберите аккаунт");return}
  if(s===2){W.ram=+$("#wRam").value;$("#ram").value=String(W.ram);updMem();renderHome();persist()}
  if(s===3){W.name=($("#wName").value||"").trim().slice(0,60)||T3("Моя сборка","My profile","Моя збірка");W.ver=$("#wVer").value;W.lv=$("#wLv")?$("#wLv").value:W.lv;wizCreate()}
  W.step=Math.min(4,s+1);if(W.step===4){WIZ_DONE=true;persist()}wizRender();
};
$("#wBack").onclick=()=>{if(W.step===3){W.name=($("#wName").value||"").trim()||W.name;W.ver=$("#wVer").value}W.step=Math.max(0,W.step-1);wizRender()};
$("#wSkip").onclick=wizClose;
$("#wBody").onchange=e=>{if(e.target.id==="wVer"){W.ver=e.target.value;renderWL();wizLV()}else if(e.target.id==="wLv")W.lv=e.target.value};
$("#wBody").onclick=async e=>{
  const b=e.target.closest("[data-w],[data-wl]");if(!b)return;
  if(b.dataset.wl){W.loader=b.dataset.wl;W.lv="";renderWL();wizLV();return}
  const k=b.dataset.w;
  if(k==="ms"){accOpen();msLogin()}
  else if(k==="accs")accOpen();
  else if(k==="off"){try{ACCS=await api.accAddOffline($("#wNick").value);await accLoad();persist();wizRender()}catch(er){$("#wMsg").textContent=tr(errText(er))}}
  else if(k==="java")javaHelperOpen(versions[0]);
  else if(k==="java2")javaHelperOpen((profiles.find(x=>x.id===W.pid)||profiles[cur]||{}).v,{scope:"p"});
  else if(k==="close")wizClose();
  else if(k==="play"){wizClose();show("home");setTimeout(()=>$("#play").click(),250)}
};
$("#wizOpen").onclick=()=>{show("home");wizOpen()};
// когда закрывается окно аккаунтов или помощник Java, мастер обновляет шаг
for(const id of ["#dlg","#jdlg"])new MutationObserver(()=>{if(wd.classList.contains("on")&&!$(id).classList.contains("on"))wizRender()}).observe($(id),{attributes:true,attributeFilter:["class"]});

(async()=>{
  setLang("auto",true);splashMsg("Загрузка настроек…");
  const c=await api.getConfig();
  Feat.init(c);
  setLang(c.lang||"auto",true);
  WIZ_DONE=c.wizardDone===true;DL_LIMIT=+c.dlLimit||0;
  if(c.verTypes&&typeof c.verTypes==='object'){for(const t of VT_ORDER)VTYPES[t]=c.verTypes[t]===true;if(!VT_ORDER.some(t=>VTYPES[t]))VTYPES.release=true}
  vtSync();setScale(+c.uiScale||100,false);$("#trayQuit").checked=c.trayQuit!==false;
  if(c.profiles){profiles=c.profiles;cur=c.cur||0;
    if(!c.defaultsCleaned){profiles=profiles.filter(p=>!untouchedDefault(p));cur=Math.max(0,Math.min(cur,profiles.length-1))}
    {const ram=c.v>=2?+c.ram:Math.round(c.ram*1024);$("#ram").value=ram>0?String(Math.round(ram)):"4096";$("#jvm").value=typeof c.jvm==="string"?c.jvm:"-XX:+UseG1GC"}}
  updMem();ensureIds();
  await accLoad();
  api.authState().then(a=>{if(a&&!ACC)setAcc(a)}).catch(()=>{}); // запрос скина идёт по сети: интерфейс его не ждёт
  $("#gW").value=c.gw||"";$("#gH").value=c.gh||"";$("#gFs").checked=c.gfs===true;$("#trayOn").checked=c.trayOnLaunch===true;$("#trayBack").checked=c.trayRestore!==false;$("#trayBack").disabled=!$("#trayOn").checked;
  const onRunning=l=>{const prev=RUN;RUN=new Set(l);for(const k of prev){const t0=START[k]||(GST[k]&&GST[k].since);if(!RUN.has(k)&&t0){const pr=profiles.find(x=>x.id===k);if(pr){pr.played=(pr.played||0)+Date.now()-t0;persist()}delete START[k]}if(!RUN.has(k))delete GST[k]}for(const k of Object.keys(PS))if(!RUN.has(k))delete PS[k];renderProfiles();updPlay();renderHome()};
  api.on("running",onRunning);
  // Версии и Java не задерживают запуск: на диске есть кэш прошлого запуска, а при холодном старте под ними мерцают скелетоны
  const applyVersions=v=>{ALLV=(v||[]).map(x=>typeof x==="string"?{id:x,type:"release"}:x).filter(x=>x&&x.id&&VT_ORDER.includes(x.type));rebuildVersions();vtCounts();renderProfiles();fillForm();renderHome()};
  api.on("versions:update",applyVersions);api.on("java:update",l=>applyJava(l));
  JAVA_PENDING=c.java||"auto";Feat.busy(["#java"],true);
  Promise.allSettled([api.versions().then(applyVersions).catch(()=>log(tr("Нет сети: список версий не обновлён"))),loadJava(JAVA_PENDING)]).then(()=>{JAVA_PENDING=null;Feat.busy(["#java"],false)});
  $("#jvm").onchange=$("#java").onchange=persist;
  $("#javaRef").onclick=()=>loadJava(null,true);
  $("#javaAdd").onclick=async()=>{try{const r=await api.javaAdd();if(r){await loadJava(r.path);persist()}}catch(e){const m=String(e.message),i=m.indexOf("Это не Java"),t=i>=0?tr(m.slice(i)):m;log(t);snack(t)}};
  $("#lang").onchange=()=>{setLang($("#lang").value);persist()};
  renderProfiles();fillForm();renderHome();
  splashMsg("Готово");setTimeout(hideSplash,Math.max(150,SPLASH_MIN_MS-(performance.now()-T0)));Feat.news(c);
  api.icons().then(i=>{Object.assign(REMOTE,i);renderProfiles();fillForm();renderHome()}).catch(()=>{});
  $("#rpcOn").checked=c.rpc!==false;
  PV=c.pview||"list";applyPV();ACC_COL=c.accent||"";AMOLED=!!c.amoled;$("#amoled").checked=AMOLED;applyTheme();renderAccents();Feat.theme();
  if(c.theme&&c.theme!=="auto"){document.documentElement.dataset.theme=c.theme;$$("#theme button").forEach(x=>x.setAttribute("aria-pressed",x.dataset.t===c.theme))}
  api.rpcInfo().then(i=>{$("#rpcCard").style.display=i.available?"":"none";updPresence()}).catch(()=>{});
  api.appVersion().then(v=>{$("#verTxt").textContent="Nexora Launcher · "+tr("Версия")+" "+v.version}).catch(()=>{});
  api.on("autolaunch",autoLaunch);
  api.runningList().then(l=>{if(l&&l.length)onRunning(l)}).catch(()=>{}); // игры, подхваченные до подписки на событие
  api.launchPending().then(pid=>{if(pid)autoLaunch(pid)}).catch(()=>{});
  qLimitOpts();qRender();
  if(!WIZ_DONE&&!profiles.length)wizOpen();
})();
