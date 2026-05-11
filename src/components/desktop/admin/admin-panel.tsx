"use client";

import { useEffect, useState, useTransition } from "react";
import { Briefcase, FileText, LogOut, MessageSquare, Sparkles } from "lucide-react";
import { logoutAction } from "@/app/admin-actions";
import { BlogTab } from "./blog-tab";
import { FeedTab } from "./feed-tab";
import { PetTab } from "./pet-tab";
import { PortfolioTab } from "./portfolio-tab";

type TabId = "blog" | "portfolio" | "pet" | "feed";

const TABS: { id: TabId; label: string; Icon: typeof FileText }[] = [
  { id: "blog", label: "Блог", Icon: FileText },
  { id: "portfolio", label: "Портфолио", Icon: Briefcase },
  { id: "pet", label: "Pet", Icon: Sparkles },
  { id: "feed", label: "Лента", Icon: MessageSquare },
];

export function AdminPanel({ onMounted }: { onMounted?: () => void }) {
  const [tab, setTab] = useState<TabId>("blog");
  const [pending, startTransition] = useTransition();

  // Resize the admin window to fit the canvas on first mount of the panel
  // (i.e. right after a successful login or when reloading with an active
  // session). Runs once.
  useEffect(() => {
    onMounted?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAction();
    });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-[var(--color-rule)] pb-3">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition ${
              tab === id
                ? "bg-[var(--color-ink)] text-[var(--color-paper)]"
                : "border border-[var(--color-window-border)] bg-[var(--color-paper-2)] text-ink-soft hover:text-ink"
            }`}
          >
            <Icon size={12} />
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={handleLogout}
          disabled={pending}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-[var(--color-window-border)] bg-[var(--color-paper-2)] px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-soft transition hover:text-ink disabled:opacity-50"
        >
          <LogOut size={12} />
          выйти
        </button>
      </div>

      <div className="flex-1 overflow-auto">
        {tab === "blog" ? <BlogTab /> : null}
        {tab === "portfolio" ? <PortfolioTab /> : null}
        {tab === "pet" ? <PetTab /> : null}
        {tab === "feed" ? <FeedTab /> : null}
      </div>
    </div>
  );
}
