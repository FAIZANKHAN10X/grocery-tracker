"use client";

import { MessageCircle } from "lucide-react";
import { Button, Card } from "@/components/ui";

const WHATSAPP_URL = "https://wa.me/917895984207";

export function FeedbackSection() {
  return (
    <Card className="space-y-3 text-left">
      <div className="flex items-start gap-3">
        <MessageCircle
          className="mt-0.5 size-4 shrink-0 text-brand-700"
          aria-hidden
        />
        <div>
          <p className="text-sm font-medium text-ink">Request a Feature</p>
          <p className="mt-1 text-xs text-ink-muted">
            Have an idea or found something that could be improved? Send me a
            message on WhatsApp.
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="secondary"
        fullWidth
        onClick={() => {
          window.open(WHATSAPP_URL, "_blank", "noopener,noreferrer");
        }}
      >
        Request a Feature
      </Button>
    </Card>
  );
}
