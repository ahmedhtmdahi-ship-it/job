// Local seed for scripts/awel-e2e/run.py: fictional users (@example.test) only. Deletes and recreates them.
// Usage: DATABASE_URL=postgresql://... node scripts/awel-e2e/seed.cjs
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const db = new PrismaClient();
(async () => {
  await db.user.deleteMany({ where: { email: { endsWith: "@example.test" } } });
  const hash = await bcrypt.hash("Fictional-Pass-123", 10);
  const ids = [];
  for (let i = 0; i < 7; i++) {
    const u = await db.user.create({ data: { name: i === 0 ? "مركز تدريب تجريبي" : `متدرب تجريبي ${i}`, email: `user${i}@example.test`, password: hash, locale: "ar" } });
    ids.push(u.id);
    if (i > 0) {
      const o = await db.opportunity.create({ data: { userId: u.id, sourceId: "paste", externalId: `e${i}`, canonicalUrl: `https://example.test/gig/${i}`, title: "تنظيف شيت عملاء (فرصة تجريبية)", description: "فرصة تجريبية للاختبار", jobType: "freelance", language: "ar", skills: ["Excel"] } });
      await db.proposal.create({ data: { userId: u.id, opportunityId: o.id, language: "ar", risks: [], platform: "paste", appliedAt: new Date("2026-09-05T10:00:00Z") } });
    }
  }
  console.log(JSON.stringify(ids));
  await db.$disconnect();
})();
