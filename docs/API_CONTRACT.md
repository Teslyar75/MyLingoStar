# API-контракт мобильного прототипа

Принципы:

- Один аккаунт Star Typing. Мобильный клиент не хранит роли, флаг подписки и права как источник истины — всё решает сервер.
- JWT из `POST /api/pilots/login` или `/register` хранится в `expo-secure-store` (ключ `st_token`), на вебе — в `localStorage`; передаётся как `Authorization: Bearer <token>` (`backend/app/auth_deps.py`).
- Контент не копируется в этот репозиторий: словари, уроки Мёрфи и прогресс остаются в основном проекте и отдаются API.
- Замки контента присылает сервер в полях `unlocked` и `hint`; клиент только показывает их. Обход замков — только для разработчика из `DEV_PILOTS`.

## Готово в веб-бэкенде

### Аккаунт и права

| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `POST /api/pilots/login`, `/api/pilots/register` | вход/создание аккаунта, в ответе `token` |
| `GET /api/pilots/me` | сессия при старте; поле `is_developer: bool` |
| `GET /api/pilots/roster` | список пилотов для назначения задания (CALL SIGN, display_name, XP) |
| `GET/PUT /api/english/settings` | общие настройки, включая `dev_pilots` (задаются переменной/настройкой сервера, не клиентом) |

`DEV_PILOTS` — список call sign или id через запятую; по умолчанию `George Orwell`. `developer_callsign()` в `backend/app/pilots.py`; в `PilotOut` и в ответе `/api/english/cefr/levels` приходит `is_developer`/`developer`.

### Активность

| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `GET /api/portal/stats` | `ours`/`mt`/`merged`: `activity[[date,count]]` за 365 дней, `both{date:[ST,MT]}`, `streak`, `tests`, `pbs`, `xp`, `level`; источник календаря на «Сегодня» |

Экран `ActivityScreen` рисует `merged.activity` неделями по 7 дней, подписывает месяцы и показывает по нажатию число подходов и разложение по Star Typing / Monkeytype. Отдельного экрана набора текста нет: тепловая карта берётся готовой с сервера.

### Словарь, CEFR, грамматика
 
| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `GET /api/english/word-of-day` | карточка «Слово дня» на «Сегодня» |
| `GET /api/english/progress` | повторения (`due`), серия, XP, уровень |
| `GET /api/english/phrasal-verbs?verb=give` | 20 базовых глаголов, 152 фразовые связки с CEFR, примерами, озвучкой; `?verb=` фильтрует по глаголу на сервере; формат см. ниже |
| `GET /api/english/log?limit=…` | последние повторения |
| `POST /api/english/review`, `/api/english/attempt` | отправка прогресса в общий аккаунт |
| `GET /api/english/words`, `/api/english/words/{id}`, `/api/english/lookup?q=…` | словарь и карточка сканера |
| `GET /api/english/phrasal-verbs?verb=give` | `{version:1, verbs:[{verb,ru,entries:[{id,phrase,particles[],meaning_ru,level,examples:[{en,ru}],source}]}]}` — 20 глаголов, 152 записи, `source=easy_english_academmy`; `give=9`, `look=7`, `take=10`, `come=8` связок; без `?verb=` — весь список |
| `GET /api/english/sets` | наборы: `id`, `title`, `total`, `known`, `pct`, `prev`, `unlocked`, `hint`; поля `cefr` нет |
| `GET /api/english/set/{set_id}?q=&offset=&limit=` | страница слов набора; те же поля замка; **403** с `hint`, если набор закрыт |
| `POST /api/english/known` | `word_id`, `known`, `my_tr` — «Знаю» в сканере, переход на склад |
| `GET /api/english/cefr/counts` | счётчики по уровням |
| `GET /api/english/cefr/levels` | `levels[{id,unlocked,hint,…}]`, `developer`; каждый следующий уровень требует 80% предыдущего |
| `GET /api/english/cefr/{level}?page=&page_size=` | порция слов уровня (по 24 в мобильном) |
| `GET /api/english/grammar/index?source=murphy\|advanced` | 251 урок Мёрфи или **100 уроков Advanced Grammar in Use** (50 C1 + 50 C2); уровни, модули, title/can_do, счётчики по книгам |
| `GET /api/english/grammar/lessons/{unit_id}?source=murphy\|advanced` | theories, tables, exercises, vocabulary; read-only из `D:\tmp\st-terra` |
| `POST /api/english/grammar/check` | `{lesson_id, drill_id, answer, source?}` → `{correct, score, feedback, correct_answer, answers}`; серверная сверка и отметка «проработано» |

