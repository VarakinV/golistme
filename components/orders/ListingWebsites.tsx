'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, ExternalLink, Globe, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  WEBSITE_TEMPLATES,
  getWebsiteTemplate,
  type WebsiteTemplate,
} from '@/lib/listings/websites';
import { requestPermission, showErrorDialog } from '@/lib/ui/feedback';

function TemplatePreview({ template }: { template: WebsiteTemplate }) {
  if (template.preview === 'dark') {
    return (
      <div className={`relative h-full w-full bg-gradient-to-br ${template.accent} p-3`}>
        <div className="flex h-full flex-col justify-between rounded-md bg-black/20 p-3">
          <div className="h-2 w-12 rounded-full bg-white/70" />
          <div>
            <div className="h-3 w-2/3 rounded bg-white/90" />
            <div className="mt-1.5 h-2 w-1/2 rounded bg-white/50" />
          </div>
          <div className="flex gap-1.5">
            <div className="h-8 flex-1 rounded bg-white/20" />
            <div className="h-8 flex-1 rounded bg-white/20" />
            <div className="h-8 flex-1 rounded bg-white/20" />
          </div>
        </div>
      </div>
    );
  }

  if (template.preview === 'gallery') {
    return (
      <div className={`h-full w-full bg-gradient-to-br ${template.accent} p-3`}>
        <div className="mb-2 h-2 w-16 rounded-full bg-black/20" />
        <div className="grid h-[calc(100%-16px)] grid-cols-2 grid-rows-2 gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded bg-white/70" />
          ))}
        </div>
      </div>
    );
  }

  if (template.preview === 'split') {
    return (
      <div className={`flex h-full w-full gap-2 bg-gradient-to-br ${template.accent} p-3`}>
        <div className="flex-1 rounded bg-white/80" />
        <div className="flex w-1/3 flex-col justify-between rounded bg-[#111c3d] p-2">
          <div className="h-2 w-8 rounded-full bg-white/70" />
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded bg-white/40" />
            <div className="h-1.5 w-2/3 rounded bg-white/40" />
          </div>
        </div>
      </div>
    );
  }

  if (template.preview === 'bold') {
    return (
      <div className={`flex h-full w-full flex-col justify-end bg-gradient-to-br ${template.accent} p-3`}>
        <div className="h-3 w-4/5 rounded bg-[#111c3d]/80" />
        <div className="mt-1.5 h-2 w-2/3 rounded bg-[#111c3d]/30" />
        <div className="mt-3 flex gap-1.5">
          <div className="h-6 w-16 rounded-full bg-[#111c3d]" />
          <div className="h-6 w-16 rounded-full bg-white/60" />
        </div>
      </div>
    );
  }

  if (template.preview === 'editorial') {
    return (
      <div className={`h-full w-full bg-gradient-to-br ${template.accent} p-3`}>
        <div className="mx-auto h-full max-w-[85%] border-x border-black/10 px-3">
          <div className="mx-auto h-2 w-10 rounded bg-black/50" />
          <div className="mt-3 h-2.5 w-full rounded bg-black/60" />
          <div className="mt-1.5 h-2.5 w-3/4 rounded bg-black/60" />
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <div className="h-8 rounded bg-white/60" />
            <div className="h-8 rounded bg-white/60" />
            <div className="h-8 rounded bg-white/60" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`h-full w-full bg-gradient-to-br ${template.accent} p-3`}>
      <div className="flex h-full gap-2">
        <div className="w-1/2 rounded bg-white/80" />
        <div className="flex w-1/2 flex-col justify-center">
          <div className="h-2.5 w-4/5 rounded bg-black/50" />
          <div className="mt-1.5 h-2 w-3/5 rounded bg-black/25" />
          <div className="mt-3 h-6 w-16 rounded-full bg-[#111c3d]" />
        </div>
      </div>
    </div>
  );
}

export function ListingWebsites({
  orderId,
  slug,
  activeTemplate,
  canManage,
  onUpdated,
}: {
  orderId: string;
  slug: string;
  activeTemplate: number;
  canManage: boolean;
  onUpdated: (order: any) => void;
}) {
  const [savingId, setSavingId] = useState<number | null>(null);
  const active = getWebsiteTemplate(activeTemplate);

  async function activate(id: number) {
    if (!canManage) {
      requestPermission('change the public website template');
      return;
    }
    if (id === activeTemplate) return;

    setSavingId(id);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activeWebsiteTemplate: id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403) {
          requestPermission('change the public website template');
          return;
        }
        throw new Error(data.error || 'Could not change the website template.');
      }
      onUpdated(data);
      toast.success(
        `${getWebsiteTemplate(id).name} is now your public website template`
      );
    } catch (error) {
      showErrorDialog(
        (error as Error).message || 'Could not change the website template.',
        'Could not change template'
      );
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-2/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 font-display text-[15px] font-semibold">
            <Globe className="h-4 w-4" /> Single property website
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Choose one template for the listing&apos;s public page. Only one
            template can be active at a time.
          </p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Active: <span className="font-medium text-foreground">{active.name}</span>
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/p/${slug}`} target="_blank">
            <ExternalLink className="mr-2 h-4 w-4" /> View public page
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {WEBSITE_TEMPLATES.map((template) => {
          const isActive = template.id === activeTemplate;
          return (
            <div
              key={template.id}
              className={`overflow-hidden rounded-xl border bg-card transition-shadow ${
                isActive
                  ? 'border-navy-700 shadow-[0_0_0_2px_rgba(17,28,61,0.12)]'
                  : 'border-border hover:shadow-md'
              }`}
            >
              <div className="h-36 overflow-hidden border-b border-border">
                <TemplatePreview template={template} />
              </div>
              <div className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-[14px] font-semibold">
                        {template.name}
                      </h3>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                          <Check className="h-3 w-3" /> Active
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[12.5px] leading-5 text-muted-foreground">
                      {template.description}
                    </p>
                  </div>
                  {savingId === template.id ? (
                    <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                  ) : (
                    <Switch
                      checked={isActive}
                      disabled={savingId !== null}
                      onCheckedChange={(checked) => {
                        if (checked) void activate(template.id);
                      }}
                      aria-label={`Use ${template.name} as the public website`}
                    />
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Template {template.id} · /property/{orderId}/v{template.id}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
