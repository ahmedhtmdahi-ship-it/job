"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { generateFieldIdeas } from "@/actions/ideas.actions";
import type { FieldIdea } from "@/lib/ideas/core";

const ERRORS: Record<string, string> = {
  providerUnavailable: "الذكاء الاصطناعي مش متاح دلوقتي (أو مفتاح Gemini مش متظبط في الإعدادات). جرّب بعدين.",
  noValidIdeas: "الأفكار اللي طلعت ما عدّتش الفحص (لازم تبقى مبنية على المكتبة ومن غير كلام عن فلوس). جرّب تاني.",
  invalid: "الكلام اللي كتبته طويل أو مش سليم.",
  notFound: "المجال ده مش موجود.",
};

export default function IdeasPanel({ fieldId }: { fieldId: string }) {
  const [interest, setInterest] = useState("");
  const [ideas, setIdeas] = useState<FieldIdea[]>([]);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const run = () => {
    setError("");
    start(async () => {
      const r = await generateFieldIdeas({ fieldId, interest });
      if (!r.ok) {
        setIdeas([]);
        setError(ERRORS[r.error] ?? ERRORS.providerUnavailable);
        return;
      }
      setIdeas(r.ideas);
      setRejectedCount(r.rejected.length);
    });
  };

  return (
    <section dir="rtl" className="space-y-3 rounded-lg border p-4" aria-labelledby="ideas-title">
      <h2 id="ideas-title" className="text-lg font-semibold">اقترح عليا أفكار مشاريع</h2>
      <p className="text-muted-foreground text-sm">
        الأفكار بيكتبها الذكاء الاصطناعي من محتوى المكتبة بس، وكل فكرة مكتوب جنبها مبنية على إيه. ما بنبعتش اسمك ولا بياناتك، بنبعت اللي هتكتبه هنا بس.
      </p>
      <label htmlFor="ideas-interest" className="block font-medium">إنت مهتم بإيه؟ (اختياري)</label>
      <input
        id="ideas-interest"
        className="w-full min-h-11 rounded border bg-background p-2"
        maxLength={200}
        value={interest}
        onChange={(e) => setInterest(e.target.value)}
        placeholder="مثلاً: محلات الأكل في منطقتي"
      />
      <Button type="button" className="min-h-11" disabled={pending} onClick={run}>
        {pending ? "بيفكّر…" : "اقترح أفكار"}
      </Button>
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      {ideas.length ? (
        <ol className="list-decimal space-y-3 ps-5" data-testid="ideas">
          {ideas.map((idea) => (
            <li key={idea.title}>
              <strong>{idea.title}</strong>
              <ul className="list-disc ps-5">
                {idea.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <p>تسلّم إيه: {idea.deliverable}</p>
              <p className="text-muted-foreground text-sm">مبنية على: {idea.basedOn}</p>
            </li>
          ))}
        </ol>
      ) : null}
      {ideas.length && rejectedCount ? (
        <p className="text-muted-foreground text-sm">اتشالت {rejectedCount} من الأفكار علشان ما عدّتش الفحص.</p>
      ) : null}
    </section>
  );
}
