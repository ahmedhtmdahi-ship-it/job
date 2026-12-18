import Link from "next/link";
import type { FieldLibrary, LibrarySource } from "@/lib/library";

function hoursAr(n: number): string {
  if (n === 1) return "ساعة";
  if (n === 2) return "ساعتين";
  return `${n} ${n >= 3 && n <= 10 ? "ساعات" : "ساعة"}`;
}

function SourceLink({ source }: { source: LibrarySource }) {
  return (
    <span>
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 [overflow-wrap:anywhere]"
      >
        {source.title}
      </a>{" "}
      <span className="text-muted-foreground text-sm">
        (اتقرا <bdi dir="ltr">{source.read_date}</bdi>)
      </span>
      {source.check_note_ar ? (
        <span className="text-muted-foreground text-sm"> — {source.check_note_ar}</span>
      ) : null}
    </span>
  );
}

function SourceList({ sources }: { sources: LibrarySource[] }) {
  return (
    <>
      {sources.map((s, i) => (
        <span key={s.id}>
          {i ? "، " : null}
          <SourceLink source={s} />
        </span>
      ))}
    </>
  );
}

export default function FieldLibraryView({ library, open = false }: { library: FieldLibrary; open?: boolean }) {
  return (
    <section dir="rtl" lang="ar" className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">مكتبة المجالات</h1>
        <p className="text-muted-foreground">
          لكل مجال: المهارات، ومشاريع تبدأ بيها البورتفوليو، وتتعلم منين، وتلاقي أول شغلانة فين. أي رقم عن الفلوس لازم
          يبقى معاه مصدر وتاريخ.
        </p>
        <p className="text-muted-foreground text-sm">
          نسخة المكتبة: {library.generated}
          {library.note ? `. ${library.note}` : null}
        </p>
      </header>

      {library.fields.map((f) => (
        <details key={f.id} className="rounded-lg border bg-card p-4" data-testid={`field-${f.id}`} open={open || undefined}>
          <summary className="min-h-11 cursor-pointer text-lg font-semibold">{f.name}</summary>
          <div className="mt-3 space-y-3">
            <p>{f.summary}</p>
            {open ? null : (
              <Link href={`/dashboard/library/${f.id}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-2">
                اختار المجال ده وتابع جاهزيتك
              </Link>
            )}
            {f.goodFor ? <p className="text-muted-foreground">مناسب لـ: {f.goodFor}</p> : null}

            <h2 className="font-semibold">المهارات</h2>
            <ul className="list-disc ps-5">
              {f.skills.map((s) => (
                <li key={s.name}>{s.name}</li>
              ))}
            </ul>

            <h2 className="font-semibold">مشاريع تبدأ بيها</h2>
            <ul className="space-y-2">
              {f.starterProjects.map((p) => (
                <li key={p.title} className="border-s-4 border-primary ps-3">
                  <strong>{p.title}</strong>
                  {p.brief ? <p>{p.brief}</p> : null}
                  <p className="text-muted-foreground">تسلّم إيه: {p.deliverable}</p>
                  {p.hours ? <p className="text-muted-foreground text-sm">تقدير الوقت (من تيم البحث، مش مقاس): {hoursAr(p.hours)}</p> : null}
                </li>
              ))}
            </ul>

            <h2 className="font-semibold">تلاقي أول شغلانة فين</h2>
            <ul className="list-disc ps-5">
              {f.whereToFindWork.map((w) => (
                <li key={w.name}>
                  {w.url ? (
                    <a href={w.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                      {w.name}
                    </a>
                  ) : (
                    w.name
                  )}
                  {w.notes ? ` — ${w.notes}` : null}
                  {w.sources.length ? (
                    <div className="text-sm">
                      المصدر: <SourceList sources={w.sources} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>

            <h2 className="font-semibold">الفلوس</h2>
            {f.payEvidence.length ? (
              <ul className="list-disc ps-5" data-testid="pay-evidence">
                {f.payEvidence.map((pe) => (
                  <li key={pe.claim}>
                    {pe.claim}
                    <div className="text-sm">
                      المصدر: <SourceList sources={pe.sources} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">مفيش أرقام عن الأسعار أو الدخل لحد ما تيجي بمصدر موثوق وتاريخ.</p>
            )}

            {open ? null : (
              <>
                <h2 className="font-semibold">جاهز لأول شغلانة؟</h2>
                <ul className="list-disc ps-5">
                  {f.checklist.map((c) => (
                    <li key={c.id}>{c.text}</li>
                  ))}
                </ul>
              </>
            )}

            {f.warnings.length ? (
              <>
                <h2 className="font-semibold">خلي بالك</h2>
                <ul className="list-disc ps-5">
                  {f.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </>
            ) : null}

            {f.sources.length ? (
              <>
                <h2 className="font-semibold">تتعلم منين (مصادر)</h2>
                <ul className="list-disc ps-5">
                  {f.sources.map((s) => (
                    <li key={s.id}>
                      <SourceLink source={s} />
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </details>
      ))}

      <details className="rounded-lg border bg-card p-4">
        <summary className="min-h-11 cursor-pointer text-lg font-semibold">كل المصادر ({library.sources.length})</summary>
        <ol className="mt-3 list-decimal space-y-1 ps-5">
          {library.sources.map((s) => (
            <li key={s.id}>
              <SourceLink source={s} />
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
