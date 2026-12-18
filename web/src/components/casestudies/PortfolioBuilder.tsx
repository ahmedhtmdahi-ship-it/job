"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  deletePortfolioEntry,
  savePortfolioEntry,
  setPortfolioEntryPublic,
  setPortfolioProfile,
  type getPortfolioData,
} from "@/actions/portfolio.actions";
import { getFieldLibrary } from "@/lib/library";
import { checkCaseStudy, type EntryIssue } from "@/lib/casestudies/honesty";
import { isLinkSection, templateFor } from "@/lib/casestudies/templates";

type Data = Awaited<ReturnType<typeof getPortfolioData>>;
type Entry = Data["entries"][number];
const input = "w-full min-h-11 rounded border bg-background p-2";

function issueText(issue: EntryIssue, label: (k: string) => string): string {
  switch (issue.type) {
    case "missing":
      return `خانة «${label(issue.key)}» لازم تتملا.`;
    case "badLink":
      return `«${label(issue.key)}» لازم يبقى لينك بيبدأ بـ https://`;
    case "unsupportedNumber":
      return `الرقم ${issue.number} في «${label(issue.key)}» مكتوب من غير دليل. اكتبه في خانة «الدليل» ومعاه جاي منين، أو شيله.`;
    default:
      return "فيه خانة مش معروفة.";
  }
}