### Две книги английской грамматики

- `source=murphy` (по умолчанию, если параметр не указан) — 251 урок Мёрфи, уровни A1–B2, числовые ключи `u001…u251`.
- `source=advanced` — **100 уроков** `adv001…adv100`, 24 модуля, уровни **C1 (50 уроков)** и **C2 (50 уроков)**. Сортировка по ID: `adv001`–`adv010`, `adv021`–`adv050`, `adv091`–`adv100` — C1; `adv011`–`adv020`, `adv051`–`adv090` — C2. Старые ключи прогресса `adv001`–`adv020` не перенумерованы.
- Контент и правила приходят с сервера (снимок desktop-курса в `backend/app/data/english/grammar/advanced` — данные API, не авторская копия в мобильном). В телефоне нет ни уроков, ни словарей, ни таблиц ответов.
- Клиент передаёт `source` явно **только для английского** (`grammarCatalog.ts::grammarCheckPayload`): у плагинов `de/es/fr/it` свой контракт проверки, поле `source` туда не уходит. Для Advanced сервер сверяет текст ответа (`allow_index=False`), поэтому в ответе `correct_answer` — конкретная формулировка.
- Мобильный экран показывает вкладки «Грамматика Мёрфи · 251» / «Advanced Grammar in Use · 100», чипы levels (`Все`, `C1`, `C2` для Advanced; `Все`, `A1`…`B2` для Мёрфи), модули с сервера и номера уроков с начала каждого уровня: поле `number` от сервера — `adv011` → `01`, `adv021` → `11`, `adv051` → `11`, `adv100` → `50`. Ключ `advNNN` остаётся только для прогресса.
- Живая проверка (Expo web → FastAPI): `adv021` (C1) с ответом `is` и `adv051` (C2) с ответом `do we hear` — оба `correct:true`; в payload `/check` ушло `{"lesson_id":"adv021","drill_id":"e1","answer":"is","source":"advanced"}` и аналог для `adv051`.

Две независимые лестницы:
- CEFR: `A1, A2, B1.1, B1.2, B2.1, B2.2, C1, C2` — следующий уровень требует 80% предыдущего.
- Частотные наборы: `top-1000 → top-3000 → top-10000 → top-20000 → dev-interview` — следующий набор требует 80% **предыдущего набора**, без привязки к CEFR и без значков A1…C2 на карточках. Сервер считает процент в `_frequency_set_progress` по `CardProgress` (`known`, `bin=learned`, `interval≥21`), порог 80% берётся из `packs.UNLOCK_PCT`.

Разработчику всё `unlocked=true` и `hint=""`; остальным первые `A1`/`top-1000` открыты сразу, остальные — по своей цепочке. Подсказка на закрытом наборе называет предыдущий набор и текущий процент, например «top-3000 откроется, когда пройдёшь 80% набора top-1000 (сейчас 0%)».

### Склад и качественные повторения

| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `GET /api/english/warehouse/cards?state=shelf\|away\|done\|today` | `cards[]` (слово, примеры, слоты, `q_goal`, `q_hint`, `q_filled`, `left_today`), `counts`, `cap` |
| `POST /api/english/warehouse/move` | `word_id`, `state` (`shelf/away/done`) |
| `POST /api/english/warehouse/quality` | `word_id`, `group` `A/B/C/D`, `score`, `si`, `self_rated`; запись качества |
| `POST /api/english/warehouse/quality/goal` | `word_id`, `goal` ∈ `5/10/15/20` — число качественных повторений на карточке |
| `POST /api/english/warehouse/goal` | число прогонов (`1/2/3/…`) на карточку |
| `POST /api/english/warehouse/attempt`, `/select` | журнал попыток и выбор карточки |

