/**
 * E1: who may run cohorts. Default deny.
 * Only accounts whose email is listed in INSTITUTION_CREATOR_EMAILS (comma-separated,
 * case-insensitive) may create institutions and cohorts. Empty or missing => nobody.
 */
export function institutionCreatorEmails(env: string | undefined = process.env.INSTITUTION_CREATOR_EMAILS): Set<string> {
  return new Set(
    (env ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => /^[^\s@]+@[^\s@]+$/.test(e)),
  );
}

export function canCreateInstitution(email: string | null | undefined, env?: string): boolean {
  if (!email) return false;
  return institutionCreatorEmails(env).has(email.trim().toLowerCase());
}
