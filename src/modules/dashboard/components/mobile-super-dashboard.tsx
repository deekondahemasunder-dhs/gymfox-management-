"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Camera, MapPin } from "lucide-react";
import {
  AddMemberIllustration, AllServicesIllustration, AttendanceIllustration, CollectFeeIllustration,
  EnquiriesIllustration, ExpensesIllustration, RenewalsIllustration, TrainersIllustration,
} from "@/components/icons/service-illustrations";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { posterOptions, posterUploadLimit } from "@/modules/dashboard/poster-options";
import { saveDashboardPoster } from "@/modules/dashboard/poster-actions";
import type { OwnerDashboardData } from "../queries";

const services = [
  { label: "Add Member", href: "/members?action=add", tone: "peach", Icon: AddMemberIllustration },
  { label: "Collect Fee", href: "/payments", tone: "mint", Icon: CollectFeeIllustration },
  { label: "QR Attendance", href: "/attendance", tone: "sky", Icon: AttendanceIllustration },
  { label: "Renewals", href: "/members?view=renewals", tone: "lilac", Icon: RenewalsIllustration },
  { label: "Trainers", href: "/trainers", tone: "rose", Icon: TrainersIllustration },
  { label: "Enquiries", href: "/crm", tone: "cyan", Icon: EnquiriesIllustration },
  { label: "Expenses", href: "/reports?view=expenses#expenses", tone: "cream", Icon: ExpensesIllustration },
  { label: "All Services", href: "", tone: "slate", Icon: AllServicesIllustration },
] as const;

type WelcomeInfo = Pick<OwnerDashboardData, "gymName" | "ownerName" | "userName" | "greeting" | "poster" | "editable">;

export function WelcomePoster({ data, branch, controlOnly = false }: { data: WelcomeInfo; branch: string | null; controlOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState("athlete");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [saving, startSaving] = useTransition();
  const [failed, setFailed] = useState<string | null>(null);
  const defaultSource = posterOptions[0].source;
  const image = data.poster && data.poster !== failed ? data.poster : defaultSource;
  const previewImage = selection === "upload" ? preview : posterOptions.find((item) => item.key === selection)?.source;
  const name = (data.ownerName || data.userName).trim().split(/\s+/)[0];

  useEffect(() => {
    if (!file) return;
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [file, preview]);

  function save() {
    const form = new FormData();
    form.set("poster", selection);
    if (selection === "upload" && file) form.set("image", file);
    setFeedback("");
    startSaving(async () => {
      try {
        const result = await saveDashboardPoster(form);
        setFeedback(result.message);
        if (result.ok) setOpen(false);
      } catch {
        setFeedback("The poster could not be saved. Try again.");
      }
    });
  }

  return (
    <>
      {controlOnly ? data.editable ? <button type="button" className="gf-text-action cursor-pointer gap-1.5"
        onClick={() => { setOpen(true); setFeedback(""); }}><Camera size={16} />Change poster</button> : null
        : <section className="gf-welcome-poster" aria-label="Gym welcome poster">
        <Image src={image} alt="" fill unoptimized loading="eager" sizes="(max-width: 639px) 100vw, 560px"
          className="object-cover object-[66%_44%]" onError={() => setFailed(image)} />
        <div className="gf-poster-scrim" />
        <div className="gf-poster-copy">
          <p className="text-[13px] font-semibold text-white/90">{data.greeting}{name ? `, ${name}` : ""}</p>
          <h1 className="my-1.5 max-w-[85%] text-[clamp(1.45rem,6.5vw,2.5rem)] leading-[.98] font-bold tracking-[-.055em] uppercase [overflow-wrap:anywhere]">{data.gymName}</h1>
          {branch ? <p className="flex items-center gap-1.5 text-xs font-medium"><MapPin size={14} />{branch}</p> : null}
          <p className="mt-3 text-sm leading-snug font-semibold">Stronger business.<br />Stronger tomorrow.</p>
        </div>
        {data.editable ? <button type="button" aria-label="Change welcome poster" className="gf-poster-edit" onClick={() => {
          setOpen(true);
          setFeedback("");
        }}><Camera size={17} /></button> : null}
      </section>}
      {!open && feedback ? <p role="status" className="sr-only">{feedback}</p> : null}
      <Dialog open={open} onClose={() => { if (!saving) setOpen(false); }} title="Welcome poster"
        description="Choose a photo for your gym dashboard.">
        {previewImage ? <div className="relative mb-4 aspect-[2/1] overflow-hidden rounded-xl bg-secondary">
          <Image src={previewImage} fill unoptimized alt="Poster preview" className="object-cover object-right" />
        </div> : null}
        <fieldset className="grid grid-cols-2 gap-2" disabled={saving}>
          <legend className="sr-only">Default posters</legend>
          {posterOptions.map((option) => <Button key={option.key} type="button" variant={selection === option.key ? "default" : "outline"}
            aria-pressed={selection === option.key} onClick={() => setSelection(option.key)}>{option.label}</Button>)}
        </fieldset>
        <label htmlFor="poster-upload" className="mt-4 block text-sm font-semibold">Upload a custom photo</label>
        <input id="poster-upload" type="file" accept="image/jpeg,image/png,image/webp" disabled={saving}
          className="mt-2 min-h-11 w-full min-w-0 text-xs file:mr-2 file:rounded-md file:border-0 file:bg-surface-subtle file:px-3 file:py-2 file:text-foreground"
          onChange={(event) => {
            const next = event.target.files?.[0];
            if (!next) return;
            if (next.size > posterUploadLimit || !["image/jpeg", "image/png", "image/webp"].includes(next.type)) {
              setFeedback("Choose a JPEG, PNG or WebP smaller than 900 KB.");
              event.currentTarget.value = "";
              return;
            }
            setFile(next);
            setPreview(URL.createObjectURL(next));
            setSelection("upload");
            setFeedback("");
          }} />
        {feedback ? <p role="status" className="mt-2 text-sm">{feedback}</p> : null}
        <Button type="button" className="mt-4 w-full" disabled={saving} onClick={save}>
          {saving ? "Saving…" : "Save poster"}
        </Button>
      </Dialog>
    </>
  );
}

export function DashboardServices({ role }: { role: OwnerDashboardData["role"] }) {
  return <section aria-label="Quick services" className="gf-service-grid">
    {services.filter(({ label }) => {
      if (label === "Expenses") return role === "gym_owner" || role === "branch_manager";
      if (label === "Collect Fee" || label === "Enquiries" || label === "Add Member") return role !== "trainer";
      return true;
    }).map(({ label, href, Icon, tone }) => {
      const content = <><Icon className="size-10 shrink-0" /><span>{label}</span></>;
      return href ? <Link href={href} key={label} className={`gf-service gf-${tone}`}>{content}</Link>
        : <button type="button" key={label} className={`gf-service gf-${tone}`}
          onClick={() => window.dispatchEvent(new Event("gymfox-open-services"))}>{content}</button>;
    })}
  </section>;
}
