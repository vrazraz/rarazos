"use client";

import { AnimatePresence } from "framer-motion";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Folder, FileText, IdCard, Link2, Lock, Trash2 } from "lucide-react";
import { useDesktopState } from "./desktop-store";
import { ICONS, defaultIconPosition } from "./icons-config";
import { DesktopIcon } from "./desktop-icon";
import { Window } from "./window";
import { MenuBar } from "./menu-bar";
import { FeedWidget } from "./feed-widget";
import { renderSection } from "./sections";
import type { IconId, Position } from "./types";
import type { SiteContent } from "@/lib/content-types";

export function Desktop({
  content,
  adminAuthed,
  ndaUnlocked,
}: {
  content: SiteContent;
  adminAuthed: boolean;
  ndaUnlocked: boolean;
}) {
  const tIcons = useTranslations("desktop.icons");
  const desktop = useDesktopState();
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number } | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  /** When the feed widget is clicked, we ask the Feed window to scroll to a
   *  specific post. The `nonce` increments per click so re-clicks re-fire the
   *  scroll even when the postId is the same. */
  const [feedScrollRequest, setFeedScrollRequest] = useState<{
    postId: number;
    nonce: number;
  } | null>(null);

  // Measure canvas after mount and on resize
  useEffect(() => {
    const measure = () => {
      const el = canvasRef.current;
      if (!el) return;
      setCanvasSize({ width: el.clientWidth, height: el.clientHeight });
      setIsMobile(window.innerWidth < 768);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // First-visit: auto-open the About window once we know the canvas size.
  useEffect(() => {
    if (!desktop.hydrated || !canvasSize || desktop.firstOpenDone || isMobile) return;
    desktop.openWindow("about", canvasSize);
    desktop.markFirstOpenDone();
  }, [desktop, canvasSize, isMobile]);

  const visibleIcons = ICONS.filter((i) => !desktop.trashed.includes(i.id));

  // Pre-compute icon positions so windows can target them for the minimize animation.
  const iconCenter = (id: IconId): Position => {
    if (!canvasSize) return { x: 0, y: 0 };
    const def = ICONS.find((i) => i.id === id);
    if (!def) return { x: 0, y: 0 };
    const idx = visibleIcons.findIndex((i) => i.id === id);
    const stored = desktop.iconPositions[id];
    const pos = stored ?? defaultIconPosition(def, Math.max(0, idx), canvasSize);
    // Visual center of the icon glyph (40px below the top-left of the 80x96 button)
    return { x: pos.x + 40, y: pos.y + 24 };
  };

  const minimizedIds = new Set(
    desktop.windows.filter((w) => w.minimized).map((w) => w.id),
  );

  /** Resize the admin window to 80% of canvas, centered. Called by AdminPanel on mount. */
  const fitAdminToCanvas = useCallback(() => {
    if (!canvasSize) return;
    const width = Math.round(canvasSize.width * 0.8);
    const height = Math.round(canvasSize.height * 0.8);
    const position = {
      x: Math.round((canvasSize.width - width) / 2),
      y: Math.round((canvasSize.height - height) / 2),
    };
    desktop.fitWindow("admin", { width, height }, position);
    desktop.focusWindow("admin");
  }, [canvasSize, desktop]);

  const handleOpen = (id: IconId) => {
    if (!canvasSize) return;
    desktop.openWindow(id, canvasSize);
  };

  /** Drop on the trash icon → trash. Otherwise persist as a position move. */
  const handleIconDrop = (id: IconId, position: Position) => {
    if (id !== "trash" && canvasSize) {
      const trashDef = ICONS.find((i) => i.id === "trash");
      if (trashDef) {
        const trashPos = defaultIconPosition(trashDef, 0, canvasSize);
        const dx = Math.abs(position.x + 40 - (trashPos.x + 40));
        const dy = Math.abs(position.y + 24 - (trashPos.y + 24));
        if (dx < 60 && dy < 60) {
          desktop.trashIcon(id);
          return;
        }
      }
    }
    desktop.setIconPosition(id, position);
  };

  const handleMaximize = (id: IconId) => {
    if (!canvasSize) return;
    desktop.toggleMaximize(id, canvasSize);
  };

  /* -------------------------- Mobile fallback ---------------------------- */

  if (isMobile) {
    return <MobileFallback />;
  }

  /* ------------------------------- Desktop ------------------------------- */

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden">
      <MenuBar activeAppKey={desktop.focusedWindowId} />

      <div
        ref={canvasRef}
        className="relative flex-1 overflow-hidden bg-[radial-gradient(ellipse_at_top,_color-mix(in_oklab,var(--color-accent-warm)_8%,var(--color-paper))_0%,_var(--color-paper)_55%)]"
      >
        {canvasSize ? (
          <>
            {/* Feed widget — pinned to the right edge, ~1/4 of canvas width */}
            <FeedWidget
              posts={content.feed}
              canvasSize={canvasSize}
              onOpenFeed={(postId) => {
                if (typeof postId === "number") {
                  setFeedScrollRequest({ postId, nonce: Date.now() });
                }
                handleOpen("feed");
              }}
            />

            {/* Icons */}
            {visibleIcons.map((icon, idx) => {
              const stored = desktop.iconPositions[icon.id];
              const position = stored ?? defaultIconPosition(icon, idx, canvasSize);
              return (
                <DesktopIcon
                  key={icon.id}
                  icon={icon}
                  position={position}
                  canvasSize={canvasSize}
                  hasMinimizedWindow={minimizedIds.has(icon.id)}
                  onOpen={handleOpen}
                  onDragEnd={handleIconDrop}
                  constraintsRef={canvasRef as React.RefObject<HTMLElement | null>}
                />
              );
            })}

            {/* Windows */}
            <AnimatePresence>
              {desktop.windows.map((w) => (
                <Window
                  key={w.id}
                  state={w}
                  title={tIcons(w.id)}
                  address={`/~/${w.id}`}
                  focused={desktop.focusedWindowId === w.id}
                  minimizeTarget={iconCenter(w.id)}
                  canvasSize={canvasSize}
                  onClose={desktop.closeWindow}
                  onMinimize={desktop.minimizeWindow}
                  onMaximize={handleMaximize}
                  onFocus={desktop.focusWindow}
                  onMove={desktop.moveWindow}
                  onResize={desktop.resizeWindow}
                  constraintsRef={canvasRef as React.RefObject<HTMLElement | null>}
                >
                  {renderSection(w.id, content, {
                    adminAuthed,
                    fitAdminToCanvas,
                    feedScrollRequest,
                    ndaUnlocked,
                    trashed: desktop.trashed,
                    onRestoreIcon: desktop.restoreIcon,
                  })}
                </Window>
              ))}
            </AnimatePresence>
          </>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Mobile fallback                                                           */
/* -------------------------------------------------------------------------- */

const MOBILE_KIND_ICON = {
  folder: Folder,
  pdf: FileText,
  txt: FileText,
  url: Link2,
  lock: Lock,
  trash: Trash2,
  card: IdCard,
} as const;

function MobileFallback() {
  const t = useTranslations("desktop.icons");
  const tHome = useTranslations("home");
  const tSite = useTranslations("site");

  return (
    <div className="min-h-dvh bg-[radial-gradient(ellipse_at_top,_color-mix(in_oklab,var(--color-accent-warm)_8%,var(--color-paper))_0%,_var(--color-paper)_55%)] px-4 pb-20 pt-8">
      <header className="mb-8">
        <p className="font-display text-3xl text-ink-soft">{tHome("heroLeadHandwritten")}</p>
        <h1 className="font-display text-5xl">{tSite("ownerName")}</h1>
        <p className="mt-3 text-sm text-ink-soft">{tSite("tagline")}</p>
      </header>

      <p className="mb-3 font-mono text-[11px] uppercase tracking-wider text-ink-soft">
        Desktop is best on a larger screen.
      </p>

      <ul className="space-y-2">
        {ICONS.map((icon) => {
          const Icon = MOBILE_KIND_ICON[icon.kind];
          return (
            <li key={icon.id}>
              <div className="flex items-center gap-3 rounded-[var(--radius-sticker)] border border-[var(--color-window-border)] bg-window p-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-[linear-gradient(180deg,#7cc1ff,#3a8de8)] text-white">
                  <Icon size={18} />
                </span>
                <span className="text-sm">{t(icon.labelKey)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
