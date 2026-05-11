import type { ReactNode } from "react";

// The locale layout owns <html> / <body> so it can set lang per-locale.
// Middleware redirects all top-level requests to /<locale>/...
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
