"use client";

import Link from "next/link";
import { Bell, CalendarClock, CircleCheck, CreditCard, MessageSquare, Wallet } from "lucide-react";
import { useSyncExternalStore } from "react";

const categories = {
  renewal: { name: "Membership renewals", icon: CalendarClock, tone: "lilac" },
  payment: { name: "Payment confirmations", icon: CreditCard, tone: "mint" },
  attendance: { name: "Attendance confirmations", icon: CircleCheck, tone: "sky" },
  pending: { name: "Pending fees", icon: Wallet, tone: "cream" },
  enquiry: { name: "New enquiries", icon: MessageSquare, tone: "cyan" },
} as const;

export type NotificationKind = keyof typeof categories;
export type WorkspaceNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  text: string;
  at: string;
  href: string;
};

type Preferences = { read: string[]; hidden: NotificationKind[] };
const fallback: Preferences = { read: [], hidden: [] };
const event = "gymfox-notification-preferences";
function subscribe(update: () => void) {
  window.addEventListener(event, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(event, update);
    window.removeEventListener("storage", update);
  };
}

export function NotificationCenter({ items, scope, kinds, unavailable = false }: {
  items: WorkspaceNotification[];
  scope: string;
  kinds: NotificationKind[];
  unavailable?: boolean;
}) {
  const key = `gymfox-notifications:${scope}`;
  const stored = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
  }, () => "");
  let preferences = fallback;
  try {
    if (stored) {
      const value = JSON.parse(stored);
      if (Array.isArray(value.read) && Array.isArray(value.hidden)) preferences = value;
    }
  } catch { /* Invalid stored preferences are ignored. */ }
  const persist = (next: Preferences) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(event));
    } catch { /* Preferences are optional when storage is unavailable. */ }
  };
  const visible = items.filter((item) => !preferences.hidden.includes(item.kind));
  const unread = visible.filter((item) => !preferences.read.includes(item.id));
  const markRead = (ids: string[]) => persist({ ...preferences, read: Array.from(new Set([...ids, ...preferences.read])).slice(0, 200) });
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  return <div className="mx-auto grid max-w-3xl gap-4">
    <header>
      <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
      <p className="mt-1 text-sm text-muted-foreground">{unread.length ? `${unread.length} unread` : "You're caught up"}</p>
    </header>
    <section className="gf-card gf-panel" aria-label="Recent notifications">
      <div className="gf-panel-heading">
        <h2>Recent activity</h2>
        {unread.length ? <button type="button" className="gf-text-action cursor-pointer"
          onClick={() => markRead(unread.map((item) => item.id))}>Mark all read</button> : null}
      </div>
      {unavailable ? <p role="status" className="mb-2 text-xs text-muted-foreground">Some activity is temporarily unavailable.</p> : null}
      {visible.length ? <ul className="grid gap-2">
        {visible.map((item) => {
          const unread = !preferences.read.includes(item.id);
          const group = categories[item.kind];
          return <li key={item.id} className={`rounded-xl border p-3 ${unread ? "border-primary/25 bg-primary-tint" : "border-border bg-surface-muted"}`}>
            <Link href={item.href} onClick={() => markRead([item.id])} className="flex min-h-11 gap-3">
              <span className={`gf-kpi-icon gf-${group.tone}`}><group.icon size={18} aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-bold">{item.title}</p>
                <p className="mt-0.5 break-words text-xs text-muted-foreground">{item.text}</p>
                <time className="mt-1 block text-xs text-muted-foreground" dateTime={item.at}>{date.format(new Date(item.at))} UTC</time>
              </div>
              {unread ? <span className="mt-1 size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">Unread</span></span> : null}
            </Link>
          </li>;
        })}
      </ul> : <div className="gf-empty text-center"><Bell className="mx-auto" size={18} />No notifications to show.</div>}
    </section>
    <fieldset className="gf-card gf-panel">
      <legend className="sr-only">Notification preferences</legend>
      <p className="text-sm font-bold">Preferences</p>
      <p className="mt-1 text-xs text-muted-foreground">Saved on this device.</p>
      {kinds.map((kind) => <label key={kind} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" checked={!preferences.hidden.includes(kind)} className="size-4 accent-primary"
          onChange={(e) => persist({ ...preferences, hidden: e.target.checked
            ? preferences.hidden.filter((value) => value !== kind) : [...preferences.hidden, kind] })} />
        {categories[kind].name}
      </label>)}
    </fieldset>
  </div>;
}
