"use client";

import Link from "next/link";
import { BarChart3, ChevronRight, CreditCard, Info, Store } from "lucide-react";
import { Badge, Card, Page, Section } from "@/components/ui";
import { AccountSection } from "@/components/settings/AccountSection";
import { FeedbackSection } from "@/components/settings/FeedbackSection";
import { SupabaseStatusSection } from "@/components/settings/SupabaseStatusSection";
import { ThemeSection } from "@/components/settings/ThemeSection";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

const links = [
  {
    href: "/payments",
    label: "Payments",
    description: "What you've paid toward credit",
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
      <Section title="Account">
        <AccountSection />
      </Section>

      <Section title="Appearance">
        <ThemeSection />
      </Section>

      <Section title="Integrations">
        <SupabaseStatusSection />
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

      <Section title="App">
        <Card className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Store className="size-5" aria-hidden />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">Grocery Tracker</p>
            <p className="text-xs text-ink-muted">
              Track grocery purchases and payments.
            </p>
          </div>

          <Badge>v2.3.1</Badge>
        </Card>

        <Card className="mt-3 flex items-start gap-3">
          <Info className="mt-0.5 size-4 text-brand-700" aria-hidden />

          <p className="text-xs leading-5 text-ink-muted">
            Signed in with Google. Your grocery data is private and only visible
            to your account.
          </p>
        </Card>
      </Section>
    </Page>
  );
}
