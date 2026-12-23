# Finance Dashboard

🇬🇧 [English](README.md) | **Русский**

Финансовый кабинет уровня корпоративного продукта, собранный на **Angular 22**: монорепо на Nx с
Angular-оболочкой и двумя независимо публикуемыми микрофронтендами на **Native Federation**,
zoneless-интерфейс только на сигналах (без NgRx-обсерваблов и Zone.js), собственная библиотека
графиков на D3 и API на NestJS + Prisma, из OpenAPI-спецификации которого генерируется
типизированный клиент. Деньги от базы до пропсов живут целыми копейками. Авторизация: токен доступа
плюс вращаемые refresh-токены, роль разграничивает право записи.

[![CI](https://github.com/ramach05/finance-dashboard/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ramach05/finance-dashboard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Демо](https://img.shields.io/badge/%D0%B4%D0%B5%D0%BC%D0%BE-%D0%BE%D1%82%D0%BA%D1%80%D1%8B%D1%82%D1%8C-brightgreen)](https://ramach05.github.io/finance-dashboard/)

**Живое демо:** [ramach05.github.io/finance-dashboard](https://ramach05.github.io/finance-dashboard/)
Shell и два микрофронтенда собраны статикой, API отвечает браузерный бэкенд. Вход любой почтой с паролем `DemoPass123!`, например `finance@finance.local`. Данные фикстур живут в памяти вкладки.
[![Node](https://img.shields.io/badge/node-%E2%89%A5%2022-3c873a)](.nvmrc)
[![pnpm](https://img.shields.io/badge/pnpm-10.15-orange)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)](tsconfig.base.json)
[![Tests](https://img.shields.io/badge/tests-100%20Vitest%20%2B%208%20Playwright-brightgreen)](#тестирование)
[![Angular](https://img.shields.io/badge/Angular-22%20zoneless%20%2B%20signals-DD0031)](apps/shell)
[![Nx](https://img.shields.io/badge/Nx-24-143055)](nx.json)

**Содержание**: [Экраны](#экраны) · [Зачем этот проект](#зачем-этот-проект) · [Ключевые решения](#ключевые-решения) · [Возможности](#возможности) ·
[Архитектура](#архитектура) · [Модульная федерация в рантайме](#модульная-федерация-в-рантайме) ·
[Стек и почему](#стек-и-почему) · [Авторизация и безопасность](#авторизация-и-безопасность) ·
[Модель данных](#модель-данных) · [Тестирование](#тестирование) · [CI](#ci) ·
[Быстрый старт](#быстрый-старт) · [Разработка](#разработка) ·
[Компромиссы](#компромиссы-и-почему-не-другое) · [Планы](#планы) · [Автор](#автор)

## Экраны

| Обзор | Обзор, тёмная тема |
| --- | --- |
| ![Обзор: карточки баланса, столбцы доходов и расходов, график стоимости активов](docs/screenshots/dashboard.png) | ![Тот же обзор в тёмной теме](docs/screenshots/dashboard-dark.png) |
| **Аналитика движения средств (удалённое приложение)** | **Категории (удалённое приложение)** |
| ![Графики движения средств и активов из удалённого приложения аналитики](docs/screenshots/analytics-cashflow.png) | ![Круговая диаграмма категорий и список долей](docs/screenshots/analytics-categories.png) |
| **Операции (удалённое приложение)** | **Диалог перевода** |
| ![Таблица операций с серверной пагинацией и фильтрами](docs/screenshots/transactions.png) | ![Форма перевода удалённого приложения счетов](docs/screenshots/transfer-dialog.png) |

Все картинки сняты с продактив-сборки: `pnpm run docs:screenshots` водит тот же браузер Playwright по
раздаваемым бандлам ([scripts/capture-screenshots.mjs](scripts/capture-screenshots.mjs)), поэтому
скриншот не может разойтись с приложением незаметно.

## Зачем этот проект

Первый мой проект уровня продакшн на **Angular**, написанный после лет React и рабочих
микрофронтендов на Module Federation. Стек собран осознанно под фреймворк: standalone-компоненты,
сигналы с SignalStore, zoneless change detection, типизированные reactive-формы, а не перенос
React-привычек на Angular. Бэкенд на NestJS + Prisma держит планку fullstack: ротация
refresh-токенов, роли, типизированный по OpenAPI клиент, 100 юнит- и 8 e2e-тестов, зелёный прогон
которых обязателен для каждого изменения в main.

## Ключевые решения

- **Три независимо публикуемых Angular-приложения.** `shell` отвечает за роутер, разметку,
  авторизацию и обзор; `analytics` и `accounts` отдают наружу только экспорт `routes`. Оболочка
  подгружает их лениво через `loadChildren` и `loadRemoteModule`: удалённое приложение
  приезжает только при открытии его маршрута, а по отдельности запускается на собственном порту.
- **Zoneless на сигналах.** Полифилла `zone.js` нет, обсерваблов NgRx тоже: состояние живёт в
  SignalStore из `@ngrx/signals`, вход данных идёт через `input()`, шаблоны используют `@if` и
  `@for`, каждый компонент standalone и `OnPush`. Графики перерисовываются по чтению сигналов, а не
  по такту change detection.
- **Графики без библиотек графиков.** `libs/charts` рисует SVG через `d3-selection`, а математика
  вынесена в чистые функции (`linearScale`, `niceTicks`, `bandPositions`, `pieLayout`) и покрыта
  тестами отдельно от Angular. Виджета три, все типизированы: `fd-line-chart`, `fd-bar-chart`,
  `fd-pie-chart`. Значения рядов хранятся в минимальных единицах (копейках), перевод в рубли делает
  только форматтер оси.
- **Один контракт от Postgres до строки таблицы.** Prisma-схема → DTO NestJS с `class-validator` →
  Swagger → `libs/api-client/src/openapi.json` → сгенерированный `schema.d.ts` (в репозитории). CI
  перегенерирует файлы и падает на любом расхождении.
- **Границы библиотек проверяет линтер, а не раздел «договорённости» в README.** `@nx/enforce-module-boundaries` с
  тегами (`type:domain`, `type:util`, `type:api`, `type:ui`, `type:charts`, `type:app`,
  `type:server` и `scope:*`) делает импорты `ui → api-client` или `analytics → shell` ошибкой
  линтера.
- **Деньги никогда не бывают float.** Суммы хранятся в копейках (`amountMinor`, `balanceMinor`),
  форматирование идёт через `Intl.NumberFormat('ru-RU')` в `libs/utils`, разбор вводов — через
  `parseAmountToMinor`, поэтому у `12.34`, `12,34` и `12.345` один предсказуемый результат.

## Возможности

- **Авторизация**: вход по email и паролю, короткоживущий токен доступа (15 минут) и refresh-токен
  (14 дней) с ротацией и отзывом на сервере; два демо-пользователя с разными ролями.
- **Обзор**: общий баланс, доход/расход/итог месяца, столбцы доходов и расходов за 12 месяцев,
  area-график стоимости активов, доли расходов по категориям, последние операции.
- **Удаленное приложение аналитики** (`/analytics/cashflow`, `/analytics/categories`): выбор окна
  3/6/12 месяцев, графики движения средств и активов, круговая диаграмма категорий с окном
  30/90/365 дней.
- **Удаленное приложение счетов** (`/accounts/accounts`, `/accounts/transactions`): карточки счетов
  с балансами, таблица операций с серверной пагинацией и сортировкой, фильтры по типу, счету и
  категории со сбросом, диалоги добавления операции и перевода на типизированных reactive-формах.
- **Цели накоплений** с прогресс-барами.
- **Светлая и тёмная тема** (пресет Aura PrimeNG и `darkModeSelector: '.dark'`), выбор сохраняется,
  по умолчанию берётся системное предпочтение; интерфейс на русском, цифры табличные.
- **Роли**: `FINANCE` создаёт операции и переводы, `VIEWER` работает только на чтение: кнопки записи
  не отрисовываются, а API отвечает 403.

## Архитектура

```
apps/shell      Angular standalone, zoneless, PrimeNG + Tailwind  (оболочка, порт 4200)
  ├─ вход, разметка, обзор, цели           принадлежат оболочке
  ├─ /analytics/**  ── loadRemoteModule ──┐   маршруты удалённого приложения, лениво
  └─ /accounts/**   ── loadRemoteModule ──┐│
apps/analytics  удалённое (порт 4201) ◄───┘│   отдаёт ./ROUTES
apps/accounts   удалённое (порт 4202) ◄────┘   отдаёт ./ROUTES
libs/           domain-models · utils · ui · charts · api-client
apps/api        NestJS 12 + Prisma 6 + PostgreSQL 16, Swagger на /api/docs
```

Направление зависимостей односторонее и контролируется линтером: `apps → libs`, а внутри `libs`
только `ui/charts/api-client → utils → domain-models`. Библиотеки не импортируют приложения,
удалённые приложения не импортируют друг друга. Общего состояния нет: каждое приложение строит
свои хранилища и ходит в API через `libs/api-client`.

### Модульная федерация в рантайме

Native Federation работает в рантайме, а не на этапе сборки:

1. У каждого приложения есть `federation.config.mjs` со списком общих пакетов (`@angular/*`,
   `rxjs`, `primeng`, `@ngrx/signals`): синглтоны со `strictVersion` и `requiredVersion: 'auto'`,
   вычисленным из `package.json`. У `@angular/*` и `primeng` разделяются и вторичные точки входа
   (`includeSecondaries: { keepAll: true }`). PrimeNG хранит сгенерированную тему в состоянии
   модуля, поэтому удалённое приложение со своей копией `primeng/*` отдавало бы контролы без
   переменных `--p-*`, то есть без стилей.
2. `nx build <app>` сначала запускает `native-federation:build`, который выпускает
   `remoteEntry.json` и метаданные по файлам вместо единого контейнера webpack.
3. `main.ts` оболочки вызывает `initFederation('/assets/federation.manifest.json')` до запуска
   приложения. В манифесте `analytics → http://localhost:4201/remoteEntry.json` и
   `accounts → http://localhost:4202/remoteEntry.json`.
4. `es-module-shims` (указан в `polyfills`) даёт import maps там, где их поддержки нет нативно,
   поэтому удалённое приложение разрешается через import map уже в браузере.
5. Общий Angular строгий синглтон, поэтому удалённое приложение в оболочке получает её инжектор,
   change detection и тему. То же приложение на своём порту строит собственный корневой контекст:
   `remoteProviders()` из `libs/ui` даёт ему PrimeNG, HTTP-клиент и `MessageService`.

## Стек и почему

| Выбор | Почему |
| --- | --- |
| Nx 24 + pnpm | один граф задач для 10 проектов, кэш lint/typecheck/test/build, готовность к `--affected` |
| Angular 22, standalone, сигналы, zoneless | текущая мажорная версия, нет обвязки `NgModule`, точечная реактивность без Zone.js |
| SignalStore из `@ngrx/signals` | декларативные хранилища с `withComputed` и `withMethods`, без слоя эффектов и обсерваблов |
| Native Federation (`@angular-architects` 22) | в Nx 24 убрали генераторы `@nx/angular:host` и `:remote`; native-federation дружит с esbuild-сборщиком и не привязывает к бандлеру |
| PrimeNG 21 + Tailwind 4 | доступные компоненты с пресетом Aura и селектором тёмной темы; Tailwind даёт утилиты разметки, `@custom-variant dark` смотрит на тот же класс `.dark` |
| свои графики на D3 | библиотеки графиков забирают дизайн себе; около 350 строк типизированной математики и `d3-selection` дают полный контроль и чистые функции под тестами |
| NestJS 12 + Prisma 6 | модульный сервер с гвардами, пайпами и Swagger-декораторами; Prisma даёт типизированный слой данных и настоящие миграции |
| OpenAPI → `openapi-typescript` | сгенерированный `schema.d.ts` в репозитории есть compile-time контракт клиента |
| Vitest (плюс Playwright в CI) | один раннер для Node-библиотек, спецификаций Nest и Angular-спецификаций через `@analogjs/vitest-angular` |

## Авторизация и безопасность

- Пароли: `scrypt` из `node:crypto` с солью на пользователя, сравнение за постоянное время.
- Токен доступа: JWT HS256, 15 минут, передаётся заголовком `Authorization: Bearer`.
- Refresh-токен: 40 случайных байт в виде строки; в базе лежит только его SHA-256. Refresh меняет
  токен и отзывает показанный; повторное использование отозванного даёт 401, и клиент очищает
  сессию. `POST /auth/logout` отзывает токен на сервере.
- Клиент (`ApiClient`) выполняет параллельные обновления токена одним запросом и повторяет
  исходный запрос один раз с новым токеном: пачка параллельных 401 даёт ровно один refresh.
- Роли: `JwtAuthGuard` проверяет токен, `RolesGuard` и `@Roles('FINANCE')` закрывают все записи;
  чтение доступно обеим ролям.
- Валидация входа через глобальный `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`), в DTO
  стоят лимиты `class-validator`, Prisma параметризует запросы, CORS ограничен тремя адресами из
  `CORS_ORIGINS`.
- Демо-пароли открыто лежат в сиде и в подсказке на форме входа: данные полностью синтетические,
  защищать этим паролям нечего.

## Модель данных

`User (роль VIEWER | FINANCE)` → `Account (CURRENT | SAVINGS | CREDIT | INVESTMENT, balanceMinor)`
→ `Transaction (DEBIT | CREDIT | TRANSFER, amountMinor, account, counterAccount?, category?)`,
плюс `Category (INCOME | EXPENSE | TRANSFER)` и `SavingsGoal`. Перевод это одна строка с
`counterAccountId`, оба счёта меняются в одной транзакции Prisma. Аналитика движения средств
переводы исключает, а стоимость активов считает их суммой с нулевым итогом, поэтому перекладывание
денег не рождает доход. Эндпоинты аналитики (`/analytics/overview`, `/cash-flow`, `/categories`,
`/net-worth`) группируют SQL по последним N месяцам. Сид детерминированным генератором создаёт
около 900 операций за 12 месяцев для двух пользователей, так что графики и тесты воспроизводимы.

## Тестирование

100 тестов Vitest в 9 проектах, все запускаются офлайн с подменённым слоем данных:

| Проект | Тестов | Что покрыто |
| --- | --- | --- |
| `api` | 43 | хеширование пароля, гвард JWT, гвард ролей, маппинг DTO, правила операций и переводов, чистые хелперы аналитики |
| `charts` | 17 | математика шкал (ticks, domains, paths, bands, pie layout) и вывод D3 в DOM у трёх виджетов |
| `api-client` | 9 | bearer-заголовок, разбор ошибок, единственный refresh на пачку 401 и повтор запроса, очистка сессии, сборка query, `AuthStore` |
| `utils` | 9 | форматирование и разбор сумм, включая краевые случаи |
| `shell` | 7 | хранилища обзора и целей (успех и ошибка), редиректы `authGuard` и `anonGuard` |
| `domain-models` | 3 | правила знакового количества |
| `analytics` | 4 | загрузка аналитики, смена окна, период категорий, состояние ошибки |
| `accounts` | 5 | хранилище операций: init, сброс страницы при смене фильтра, разделение категорий, обновление после перевода, ошибки записи |
| `ui` | 3 | отрисовка `StatCardComponent`, переключение и сохранение темы |

`@fd/api-client/testing` даёт `createFakeApiClient`, поэтому спецификации подставляют в тот же токен
`ApiClient` объект с нужными методами вместо подмены `fetch`.

Восемь Playwright-тестов в двух файлах (`apps/e2e`) проверяют успешный вход и отказ, графики и разбивку по
категориям на обзоре, цели, загрузку обоих удалённых приложений внутрь оболочки, смену периода,
настоящий перевод через диалог и сброс фильтров. Они идут в CI на продактив-сборках, которые
раздаёт `scripts/e2e-server.mjs`, с живой заполненной PostgreSQL.

```bash
pnpm run test              # все юнит-тесты, без базы
pnpm exec nx run e2e:e2e   # нужно: pnpm run build, postgres + API + scripts/e2e-server.mjs
```

## CI

[`ci.yml`](.github/workflows/ci.yml) запускается на каждый push и pull request:

1. **quality** — `pnpm install --frozen-lockfile`, `prisma generate` и `prisma validate`, lint,
   typecheck, юнит-тесты, продактив-сборка всех 10 проектов, затем перегенерация OpenAPI-документа и
   клиента с падением на любом `git diff`.
2. **e2e** (после quality) — сервис PostgreSQL 16, `prisma migrate deploy` и сид, продактив-сборка,
   запуск API и трёх статических серверов через `scripts/start-services.mjs`, ожидание `/health` и
   `remoteEntry.json`, затем прогон Chromium Playwright с загрузкой HTML-отчёта артефактом.
3. Каждая команда идёт через `scripts/run-step.mjs`, который пишет собственный лог, а упавшая джоба
   открывает issue с этими логами. Вывод CI остаётся читаемым без доступа к логам Actions.

## Быстрый старт

Нужны Node ≥ 22, pnpm 10 и Docker для PostgreSQL.

```bash
pnpm install
cp .env.example .env
docker compose up -d postgres
pnpm run api:migrate && pnpm run api:seed
pnpm exec nx serve api        # API на :3000, Swagger на /api/docs
pnpm exec nx serve shell      # оболочка на :4200
pnpm exec nx serve analytics  # удалённое приложение аналитики на :4201
pnpm exec nx serve accounts   # удалённое приложение счетов на :4202
```

Откройте <http://localhost:4200> и войдите как `finance@finance.local` / `DemoPass123!`
(полный доступ) или `viewer@finance.local` / `DemoPass123!` (только чтение).

Один `.env` в корне репозитория читают Prisma CLI, API и экспорт OpenAPI. Каждый dev-сервер проксирует
`/api` на API на порту 3000 (`apps/*/proxy.conf.json`), поэтому браузер обращается только к
своему источнику, а базовый адрес `/api` у приложений одинаковый и в разработке, и в проде.
Хосты в скриптах и конфигах записаны как `127.0.0.1`: `localhost` может разрешиться сначала в IPv6,
и тогда под одним именем отвечает сервер, слушающий только IPv4, а настоящее API оказывается недоступно.
`API_PORT`, `SHELL_PORT`, `ANALYTICS_PORT` и `ACCOUNTS_PORT` переносят эти порты, если другой процесс
уже занял нужный; `scripts/start-services.mjs` передаёт их API, статическим серверам и своим
проверкам готовности.

## Разработка

```bash
pnpm run lint         # nx run-many -t lint (10 проектов, вместе с правилами границ)
pnpm run typecheck    # tsc --noEmit для каждого проекта
pnpm run test         # Vitest везде, база не нужна
pnpm run build        # продактив-сборки shell/analytics/accounts/api
pnpm run api:openapi  # перегенерировать libs/api-client/src/openapi.json из декораторов Nest
pnpm run api:client   # перегенерировать generated/schema.d.ts из этого документа
pnpm run api:validate # prisma validate
```

Проекты: `apps/shell`, `apps/analytics`, `apps/accounts`, `apps/api`, `apps/e2e`,
`libs/{domain-models,utils,ui,charts,api-client}`.

## Компромиссы и почему не другое

- **Native Federation вместо современного MFE-API Nx.** В Nx 24 убрали генераторы
  `@nx/angular:host` и `:remote`, а замена с другим федерационным пакетом нацелена на связки
  React/Angular и другой настройкой. Native Federation 22 соответствует Angular 22 и esbuild-сборке,
  его `init` выдал рабочие цели `build` и `serve`: выбран рабочий и документируемый вариант, а не
  перспективный.
- **Только CSR, без SSR.** Рантайм федерации, разрешающий удалённые приложения через import map в
  браузере, не складывается с Angular SSR и пререндерингом: серверному бандлу нужны были бы все
  удалённые приложения на этапе сборки, что убивает независимую публикацию. SSR остался в планах за
  флагом для одной оболочки.
- **Своя авторизация вместо Passport.** Два типа гранта и две роли не нуждаются в прослойке
  стратегий Passport; `@nestjs/jwt` и два маленьких гварда держат список зависимостей и способ
  отказа на виду.
- **PrimeNG зафиксирована на 21.1.** Версия 22 выходит под именем PrimeUI и требует ключ лицензии в
  рантайме; без него в публичном демо-проекте в углу висит красный бейдж «Invalid PrimeUI License».
  Рабочая область остаётся на последней 21.x и вместе с проверкой ключа теряет этот шум. Диапазон
  пиров 21.x рассчитан на Angular 21 и сводится к Angular 22 рабочей области через pnpm `overrides`.
- **Prisma зафиксирована на 6.19.** Prisma 7 отказывается ставиться на Node 22.10 (её preinstall
  требует 22.12+), поэтому рабочая область остаётся на ветке 6.x и классическом генераторе
  `PrismaClient` без driver adapter.
- **Без `@nestjs/config`.** Его диапазон пиров кончается на Nest 11, поэтому загрузка окружения это
  20 строк `dotenv` с проверяемыми доступами в `apps/api/src/config/env.ts`.
- **Fetch-клиент вместо `HttpClient`.** Типизированный клиент не привязан к фреймворку и его легко
  подменять в Node-спецификациях; нужные перехватчики (заголовок авторизации, refresh и повтор)
  занимают по несколько строк.
- **Нет SSR, обсерваблов NgRx и Storybook.** Каждый пункт защитим сам по себе; проект с
  неделей бюджета вместо ширины охвата отдаёт рантайм федерации, библиотеку графиков и типизированный
  контракт.

## Планы

- [ ] SSR для дерева маршрутов оболочки, удалённые приложения остаются на клиенте.
- [ ] CRUD бюджетов и категорий под ролью `FINANCE`.
- [ ] Компонентные тесты графиков в Playwright.
- [ ] OpenTelemetry-трейсирование в API и тест на бюджет медленных запросов.
- [ ] Вынос прогноза стоимости активов в web worker на большом сиде.
- [ ] Контейнеры для API и каждого фронтенда плюс профиль compose на четыре сервиса.

## Лицензия

MIT — см. [LICENSE](LICENSE).

## Автор

Роман Коваленко — [GitHub @ramach05](https://github.com/ramach05) ·
[Telegram @ramach05](https://t.me/ramach05)
