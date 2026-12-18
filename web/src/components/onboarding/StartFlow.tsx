"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { joinCohortAction } from "@/actions/cohort.actions";
import { setReadiness } from "@/actions/readiness.actions";
import ReadinessChecklist from "@/components/library/ReadinessChecklist";
import { getFieldLibrary } from "@/lib/library";

const input = "w-full min-h-11 rounded border bg-background p-2";

/**
 * E3 first-run flow: 1) choose a field, 2) see its first-gig checklist, 3) join a cohort with a code.
 * Each step works on its own; nothing is shared with an institution until step 3 and the learner's consent.
 */
export default function StartFlow({
  started,
  joinedCount,
}: {
  started: Array<{ fieldId: string; checked: string[] }>;
  joinedCount: number;
}) {
  const fields = getFieldLibrary().fields;
  const router = useRouter();
  const [fieldId, setFieldId] = useState<string | null>(started[0]?.fieldId ?? null);
  const [code, setCode] = useState("");
  const [counted, setCounted] = useState(false);
  const [shareName, setShareName] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const field = fields.find((f) => f.id === fieldId) ?? null;
  const initial = started.find((s) => s.fieldId === fieldId)?.checked ?? [];

  const choose = (id: string) => {
    setFieldId(id);
    // remember the choice even before any box is ticked
    if (!started.some((s) => s.fieldId === id)) start(async () => { await setReadiness({ fieldId: id, checked: [] }); router.refresh(); });
  };

  return (
    <section dir="rtl" className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">ابدأ هنا</h1>
      <p className="text-muted-foreground">3 خطوات علشان توصل لأول شغلانة. تقدر ترجع لأي خطوة في أي وقت.</p>

      <ol className="space-y-6">
        <li className="space-y-3 rounded-lg border p-4" aria-labelledby="step1">
          <h2 id="step1" className="text-lg font-semibold">1. اختار مجالك</h2>
          <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="المجالات">
            {fields.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={fieldId === f.id}
                onClick={() => choose(f.id)}
                className={`min-h-11 rounded border p-3 text-start ${fieldId === f.id ? "border-primary bg-primary/10 font-semibold" : ""}`}
              >
                {f.name}
              </button>
            ))}
          </div>
          {field ? (
            <p>
              <Link className="underline underline-offset-2" href={`/dashboard/library/${field.id}`}>
                شوف المهارات والمشاريع والمصادر لـ {field.name}
              </Link>
            </p>
          ) : null}
        </li>

        <li className="space-y-3" aria-labelledby="step2">
          <h2 id="step2" className="text-lg font-semibold">2. شوف إيه اللي ناقصك</h2>
          {field ? (
            <ReadinessChecklist key={field.id} field={field} initial={initial} />
          ) : (
            <p className="text-muted-foreground">اختار مجال الأول.</p>
          )}
          <p>
            <Link className="underline underline-offset-2" href={field ? `/dashboard/case-studies?field=${field.id}` : "/dashboard/case-studies"}>
              ضيف أول شغلانة للبورتفوليو
            </Link>
          </p>
        </li>

        <li className="space-y-3 rounded-lg border p-4" aria-labelledby="step3">
          <h2 id="step3" className="text-lg font-semibold">3. انضم لدفعتك</h2>
          {joinedCount > 0 ? <p>إنت منضم لـ {joinedCount === 1 ? "دفعة واحدة" : joinedCount === 2 ? "دفعتين" : `${joinedCount} دفعات`}. تقدر تغيّر اختياراتك من صفحة الدفعات.</p> : null}
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setMsg(null);
              start(async () => {
                const r = await joinCohortAction({ inviteCode: code, counted: counted || shareName, shareName });
                if (r.ok) {
                  setMsg({ kind: "ok", text: "انضميت للدفعة." });
                  router.refresh();
                } else {
                  setMsg({ kind: "error", text: r.error === "notFound" ? "الكود ده مش موجود." : "ما اتحفظش. اتأكد من الكود وجرّب تاني." });
                }
              });
            }}
          >
            <div className="space-y-1">
              <label htmlFor="start-code" className="block font-medium">كود الدفعة (من المؤسسة اللي بتدربك)</label>
              <input id="start-code" className={input} dir="ltr" autoComplete="off" minLength={4} maxLength={20} required value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <label className="flex min-h-11 items-start gap-2">
              <input type="checkbox" className="mt-1 size-5" checked={counted || shareName} onChange={(e) => { setCounted(e.target.checked); if (!e.target.checked) setShareName(false); }} />
              <span>موافق إن المؤسسة تحسبني في أرقام الدفعة (أعداد بس)</span>
            </label>
            <label className="flex min-h-11 items-start gap-2">
              <input type="checkbox" className="mt-1 size-5" checked={shareName} onChange={(e) => setShareName(e.target.checked)} />
              <span>وموافق كمان إن اسمي يظهر جنب نتيجتي</span>
            </label>
            <p className="text-muted-foreground text-sm">
              الافتراضي إنك مش محسوب واسمك مش ظاهر. المبلغ اللي هتقبضه عمره ما بيظهر للمؤسسة.{" "}
              <Link href="/privacy" className="underline underline-offset-2">إزاي بنحمي بياناتك</Link>
            </p>
            <Button type="submit" className="min-h-11" disabled={pending}>انضم</Button>
            {msg ? <p role={msg.kind === "error" ? "alert" : "status"} className={msg.kind === "error" ? "text-destructive" : ""}>{msg.text}</p> : null}
          </form>
        </li>
      </ol>

      <p className="text-muted-foreground text-sm">
        بعد ما تقدّم على فرصة، سجّل اللي حصل (رد، انترفيو، تعيين، قبض) من صفحة العرض بتاعها في «الفرص».
      </p>
    </section>
  );
}
