"use client";

import { motion, useMotionValue, type PanInfo } from "framer-motion";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Folder, FileText, IdCard, Link2, Lock, Trash2 } from "lucide-react";
import type { IconDefinition, IconId, Position } from "./types";

const ICON_WIDTH = 80;
const ICON_HEIGHT = 96;

type DesktopIconProps = {
  icon: IconDefinition;
  position: Position;
  /** Bounds of the canvas — used to clamp final drop position. */
  canvasSize: { width: number; height: number } | null;
  /** True if a window for this icon is currently minimized (shows indicator). */
  hasMinimizedWindow: boolean;
  onOpen: (id: IconId) => void;
  onDragEnd: (id: IconId, position: Position) => void;
  /** Container the icon is constrained to (relative-positioned canvas). */
  constraintsRef: React.RefObject<HTMLElement | null>;
};

const KIND_VISUAL: Record<
  IconDefinition["kind"],
  { Icon: typeof Folder; bg: string; ext?: string }
> = {
  folder: { Icon: Folder, bg: "linear-gradient(180deg,#7cc1ff,#3a8de8)" },
  pdf: { Icon: FileText, bg: "linear-gradient(180deg,#ff8d8d,#d83a3a)", ext: "PDF" },
  txt: { Icon: FileText, bg: "linear-gradient(180deg,#e7dfc6,#bfb38f)", ext: "TXT" },
  url: { Icon: Link2, bg: "linear-gradient(180deg,#9adfa3,#46a45a)", ext: "URL" },
  lock: { Icon: Lock, bg: "linear-gradient(180deg,#cccccc,#888888)" },
  trash: { Icon: Trash2, bg: "linear-gradient(180deg,#dcdcdc,#9a9a9a)" },
  card: { Icon: IdCard, bg: "linear-gradient(180deg,#ffd58a,#e89a3a)", ext: "VCF" },
};

export function DesktopIcon({
  icon,
  position,
  canvasSize,
  hasMinimizedWindow,
  onOpen,
  onDragEnd,
  constraintsRef,
}: DesktopIconProps) {
  const t = useTranslations("desktop.icons");
  const visual = KIND_VISUAL[icon.kind];
  const { Icon } = visual;

  // Position is driven by motion values so framer's drag transform stays in
  // sync with our state — otherwise drag-end would double the offset.
  const x = useMotionValue(position.x);
  const y = useMotionValue(position.y);

  useEffect(() => {
    x.set(position.x);
    y.set(position.y);
  }, [position.x, position.y, x, y]);

  const movedRef = useRef(false);

  const handleDragStart = () => {
    movedRef.current = false;
  };

  const handleDrag = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 4 || Math.abs(info.offset.y) > 4) {
      movedRef.current = true;
    }
  };

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const rawX = position.x + info.offset.x;
    const rawY = position.y + info.offset.y;
    const maxX = canvasSize ? Math.max(0, canvasSize.width - ICON_WIDTH) : Infinity;
    const maxY = canvasSize ? Math.max(0, canvasSize.height - ICON_HEIGHT) : Infinity;
    const clampedX = Math.max(0, Math.min(maxX, rawX));
    const clampedY = Math.max(0, Math.min(maxY, rawY));
    // Snap motion values to the clamped value so the element is visually
    // exactly where it'll be in state — no jump on next render.
    x.set(clampedX);
    y.set(clampedY);
    onDragEnd(icon.id, { x: clampedX, y: clampedY });
  };

  const open = () => {
    if (movedRef.current) return;
    onOpen(icon.id);
  };

  return (
    <motion.button
      type="button"
      drag={!icon.fixed}
      dragConstraints={constraintsRef}
      dragMomentum={false}
      dragElastic={0}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      onClick={(e) => {
        e.stopPropagation();
        open();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(icon.id);
        }
      }}
      aria-label={t(icon.labelKey)}
      style={{ x, y, width: ICON_WIDTH }}
      className="absolute left-0 top-0 flex cursor-default select-none flex-col items-center gap-1 rounded-lg p-1 text-center outline-none transition-colors hover:bg-[color-mix(in_oklab,var(--color-ink)_5%,transparent)] active:cursor-grabbing"
      whileTap={{ scale: 0.96 }}
    >
      <span
        className="relative flex h-12 w-12 items-center justify-center rounded-[10px] text-white shadow-[0_2px_6px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.35)]"
        style={{ backgroundImage: visual.bg }}
        aria-hidden="true"
      >
        <Icon size={22} strokeWidth={1.8} />
        {visual.ext ? (
          <span className="absolute bottom-0.5 right-0.5 rounded bg-black/45 px-1 text-[8px] font-bold leading-tight">
            {visual.ext}
          </span>
        ) : null}
      </span>
      <span
        className="max-w-full truncate rounded px-1 text-[11px] leading-tight text-ink"
        style={{ textShadow: "0 1px 2px rgba(0,0,0,0.18)" }}
      >
        {t(icon.labelKey)}
      </span>
      {hasMinimizedWindow ? (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[var(--color-accent-warm)]"
        />
      ) : null}
    </motion.button>
  );
}
