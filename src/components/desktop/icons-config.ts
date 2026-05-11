import type { IconDefinition, IconId, Position } from "./types";

export const ICONS: IconDefinition[] = [
  { id: "about",     labelKey: "about",     kind: "card",   windowSize: { width: 720, height: 520 } },
  { id: "feed",      labelKey: "feed",      kind: "folder", windowSize: { width: 760, height: 600 } },
  { id: "portfolio", labelKey: "portfolio", kind: "folder", windowSize: { width: 820, height: 600 } },
  { id: "pet",       labelKey: "pet",       kind: "folder", windowSize: { width: 820, height: 600 } },
  { id: "blog",      labelKey: "blog",      kind: "folder", windowSize: { width: 760, height: 600 } },
  { id: "admin",     labelKey: "admin",     kind: "lock",   windowSize: { width: 420, height: 320 } },
  { id: "cv",        labelKey: "cv",        kind: "pdf",    windowSize: { width: 600, height: 720 } },
  { id: "contacts",  labelKey: "contacts",  kind: "txt",    windowSize: { width: 480, height: 420 } },
  { id: "links",     labelKey: "links",     kind: "url",    windowSize: { width: 480, height: 360 } },
  { id: "trash",     labelKey: "trash",     kind: "trash",  windowSize: { width: 520, height: 360 }, fixed: true },
];

/**
 * Icons that show in the dock as pinned shortcuts (left segment).
 * Order = visual order in the dock.
 */
export const DOCK_ICONS: IconId[] = [
  "about",
  "feed",
  "portfolio",
  "pet",
  "blog",
  "admin",
];

/**
 * Compute default position for an icon if no stored position exists.
 * Icons stack down the LEFT edge of the canvas; trash sits in the bottom-left.
 */
export function defaultIconPosition(
  icon: IconDefinition,
  index: number,
  canvas: { width: number; height: number },
): Position {
  const ICON_WIDTH = 80;
  const ICON_HEIGHT = 96;
  const LEFT_MARGIN = 16;
  const TOP_MARGIN = 16;
  const ROW_GAP = 12;

  if (icon.id === "trash") {
    // Bottom-left corner
    return { x: LEFT_MARGIN, y: canvas.height - ICON_HEIGHT - 16 };
  }

  // Stack icons in a vertical column on the left, wrapping into a second
  // column if they don't fit (leaving room above the trash icon).
  const usableHeight = canvas.height - TOP_MARGIN - (ICON_HEIGHT + 32);
  const perColumn = Math.max(1, Math.floor(usableHeight / (ICON_HEIGHT + ROW_GAP)));

  const column = Math.floor(index / perColumn);
  const row = index % perColumn;

  return {
    x: LEFT_MARGIN + column * (ICON_WIDTH + 12),
    y: TOP_MARGIN + row * (ICON_HEIGHT + ROW_GAP),
  };
}
