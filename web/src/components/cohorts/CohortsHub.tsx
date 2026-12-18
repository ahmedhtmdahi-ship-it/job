"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { createCohortAction, deleteMyAccount, deleteMyAwelData, exportMyAwelData, joinCohortAction, leaveCohortAction, type getMyCohorts } from "@/actions/cohort.actions";

type Data = Awaited<ReturnType<typeof getMyCohorts>>;
const input = "w-full min-h-11 rounded border bg-background p-2";

export default function CohortsHub({ data }: { data: Data }) {
  const t = useTranslations("cohorts");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [code, setCode] = useState("");
  const [counted, setCounted] = useState(false);
  const [shareName, setShareName] = useState(false);
  const [instName, setInstName] = useState("");
  const [cohortName, setCohortName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [graduationDate, setGraduationDate] = useState("");

  const run = (action: () => Promise<{ ok: boolean; error: string | null }>, okKey: string) =>
    start(async () => {
      setNotice(null);
      try {
        const r = await action();
        setNotice(r.ok ? { kind: "ok", text: t(okKey) } : { kind: "error", text: t(`error_${r.error ?? "failed"}`) });
        if (r.ok) router.refresh();
      } catch {
        setNotice({ kind: "error", text: t("error_failed") });
      }
    });

  return (
    <section dir="rtl" className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      {notice ? (
        <p role={notice.kind === "error" ? "alert" : "status"} className={notice.kind === "error" ? "text-destructive" : ""}>
          {notice.text}
        </p>
      ) : null}

      <form
        className="space-y-3 rounded-lg border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => joinCohortAction({ inviteCode: code, counted: counted || shareName, shareName }), "joined");
        }}
      >
        <h2 className="text-lg font-semibold">{t("learnerTitle")}</h2>
        <label className="block space-y-1">
          <span className="block font-medium">{t("inviteCode")}</span>
          <input className={input} dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} required minLength={4} maxLength={20} autoComplete="off" />
        </label>
        <label className="flex min-h-11 items-start gap-2">
          <input type="checkbox" className="mt-1 size-5" checked={counted || shareName} onChange={(e) => { setCounted(e.target.checked); if (!e.target.checked) setShareName(false); }} />
          <span>{t("counted")}</span>
        </label>
        <label className="flex min-h-11 items-start gap-2">
          <input type="checkbox" className="mt-1 size-5" checked={shareName} onChange={(e) => setShareName(e.target.checked)} />
          <span>{t("shareName")}</span>
        </label>
        <p className="text-muted-foreground text-sm">
          {t("privacyNote")}{" "}
          <Link href="/privacy" className="underline underline-offset-2">{t("privacyLink")}</Link>
        </p>
        <Button type="submit" disabled={pending} className="min-h-11">{t("join")}</Button>
      </form>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">{t("myJoined")}</h2>
        {data.joined.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : (
          <ul className="space-y-2">
            {data.joined.map((j) => (
              <li key={j.cohortId} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3">
                <span>
                  <strong>{j.name}</strong> — {j.institutionName} (<bdi dir="ltr">{j.startDate}</bdi>) · {t(j.counted ? "countedYes" : "countedNo")} · {t(j.shareName ? "nameYes" : "nameNo")}
                </span>
                <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={() => run(() => leaveCohortAction(j.cohortId), "left")}>
                  {t("leave")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {data.canCreate ? (
      <form
        className="space-y-3 rounded-lg border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createCohortAction({ institutionName: instName, cohortName, startDate, graduationDate: graduationDate || null }), "created");
        }}
      >
        <h2 className="text-lg font-semibold">{t("institutionTitle")}</h2>
        <label className="block space-y-1">
          <span className="block font-medium">{t("institutionName")}</span>
          <input className={input} value={instName} onChange={(e) => setInstName(e.target.value)} required maxLength={120} />
        </label>
        <label className="block space-y-1">
          <span className="block font-medium">{t("cohortName")}</span>
          <input className={input} value={cohortName} onChange={(e) => setCohortName(e.target.value)} required maxLength={120} />
        </label>
        <div className="space-y-1">
          <label htmlFor="cohort-start" className="block font-medium">{t("startDate")}</label>
          <input id="cohort-start" type="date" className={input} value={startDate} onChange={(e) => setStartDate(e.target.value)} required aria-describedby="cohort-start-hint" />
          <p id="cohort-start-hint" className="text-muted-foreground text-sm">{t("startHint")}</p>
        </div>
        <div className="space-y-1">
          <label htmlFor="cohort-graduation" className="block font-medium">{t("graduationDate")}</label>
          <input id="cohort-graduation" type="date" className={input} value={graduationDate} min={startDate || undefined} onChange={(e) => setGraduationDate(e.target.value)} aria-describedby="cohort-graduation-hint" />
          <p id="cohort-graduation-hint" className="text-muted-foreground text-sm">{t("graduationHint")}</p>
        </div>
        <Button type="submit" disabled={pending} className="min-h-11">{t("create")}</Button>
      </form>
      ) : (
        <p className="text-muted-foreground text-sm">{t("creatorOnly")}</p>
      )}

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">{t("myRunning")}</h2>
        {data.running.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : (
          <ul className="space-y-2">
            {data.running.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3">
                <span>
                  <strong>{c.name}</strong> — {c.institutionName} (<bdi dir="ltr">{c.startDate}</bdi>) · {c.enrolled} {t("enrolled")} ·{" "}
                  {t("inviteCode")}: <code dir="ltr" className="font-mono">{c.inviteCode}</code>
                </span>
                <Link className="inline-flex min-h-11 items-center underline" href={`/dashboard/reports/cohort/${c.id}`}>
                  {t("report")}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
          <div className="space-y-2">
        <h2 className="text-lg font-semibold">{t("consentHistoryTitle")}</h2>
        {data.consentHistory.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : (
          <ul className="list-disc space-y-1 ps-5 text-sm" data-testid="consent-history">
            {data.consentHistory.map((h, i) => (
              <li key={i}>
                <bdi dir="ltr">{h.createdAt.slice(0, 16).replace("T", " ")}</bdi> UTC — {h.cohortName ?? "—"} — {t(`consent_${h.kind}`)}: {t(h.value ? "consentYes" : "consentNo")} ({t(`consentMethod_${h.method}`)})
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">{t("dataTitle")}</h2>
        <p className="text-muted-foreground text-sm">{t("dataNote")}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const data = await exportMyAwelData();
                const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
                const a = document.createElement("a");
                a.href = url;
                a.download = "awel-shoghlana-my-data.json";
                a.click();
                URL.revokeObjectURL(url);
              })
            }
          >
            {t("download")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="min-h-11"
            disabled={pending}
            onClick={() => {
              if (window.confirm(t("deleteConfirm"))) run(() => deleteMyAwelData("DELETE"), "deleted");
            }}
          >
            {t("deleteData")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="min-h-11"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(t("deleteAccountConfirm"))) return;
              start(async () => {
                setNotice(null);
                const r = await deleteMyAccount("DELETE");
                if (r.ok) {
                  window.location.href = "/signin";
                  return;
                }
                setNotice({
                  kind: "error",
                  text: r.error === "ownsInstitution" ? t("deleteAccountOwner") : r.error === "legacyData" ? t("deleteAccountLegacy", { models: r.models.join("، ") }) : t("error_failed"),
                });
              });
            }}
          >
            {t("deleteAccount")}
          </Button>
        </div>
      </div>
    </section>
  );
}
