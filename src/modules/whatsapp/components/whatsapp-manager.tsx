"use client";

import { useState } from "react";
import { ArrowUpRight, MessageSquare } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function WhatsAppManager({ gymName }: { gymName: string }) {
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const digits = phone.replace(/[\s()+-]/g, "");
  const valid = /^\+?[\d\s()-]+$/.test(phone.trim()) && /^[1-9]\d{6,14}$/.test(digits);
  const href = valid && consent && message.trim() ? `https://wa.me/${digits}?text=${encodeURIComponent(message.trim())}` : null;
  return <div className="mx-auto max-w-xl space-y-4">
    <header>
      <h1 className="text-2xl font-bold tracking-tight">WhatsApp shortcuts</h1>
      <p className="mt-1 text-sm text-muted-foreground">Prepare a message to review and send from WhatsApp.</p>
    </header>
    <section className="gf-card gf-panel space-y-3">
      <div className="gf-panel-heading">
        <h2 className="flex items-center gap-2"><MessageSquare size={17} className="text-green-700 dark:text-green-300" /> Prepare a message</h2>
      </div>
      <div className="space-y-1.5"><Label htmlFor="wa-phone">Phone number with country code</Label>
        <Input id="wa-phone" type="tel" value={phone} maxLength={24} onChange={(event) => setPhone(event.target.value)}
          aria-invalid={phone.length > 6 && !valid} />
      </div>
      <div className="space-y-1.5"><Label htmlFor="wa-shortcut">Message shortcut</Label>
        <select id="wa-shortcut" defaultValue="" className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm" onChange={(event) => {
          const text = {
            renewal: `Hi! Your membership at ${gymName} is coming up for renewal. Reply or visit the front desk if you would like to renew.`,
            fee: `Hi! A membership fee is still due at ${gymName}. Please contact the front desk to confirm the details.`,
            enquiry: `Hi! Thanks for contacting ${gymName}. Let us know if you would like to schedule a visit.`,
          };
          const option = event.target.value as keyof typeof text;
          setMessage(text[option] ?? "");
        }}>
          <option value="">Write your own</option><option value="renewal">Membership renewal</option>
          <option value="fee">Pending fee</option><option value="enquiry">Enquiry follow-up</option>
        </select>
      </div>
      <div className="space-y-1.5"><Label htmlFor="wa-message">Message</Label>
        <textarea id="wa-message" value={message} maxLength={1000} rows={5}
          className="w-full rounded-lg border border-border bg-surface p-3 text-sm"
          onChange={(event) => setMessage(event.target.value)} />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="size-4 accent-primary" />
        This recipient has agreed to receive WhatsApp messages.
      </label>
      {href ? <a className={buttonVariants()} href={href} target="_blank" rel="noopener noreferrer">Open WhatsApp <ArrowUpRight size={16} /></a>
        : <button type="button" disabled className={buttonVariants()}>Open WhatsApp <ArrowUpRight size={16} /></button>}
    </section>
  </div>;
}
