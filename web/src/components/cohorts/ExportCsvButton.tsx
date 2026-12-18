"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { exportCohortCsv } from "@/actions/cohort.actions";

export default function ExportCsvButton({ cohortId }: { cohortId: string }) {
  const t = useTranslations("cohorts");
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="space-y-1 print:hidden">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError("");
            const r = await exportCohortCsv(cohortId);
            if (!r.ok) {
              setError(t("error_failed"));
              return;
            }
            // BOM so Excel opens Arabic text correctly
            const url = URL.createObjectURL(new Blob(["\ufeff" + r.csv], { type: "text/csv;charset=utf-8" }));
            const a = document.createElement("a");
            a.href = url;
            a.download = r.filename;
            a.click();
            URL.revokeObjectURL(url);
          })
        }
      >
        {t("exportCsv")}
      </Button>
      {error ? <p role="alert" className="text-destructive text-sm">{error}</p> : null}
    </div>
  );
}
