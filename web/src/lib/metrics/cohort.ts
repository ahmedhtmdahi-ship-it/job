export type CohortMember = {
  id: string;
  enrolledAt: string;
  firstPaidAt: string | null;
  consent: boolean;
};

export type CohortWindowKey = "d30" | "d60" | "d90";

export type CohortPayout = {
  size: number;
  eligible: Record<CohortWindowKey, number>;
  paid: Record<CohortWindowKey, number | null>;
  rate: Record<CohortWindowKey, number | null>;
  suppressed: boolean;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const WINDOWS: ReadonlyArray<{ key: CohortWindowKey; days: number }> = [
  { key: "d30", days: 30 },
  { key: "d60", days: 60 },
  { key: "d90", days: 90 },
];

function utcDay(iso: string): number {
  const match = ISO_DATE.exec(iso);
  if (!match) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  return Math.floor(ms / MS_PER_DAY);
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function cohortPayout(
  members: CohortMember[],
  asOf: string,
  minCohort = 5,
): CohortPayout {
  const asOfDay = utcDay(asOf);

  const parsed = members.map((member) => ({
    consent: member.consent === true,
    enrolled: utcDay(member.enrolledAt),
    firstPaid: member.firstPaidAt === null ? null : utcDay(member.firstPaidAt),
  }));

  const consenting = parsed.filter((member) => member.consent);
  const size = consenting.length;
  const suppressed = size < minCohort;

  const eligible: Record<CohortWindowKey, number> = {
    d30: 0,
    d60: 0,
    d90: 0,
  };
  const paid: Record<CohortWindowKey, number> = {
    d30: 0,
    d60: 0,
    d90: 0,
  };

  for (const member of consenting) {
    const age = asOfDay - member.enrolled;
    for (const window of WINDOWS) {
      if (age < window.days) {
        continue;
      }
      eligible[window.key] += 1;
      if (
        member.firstPaid !== null &&
        member.firstPaid >= member.enrolled &&
        member.firstPaid <= asOfDay &&
        member.firstPaid - member.enrolled <= window.days
      ) {
        paid[window.key] += 1;
      }
    }
  }

  if (suppressed) {
    return {
      size,
      eligible,
      paid: { d30: null, d60: null, d90: null },
      rate: { d30: null, d60: null, d90: null },
      suppressed: true,
    };
  }

  return {
    size,
    eligible,
    paid,
    rate: {
      d30: eligible.d30 === 0 ? null : round3(paid.d30 / eligible.d30),
      d60: eligible.d60 === 0 ? null : round3(paid.d60 / eligible.d60),
      d90: eligible.d90 === 0 ? null : round3(paid.d90 / eligible.d90),
    },
    suppressed: false,
  };
}