Константы в `app/english_warehouse.py`: `FLIP_OK=80` (зачёт), `PASS_QUALITY=85`, `GOAL_CHOICES=(5,10,15,20)`, `DAILY_CAP=4`. Группы: A — слово, B — чтение, C — перевод, D — аудио.

### Речь (общая с десктопом оценка)

| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `GET /api/english/asr/status` | `{ok, reason}` — готов ли Vosk на сервере |
| `POST /api/english/asr` | multipart: `audio`, `expected`, `target_word`, `mode`, `word_id`, `sounds_like`; ответ см. ниже |

`mode=word` использует `score_word`, `mode=sentence` — `score_best` (`app/english_score.py`), как в десктопе. Ответ: `transcript`, `alternatives`, `score`, `marks[{word,ok}]`, `passed`, `need=80`, `verdict`, `color`, `xp` (`5` при ≥85, `3` при ≥60, иначе `0`), `error`. XP и общий журнал пишет только этот эндпоинт.

Четыре режима `PronunciationCheck`: `word` → ASR `word`, `reading` → `sentence`, `translation` (русский prompt, произносить по памяти) → `sentence`, `audio` (повтор за образцом) → `word`. Подсказка показывается только на время удержания. Кнопка `💡 ПЕРЕВОД` стоит перед текстом задания, перевод появляется рядом с текстом и скрывается после отпускания; палец не закрывает предложение. Проверка карточки на складе открывается с `initialMode="translation"` (слот качества `C`): русское предложение → удержание → английский → микрофон. При `score ≥ 85` и нескольких предложениях в режиме `reading`/`translation` клиент через 1200 мс сам переводит `sentenceIndex` на следующее; результат показывается до смены, таймер сбрасывается при новой записи и смене задания.

### Задания (общий конструктор)

| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `POST /api/english/practice/tasks` | `{title, note, pilot_id?, set_id, items[], goal 1…20, deadline}`; без `pilot_id` — задание себе. Поле `word_ids` сохраняется для старых клиентов |
| `GET /api/english/practice/tasks` | список; поле `role`: `own`/`created`/`assigned` |
| `GET /api/english/practice/tasks/{id}` | карточка: `items[{key,type,word_id,sentence_index,label,good,attempts,done}]`,legacy `words[]`, `total_items`, `done_items`, `goal`, `deadline`, `good_total`, `need_total`, `pct`, `complete` |
| `PUT /api/english/practice/tasks/{id}` | редактирование (только автор) |
| `DELETE /api/english/practice/tasks/{id}` | удаление (только автор) |
| `POST /api/english/practice/tasks/{id}/attempt` | `{word_id, item_key, sentence_index, score}`; `counted=true` только при `score ≥ 80`; ведёт счётчик, **не начисляет XP** |

Слот качества — отдельная запись на слово и на каждое предложение с ним. Ключи: `w:{id}`, `s:{id}:{index}`, `wh:{id}`, `cefr:{level}:{id}`, `grammar:{unit}:{id}`, `verb:{lemma}:{label}`. Уникальность повторения — `(task_id, pilot_id, item_key)`; таблицы `PracticeTask`/`PracticeRep`, старый SQLite-индекс пересобран миграцией. Видеть задание могут автор и адресат.

### Книги: загрузка и чтение (общая полка)

Новых эндпоинтов нет — мобильный использует те же API, что веб-кабинет и «Свой текст» десктопа (`backend/app/api_texts.py`, `backend/app/api_library.py`).

| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `POST /api/texts/upload` | multipart: `file`, `title`, `lang`, `first`, `last`; TXT/MD/HTML/EPUB/FB2/PDF, лимит 20 МБ / 2 млн символов; возвращает `id`, `title`, `lang`, `source` |
| `GET /api/texts/{id}/content` | оригинальный текст книги (`body`, `chars`) для ридера |
| `GET /api/library` | полка пилота: `text_id`, `title`, `lang`, `words`, `segments`, `sentence_id`, `mode`, `progress_pct` |
| `PUT /api/library/{id}/position` | `{sentence_id, mode}` — сохранение места чтения; ридер пишет туда номер страницы и `mode=reader` |
| `GET /api/library/{id}/position` | восстановление позиции при открытии книги |
| `DELETE /api/library/{id}` | убрать книгу с полки; приватный текст без других владельцев удаляется полностью |

Мобильные экраны: `BooksScreen` (`expo-document-picker`, выбор языка, загрузка, полка) и `BookReaderScreen`. Ридер режет `body` на страницы по ~1200 символов с сохранением абзацев, показывает номер страницы и процент, озвучивает страницу через `expo-speech` с локалью языка, кнопки «← НАЗАД / ДАЛЬШЕ →» пишут позицию на сервер. Файлы и книги не копируются в репозиторий клиента.

### Цитаты и свободный каталог

| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `GET /api/quotes/daily?lang=&refresh=` | цитата дня с текстом, автором, языком, источником и лицензией; Wikiquote, fallback ZenQuotes; без ключей в телефоне |
| `GET /api/catalog/gutenberg/popular\|search\|cefr` | каталог Project Gutenberg через сервер; при недоступности оригинала используется зеркало GITenberg |
| `POST /api/catalog/gutenberg/import` | сервер сам скачивает книгу и кладёт на общую полку; телефон только выбирает `gutenberg_id` |

Экран `FreeBooksScreen` работает с каталогом, `QuotesScreen` — с лентой цитат.

## Нужно добавить для полного брифа

Обозначения: **P0** — чтобы прототип стал рабочим продуктом, **P1** — следующий этап.

### P0 · Классы и роль преподавателя

- Явное право `teacher` в аккаунте: сейчас задание может создать любой авторизованный пилот через `/api/pilots/roster`, изоляции класса нет.
- `GET/POST /api/classes`, `POST /api/classes/{id}/students` — классы и привязка учеников.
- Контроль выполнения по `deadline`, качеству и количеству — частично есть в `/practice/tasks`; нужен агрегат по классу.

### P0 · Грамматика Мёрфи

- `GET /api/english/grammar/sets` — соответствие уроков «красному/синему» Мёрфи (нужна карта из основного проекта); два эндпоинта уроков уже работают.

### P1 · Мессенджер, цитаты, песни, подписка

- `POST /api/notifications/quote` — отправить цитату с переводом, пояснением и ссылкой на урок; напоминание о дедлайне. Транспорт (Telegram или другой) и ключ — отдельный сервис, Go допускается.
- `POST /api/quotes/{id}/notes`, `GET /api/quotes/{id}/share` — заметки и шаринг; сама лента `/api/quotes/daily` уже работает.
- `GET /api/lyrics/search?q=…`, `GET /api/lyrics/{id}` — текст и перевод, прослушивание трека; нужен лицензированный провайдер.
- `GET /api/entitlements/me` — флаги доступа/подписки, чтобы телефон не решал это локально. Сейчас права открытия контента уже приходят с сервера, подписка ещё нет.
- `POST /api/sync/events`, `GET /api/sync/state` — очередь офлайн-событий и состояние прогресса.

## Вопросы для обсуждения

1. Откуда взять карту «красный/синий Мёрфи» для 251 урока — есть ли она в основном проекте или её надо завести?
2. Какой транспорт уведомлений выбран: Telegram-бот, push через Expo или оба?
3. Есть ли лицензированный источник текстов песен и аудио, или этот пункт откладывается?
4. Нужен ли офлайн-режим в первом релизе, или достаточно кэша последних уроков?
5. Кто может быть преподавателем: отдельная роль в аккаунте или любой пилот, создавший задание?