export default function PortfolioBuilder({ data, initialFieldId, origin }: { data: Data; initialFieldId?: string; origin: string }) {
  const router = useRouter();
  const fields = getFieldLibrary().fields;
  const [pending, start] = useTransition();
  const [fieldId, setFieldId] = useState(initialFieldId && fields.some((f) => f.id === initialFieldId) ? initialFieldId : fields[0].id);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [title, setTitle] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [evidence, setEvidence] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [isPublic, setIsPublic] = useState(data.profile.isPublic);
  const [displayName, setDisplayName] = useState(data.profile.displayName);
  // optimistic per-entry visibility so the checkbox answers immediately
  const [publicIds, setPublicIds] = useState<Set<string>>(() => new Set(data.entries.filter((x) => x.isPublic).map((x) => x.id)));
  const togglePublic = (entryId: string, on: boolean) => {
    setPublicIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(entryId);
      else next.delete(entryId);
      return next;
    });
    start(async () => {
      const r = await setPortfolioEntryPublic(entryId, on);
      if (!r?.ok) {
        setPublicIds((prev) => {
          const next = new Set(prev);
          if (on) next.delete(entryId);
          else next.add(entryId);
          return next;
        });
        setNotice("ما اتحفظش. جرّب تاني.");
      }
      router.refresh();
    });
  };

  const template = useMemo(() => templateFor(fieldId), [fieldId]);
  const field = fields.find((f) => f.id === fieldId)!;
  const label = (k: string) => template.sections.find((s) => s.key === k)?.label_ar ?? k;

  const reset = () => {
    setEditing(null);
    setTitle("");
    setValues({});
    setEvidence("");
    setIssues([]);
  };

  const edit = (e: Entry) => {
    setEditing(e);
    setFieldId(e.fieldId);
    setTitle(e.title);
    setValues((e.sections ?? {}) as Record<string, string>);
    setEvidence(e.evidence);
    setIssues([]);
    setNotice("");
  };

  const save = () => {
    setNotice("");
    const local = checkCaseStudy(template, values, evidence);
    const missingTitle = !title.trim();
    if (!local.ok || missingTitle) {
      setIssues([...(missingTitle ? ["اكتب اسم للشغلانة."] : []), ...local.issues.map((i) => issueText(i, label))]);
      return;
    }
    start(async () => {
      const r = await savePortfolioEntry({
        id: editing?.id,
        version: editing?.version,
        fieldId,
        title,
        sections: Object.fromEntries(template.sections.map((s) => [s.key, values[s.key] ?? ""])),
        evidence,
      });
      if (r.ok) {
        reset();
        setNotice("اتحفظت في البورتفوليو.");
        router.refresh();
      } else if (r.error === "honesty" && r.issues) {
        setIssues(r.issues.map((i) => issueText(i, label)));
      } else {
        setIssues([r.error === "conflict" ? "الشغلانة دي اتعدّلت من مكان تاني. حدّث الصفحة." : "ما اتحفظتش. جرّب تاني."]);
      }
    });
  };

  const publicUrl = `${origin}/p/${data.profile.slug}`;

  return (
    <section dir="rtl" className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">البورتفوليو بتاعي</h1>
      {notice ? <p role="status">{notice}</p> : null}

      <form
        className="space-y-3 rounded-lg border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        aria-labelledby="entry-form-title"
      >
        <h2 id="entry-form-title" className="text-lg font-semibold">{editing ? "عدّل الشغلانة" : "ضيف شغلانة (دراسة حالة)"}</h2>
        <div className="space-y-1">
          <label htmlFor="pf-field" className="block font-medium">المجال</label>
          <select id="pf-field" className={input} value={fieldId} onChange={(e) => { setFieldId(e.target.value); setValues({}); setIssues([]); }}>
            {fields.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="pf-starter" className="block font-medium">ابدأ من مشروع في المكتبة (اختياري)</label>
          <select
            id="pf-starter"
            className={input}
            value=""
            onChange={(e) => {
              const p = field.starterProjects.find((sp) => sp.title === e.target.value);
              if (p) {
                setTitle(p.title);
                setValues((v) => ({ ...v, problem: v.problem || p.brief || `مشروع تدريب: ${p.title}` }));
              }
            }}
          >
            <option value="">اختار مشروع</option>
            {field.starterProjects.map((p) => (
              <option key={p.title} value={p.title}>{p.title}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="pf-title" className="block font-medium">اسم الشغلانة</label>
          <input id="pf-title" className={input} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <p className="text-muted-foreground text-sm">{template.title_ar}</p>
        {template.sections.map((s) => (
          <div key={s.key} className="space-y-1">
            <label htmlFor={`pf-${s.key}`} className="block font-medium">
              {s.label_ar}
              {s.required ? <span aria-hidden="true"> *</span> : <span className="text-muted-foreground text-sm"> (اختياري)</span>}
            </label>
            {isLinkSection(s.key) ? (
              <input id={`pf-${s.key}`} type="url" dir="ltr" inputMode="url" className={input} maxLength={500} placeholder="https://" value={values[s.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [s.key]: e.target.value }))} aria-describedby={`pf-${s.key}-hint`} required={s.required} />
            ) : (
              <textarea id={`pf-${s.key}`} className={input} rows={3} maxLength={2000} value={values[s.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [s.key]: e.target.value }))} aria-describedby={`pf-${s.key}-hint`} required={s.required} />
            )}
            <p id={`pf-${s.key}-hint`} className="text-muted-foreground text-sm">{s.hint_ar}</p>
          </div>
        ))}
        <div className="space-y-1">
          <label htmlFor="pf-evidence" className="block font-medium">الدليل على الأرقام</label>
          <textarea id="pf-evidence" className={input} rows={2} maxLength={2000} value={evidence} onChange={(e) => setEvidence(e.target.value)} aria-describedby="pf-evidence-hint" />
          <p id="pf-evidence-hint" className="text-muted-foreground text-sm">أي رقم كتبته في الشغل أو النتيجة لازم يتكتب هنا ومعاه جاي منين. مثلاً: «ملف قبل فيه 40 صف مكرر». الخانة دي ما بتظهرش في الصفحة العامة.</p>
        </div>
        {issues.length ? (
          <ul role="alert" className="list-disc ps-5 text-destructive">
            {issues.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="min-h-11" disabled={pending}>{editing ? "احفظ التعديل" : "ضيف للبورتفوليو"}</Button>
          {editing ? <Button type="button" variant="outline" className="min-h-11" onClick={reset}>إلغاء</Button> : null}
        </div>
      </form>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">شغلك ({data.entries.length})</h2>
        {data.entries.length === 0 ? <p className="text-muted-foreground">لسه مفيش. ابدأ بمشروع من المكتبة.</p> : (
          <ul className="space-y-2" data-testid="entries">
            {data.entries.map((e) => (
              <li key={e.id} className="space-y-2 rounded border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>{e.title}</strong>
                  <span className="text-muted-foreground text-sm">{fields.find((f) => f.id === e.fieldId)?.name ?? e.fieldId}</span>
                </div>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" className="size-5" checked={publicIds.has(e.id)} onChange={(ev) => togglePublic(e.id, ev.target.checked)} />
                  <span>تظهر في صفحتي العامة</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" className="min-h-11" onClick={() => edit(e)}>عدّل</Button>
                  <Button type="button" variant="destructive" className="min-h-11" onClick={() => { if (window.confirm(`تمسح «${e.title}»؟ مش هترجع.`)) start(async () => { await deletePortfolioEntry(e.id); router.refresh(); }); }}>امسح</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">صفحتي العامة</h2>
        <p className="text-muted-foreground text-sm">مقفولة لحد ما تفتحها. ولما تتفتح بيظهر فيها اسمك اللي تكتبه هنا والشغلانات اللي علّمت عليها بس، من غير الدليل ولا أي بيانات تانية.</p>
        <div className="space-y-1">
          <label htmlFor="pf-name" className="block font-medium">الاسم اللي يظهر</label>
          <input id="pf-name" className={input} maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          <span>افتح صفحتي العامة</span>
        </label>
        <Button type="button" className="min-h-11" disabled={pending} onClick={() => start(async () => { await setPortfolioProfile({ isPublic, displayName }); setNotice("الإعدادات اتحفظت."); router.refresh(); })}>
          احفظ إعدادات الصفحة
        </Button>
        {data.profile.isPublic ? (
          <p>
            اللينك: <a className="underline [overflow-wrap:anywhere]" dir="ltr" href={`/p/${data.profile.slug}`}>{publicUrl}</a>
          </p>
        ) : null}
      </div>
    </section>
  );
}
