/**
 * Data retention default (owner decision via lead, 2026-12-18): config-driven, 12 months after the cohort ends,
 * and deletion any time on request. Still a draft pending legal review.
 */
export const DEFAULT_RETENTION_MONTHS = 12;

export function retentionMonths(env: string | undefined = process.env.DATA_RETENTION_MONTHS): number {
  const n = Number(env);
  return Number.isInteger(n) && n >= 1 && n <= 120 ? n : DEFAULT_RETENTION_MONTHS;
}

export function retentionPhraseAr(months: number): string {
  if (months === 1) return "شهر واحد";
  if (months === 2) return "شهرين";
  if (months >= 3 && months <= 10) return `${months} شهور`;
  return `${months} شهر`;
}
