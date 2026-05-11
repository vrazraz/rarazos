import { ImageResponse } from "next/og";
import { SITE_LOCALES } from "@/lib/site";

export const runtime = "edge";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "razrazOS — Виталий, дизайнер B2B / AI / MLOps систем";

export function generateImageMetadata() {
  return SITE_LOCALES.map((locale) => ({
    id: locale,
    contentType,
    size,
    alt,
  }));
}

export default async function OpenGraphImage({
  params,
}: {
  params: { locale: string };
}) {
  const { locale } = params;
  const isRu = locale === "ru";
  const tagline = isRu
    ? "Дизайнер сложных B2B / AI / MLOps систем"
    : "Designer of complex B2B / AI / MLOps systems";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "linear-gradient(135deg, #fbf6ec 0%, #f4ecdb 100%)",
          color: "#1d1b18",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        {/* Mock menu bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 24,
            height: 44,
            padding: "0 24px",
            background: "rgba(236,236,236,0.85)",
            borderBottom: "1px solid #d4cfc4",
            fontSize: 18,
          }}
        >
          <span style={{ fontWeight: 700 }}>
            razraz<span style={{ color: "#ff7a45" }}>OS</span>
          </span>
          <span style={{ color: "#4a463f" }}>Файл</span>
          <span style={{ color: "#4a463f" }}>Правка</span>
          <span style={{ color: "#4a463f" }}>Вид</span>
          <div style={{ marginLeft: "auto", color: "#4a463f", fontFamily: "monospace" }}>12:34</div>
        </div>

        {/* Window */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            margin: "60px 80px 40px",
            background: "#ffffff",
            border: "1px solid #d4cfc4",
            borderRadius: 14,
            boxShadow: "0 24px 60px -16px rgba(29,27,24,0.25)",
            overflow: "hidden",
            flex: 1,
          }}
        >
          {/* title bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              height: 36,
              padding: "0 14px",
              background: "#ececec",
              borderBottom: "1px solid #d4cfc4",
            }}
          >
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ width: 14, height: 14, borderRadius: 7, background: "#ff5f56" }} />
              <div style={{ width: 14, height: 14, borderRadius: 7, background: "#ffbd2e" }} />
              <div style={{ width: 14, height: 14, borderRadius: 7, background: "#27c93f" }} />
            </div>
            <div
              style={{
                marginLeft: 24,
                fontFamily: "monospace",
                fontSize: 14,
                color: "#4a463f",
              }}
            >
              {isRu ? "Обо мне" : "About"}
            </div>
          </div>

          {/* body */}
          <div
            style={{
              flex: 1,
              padding: "44px 56px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <div style={{ fontSize: 44, color: "#4a463f", marginBottom: 8 }}>
              {isRu ? "Привет, я" : "Hi, I'm"}
            </div>
            <div
              style={{
                fontSize: 140,
                fontWeight: 700,
                lineHeight: 1,
                letterSpacing: -2,
              }}
            >
              {isRu ? "Виталий" : "Vitaliy"}
            </div>
            <div
              style={{
                marginTop: 28,
                fontSize: 28,
                color: "#4a463f",
                maxWidth: 760,
                lineHeight: 1.3,
              }}
            >
              {tagline}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
