export type IconId =
  | "about"
  | "feed"
  | "portfolio"
  | "pet"
  | "blog"
  | "admin"
  | "cv"
  | "contacts"
  | "links"
  | "trash";

export type IconKind = "folder" | "lock" | "pdf" | "txt" | "url" | "trash" | "card";

export type Position = { x: number; y: number };

export type IconDefinition = {
  id: IconId;
  /** i18n key under `desktop.icons.<id>` for the visible label */
  labelKey: IconId;
  kind: IconKind;
  /** Default window size when opened (px). */
  windowSize?: { width: number; height: number };
  /** If true, icon is anchored to a corner (e.g. trash); not freely placed. */
  fixed?: boolean;
};

export type WindowState = {
  id: IconId;
  /** Top-left of the window in canvas coords */
  position: Position;
  size: { width: number; height: number };
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  /** Position to restore to when un-maximized */
  preMaximize?: { position: Position; size: { width: number; height: number } };
};
