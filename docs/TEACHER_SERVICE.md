# Сервис преподавателя — контракт

Решение пилота (29.11): интерфейс преподавателя живёт в мобильном приложении; ученики объединяются в группы/классы на сервере; отчёт показывает качество, количество и процент выполнения. Telegram-уведомления пока не делаем.

Принципы:
- Один аккаунт Star Typing. Роль преподавателя и принадлежность ученика к группе проверяются **сервером** из JWT, а не локальным переключателем.
- Задания и повторения не копируются: используется существующий `PracticeTask` / `PracticeRep` и `/api/english/practice/tasks`.
- Ученик видит свои задания как сейчас; преподаватель видит те же задания своих учеников с агрегатом.

## Роль

- В `pilots` добавляется колонка `is_teacher` (BOOL, default false), в `PilotOut` — `is_teacher`.
- `pilots.is_teacher(pilot)` = `bool(pilot.is_teacher) or is_developer(pilot)`. Разработчик (`DEV_PILOTS`, `George Orwell`) — преподаватель сразу.
- Назначать роль может только разработчик: `PATCH /api/teacher/pilots/{pilot_id}` body `{is_teacher: bool}`.

## Группы

Таблицы: `teacher_groups(id, teacher_id, name, created_at)`, `teacher_group_members(id, group_id, pilot_id)` с уникальностью `(group_id, pilot_id)`.

| Эндпоинт | Ответ |
| --- | --- |
| `GET /api/teacher/groups` | `{groups: [{id, name, student_count, task_count}]}` |
| `POST /api/teacher/groups` | body `{name}`, ответ карточка группы |
| `PATCH /api/teacher/groups/{id}` | body `{name}`, ответ карточка группы |
| `DELETE /api/teacher/groups/{id}` | `{ok: true}`; участники удаляются, задания остаются у учеников |
| `GET /api/teacher/students` | `{students: [{id, callsign, display_name, xp}]}` — все ученики всех групп |
| `GET /api/teacher/groups/{id}/students` | то же, но внутри группы |
| `POST /api/teacher/groups/{id}/members` | body `{pilot_id}`, ответ `{ok: true, students: [...]}` |
| `DELETE /api/teacher/groups/{id}/members/{pilot_id}` | `{ok: true}` |

Все эндпоинты доступны только преподавателю; группа чужого преподавателя — 403/404.

## Задания и контроль

- `POST /api/english/practice/tasks`: если создатель — преподаватель и `pilot_id` не он сам, цель должна быть в его `teacher_students`, иначе 403. Обычные пилоты сохраняют текущее поведение.
- `GET /api/teacher/tasks?group_id=` → `{tasks: [...]}`. Каждая запись — обычный `_practice_view` плюс `student: {id, callsign, display_name}` и `group_ids: number[]`. Список только заданий, созданных текущим преподавателем для его учеников.
- `GET /api/teacher/overview?group_id=` →
  `{students, tasks, complete, avg_pct, attempts, good_total, need_total, by_student: [{id, callsign, display_name, tasks, complete, pct, attempts, good_total, need_total}]}`.
  `attempts` = сумма `attempts` по всем `items`; `pct` = доля закрытых пунктов (`done_items/total_items`); `good_total/need_total` — качество.

## Мобильный UI

- `ProfileScreen`: карточка «РЕЖИМ ПРЕПОДАВАТЕЛЯ» видна при `pilot.is_teacher` и ведёт в `TeacherHome`.
- `TeacherHome`: список групп, создание/удаление группы, переход в группу и общий прогресс.
- `TeacherGroup`: ученики группы (добавление из `/api/pilots/roster`, удаление), задания группы с процентом/попытками/качеством, кнопка «НАЗНАЧИТЬ ЗАДАНИЕ».
- `TeacherProgress`: сводка по всем группам или одной группе + строки по ученикам.
- `TaskEditor`: при `route.params.teacher === true` берёт получателей из `/api/teacher/students` (или группы), скрывает «Себе» и отправляет `pilot_id` выбранного ученика.

## Что не делаем сейчас

- Telegram-бот и полноценный кабинет в вебе.
- Изоляцию классов для обычных пилотов без роли преподавателя.
