# razrazOS

Личный сайт Виталия — дизайнера сложных B2B / AI / MLOps систем.
Сайт реализован как виртуальный macOS-рабочий стол: каждый раздел — иконка на десктопе, открывается окнами с traffic lights, перетаскивается, сворачивается и развёрнывается. Ориентир по стилю — [posthog.com](https://posthog.com).

Полное описание задачи и архитектуры — в [PRD.md](./PRD.md).

## Стек

- **Next.js 15** (App Router, React 19) + **TypeScript**
- **Tailwind CSS v4** + CSS-переменные для дизайн-токенов + container queries
- **next-intl** — i18n (RU + EN, префиксы `/ru`, `/en`)
- **next-themes** — light / dark
- **framer-motion** — драг иконок и окон, genie-анимация
- **next-mdx-remote** + **gray-matter** — контент из MDX-файлов
- **iron-session** — auth админки
- **@octokit/rest** + **cheerio** — sync-скрипты
- Контент в файлах (без БД); `pnpm` как пакет-менеджер

## Запуск

```powershell
pnpm install
cp .env.example .env.local        # заполнить переменные
pnpm dev                           # http://localhost:3000
```

Дев-команды:

```powershell
pnpm typecheck                     # tsc --noEmit
pnpm lint                          # ESLint
pnpm build                         # production build
pnpm start                         # production server
```

## Sync-скрипты (Фаза 4)

```powershell
pnpm sync:telegram                 # парсит t.me/s/<channel>, пишет content/feed/tg-*.json
pnpm sync:pets                     # читает все публичные репо vrazraz, пишет content/pet/*.mdx
```

Оба скрипта читают `.env.local` через `--env-file`. Для `sync:pets` без `GITHUB_TOKEN` действует анонимный лимит 60 запросов/час — лучше завести PAT с правом `public_repo` и положить в `.env.local`. `sync:pets` уважает `overrideContent: true` во frontmatter — отредактированные через админку проекты не перезатираются.

В проде эти скрипты запускаются по cron / systemd timer:
- `sync:telegram` — каждые 5 минут
- `sync:pets` — раз в час

## Админка

`/[locale]` → иконка с замком открывает окно. Пароль из `ADMIN_PASSWORD`. Внутри — табы:
- **Блог** — полный CRUD на MDX-файлы в `content/blog/`
- **Портфолио** — полный CRUD на MDX-файлы в `content/portfolio/`
- **Pet** и **Лента** — заглушки (override и hide появятся следующим заходом)

Auth: iron-session + httpOnly cookie на 30 дней + in-memory rate-limit (5 попыток / 15 мин).
После логина окно автоматически растягивается до 80% × 80% канваса.

## Структура

```
src/
├── app/
│   ├── layout.tsx                 # passthrough — html/body в [locale]/layout
│   ├── globals.css                # дизайн-токены, light/dark
│   ├── sitemap.ts                 # /sitemap.xml
│   ├── robots.ts                  # /robots.txt
│   ├── admin-actions.ts           # 'use server' — auth + CRUD actions
│   ├── not-found.tsx
│   └── [locale]/
│       ├── layout.tsx             # NextIntlClientProvider, ThemeProvider
│       ├── page.tsx               # читает session, рендерит <Desktop />
│       └── opengraph-image.tsx    # динамический OG 1200×630
├── components/
│   ├── providers.tsx
│   └── desktop/
│       ├── desktop.tsx            # root: канвас, иконки, окна, виджет, menu bar
│       ├── desktop-store.ts       # session state + минимум в localStorage (trash, firstOpen)
│       ├── desktop-icon.tsx       # драгабельная иконка с motion-values
│       ├── window.tsx             # окно: traffic lights, drag, resize handles, genie
│       ├── menu-bar.tsx
│       ├── feed-widget.tsx        # widget справа, ~25% ширины
│       ├── icons-config.ts
│       ├── sections.tsx           # содержимое каждого окна
│       ├── types.ts
│       └── admin/
│           ├── admin-panel.tsx    # табы + logout
│           ├── login-form.tsx
│           ├── post-editor.tsx    # generic форма + MDX-textarea
│           ├── blog-tab.tsx
│           └── portfolio-tab.tsx
├── i18n/                          # next-intl: routing, request, config
├── lib/
│   ├── content.ts                 # серверный лоадер MDX-контента
│   ├── content-types.ts           # AboutMeta, BlogMeta, PortfolioMeta, PetMeta, FeedPost
│   ├── admin-content.ts           # CRUD-хелперы (writeMdx, deleteMdx, listCollection)
│   ├── session.ts                 # iron-session config
│   ├── site.ts                    # SITE_URL / SITE_NAME / SITE_LOCALES
│   └── fonts.ts                   # Caveat + Inter + JetBrains Mono
└── middleware.ts                  # i18n routing

content/                           # источник правды для всего рендера
├── about.{ru,en}.mdx
├── blog/<slug>.{ru,en}.mdx
├── portfolio/<slug>.{ru,en}.mdx
├── pet/<slug>.{ru,en}.mdx         # auto-synced + overrides
└── feed/seed-*.json | tg-*.json   # вручную и через sync:telegram

scripts/
├── sync-pets.ts                   # GitHub READMEs → content/pet/
└── sync-telegram.ts               # t.me/s/<channel> → content/feed/

messages/
├── ru.json
└── en.json
```

## Roadmap

- **Фаза 0 — дизайн.** ✅ Стилистика, шрифты, OS-метафора зафиксированы в PRD §4
- **Фаза 1 — каркас.** ✅ Next + Tailwind + i18n + theming + MDX + все секции
- **Фаза 2 — контент из файлов.** ✅ About / Blog / Portfolio / Pet рендерят MDX, sitemap+OG
- **Фаза 3 — админка.** ✅ Auth + CRUD блога и портфолио (Pet/Feed override — следующим заходом)
- **Фаза 4 — интеграции.** ✅ sync:telegram + sync:pets (аналитика nginx-логов — после деплоя)
- **Фаза 5 — деплой.** VPS + домен + cron timers + бэкапы

## Лицензия

Личный проект. Все права защищены.
