"use client";

import type { CohortPayout, CohortWindowKey } from "@/lib/metrics/cohort";

export type CohortReportLabels = {
  title: string;
  cohortLabel: string;
  asOfLabel: string;
  sizeLabel: string;
  window: string;
  eligible: string;
  paid: string;
  rate: string;
  d30: string;
  d60: string;
  d90: string;
  suppressed: string;
  demoBanner: string;
  print: string;
  notAvailable: string;
};

const WINDOWS: ReadonlyArray<{
  key: CohortWindowKey;
  label: "d30" | "d60" | "d90";
}> = [
  { key: "d30", label: "d30" },
  { key: "d60", label: "d60" },
  { key: "d90", label: "d90" },
];

function formatRate(value: number | null, notAvailable: string): string {
  if (value === null) {
    return notAvailable;
  }
  return `${Math.round(value * 100)}%`;
}

export default function CohortReport({
  cohortName,
  asOf,
  result,
  demo,
  labels,
}: {
  cohortName: string;
  asOf: string;
  result: CohortPayout;
  demo: boolean;
  labels: CohortReportLabels;
}) {
  return (
    <section dir="rtl" className="space-y-4 p-6">
      {demo ? (
        <p
          role="note"
          className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
        >
          {labels.demoBanner}
        </p>
      ) : null}

      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">{labels.title}</h1>
        <p className="text-sm">
          <span className="font-medium">{labels.cohortLabel}: </span>
          {cohortName}
        </p>
        <p className="text-sm">
          <span className="font-medium">{labels.asOfLabel}: </span>
          <bdi dir="ltr">{asOf}</bdi>
        </p>
        <p className="text-sm">
          <span className="font-medium">{labels.sizeLabel}: </span>
          {result.size}
        </p>
      </div>

      {result.suppressed ? (
        <p role="status" className="rounded-md border px-3 py-2 text-sm">
          {labels.suppressed}
        </p>
      ) : null}

      <table className="w-full border-collapse text-start text-sm">
        <thead>
          <tr>
            <th className="border-b px-3 py-2 text-start font-medium">
              {labels.window}
            </th>
            <th className="border-b px-3 py-2 text-start font-medium">
              {labels.eligible}
            </th>
            <th className="border-b px-3 py-2 text-start font-medium">
              {labels.paid}
            </th>
            <th className="border-b px-3 py-2 text-start font-medium">
              {labels.rate}
            </th>
          </tr>
        </thead>
        <tbody>
          {WINDOWS.map(({ key, label }) => {
            const paid = result.suppressed ? null : result.paid[key];
            const rate = result.suppressed ? null : result.rate[key];
            return (
              <tr key={key}>
                <td className="border-b px-3 py-2">{labels[label]}</td>
                <td className="border-b px-3 py-2">
                  {result.suppressed ? labels.notAvailable : result.eligible[key]}
                </td>
                <td className="border-b px-3 py-2">
                  {paid === null ? labels.notAvailable : paid}
                </td>
                <td className="border-b px-3 py-2">
                  {formatRate(rate, labels.notAvailable)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <button
        type="button"
        className="rounded-md border px-4 py-2 text-sm print:hidden"
        onClick={() => window.print()}
      >
        {labels.print}
      </button>
    </section>
  );
}
