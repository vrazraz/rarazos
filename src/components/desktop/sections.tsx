"use client";

import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowUpRight, ExternalLink, Github, Link2, Lock, LockOpen, Mail, MapPin, Send, Sparkles } from "lucide-react";
import { lockNdaAction } from "@/app/nda-actions";
import { NdaModal } from "./nda-modal";
import { MDXRemote } from "next-mdx-remote";
import type { MDXComponents } from "mdx/types";
import type { IconId } from "./types";
import type {
  AboutContent,
  BlogPost,
  FeedPost,
  PetProject,
  PortfolioCase,
  SiteContent,
} from "@/lib/content-types";
import { AdminPanel } from "./admin/admin-panel";
import { LoginForm } from "./admin/login-form";

/* -------------------------------------------------------------------------- */
/*  Reusable bits                                                             */
/* -------------------------------------------------------------------------- */

function SectionHeader({
  title,
  subtitle,
  meta,
}: {
  title: string;
  subtitle?: string;
  meta?: React.ReactNode;
}) {
  return (
    <header className="mb-5 border-b border-[var(--color-rule)] pb-4">
      {subtitle ? (
        <p className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">
          {subtitle}
        </p>
      ) : null}
      <h1 className="mt-1 font-display text-3xl leading-tight @md:text-4xl @lg:text-5xl">
        {title}
      </h1>
      {meta ? <div className="mt-3">{meta}</div> : null}
    </header>
  );
}

function StubBody({ children }: { children: React.ReactNode }) {
  return <div className="space-y-4 text-[15px] leading-relaxed text-ink-soft">{children}</div>;
}

const MDX_COMPONENTS: MDXComponents = {
  h1: (props) => <h1 {...props} className="mt-6 font-display text-3xl leading-tight first:mt-0 @md:text-4xl" />,
  h2: (props) => <h2 {...props} className="mt-7 font-display text-2xl leading-tight @md:text-3xl" />,
  h3: (props) => <h3 {...props} className="mt-5 font-display text-xl leading-tight @md:text-2xl" />,
  p:  (props) => <p  {...props} className="mt-3 text-[15px] leading-[1.65] text-ink-soft" />,
  ul: (props) => <ul {...props} className="mt-3 list-disc space-y-1 pl-5 text-[15px] leading-[1.65] text-ink-soft" />,
  ol: (props) => <ol {...props} className="mt-3 list-decimal space-y-1 pl-5 text-[15px] leading-[1.65] text-ink-soft" />,
  li: (props) => <li {...props} className="marker:text-accent-warm" />,
  a:  (props) => <a  {...props} target={props.href?.startsWith("http") ? "_blank" : undefined} rel={props.href?.startsWith("http") ? "noreferrer noopener" : undefined} className="text-accent-cool underline-offset-2 hover:underline" />,
  blockquote: (props) => (
    <blockquote
      {...props}
      className="mt-4 border-l-2 border-[var(--color-accent-warm)] bg-[color-mix(in_oklab,var(--color-accent-warm)_8%,transparent)] px-4 py-2 text-[14px] italic text-ink-soft"
    />
  ),
  code: (props) => (
    <code {...props} className="rounded bg-[var(--color-paper-2)] px-1 py-0.5 font-mono text-[12px]" />
  ),
  strong: (props) => <strong {...props} className="font-semibold text-ink" />,
};

/** Wrapper for MDX prose — limits text width on wide windows for readability */
function Prose({ children }: { children: React.ReactNode }) {
  return <div className="max-w-[68ch]">{children}</div>;
}

/* -------------------------------------------------------------------------- */
/*  Type tints — colored chip per portfolio type                              */
/* -------------------------------------------------------------------------- */

