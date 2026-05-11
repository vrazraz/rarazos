"use client";

import { useCallback, useEffect, useState } from "react";
import type { IconId, Position, WindowState } from "./types";
import { ICONS } from "./icons-config";

const STORAGE_KEY = "razsite:desktop:v1";

type Stored = {
  trashed: IconId[];
  firstOpenDone: boolean;
};

const EMPTY: Stored = { trashed: [], firstOpenDone: false };

function loadStored(): Stored {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    return {
      trashed: parsed.trashed ?? [],
      firstOpenDone: parsed.firstOpenDone ?? false,
    };
  } catch {
    return EMPTY;
  }
}

function saveStored(state: Stored) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* swallow quota errors */
  }
}

/**
 * Central state for the desktop. Icon positions persist; window state lives
 * only in session memory.
 */
export function useDesktopState() {
  const [hydrated, setHydrated] = useState(false);
  // Icon positions live ONLY in session state — they reset on reload by design.
  const [iconPositions, setIconPositionsState] = useState<Partial<Record<IconId, Position>>>({});
  const [trashed, setTrashedState] = useState<IconId[]>([]);
  const [firstOpenDone, setFirstOpenDoneState] = useState(false);

  const [windows, setWindows] = useState<WindowState[]>([]);
  const [topZ, setTopZ] = useState(10);

  // Hydrate from localStorage after mount (only persisted fields)
  useEffect(() => {
    const s = loadStored();
    setTrashedState(s.trashed);
    setFirstOpenDoneState(s.firstOpenDone);
    setHydrated(true);
  }, []);

  const persist = useCallback(
    (next: Partial<Stored>) => {
      const merged: Stored = {
        trashed: next.trashed ?? trashed,
        firstOpenDone: next.firstOpenDone ?? firstOpenDone,
      };
      saveStored(merged);
    },
    [trashed, firstOpenDone],
  );

  const markFirstOpenDone = useCallback(() => {
    setFirstOpenDoneState((prev) => {
      if (prev) return prev;
      persist({ firstOpenDone: true });
      return true;
    });
  }, [persist]);

  const setIconPosition = useCallback((id: IconId, pos: Position) => {
    setIconPositionsState((prev) => ({ ...prev, [id]: pos }));
  }, []);

  const trashIcon = useCallback(
    (id: IconId) => {
      if (id === "trash") return;
      setTrashedState((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        persist({ trashed: next });
        return next;
      });
    },
    [persist],
  );

  const restoreIcon = useCallback(
    (id: IconId) => {
      setTrashedState((prev) => {
        const next = prev.filter((x) => x !== id);
        persist({ trashed: next });
        return next;
      });
    },
    [persist],
  );

  // ---------------------------------------------------------------- windows

  const focusWindow = useCallback((id: IconId) => {
    setTopZ((z) => {
      const nextZ = z + 1;
      setWindows((ws) =>
        ws.map((w) => (w.id === id ? { ...w, zIndex: nextZ, minimized: false } : w)),
      );
      return nextZ;
    });
  }, []);

  const openWindow = useCallback(
    (id: IconId, canvas: { width: number; height: number }) => {
      const def = ICONS.find((i) => i.id === id);
      if (!def) return;
      const size = def.windowSize ?? { width: 640, height: 480 };

      setWindows((ws) => {
        const existing = ws.find((w) => w.id === id);
        const nextZ = topZ + 1;
        if (existing) {
          return ws.map((w) =>
            w.id === id
              ? { ...w, minimized: false, zIndex: nextZ }
              : w,
          );
        }
        // Cascade new windows so they don't overlap perfectly
        const offset = ws.length * 28;
        const position: Position = {
          x: Math.max(20, Math.min(canvas.width - size.width - 20, canvas.width / 2 - size.width / 2 + offset)),
          y: Math.max(40, Math.min(canvas.height - size.height - 20, canvas.height / 2 - size.height / 2 + offset)),
        };
        return [
          ...ws,
          {
            id,
            position,
            size,
            zIndex: nextZ,
            minimized: false,
            maximized: false,
          },
        ];
      });
      setTopZ((z) => z + 1);
    },
    [topZ],
  );

  const closeWindow = useCallback((id: IconId) => {
    setWindows((ws) => ws.filter((w) => w.id !== id));
  }, []);

  const minimizeWindow = useCallback((id: IconId) => {
    setWindows((ws) =>
      ws.map((w) => (w.id === id ? { ...w, minimized: true } : w)),
    );
  }, []);

  const toggleMaximize = useCallback(
    (id: IconId, canvas: { width: number; height: number }) => {
      setWindows((ws) =>
        ws.map((w) => {
          if (w.id !== id) return w;
          if (w.maximized && w.preMaximize) {
            return {
              ...w,
              maximized: false,
              position: w.preMaximize.position,
              size: w.preMaximize.size,
              preMaximize: undefined,
            };
          }
          return {
            ...w,
            maximized: true,
            preMaximize: { position: w.position, size: w.size },
            position: { x: 12, y: 12 },
            size: { width: canvas.width - 24, height: canvas.height - 24 },
          };
        }),
      );
    },
    [],
  );

  const moveWindow = useCallback((id: IconId, position: Position) => {
    setWindows((ws) => ws.map((w) => (w.id === id ? { ...w, position } : w)));
  }, []);

  const resizeWindow = useCallback(
    (id: IconId, size: { width: number; height: number }) => {
      setWindows((ws) =>
        ws.map((w) => (w.id === id ? { ...w, size } : w)),
      );
    },
    [],
  );

  /**
   * Set position + size + clear maximized state in a single update.
   * Used when a window wants to "fit itself" to the canvas (e.g. admin panel
   * on login: re-sizes itself to 80% × 80%, centered).
   */
  const fitWindow = useCallback(
    (id: IconId, size: { width: number; height: number }, position: Position) => {
      setWindows((ws) =>
        ws.map((w) =>
          w.id === id
            ? { ...w, size, position, maximized: false, preMaximize: undefined }
            : w,
        ),
      );
    },
    [],
  );

  const focusedWindowId = (() => {
    const visible = windows.filter((w) => !w.minimized);
    if (!visible.length) return null;
    return visible.reduce((a, b) => (a.zIndex > b.zIndex ? a : b)).id;
  })();

  return {
    hydrated,
    iconPositions,
    trashed,
    firstOpenDone,
    markFirstOpenDone,
    setIconPosition,
    trashIcon,
    restoreIcon,
    windows,
    focusedWindowId,
    openWindow,
    closeWindow,
    minimizeWindow,
    toggleMaximize,
    moveWindow,
    resizeWindow,
    fitWindow,
    focusWindow,
  };
}

export type DesktopState = ReturnType<typeof useDesktopState>;
