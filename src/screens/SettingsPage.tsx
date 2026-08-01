"use client";

import Link from "next/link";
import {
  BarChart3,
  ChevronRight,
  CreditCard,
  Database,
  Info,
  Store,
} from "lucide-react";
import { Badge, Card, Page, PageHeader, Section } from "@/components/ui";
import { AccountSection } from "@/components/settings/AccountSection";
import { FeedbackSection } from "@/components/settings/FeedbackSection";
import { SupabaseConfigSection } from "@/components/settings/SupabaseConfigSection";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

const links = [
  {
    href: "/payments",
    label: "Payments",
    description: "What you’ve paid toward credit",
    icon: CreditCard,
  },
  {
    href: "/stores",
    label: "Stores",
    description: "Where you shop",
    icon: Store,
  },
  {
    href: "/reports",
    label: "Reports",
    description: "Spending snapshot",
    icon: BarChart3,
  },
] as const;

export function SettingsPage() {
  useDocumentTitle("Settings");

  return (
    <Page>
      <PageHeader title="More" subtitle="Settings and secondary screens" />

      <Section title="Account">
        <AccountSection />
      </Section>

      <Section title="Navigate">
        <Card padding="none" className="overflow-hidden">
          <ul className="divide-y divide-line">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-muted"
                  >
                    <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">
                        {item.label}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {item.description}
                      </p>
                    </div>
                    <ChevronRight
                      className="size-4 text-ink-subtle"
                      aria-hidden
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      </Section>

      <Section title="Feedback">
        <FeedbackSection />
      </Section>

      <Section title="Supabase">
        <SupabaseConfigSection />
      </Section>

      <Section title="App">
        <Card className="space-y-4 text-left">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 size-4 text-brand-700" aria-hidden />
            <div>
              <p className="text-sm font-medium text-ink">Data source</p>
              <p className="text-xs text-ink-muted">
                Live data via Supabase with Google sign-in. Row Level Security
                keeps each account’s data private.
              </p>
              <div className="mt-2">
                <Badge tone="brand">Supabase Auth</Badge>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Info className="mt-0.5 size-4 text-brand-700" aria-hidden />
            <div>
              <p className="text-sm font-medium text-ink">About</p>
              <p className="text-xs text-ink-muted">
                Personal grocery expense & credit tracker · Google sign-in
              </p>
            </div>
          </div>
        </Card>
      </Section>
    </Page>
  );
}
