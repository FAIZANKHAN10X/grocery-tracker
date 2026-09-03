"use client";

import { useEffect, useId } from "react";
import { Brain, LineChart, Receipt, Sparkles, TrendingUp, MessageSquare, Lightbulb, X } from "lucide-react";

const FEATURES: { icon: typeof Sparkles; title: string; desc: string }[] = [
  {
    icon: Receipt,
    title: "AI Receipt Understanding",
    desc: "Understand receipt images and turn messy receipt information into structured purchase data.",
  },
  {
    icon: Brain,
    title: "AI Financial Analyst",
    desc: "Ask questions about spending and receive contextual analysis based on your actual data.",
  },
  {
    icon: LineChart,
    title: "AI Spending Insights",
    desc: "Identify meaningful spending patterns, unusual changes, and observations that aren't simply static totals.",
  },
  {
    icon: TrendingUp,
    title: "AI Forecasting",
    desc: "Use historical behavior to estimate future spending and financial requirements.",
  },
  {
    icon: Lightbulb,
    title: "AI Recommendations",
    desc: "Personalized suggestions based on your purchasing and payment behavior.",
  },
  {
    icon: MessageSquare,
    title: "Natural-Language Commands",
    desc: 'Ask things like “How much did I spend at Walmart last month?” and have the system understand against your data.',
  },
];

export function AIFunctionsPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-overlay"
        aria-label="Close AI Functions"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[var(--radius-2xl)] border border-line bg-surface shadow-[var(--shadow-float)] animate-slide-up sm:max-h-[78dvh] sm:rounded-[var(--radius-xl)]"
      >
        <div className="shrink-0 border-b border-line bg-surface px-5 pb-4 pt-4 sm:px-6 sm:pt-5">
          <div className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-ink text-surface shadow-sm">
                  <Sparkles className="size-4" aria-hidden />
                </span>
                <h2 id={titleId} className="text-[17px] font-semibold tracking-tight text-ink">
                  AI Functions
                </h2>
                <span className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-700">
                  Upcoming
                </span>
              </div>
              <p className="mt-2 max-w-[36ch] text-sm leading-relaxed text-ink-muted">
                AI-powered capabilities are coming to Grocery Tracker — contextual, private, and built around your actual data.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <ul className="space-y-3">
            {FEATURES.map((f) => (
              <li
                key={f.title}
                className="flex gap-3 rounded-[var(--radius-lg)] border border-line bg-surface px-3.5 py-3.5 shadow-[var(--shadow-card)] transition-colors hover:border-brand-100 hover:bg-brand-50/20"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-sunken text-ink-muted">
                  <f.icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{f.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{f.desc}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-5 rounded-[var(--radius-lg)] border border-brand-100/70 bg-gradient-to-br from-brand-50 via-surface to-surface-sunken px-4 py-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-brand-700 text-on-brand shadow-sm">
                <Sparkles className="size-3.5" aria-hidden />
              </span>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Future AIOS integration</p>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              AI Functions may eventually connect with a broader intelligent operating layer — a quiet hint that there’s more coming.
            </p>
          </div>
        </div>

        <div className="shrink-0 border-t border-line bg-surface-muted/50 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <p className="text-center text-[11px] font-medium text-ink-subtle">
            No setup required. These capabilities will appear automatically when ready.
          </p>
        </div>
      </div>
    </div>
  );
}
