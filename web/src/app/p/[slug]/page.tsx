import { notFound } from "next/navigation";
import { getFieldLibrary } from "@/lib/library";
import { publicPortfolio } from "@/lib/casestudies/service";
import { isLinkSection, templateFor } from "@/lib/casestudies/templates";

export const metadata = { title: "بورتفوليو — أول شغلانة", robots: { index: false } };

/** Public, opt-in portfolio page. Shows only entries the learner marked public. Evidence text is never shown. */
export default async function PublicPortfolio({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(slug)) notFound();
  const data = await publicPortfolio(slug);
  if (!data) notFound();
  const fields = getFieldLibrary().fields;
  return (
    <main dir="rtl" lang="ar" className="mx-auto max-w-2xl space-y-6 p-4 sm:p-8">
      <h1 className="text-2xl font-bold">{data.displayName || "بورتفوليو"}</h1>
      {data.entries.length === 0 ? <p className="text-muted-foreground">لسه مفيش شغل معروض هنا.</p> : null}
      {data.entries.map((e) => {
        const t = templateFor(e.fieldId);
        const values = (e.sections ?? {}) as Record<string, string>;
        return (
          <article key={e.id} className="space-y-2 rounded-lg border p-4">
            <h2 className="text-lg font-semibold">{e.title}</h2>
            <p className="text-muted-foreground text-sm">{fields.find((f) => f.id === e.fieldId)?.name ?? ""}</p>
            <dl className="space-y-2">
              {t.sections.filter((s) => (values[s.key] ?? "").trim()).map((s) => (
                <div key={s.key}>
                  <dt className="font-medium">{s.label_ar}</dt>
                  <dd className="[overflow-wrap:anywhere]">
                    {isLinkSection(s.key) && /^https?:\/\//i.test(values[s.key]) ? (
                      <a href={values[s.key]} target="_blank" rel="noopener noreferrer nofollow ugc" className="underline" dir="ltr">{values[s.key]}</a>
                    ) : (
                      values[s.key]
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        );
      })}
      <p className="text-muted-foreground text-sm">الصفحة دي معمولة على «أول شغلانة». صاحب الصفحة هو اللي اختار يعرض الشغل ده.</p>
    </main>
  );
}
