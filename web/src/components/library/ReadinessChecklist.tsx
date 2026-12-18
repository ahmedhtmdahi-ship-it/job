"use client";
import { useState, useTransition } from "react";
import { setReadiness } from "@/actions/readiness.actions";
import { checklistFor, readiness } from "@/lib/readiness";
import type { LibraryField } from "@/lib/library";

const LEVEL_AR = { early: "لسه بدري", close: "قرّبت", ready: "جاهز تقدّم" } as const;

export default function ReadinessChecklist({ field, initial }: { field: LibraryField; initial: string[] }) {
  const [checked, setChecked] = useState<Set<string>>(new Set(initial));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const items = checklistFor(field);
  const r = readiness(field, Object.fromEntries([...checked].map((id) => [id, true])));

  const toggle = (id: string, on: boolean) => {
    const next = new Set(checked);
    if (on) next.add(id);
    else next.delete(id);
    setChecked(next);
    setError("");
    start(async () => {
      const res = await setReadiness({ fieldId: field.id, checked: [...next] });
      if (!res.ok) setError("ما اتحفظش. جرّب تاني.");
    });
  };

  return (
    <section dir="rtl" className="space-y-3 rounded-lg border p-4" aria-labelledby="readiness-title">
      <h2 id="readiness-title" className="text-lg font-semibold">جاهز لأول شغلانة في {field.name}؟</h2>
      <div className="space-y-1">
        <p>
          <strong>{LEVEL_AR[r.level]}</strong> — {r.done} من {r.total} خطوات
        </p>
        <div className="h-3 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.pct} aria-label="نسبة الجاهزية">
          <div className="h-full bg-primary" style={{ width: `${r.pct}%` }} />
        </div>
      </div>
      <ul className="space-y-1">
        {items.map((it) => (
          <li key={it.id}>
            <label className="flex min-h-11 items-start gap-2">
              <input type="checkbox" className="mt-1 size-5" checked={checked.has(it.id)} onChange={(e) => toggle(it.id, e.target.checked)} />
              <span>{it.text}</span>
            </label>
          </li>
        ))}
      </ul>
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      {pending ? <p className="text-muted-foreground text-sm" role="status">بيتحفظ…</p> : null}
    </section>
  );
}
