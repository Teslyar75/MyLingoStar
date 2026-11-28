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

### Словарь, CEFR, грамматика

| Эндпоинт | Что даёт мобильному |
| --- | --- |
| `GET /api/english/word-of-day` | карточка «Слово дня» на «Сегодня» |
| `GET /api/english/progress` | повторения (`due`), серия, XP, уровень |
| `GET /api/english/log?limit=…` | последние повторения |
| `POST /api/english/review`, `/api/english/attempt` | отправка прогресса в общий аккаунт |
| `GET /api/english/words`, `/api/english/words/{id}`, `/api/english/lookup?q=…` | словарь и карточка сканера |
| `GET /api/english/sets` | наборы: `id`, `title`, `total`, `known`, `cefr`, `unlocked`, `hint` |
| `GET /api/english/set/{set_id}?q=&offset=&limit=` | страница слов набора; те же поля замка; **403** с `hint`, если набор закрыт |
| `POST /api/english/known` | `word_id`, `known`, `my_tr` — «Знаю» в сканере, переход на склад |
| `GET /api/english/cefr/counts` | счётчики по уровням |
| `GET /api/english/cefr/levels` | `levels[{id,unlocked,hint,…}]`, `developer`; каждый следующий уровень требует 80% предыдущего |
| `GET /api/english/cefr/{level}?page=&page_size=` | порция слов уровня (по 24 в мобильном) |
| `GET /api/english/grammar/index` | 251 урок, уровни, модули, title/can_do |
| `GET /api/english/grammar/lessons/{unit_id}` | theories, tables, exercises, vocabulary; read-only из `D:\tmp\st-terra` |

Лестница уровней: `A1, A2, B1.1, B1.2, B2.1, B2.2, C1, C2`. Привязка частотных наборов: `top-1000→A1`, `top-3000→A2`, `top-10000→B2.1`, `top-20000→C1`, `dev-interview→C2`. Разработчику все `unlocked=true`; остальным первые `A1`/`top-1000` открыты сразу, остальные — по цепочке 80%.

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
| `POST /api/english/practice/tasks` | `{title, note, pilot_id?, set_id, word_ids[], goal 1…20, deadline}`; без `pilot_id` — задание себе |
| `GET /api/english/practice/tasks` | список; поле `role`: `own`/`created`/`assigned` |
| `GET /api/english/practice/tasks/{id}` | карточка: `words[{word_id,word,good,attempts,done}]`, `goal`, `deadline`, `good_total`, `need_total`, `pct`, `complete` |
| `PUT /api/english/practice/tasks/{id}` | редактирование (только автор) |
| `DELETE /api/english/practice/tasks/{id}` | удаление (только автор) |
| `POST /api/english/practice/tasks/{id}/attempt` | `{word_id, score}`; `counted=true` только при `score ≥ 80`; ведёт счётчик, **не начисляет XP** |

Таблицы `PracticeTask`/`PracticeRep`. Ограничение: слово должно быть в задании; видеть задание могут автор и адресат.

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
- `GET /api/quotes/daily`, `POST /api/quotes/{id}/notes`, `GET /api/quotes/{id}/share` — лента, заметки, шаринг.
- `GET /api/lyrics/search?q=…`, `GET /api/lyrics/{id}` — текст и перевод, прослушивание трека; нужен лицензированный провайдер.
- `GET /api/entitlements/me` — флаги доступа/подписки, чтобы телефон не решал это локально. Сейчас права открытия контента уже приходят с сервера, подписка ещё нет.
- `POST /api/sync/events`, `GET /api/sync/state` — очередь офлайн-событий и состояние прогресса.

## Вопросы для обсуждения

1. Откуда взять карту «красный/синий Мёрфи» для 251 урока — есть ли она в основном проекте или её надо завести?
2. Какой транспорт уведомлений выбран: Telegram-бот, push через Expo или оба?
3. Есть ли лицензированный источник текстов песен и аудио, или этот пункт откладывается?
4. Нужен ли офлайн-режим в первом релизе, или достаточно кэша последних уроков?
5. Кто может быть преподавателем: отдельная роль в аккаунте или любой пилот, создавший задание?
