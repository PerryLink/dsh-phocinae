# dsh-phocinae

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

**Локальный негенеративный слой принятия решений и предвыполнительный барьер безопасности для DeepSeek Harness на базе `phocinae-server` (`Phocinae-Largha-150M-v1`) с калиброванной уверенностью.**

![dsh-phocinae в веб-интерфейсе DeepSeek Harness](docs/assets/dsh-phocinae-plugins-card-2026-12-13.png)

DSH `>=0.4.0-rc.1 <0.5.0-0` (совместимо с `0.4.1-alpha.1` PTC) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Cordis ID `perrylink-phocinae`

> Суммарные загрузки npm: **5,487** (с 2026-10-08 по 2026-12-21; включая CI/зеркала/боты)

## Обзор

`dsh-phocinae` подключает быстрый локальный негенеративный слой решений к DeepSeek Harness (DSH) через `phocinae-server` и модель `Phocinae-Largha-150M-v1`. Вместо генеративной LLM он возвращает структурированные ответы да/нет, одиночный выбор или оценку 2–10 с калиброванной уверенностью.

Плагин предоставляет инструменты агента (`phocinae_ask`, `phocinae_gate`) и автоматический хук `tools/pre-execute`, переводящий оценки риска в `allow`, `ask` или `deny`.

## Быстрый старт

> **Важно (`failMode: closed` по умолчанию)**: требуется запущенный локально `phocinae-server` (`127.0.0.1:8155`). При `gate.enabled: true` и `failMode: closed` **без запущенного сервера каждый вызов инструмента после таймаута перейдёт в ручное подтверждение (`ask`)**. Для тестов без сервера задайте `gate.mode: off`.

1. Запустите локальный `phocinae-server` (`127.0.0.1:8155/v1/systemone`) с моделью `Phocinae-Largha-150M-v1`.
2. Установите плагин в профиль DeepSeek Harness:

```bash
dsh plugin --profile <name> add dsh-phocinae
```

3. Проверьте параметры в `cordis.patch.yml` (полные примеры см. в [docs/configuration.md](docs/configuration.md)):

```yaml
plugins:
  perrylink-phocinae:
    endpoint: 127.0.0.1:8155/v1/systemone
    model: Phocinae-Largha-150M-v1
    gate:
      enabled: true
      mode: harm
```

4. Перезапустите профиль и проверьте `phocinae_ask` на безопасной команде чтения.

### Установка из DSH Desktop Market

Все плагины PerryLink доступны в DSH Desktop Market через **Market → Sources → Add Source** с каталогом `catalog-source.json`.

## Основные возможности

- **Пакетные структурированные решения (`phocinae_ask`)**: да/нет, одиночный выбор и шкала 2–10 с калиброванной уверенностью и опцией `permuteChoice`.
- **Автоматический барьер `tools/pre-execute`**: режим `harm` по умолчанию (полнота выявления деструктивных действий 0.97) с вердиктами `allow`, `ask`, `deny`.
- **Режимы и fail-closed**: поддержка `harm`, `tri-state`, `noul` и `off`; при `failMode: closed` сбой сервера переводит вызов в `ask`.
- **Эскалация по уверенности**: флаг `escalate` ниже `escalateAt` (`0.6`) или `gate.minConfidence` (`0.45`).
- **Журнал аудита**: `gate.audit: true` сохраняет вердикты, уверенность и сработавшие правила.

## Как это работает

![Схема принятия решений и предвыполнительного барьера dsh-phocinae](docs/assets/dsh-phocinae-flow-v5-light.svg)

1. **Перехват или вызов**: агент вызывает `phocinae_ask` / `phocinae_gate`, либо DSH запускает `tools/pre-execute`.
2. **Локальный инференс**: контекст до `maxStateChars` (`4096`) отправляется на `phocinae-server` в пределах `timeoutMs` (`3000` ms).
3. **Вердикт и аудит**: правила `gate.mode`, `gate.threshold` (`0.8`), `gate.minConfidence` и `gate.riskyDecision` (`deny`) формируют решение и запись аудита.

