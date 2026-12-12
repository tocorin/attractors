# Tasks

~~t-33-move music panel to bottom right~~
Перенести панель «🎺 Музыка» из левого нижнего угла в правый нижний (right: 15px вместо left: 15px), чтобы она не перекрывала нижнюю часть панели «Ручки».

~~t-32-camera auto-rotation~~
Автоматический поворот камеры вокруг аттрактора через OrbitControls: в стор — autoRotate, autoRotateDirection ('cw' | 'ccw') и autoRotateSpeed с сеттерами, в Canvas — применение к controls с учётом deltaTime (независимость от частоты кадров), в Controls — отдельная секция «Автоповорот камеры» (включение, направление по/против часовой стрелки, скорость вращения).

~~t-31-procedural music engine~~
Браузерный генеративный музыкальный движок (synthwave / ambient / Berlin School) в apps/attractors/src/music/: детерминированная генерация по строковому сиду, слои пэдов, баса, арпеджио, перкуссии, lead и атмосферных сигналов, секционное развитие, бесконечный режим с look-ahead планировщиком, рендер конечного трека через OfflineAudioContext и экспорт WAV. Панель «🎺 Музыка» в левом нижнем углу и unit-тесты чистой логики через node:test.

~~t-30-attractor scale control~~
Опциональное поле scale в метаданных системы (SystemMeta), применяемое движком вместе со сдвигом origin. В стор — scale + setScale (сброс к масштабу системы при setSystem), в Canvas — применение масштаба при построении траекторий и перестроение при его изменении, в Controls — слайдер «Масштаб» с кнопкой сброса к значению системы. Подобрать scale для существующих аттракторов, чтобы размеры были сопоставимы (эталон — Лоренц).

~~t-19-workflow files refactoring~~
Реорганизовать файлы задач: создать папку .agents/, перенести туда TASKS.md, завести DONE.md для выполненных задач. Накопившиеся (более 10) зачёркнутые задачи из TASKS.md переносить в DONE.md; перенос — всегда отдельным коммитом. Правила расположения файлов и порядок переноса зафиксировать в AGENTS.md.

~~t-20-monorepo structure~~
Преобразовать репозиторий в monorepo на npm workspaces: приложение переезжает в apps/attractors, пакет с общим движком — packages/commons (@taco/vis-commons). Корневые scripts (dev/build/preview) проксируют в приложение; сборка приложения по-прежнему выводит в dist/ в корне (CI и docker-compose не меняются). На этом этапе код приложения не меняется, packages/commons — пустой скелет.

~~t-21-generic engine in commons~~
Вынести в packages/commons обобщённый движок визуализации (без знания об аттракторах): типы (c3d, df, Trajectory, ParameterDescriptor, ViewSettings, SystemInfo), rk4, store (фабрика createSettingsStore от реестра систем), стратегии частиц, Canvas (получает store и функцию buildTrajectories через props), Controls и InfoPanel (рендерятся из метаданных реестра), CollapsibleSection, общие стили. Приложение переходит на API commons: реестр систем из метаданных аттракторов + собственная функция интеграции.

~~t-27-add aizawa attractor~~
Реализовать аттрактор Айзавы: модуль apps/attractors/src/attractors/Aizawa.ts с производной, описанием и уравнениями, параметрами, настройками интегрирования, начальными условиями, origin и view. Зарегистрировать систему в apps/attractors/src/attractors/index.ts и добавить русскую подпись. Подобрать dt и камеру так, чтобы аттрактор был численно стабилен и целиком виден.

~~t-28-add halvorsen attractor~~
Реализовать аттрактор Халворсена: модуль apps/attractors/src/attractors/Halvorsen.ts с производной, описанием и уравнениями, параметром a, настройками интегрирования, начальными условиями, origin и view. Зарегистрировать систему в apps/attractors/src/attractors/index.ts и добавить русскую подпись. Проверить хаотический режим при a = 1.4 и подобрать ракурс камеры.

~~t-29-add burke-shaw attractor~~
Реализовать аттрактор Берка–Шоу: модуль apps/attractors/src/attractors/BurkeShaw.ts с производной, описанием и уравнениями, параметрами s и V, настройками интегрирования, начальными условиями, origin и view. Зарегистрировать систему в apps/attractors/src/attractors/index.ts и добавить русскую подпись. Проверить форму тонкой сложенной ленты и подобрать ракурс камеры.
