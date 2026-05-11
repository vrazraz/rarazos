"use client";

import {
  motion,
  useDragControls,
  useMotionValue,
  type PanInfo,
} from "framer-motion";
import { Maximize2, Minus, X } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import type { IconId, Position, WindowState } from "./types";

type Size = { width: number; height: number };

type WindowProps = {
  state: WindowState;
  title: string;
  address?: string;
  focused: boolean;
  /** Center of the source desktop icon (canvas coords) — used as genie pivot */
  minimizeTarget: Position;
  /** Canvas dimensions (used to clamp resize) */
  canvasSize: Size | null;
  onClose: (id: IconId) => void;
  onMinimize: (id: IconId) => void;
  onMaximize: (id: IconId) => void;
  onFocus: (id: IconId) => void;
  onMove: (id: IconId, position: Position) => void;
  onResize: (id: IconId, size: Size) => void;
  /** Bounds: the canvas the window can be dragged inside */
  constraintsRef: React.RefObject<HTMLElement | null>;
  children: ReactNode;
};

const MIN_WIDTH = 320;
const MIN_HEIGHT = 240;

export function Window({
  state,
  title,
  address,
  focused,
  minimizeTarget,
  canvasSize,
  onClose,
  onMinimize,
  onMaximize,
  onFocus,
  onMove,
  onResize,
  constraintsRef,
  children,
}: WindowProps) {
  const dragControls = useDragControls();
  const x = useMotionValue(state.position.x);
  const y = useMotionValue(state.position.y);

  useEffect(() => {
    x.set(state.position.x);
    y.set(state.position.y);
  }, [state.position.x, state.position.y, x, y]);

  useEffect(() => {
    if (!focused || state.minimized) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(state.id);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [focused, state.minimized, onClose, state.id]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    onMove(state.id, {
      x: state.position.x + info.offset.x,
      y: state.position.y + info.offset.y,
    });
  };

  const handleResize = (
    e: React.PointerEvent<HTMLDivElement>,
    axis: "x" | "y" | "both",
  ) => {
    if (state.maximized) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus(state.id);

    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);

    const startX = e.clientX;
    const startY = e.clientY;
    const startW = state.size.width;
    const startH = state.size.height;

    // Clamp to canvas size if known
    const maxW = canvasSize
      ? Math.max(MIN_WIDTH, canvasSize.width - state.position.x - 12)
      : Infinity;
    const maxH = canvasSize
      ? Math.max(MIN_HEIGHT, canvasSize.height - state.position.y - 12)
      : Infinity;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const newW =
        axis === "y"
          ? startW
          : Math.max(MIN_WIDTH, Math.min(maxW, startW + dx));
      const newH =
        axis === "x"
          ? startH
          : Math.max(MIN_HEIGHT, Math.min(maxH, startH + dy));
      onResize(state.id, { width: newW, height: newH });
    };
    const onUp = (ev: PointerEvent) => {
      handle.releasePointerCapture(ev.pointerId);
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  };

  // Genie pivot in window-local coordinates
  const originX = minimizeTarget.x - state.position.x;
  const originY = minimizeTarget.y - state.position.y;

  const showResize = !state.maximized && !state.minimized;

  return (
    <motion.section
      role="dialog"
      aria-label={title}
      aria-modal="false"
      aria-hidden={state.minimized}
      drag={!state.maximized && !state.minimized}
      dragListener={false}
      dragControls={dragControls}
      dragConstraints={constraintsRef}
      dragMomentum={false}
      dragElastic={0}
      onDragEnd={handleDragEnd}
      onMouseDownCapture={() => {
        if (!state.minimized) onFocus(state.id);
      }}
      initial={{ scale: 0.04, opacity: 0 }}
      animate={
        state.minimized
          ? { scale: 0.04, opacity: 0 }
          : { scale: 1, opacity: 1 }
      }
      transition={{
        scale: { duration: 0.32, ease: state.minimized ? [0.4, 0, 1, 0.4] : [0, 0.6, 0.2, 1] },
        opacity: { duration: 0.24, ease: "easeOut" },
      }}
      style={{
        x,
        y,
        width: state.size.width,
        height: state.size.height,
        zIndex: state.zIndex,
        transformOrigin: `${originX}px ${originY}px`,
        pointerEvents: state.minimized ? "none" : "auto",
      }}
      className={`absolute left-0 top-0 flex flex-col overflow-hidden rounded-[var(--radius-window)] border border-[var(--color-window-border)] bg-window shadow-window ${
        focused && !state.minimized ? "" : "opacity-95"
      }`}
    >
      {/* Title bar — drag handle */}
      <header
        onPointerDown={(e) => {
          if (!state.maximized) dragControls.start(e);
        }}
        onDoubleClick={() => onMaximize(state.id)}
        className="group/lights flex h-[30px] shrink-0 cursor-grab items-center gap-3 border-b border-[var(--color-window-border)] bg-window-bar px-3 active:cursor-grabbing"
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClose(state.id);
            }}
            aria-label="Закрыть"
            className="inline-flex h-3 w-3 items-center justify-center rounded-full bg-[#ff5f56] outline-none transition hover:brightness-110"
          >
            <X
              size={8}
              className="text-black/70 opacity-0 group-hover/lights:opacity-100"
              strokeWidth={3}
            />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onMinimize(state.id);
            }}
            aria-label="Свернуть"
            className="inline-flex h-3 w-3 items-center justify-center rounded-full bg-[#ffbd2e] outline-none transition hover:brightness-110"
          >
            <Minus
              size={8}
              className="text-black/70 opacity-0 group-hover/lights:opacity-100"
              strokeWidth={3}
            />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onMaximize(state.id);
            }}
            aria-label="Развернуть"
            className="inline-flex h-3 w-3 items-center justify-center rounded-full bg-[#27c93f] outline-none transition hover:brightness-110"
          >
            <Maximize2
              size={7}
              className="text-black/70 opacity-0 group-hover/lights:opacity-100"
              strokeWidth={3}
            />
          </button>
        </div>

        <span className="flex-1 truncate text-center font-mono text-xs text-ink-soft">
          {title}
        </span>
        <span className="w-[64px]" aria-hidden="true" />
      </header>

      {address ? (
        <div className="shrink-0 border-b border-[var(--color-window-border)] bg-[color-mix(in_oklab,var(--color-window-bar)_70%,var(--color-window))] px-3 py-1">
          <span className="font-mono text-[11px] text-ink-soft">{address}</span>
        </div>
      ) : null}

      {/* Body — container query enabled so child layouts adapt to window width */}
      <div className="@container flex-1 overflow-auto px-5 py-5 sm:px-7 sm:py-7">
        {children}
      </div>

      {/* Resize handles */}
      {showResize ? (
        <>
          {/* Right edge */}
          <div
            onPointerDown={(e) => handleResize(e, "x")}
            aria-hidden="true"
            className="absolute right-0 top-[30px] bottom-3 w-1.5 cursor-ew-resize"
          />
          {/* Bottom edge */}
          <div
            onPointerDown={(e) => handleResize(e, "y")}
            aria-hidden="true"
            className="absolute bottom-0 left-3 right-3 h-1.5 cursor-ns-resize"
          />
          {/* Bottom-right corner */}
          <div
            onPointerDown={(e) => handleResize(e, "both")}
            aria-hidden="true"
            className="absolute bottom-0 right-0 z-10 flex h-3.5 w-3.5 cursor-nwse-resize items-end justify-end p-0.5"
          >
            <CornerGrip />
          </div>
        </>
      ) : null}
    </motion.section>
  );
}

function CornerGrip() {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
      className="text-[color-mix(in_oklab,var(--color-ink)_30%,transparent)]"
    >
      <path d="M9 1 L9 9 L1 9" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <path d="M9 5 L5 9" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
