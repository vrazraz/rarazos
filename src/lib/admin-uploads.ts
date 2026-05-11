import "server-only";

import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const UPLOADS_ROOT = path.join(process.cwd(), "public", "uploads");
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

const ALLOWED_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
};

export type UploadedImage = {
  /** Absolute filesystem path on disk */
  diskPath: string;
  /** Public URL Next.js will serve under */
  url: string;
};

export async function saveUploadedImage(file: File): Promise<UploadedImage> {
  if (!(file instanceof File)) {
    throw new Error("Файл не получен.");
  }
  if (file.size === 0) {
    throw new Error("Пустой файл.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error(`Файл больше ${MAX_BYTES / (1024 * 1024)} МБ.`);
  }
  const ext = ALLOWED_EXT[file.type];
  if (!ext) {
    throw new Error(`Тип ${file.type || "?"} не поддерживается. Разрешены png/jpg/webp/gif/svg.`);
  }

  const now = new Date();
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dir = path.join(UPLOADS_ROOT, yyyy, mm);
  await fs.mkdir(dir, { recursive: true });

  const id = crypto.randomBytes(8).toString("hex");
  const filename = `${id}${ext}`;
  const diskPath = path.join(dir, filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(diskPath, buffer);

  const url = `/uploads/${yyyy}/${mm}/${filename}`;
  return { diskPath, url };
}