## Команды, инструменты и интерфейс

Плагин включает два инструмента агента и один хук жизненного цикла:

| Тип | Имя | Назначение |
| --- | --- | --- |
| Инструмент агента | `phocinae_ask` | Пакетные оценки да/нет, одиночный выбор и 2–10 с калиброванной уверенностью |
| Инструмент агента | `phocinae_gate` | Явная предварительная проверка риска действия или вызова инструмента |
| Хук жизненного цикла | `tools/pre-execute` | Автоматическая проверка инструментов из `gate.tools` (`['*']`) с вердиктом `allow` / `ask` / `deny` |

Подробные схемы приведены в [docs/configuration.md](docs/configuration.md).

## Конфигурация

Настройки задаются в `cordis.patch.yml` (см. [docs/configuration.md](docs/configuration.md)):

- **Подключение и инференс**: `endpoint` (`127.0.0.1:8155/v1/systemone`), `allowRemoteEndpoint` (`false`), `model` (`Phocinae-Largha-150M-v1`), `timeoutMs` (`3000`), `escalateAt` (`0.6`), `maxStateChars` (`4096`), `permuteChoice` (`false`).
- **Барьер (`gate.*`)**: `gate.enabled` (`true`), `gate.mode` (`harm`), `gate.threshold` (`0.8`), `gate.minConfidence` (`0.45`), `gate.tools` (`['*']`), `gate.failMode` (`closed`), `gate.riskyDecision` (`deny`), `gate.audit` (`true`).

## Границы безопасности, права и известные ограничения

- **Только loopback по умолчанию**: удалённые адреса запрещены без явного `allowRemoteEndpoint: true`.
- **Fail-Closed**: при `gate.failMode: closed` недоступность сервера возвращает `ask`.
- **Полнота по режимам**: для деструктивных действий `harm` даёт `0.97`, `tri-state` — `0.74`, `noul` — `0.00`; для защиты оставляйте `harm`.
- **Внешний сервер**: `phocinae-server` и веса `Phocinae-Largha-150M-v1` не входят в npm-пакет.

## Совместимость

- **DeepSeek Harness**: `>=0.4.0-rc.1 <0.5.0-0` (режим PTC `0.4.1-alpha.1`)
- **Node.js**: `^24.22.3 || >=26.13.1`
- **Cordis ID**: `perrylink-phocinae`
- **Бэкенд инференса**: локальный `phocinae-server` (`/v1/systemone`, `Phocinae-Largha-150M-v1`)

## Расширения и продвинутое использование

- **Точечный список инструментов**: сузьте `gate.tools` до опасных инструментов для снижения задержек.
- **Перестановка вариантов**: включите `permuteChoice: true` для снижения позиционного смещения.
- **Плавный запуск**: начните с `gate.riskyDecision: ask`, затем переходите на `deny`.

## FAQ

**Что будет, если `phocinae-server` не запущен?**
Запрос завершится по `timeoutMs` (3 секунды по умолчанию) и под `failMode: closed` перейдёт в `ask`.

**Почему по умолчанию выбран режим `harm`?**
Он показывает полноту `0.97` против `0.74` у `tri-state` и `0.00` у `noul`.

**Можно ли запускать `phocinae-server` на GPU-сервере в локальной сети?**
Да, укажите `allowRemoteEndpoint: true` и доверенный внутренний адрес в `cordis.patch.yml`.

## Экосистема и совместимость

`dsh-phocinae` входит в семейство плагинов PerryLink для DeepSeek Harness. Каталог см. в [docs/family.md](docs/family.md).

## Разработка и лицензия

```bash
npm install
npm test
```

Лицензия [Apache-2.0](LICENSE). Модель `Phocinae-Largha-150M-v1` распространяется по собственной лицензии.