const TYPE_TINT: Record<string, string> = {
  B2B: "bg-[color-mix(in_oklab,var(--color-accent-cool)_22%,transparent)] text-ink",
  B2E: "bg-[color-mix(in_oklab,#46a45a_22%,transparent)] text-ink",
  AI: "bg-[color-mix(in_oklab,var(--color-accent-warm)_22%,transparent)] text-ink",
  MLOps: "bg-[color-mix(in_oklab,var(--color-accent-yellow)_30%,transparent)] text-ink",
};

function TypeBadge({ type }: { type: string }) {
  const tint = TYPE_TINT[type] ?? "bg-[var(--color-paper-2)] text-ink";
  return (
    <span className={`inline-flex items-center rounded-md border border-[var(--color-window-border)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider ${tint}`}>
      {type}
    </span>
  );
}

function StackChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md bg-[var(--color-paper-2)] px-1.5 py-0.5 font-mono text-[10px] text-ink-soft">
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*  About                                                                     */
/* -------------------------------------------------------------------------- */

function AboutContentView({ data }: { data: AboutContent | null }) {
  const t = useTranslations("about");
  const tSite = useTranslations("site");

  if (!data) {
    return (
      <article>
        <SectionHeader title={t("title")} />
        <StubBody>
          <p>{t("stub")}</p>
        </StubBody>
      </article>
    );
  }

  return (
    <article>
      {/* Hero strip */}
      <div className="flex flex-col gap-5 rounded-[var(--radius-window)] border border-[var(--color-window-border)] bg-[var(--color-paper-2)] p-5 @md:flex-row @md:items-center @md:gap-6 @md:p-6">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-ink shadow-sticker @md:h-28 @md:w-28">
          <Image
            src="https://github.com/vrazraz.png"
            alt={tSite("ownerName")}
            fill
            sizes="(min-width: 28rem) 112px, 80px"
            className="object-cover"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">
            {data.meta.role ?? tSite("tagline")}
          </p>
          <h1 className="mt-1 font-display text-3xl leading-tight @md:text-4xl @lg:text-5xl">
            {data.meta.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
            {data.meta.location ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={12} /> {data.meta.location}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={12} className="text-accent-warm" /> open to chat
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <Prose>
          <MDXRemote {...data.source} components={MDX_COMPONENTS} />
        </Prose>
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/*  Blog                                                                      */
/* -------------------------------------------------------------------------- */

function BlogContentView({ posts }: { posts: BlogPost[] }) {
  const t = useTranslations("blog");
  const [activeSlug, setActiveSlug] = useState<string | null>(null);

  if (posts.length === 0) {
    return (
      <article>
        <SectionHeader title={t("title")} subtitle={t("subtitle")} />
        <StubBody>
          <p>{t("stub")}</p>
        </StubBody>
      </article>
    );
  }

  if (activeSlug) {
    const post = posts.find((p) => p.meta.slug === activeSlug);
    if (post) {
      return (
        <article>
          <BackButton onClick={() => setActiveSlug(null)} label={t("title")} />
          <SectionHeader
            title={post.meta.title}
            subtitle={formatDate(post.meta.publishedAt)}
            meta={
              <p className="text-base text-ink-soft @md:text-lg">{post.meta.lead}</p>
            }
          />
          <Prose>
            <MDXRemote {...post.source} components={MDX_COMPONENTS} />
          </Prose>
        </article>
      );
    }
  }

  return (
    <article>
      <SectionHeader title={t("title")} subtitle={t("subtitle")} />
      <ul className="space-y-3">
        {posts.map((p) => (
          <li key={p.meta.slug}>
            <button
              type="button"
              onClick={() => setActiveSlug(p.meta.slug)}
              className="group flex w-full flex-col gap-3 rounded-[var(--radius-window)] border border-[var(--color-window-border)] bg-[var(--color-paper-2)] p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--color-accent-warm)] @md:flex-row @md:items-baseline @md:gap-6"
            >
              <p className="shrink-0 font-mono text-[11px] uppercase tracking-wider text-ink-soft @md:w-28">
                {formatDate(p.meta.publishedAt)}
              </p>
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl leading-tight @md:text-3xl">
                  {p.meta.title}
                </p>
                <p className="mt-1 text-sm leading-snug text-ink-soft">
                  {p.meta.lead}
                </p>
              </div>
              <ArrowUpRight
                size={16}
                className="hidden shrink-0 text-ink-soft transition group-hover:text-accent-warm @md:block"
              />
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/*  Portfolio                                                                 */
/* -------------------------------------------------------------------------- */

function PortfolioContentView({
  cases,
  ndaUnlocked,
}: {
  cases: PortfolioCase[];
  ndaUnlocked: boolean;
}) {
  const t = useTranslations("portfolio");
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | "all">("all");
  const [ndaPromptFor, setNdaPromptFor] = useState<PortfolioCase | null>(null);
  const [lockPending, startLockTransition] = useTransition();

  const tryOpenCase = (c: PortfolioCase) => {
    if (c.meta.nda && !ndaUnlocked) {
      setNdaPromptFor(c);
      return;
    }
    setActiveSlug(c.meta.slug);
  };

  const lockNda = () =>
    startLockTransition(async () => {
      await lockNdaAction();
    });

  if (cases.length === 0) {
    return (
      <article>
        <SectionHeader title={t("title")} subtitle={t("subtitle")} />
        <StubBody>
          <p>{t("stub")}</p>
        </StubBody>
      </article>
    );
  }

  if (activeSlug) {
    const c = cases.find((x) => x.meta.slug === activeSlug);
    if (c) {
      // Defensive: if cookie was cleared while a detail view was open, kick back.
      if (c.meta.nda && !ndaUnlocked) {
        setActiveSlug(null);
        return null;
      }
      return (
        <article>
          <BackButton onClick={() => setActiveSlug(null)} label={t("title")} />
          <SectionHeader
            title={c.meta.title}
            subtitle={`${c.meta.year} · ${c.meta.role}`}
            meta={
              <div className="flex flex-wrap items-center gap-2">
                <TypeBadge type={c.meta.type} />
                {c.meta.stack.slice(0, 5).map((s) => (
                  <StackChip key={s}>{s}</StackChip>
                ))}
                {c.meta.nda ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--color-window-border)] bg-[color-mix(in_oklab,var(--color-accent-warm)_18%,transparent)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider">
                    <LockOpen size={10} />
                    NDA · разблокировано
                  </span>
                ) : null}
              </div>
            }
          />
          <PortfolioMeta c={c} />
          <Prose>
            <MDXRemote {...c.source} components={MDX_COMPONENTS} />
          </Prose>
        </article>
      );
    }
  }

  const types = Array.from(new Set(cases.map((c) => c.meta.type)));
  const filtered = filter === "all" ? cases : cases.filter((c) => c.meta.type === filter);
  const ndaCount = cases.filter((c) => c.meta.nda).length;

  return (
    <>
      <article>
        <SectionHeader title={t("title")} subtitle={t("subtitle")} />

        {/* Filter chips */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
            all · {cases.length}
          </FilterChip>
          {types.map((tp) => (
            <FilterChip key={tp} active={filter === tp} onClick={() => setFilter(tp)}>
              {tp} · {cases.filter((c) => c.meta.type === tp).length}
            </FilterChip>
          ))}
          {ndaCount > 0 && ndaUnlocked ? (
            <button
              type="button"
              onClick={lockNda}
              disabled={lockPending}
              className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-ink-soft transition hover:text-ink disabled:opacity-50"
            >
              <Lock size={11} />
              заблокировать NDA
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-3">
          {filtered.map((c) => {
            const locked = c.meta.nda && !ndaUnlocked;
            return (
              <button
                key={c.meta.slug}
                type="button"
                onClick={() => tryOpenCase(c)}
                aria-label={locked ? "Под NDA — введите код доступа" : c.meta.title}
                className={`group relative flex flex-col gap-2 overflow-hidden rounded-[var(--radius-window)] border border-[var(--color-window-border)] bg-[var(--color-paper-2)] p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--color-accent-warm)]`}
              >
                <div
                  className={`flex flex-col gap-2 ${locked ? "blur-md select-none pointer-events-none" : ""}`}
                  aria-hidden={locked}
                >
                  <div className="flex items-center justify-between gap-2">
                    <TypeBadge type={c.meta.type} />
                    <span className="font-mono text-[11px] tabular-nums text-ink-soft">
                      {c.meta.year}
                    </span>
                  </div>
                  <p className="font-display text-xl leading-tight @lg:text-2xl">
                    {c.meta.title}
                  </p>
                  {c.meta.lead ? (
                    <p className="text-sm leading-snug text-ink-soft">{c.meta.lead}</p>
                  ) : null}
                  <div className="mt-auto flex flex-wrap gap-1 pt-2">
                    {c.meta.stack.slice(0, 3).map((s) => (
                      <StackChip key={s}>{s}</StackChip>
                    ))}
                  </div>
                </div>

                {locked ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[color-mix(in_oklab,var(--color-paper)_55%,transparent)] backdrop-blur-[2px]">
                    <span className="grid h-10 w-10 place-items-center rounded-full border border-[var(--color-ink)] bg-[var(--color-paper-2)] shadow-sticker">
                      <Lock size={16} />
                    </span>
                    <span className="rounded-md border border-[var(--color-ink)] bg-[var(--color-accent-warm)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink shadow-sticker">
                      Под NDA
                    </span>
                    <span className="font-mono text-[10px] text-ink-soft">
                      клик — ввести код
                    </span>
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      </article>

      <NdaModal
        open={ndaPromptFor !== null}
        caseTitle={ndaPromptFor?.meta.title}
        onClose={() => {
          setNdaPromptFor(null);
          // After successful unlock, the page revalidates and ndaUnlocked
          // flips to true on next render — the user can click the card again.
        }}
      />
    </>
  );
}

function PortfolioMeta({ c }: { c: PortfolioCase }) {
  return (
    <dl className="mb-6 grid grid-cols-1 gap-x-4 gap-y-2 rounded-[var(--radius-window)] border border-[var(--color-window-border)] bg-[var(--color-paper-2)] p-4 text-sm @md:grid-cols-3">
      <div>
        <dt className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">Период</dt>
        <dd className="mt-0.5">{c.meta.period}</dd>
      </div>
      {c.meta.team ? (
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">Команда</dt>
          <dd className="mt-0.5">{c.meta.team}</dd>
        </div>
      ) : null}
      <div className="@md:col-span-1">
        <dt className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">Стек</dt>
        <dd className="mt-0.5">{c.meta.stack.join(" · ")}</dd>
      </div>
    </dl>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition ${
        active
          ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-paper)]"
          : "border-[var(--color-window-border)] bg-[var(--color-paper-2)] text-ink-soft hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Pet                                                                       */
/* -------------------------------------------------------------------------- */

function PetContentView({ projects }: { projects: PetProject[] }) {
  const t = useTranslations("pet");
  const [activeSlug, setActiveSlug] = useState<string | null>(null);

  if (projects.length === 0) {
    return (
      <article>
        <SectionHeader title={t("title")} subtitle={t("subtitle")} />
        <StubBody>
          <p>{t("stub")}</p>
        </StubBody>
      </article>
    );
  }

  if (activeSlug) {
    const p = projects.find((x) => x.meta.slug === activeSlug);
    if (p) {
      return (
        <article>
          <BackButton onClick={() => setActiveSlug(null)} label={t("title")} />
          <SectionHeader
            title={p.meta.title}
            subtitle={p.meta.stack.join(" · ")}
            meta={
              p.meta.lead ? (
                <p className="text-base text-ink-soft @md:text-lg">{p.meta.lead}</p>
              ) : undefined
            }
          />
          <PetMeta p={p} />
          <Prose>
            <MDXRemote {...p.source} components={MDX_COMPONENTS} />
          </Prose>
        </article>
      );
    }
  }

  return (
    <article>
      <SectionHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-3">
        {projects.map((p) => (
          <button
            key={p.meta.slug}
            type="button"
            onClick={() => setActiveSlug(p.meta.slug)}
            className="group flex flex-col gap-2 rounded-[var(--radius-window)] border border-[var(--color-window-border)] bg-[var(--color-paper-2)] p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--color-accent-warm)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">
                pet · {p.meta.featured ? "featured" : "exp"}
              </span>
              <Github size={12} className="text-ink-soft" />
            </div>
            <p className="font-display text-xl leading-tight @lg:text-2xl">
              {p.meta.title}
            </p>
            {p.meta.lead ? (
              <p className="text-sm leading-snug text-ink-soft">{p.meta.lead}</p>
            ) : null}
            <div className="mt-auto flex flex-wrap gap-1 pt-2">
              {p.meta.stack.slice(0, 3).map((s) => (
                <StackChip key={s}>{s}</StackChip>
              ))}
            </div>
          </button>
        ))}
      </div>
    </article>
  );
}

function PetMeta({ p }: { p: PetProject }) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      {p.meta.repo ? (
        <a
          href={`https://github.com/${p.meta.repo}`}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2.5 py-1 font-mono text-xs text-ink-soft transition hover:text-ink"
        >
          <Github size={12} />
          {p.meta.repo}
        </a>
      ) : null}
      {p.meta.demoUrl ? (
        <a
          href={p.meta.demoUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2.5 py-1 font-mono text-xs text-ink-soft transition hover:text-ink"
        >
          <ExternalLink size={12} />
          demo
        </a>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Stubs (Phase 3 / Phase 4)                                                 */
/* -------------------------------------------------------------------------- */

function FeedContentView({
  posts,
  scrollRequest,
}: {
  posts: FeedPost[];
  scrollRequest: { postId: number; nonce: number } | null;
}) {
  const t = useTranslations("feed");

  // Scroll to the post when the widget asks for it. The `nonce` makes the
  // effect re-run even when the same post is requested twice.
  useEffect(() => {
    if (!scrollRequest) return;
    // Wait one frame so the just-mounted <li> elements are in the DOM.
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById(`feed-post-${scrollRequest.postId}`);
      if (!el) return;
      el.scrollIntoView({ block: "start", behavior: "smooth" });
      el.classList.add("ring-2", "ring-[var(--color-accent-warm)]");
      window.setTimeout(
        () => el.classList.remove("ring-2", "ring-[var(--color-accent-warm)]"),
        1400,
      );
    });
    return () => cancelAnimationFrame(raf);
  }, [scrollRequest]);

  if (posts.length === 0) {
    return (
      <article>
        <SectionHeader title={t("title")} subtitle={t("subtitle")} />
        <StubBody>
          <p>{t("stub")}</p>
        </StubBody>
      </article>
    );
  }

  return (
    <article>
      <SectionHeader title={t("title")} subtitle={t("subtitle")} />
      <ul className="space-y-3">
        {posts.map((p) => (
          <li
            key={p.id}
            id={`feed-post-${p.id}`}
            className="scroll-mt-2 rounded-[var(--radius-window)] border border-[var(--color-window-border)] bg-[var(--color-paper-2)] p-4 transition @md:p-5"
          >
            <header className="mb-2 flex items-center justify-between gap-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-ink-soft">
                {formatDateTime(p.date)}
              </p>
              <a
                href={`https://t.me/prouxui/${p.id}`}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-soft transition hover:text-ink"
              >
                <Send size={11} />
                в Telegram
              </a>
            </header>
            {p.text ? (
              <p className="whitespace-pre-line text-[15px] leading-[1.55] text-ink">
                {p.text}
              </p>
            ) : null}
            <FeedMediaBlock post={p} />
            {!p.text &&
            !(p.media?.some((m) => m.type === "photo" || m.type === "video") ?? false) ? (
              <p className="text-sm italic text-ink-soft">[пост без текста и медиа]</p>
            ) : null}
            {typeof p.views === "number" ? (
              <p className="mt-2 font-mono text-[10px] text-ink-soft">
                👁 {p.views.toLocaleString()}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </article>
  );
}

function FeedMediaBlock({ post }: { post: FeedPost }) {
  const visuals = (post.media ?? []).filter(
    (m): m is { type: "photo" | "video"; url: string } =>
      Boolean(m.url) && (m.type === "photo" || m.type === "video"),
  );
  const links = (post.media ?? []).filter(
    (m): m is { type: "link"; url: string } => m.type === "link" && Boolean(m.url),
  );

  return (
    <>
      {visuals.length > 0 ? (
        <div
          className={`mt-3 grid gap-1.5 ${
            visuals.length === 1
              ? "grid-cols-1"
              : visuals.length === 2
                ? "grid-cols-2"
                : "grid-cols-2 @md:grid-cols-3"
          }`}
        >
          {visuals.slice(0, 6).map((m, i) => {
            const isLast = i === 5 && visuals.length > 6;
            return (
              <a
                key={`${m.url}-${i}`}
                href={`https://t.me/prouxui/${post.id}`}
                target="_blank"
                rel="noreferrer noopener"
                className={`group/img relative block overflow-hidden rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] ${
                  visuals.length === 1 ? "aspect-[16/10]" : "aspect-square"
                }`}
              >
                <Image
                  src={m.url}
                  alt=""
                  fill
                  sizes={
                    visuals.length === 1
                      ? "(min-width: 768px) 600px, 100vw"
                      : visuals.length === 2
                        ? "(min-width: 768px) 300px, 50vw"
                        : "(min-width: 768px) 220px, 50vw"
                  }
                  className="object-cover transition group-hover/img:scale-[1.02]"
                  unoptimized
                />
                {m.type === "video" ? (
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-black/55 text-white shadow-md">
                      <Play size={18} fill="currentColor" />
                    </span>
                  </span>
                ) : null}
                {isLast ? (
                  <span className="absolute inset-0 grid place-items-center bg-black/55 font-display text-2xl text-white">
                    +{visuals.length - 5}
                  </span>
                ) : null}
              </a>
            );
          })}
        </div>
      ) : null}

      {links.length > 0 ? (
        <ul className="mt-3 space-y-1">
          {links.map((m, i) => (
            <li key={`${m.url}-${i}`}>
              <a
                href={m.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2.5 py-1 font-mono text-[11px] text-ink-soft transition hover:text-ink"
              >
                <Link2 size={11} className="shrink-0" />
                <span className="truncate">{m.url.replace(/^https?:\/\//, "")}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function AdminContentView({
  authed,
  onPanelMounted,
}: {
  authed: boolean;
  onPanelMounted: () => void;
}) {
  return authed ? <AdminPanel onMounted={onPanelMounted} /> : <LoginForm />;
}

function CvContentView() {
  const t = useTranslations("desktop.cv");
  return (
    <article>
      <SectionHeader title={t("title")} subtitle="application/pdf" />
      <StubBody>
        <p>{t("stub")}</p>
      </StubBody>
    </article>
  );
}

function ContactsContentView() {
  const t = useTranslations("desktop.contacts");
  return (
    <article>
      <SectionHeader title={t("title")} subtitle="text/plain" />
      <ul className="space-y-2">
        {[
          { icon: Send, label: "t.me/nafanyah", href: "https://t.me/nafanyah" },
          { icon: Github, label: "github.com/vrazraz", href: "https://github.com/vrazraz" },
          { icon: Mail, label: "razrazmv@gmail.com", href: "mailto:razrazmv@gmail.com" },
        ].map(({ icon: Icon, label, href }) => (
          <li key={href}>
            <a
              href={href}
              target={href.startsWith("http") ? "_blank" : undefined}
              rel={href.startsWith("http") ? "noreferrer noopener" : undefined}
              className="flex items-center gap-3 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-3 py-2 font-mono text-sm transition hover:border-[var(--color-accent-warm)]"
            >
              <Icon size={14} className="text-ink-soft" />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}

function LinksContentView() {
  const t = useTranslations("desktop.links");
  const links = [
    { label: "t.me/prouxui", note: "Telegram-канал", href: "https://t.me/prouxui" },
    { label: "github.com/vrazraz", note: "репозитории", href: "https://github.com/vrazraz?tab=repositories" },
    { label: "posthog.com", note: "ориентир по стилю", href: "https://posthog.com" },
  ];
  return (
    <article>
      <SectionHeader title={t("title")} subtitle="text/uri-list" />
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <a
              href={l.href}
              target="_blank"
              rel="noreferrer noopener"
              className="flex items-center justify-between gap-3 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-3 py-2 transition hover:border-[var(--color-accent-warm)]"
            >
              <div className="min-w-0">
                <p className="font-mono text-sm">{l.label}</p>
                <p className="text-[11px] text-ink-soft">{l.note}</p>
              </div>
              <ArrowUpRight size={14} className="shrink-0 text-ink-soft" />
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
}

function TrashContentView({
  trashed,
  onRestore,
}: {
  trashed: IconId[];
  onRestore: (id: IconId) => void;
}) {
  const t = useTranslations("desktop.trash");
  const tIcons = useTranslations("desktop.icons");

  if (trashed.length === 0) {
    return (
      <article>
        <SectionHeader title={t("title")} subtitle="—" />
        <StubBody>
          <p>{t("empty")}</p>
          <p className="text-xs">
            Подсказка: чтобы убрать иконку, перетащите её на Корзину.
          </p>
        </StubBody>
      </article>
    );
  }

  return (
    <article>
      <SectionHeader title={t("title")} subtitle={`${trashed.length} в корзине`} />
      <ul className="divide-y divide-[var(--color-rule)]">
        {trashed.map((id) => (
          <li key={id} className="flex items-center justify-between gap-3 py-3">
            <span className="font-display text-lg leading-tight">{tIcons(id)}</span>
            <button
              type="button"
              onClick={() => onRestore(id)}
              className="rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-soft transition hover:text-ink"
            >
              вернуть
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-3 inline-flex items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-ink-soft transition hover:text-ink"
    >
      <ArrowLeft size={12} />
      {label}
    </button>
  );
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string) {
  try {
    const d = new Date(iso);
    return `${d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })} · ${d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
  } catch {
    return iso;
  }
}

/* -------------------------------------------------------------------------- */

export function renderSection(
  id: IconId,
  content: SiteContent,
  ctx: {
    adminAuthed: boolean;
    fitAdminToCanvas: () => void;
    feedScrollRequest: { postId: number; nonce: number } | null;
    ndaUnlocked: boolean;
    trashed: IconId[];
    onRestoreIcon: (id: IconId) => void;
  },
) {
  switch (id) {
    case "about":     return <AboutContentView data={content.about} />;
    case "feed":      return (
      <FeedContentView posts={content.feed} scrollRequest={ctx.feedScrollRequest} />
    );
    case "portfolio": return (
      <PortfolioContentView cases={content.portfolio} ndaUnlocked={ctx.ndaUnlocked} />
    );
    case "pet":       return <PetContentView projects={content.pet} />;
    case "blog":      return <BlogContentView posts={content.blog} />;
    case "admin":     return (
      <AdminContentView
        authed={ctx.adminAuthed}
        onPanelMounted={ctx.fitAdminToCanvas}
      />
    );
    case "cv":        return <CvContentView />;
    case "contacts":  return <ContactsContentView />;
    case "links":     return <LinksContentView />;
    case "trash":     return (
      <TrashContentView trashed={ctx.trashed} onRestore={ctx.onRestoreIcon} />
    );
  }
}
