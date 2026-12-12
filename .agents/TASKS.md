# Tasks

~~t-19-workflow files refactoring~~
Реорганизовать файлы задач: создать папку .agents/, перенести туда TASKS.md, завести DONE.md для выполненных задач. Накопившиеся (более 10) зачёркнутые задачи из TASKS.md переносить в DONE.md; перенос — всегда отдельным коммитом. Правила расположения файлов и порядок переноса зафиксировать в AGENTS.md.

~~t-20-monorepo structure~~
Преобразовать репозиторий в monorepo на npm workspaces: приложение переезжает в apps/attractors, пакет с общим движком — packages/commons (@taco/vis-commons). Корневые scripts (dev/build/preview) проксируют в приложение; сборка приложения по-прежнему выводит в dist/ в корне (CI и docker-compose не меняются). На этом этапе код приложения не меняется, packages/commons — пустой скелет.

~~t-21-generic engine in commons~~
Вынести в packages/commons обобщённый движок визуализации (без знания об аттракторах): типы (c3d, df, Trajectory, ParameterDescriptor, ViewSettings, SystemInfo), rk4, store (фабрика createSettingsStore от реестра систем), стратегии частиц, Canvas (получает store и функцию buildTrajectories через props), Controls и InfoPanel (рендерятся из метаданных реестра), CollapsibleSection, общие стили. Приложение переходит на API commons: реестр систем из метаданных аттракторов + собственная функция интеграции.
