"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { writeOutcome } from "@/actions/outcome.actions";
import {
  currentStage,
  isVerifiedPaid,
  PAID_CURRENCIES,
  VERIFICATION_METHODS,
  type OutcomeInput,
} from "@/lib/outcomes/lifecycle";

export type OutcomeView = {
  appliedAt: string | null;
  respondedAt: string | null;
  interviewedAt: string | null;
  hiredAt: string | null;
  paidAt: string | null;
  paidAmount: number | null;
  paidCurrency: string | null;
  verificationMethod: string | null;
  verificationNote: string;
  version: number;
};

const field = "w-full min-h-11 rounded border bg-background p-2";
const DATE_FIELDS = ["respondedAt", "interviewedAt", "hiredAt", "paidAt"] as const;

export default function OutcomeTracker({
  opportunityId,
  initial,
  today,
}: {
  opportunityId: string;
  initial: OutcomeView;
  today: string;
}) {
  const t = useTranslations("outcomes");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState(initial);
  const [messages, setMessages] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const asInput: OutcomeInput = { ...form };
  const stage = currentStage(asInput);
  const verified = isVerifiedPaid(asInput, today);
  const set = (key: keyof OutcomeView, value: string) => {
    setSaved(false);
    setForm((f) => ({
      ...f,
      [key]: key === "paidAmount" ? (value === "" ? null : Number(value)) : value === "" ? null : value,
    }));
  };

  const save = () => {
    setMessages([]);
    setSaved(false);
    start(async () => {
      try {
        const result = await writeOutcome({
          opportunityId,
          version: form.version,
          respondedAt: form.respondedAt,
          interviewedAt: form.interviewedAt,
          hiredAt: form.hiredAt,
          paidAt: form.paidAt,
          paidAmount: form.paidAt ? form.paidAmount : null,
          paidCurrency: form.paidAt ? form.paidCurrency : null,
          verificationMethod: form.paidAt ? form.verificationMethod : null,
          verificationNote: form.verificationNote ?? "",
        });
        if (result.ok) {
          setMessages([]);
          setSaved(true);
          router.refresh();
        } else {
          const problems = "problems" in result && result.problems?.length ? result.problems : [result.error];
          setMessages(problems.map((p) => t(`error_${p}`)));
        }
      } catch {
        setMessages([t("error_failed")]);
      }
    });
  };

  return (
    <section dir="rtl" className="space-y-3 rounded-lg border p-4" aria-labelledby="outcome-title">
      <h2 id="outcome-title" className="text-lg font-semibold">{t("title")}</h2>
      <p className="text-muted-foreground text-sm">{t("intro")}</p>
      {stage ? (
        <p>
          {t("stage")}: <strong>{t(`stage_${stage}`)}</strong>
          {verified ? <span className="ms-2 rounded border border-amber-600 px-2 text-amber-800 dark:text-amber-200">{t("verifiedPaid")}</span> : null}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {DATE_FIELDS.map((key) => (
          <div key={key} className="space-y-1">
            <label htmlFor={`outcome-${key}`} className="block font-medium">{t(key)}</label>
            <input id={`outcome-${key}`} type="date" className={field} value={form[key] ?? ""} max={today} onChange={(e) => set(key, e.target.value)} />
          </div>
        ))}
      </div>
      {form.paidAt ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="outcome-amount" className="block font-medium">{t("paidAmount")}</label>
            <input id="outcome-amount" type="number" min="1" step="any" inputMode="decimal" className={field} value={form.paidAmount ?? ""} onChange={(e) => set("paidAmount", e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="outcome-currency" className="block font-medium">{t("paidCurrency")}</label>
            <select id="outcome-currency" className={field} value={form.paidCurrency ?? ""} onChange={(e) => set("paidCurrency", e.target.value)}>
              <option value="">{t("methodNone")}</option>
              {PAID_CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="outcome-method" className="block font-medium">{t("verificationMethod")}</label>
            <select id="outcome-method" className={field} value={form.verificationMethod ?? ""} onChange={(e) => set("verificationMethod", e.target.value)}>
              <option value="">{t("methodNone")}</option>
              {VERIFICATION_METHODS.map((m) => (
                <option key={m} value={m}>{t(`method_${m}`)}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="outcome-note" className="block font-medium">{t("verificationNote")}</label>
            <input id="outcome-note" type="text" maxLength={500} className={field} value={form.verificationNote ?? ""} onChange={(e) => setForm((f) => ({ ...f, verificationNote: e.target.value }))} />
          </div>
        </div>
      ) : null}
      {messages.length ? (
        <ul role="alert" className="list-disc ps-5 text-destructive">
          {messages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex items-center gap-3">
        <Button type="button" onClick={save} disabled={pending} className="min-h-11">{t("save")}</Button>
        {saved ? <span role="status">{t("saved")}</span> : null}
      </div>
    </section>
  );
}
