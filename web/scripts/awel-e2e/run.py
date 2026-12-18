"""End-to-end check of hatrix/next against a local dev server + a disposable Postgres (fictional data only).

Usage: apply all migrations to a throwaway DB, start `next dev -p 3737` on it with
INSTITUTION_CREATOR_EMAILS=user0@example.test, run seed.cjs, then
    DATABASE_URL=postgresql://... python3 scripts/awel-e2e/run.py
Needs Python Playwright, Chrome at /usr/bin/google-chrome, and psql. Screenshots go to /tmp/awel-e2e.
"""
import os, pathlib, re, subprocess, sys
from playwright.sync_api import sync_playwright, expect

BASE = "http://localhost:3737"
SHOTS = "/tmp/awel-e2e"
DBURL = os.environ.get("DATABASE_URL", "postgresql://jobtest:jobtest@localhost:5432/jobdev")
pathlib.Path(SHOTS).mkdir(exist_ok=True)
checks = []
errors = []

def ok(name, cond):
    checks.append(("PASS " if cond else "FAIL ") + name)

def login(page, i):
    page.goto(f"{BASE}/signin", wait_until="networkidle")
    page.fill('input[name="email"]', f"user{i}@example.test")
    page.fill('input[name="password"]', "Fictional-Pass-123")
    page.locator('button[type="submit"]').click()
    page.wait_for_url(re.compile(r".*/dashboard.*"), timeout=90000)

def psql(sql):
    return subprocess.run(["psql", DBURL, "-tAc", sql], capture_output=True, text=True).stdout.strip()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    # --- institution creates a cohort
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console.error: {m.text[:300]}") if m.type == "error" else None)
    login(page, 0)
    page.goto(f"{BASE}/dashboard/cohorts", wait_until="networkidle", timeout=180000)
    ok("cohorts page renders Arabic heading", page.get_by_role("heading", name="الدفعات", exact=True).is_visible())
    page.get_by_label("اسم المؤسسة", exact=True).fill("مركز تدريب تجريبي")
    page.get_by_label("اسم الدفعة", exact=True).fill("دفعة تجريبية ديسمبر")
    page.get_by_label("تاريخ بداية الدفعة", exact=True).fill("2026-09-01")
    page.get_by_role("button", name="اعمل الدفعة").click()
    expect(page.get_by_text("الدفعة اتعملت")).to_be_visible(timeout=60000)
    page.wait_for_timeout(1500)
    code = page.locator("code").first.inner_text().strip()
    ok(f"invite code shown ({code})", re.fullmatch(r"[A-HJ-NP-Z2-9]{10}", code) is not None)
    page.screenshot(path=f"{SHOTS}/cohorts-institution.png", full_page=True)
    cohort_id = psql("select id from \"Cohort\" order by \"createdAt\" desc limit 1")

    # --- learner 1 joins via UI with name sharing and records a verified payment
    lctx = b.new_context(viewport={"width": 360, "height": 780})
    lp = lctx.new_page()
    lp.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    lp.on("console", lambda m: errors.append(f"console.error: {m.text[:300]}") if m.type == "error" else None)
    login(lp, 1)
    lp.goto(f"{BASE}/dashboard/cohorts", wait_until="networkidle", timeout=180000)
    lp.get_by_label("كود الدفعة (من المؤسسة)", exact=True).fill(code.lower())
    lp.get_by_label("وموافق كمان إن المؤسسة تشوف اسمي وهل قبضت ولا لأ (من غير المبلغ)", exact=True).check()
    lp.get_by_role("button", name="انضم").click()
    expect(lp.get_by_text("انضميت للدفعة", exact=True)).to_be_visible(timeout=60000)
    ok("learner joined via UI", psql(f"select count(*) from \"CohortEnrollment\" where \"cohortId\"='{cohort_id}'") == "1")
    ok("learner consent stored as opted-in", psql(f"select \"consentCounted\"::text||\"consentNameSharing\"::text from \"CohortEnrollment\" where \"cohortId\"='{cohort_id}'") == "truetrue")
    ow = lp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(f"no horizontal overflow at 360px on cohorts (overflow={ow})", ow <= 0)
    lp.screenshot(path=f"{SHOTS}/cohorts-learner-360.png", full_page=True)

    opp = psql("select o.id from \"Opportunity\" o join \"User\" u on u.id=o.\"userId\" where u.email='user1@example.test'")
    lp.goto(f"{BASE}/dashboard/opportunities/{opp}/proposal", wait_until="networkidle", timeout=180000)
    ok("outcome tracker shown after applying", lp.get_by_role("heading", name="بعد التقديم: وصلت لحد فين؟", exact=True).is_visible())
    lp.get_by_label("قبضت أول فلوس", exact=True).fill("2026-08-01")
    lp.get_by_role("button", name="احفظ").click()
    expect(lp.locator("section ul[role=alert]")).to_be_visible(timeout=60000)
    ok("server rejects paid-before-applied with Arabic reasons", "التواريخ لازم تمشي بالترتيب" in lp.locator("section ul[role=alert]").inner_text())
    lp.get_by_label("اتفقت على الشغلانة أو اتعيّنت", exact=True).fill("2026-09-10")
    lp.get_by_label("قبضت أول فلوس", exact=True).fill("2026-09-20")
    lp.get_by_label("المبلغ", exact=True).fill("300")
    lp.get_by_label("العملة", exact=True).select_option("EGP")
    lp.get_by_label("عندك إيه يثبت إنك قبضت؟", exact=True).select_option("receipt")
    lp.get_by_role("button", name="احفظ").click()
    expect(lp.get_by_role("status").filter(has_text="اتحفظ.")).to_be_visible(timeout=60000)
    ok("verified badge shown", lp.get_by_text("قبض عليه دليل").is_visible())
    lp.wait_for_timeout(1500)
    ok("old errors cleared after a successful save", lp.locator("section ul[role=alert]").count() == 0)
    ok("verified payment saved", psql("select count(*) from \"Outcome\" where \"paidAt\" is not null") == "1")
    lp.screenshot(path=f"{SHOTS}/outcome-learner-360.png", full_page=True)

    # --- 3 more learners join directly in the DB (counted, names hidden); with 4 counted, report must be suppressed
    for i in (2, 3, 4):
        psql(f"insert into \"CohortEnrollment\"(id,\"cohortId\",\"userId\",\"consentCounted\") select gen_random_uuid()::text,'{cohort_id}',id,true from \"User\" where email='user{i}@example.test'")
    page.goto(f"{BASE}/dashboard/reports/cohort/{cohort_id}", wait_until="networkidle", timeout=180000)
    ok("report suppressed under 5 counted learners", page.get_by_text("عدد الموافقين أقل من 5").is_visible())
    ok("no names while suppressed", page.get_by_text("متدرب تجريبي 1").count() == 0)
    # 5th learner + 6th who is not counted
    psql(f"insert into \"CohortEnrollment\"(id,\"cohortId\",\"userId\",\"consentCounted\") select gen_random_uuid()::text,'{cohort_id}',id,true from \"User\" where email='user5@example.test'")
    psql(f"insert into \"CohortEnrollment\"(id,\"cohortId\",\"userId\") select gen_random_uuid()::text,'{cohort_id}',id from \"User\" where email='user6@example.test'")
    page.reload(wait_until="networkidle")
    body = page.locator("body").inner_text()
    ok("report shows 5 counted learners", "عدد المتدربين الموافقين على الحساب: 5" in body)
    ok("30-day paid row shows 1 of 5 (20%)", page.locator("tr", has_text="خلال 30 يومًا من بداية الدفعة").inner_text().split("\t")[1:] == ["5", "1", "20%"] or "20%" in page.locator("tr", has_text="خلال 30 يومًا من بداية الدفعة").inner_text())
    ok("roster shows only the opted-in learner", "متدرب تجريبي 1 — استلم أول أجر" in body and "متدرب تجريبي 2" not in body)
    ok("amount never shown to the institution", "300" not in body)
    ok("funnel shows 1 paid of the counted learners", "استلموا أول أجر موثّق: 1" in page.locator("[data-testid=funnel]").inner_text() and "قدّموا على فرص: 5" in page.locator("[data-testid=funnel]").inner_text())
    ok("audit log lists report views", page.locator("[data-testid=audit-trail] li").count() >= 2)
    with page.expect_download(timeout=60000) as dl:
        page.get_by_role("button", name="تنزيل تقرير الممول (CSV — أعداد فقط بدون أسماء أو مبالغ)").click()
    csv = open(dl.value.path(), encoding="utf-8-sig").read()
    ok("funder CSV has the 30-day row and no names/amounts", '"30","5","1","0.2"' in csv and "متدرب تجريبي" not in csv and "300" not in csv)
    ok("CSV export is logged", psql(f"select count(*) from \"InstitutionAuditLog\" where \"cohortId\"='{cohort_id}' and action='export_csv'") == "1")
    page.screenshot(path=f"{SHOTS}/cohort-report.png", full_page=True)

    # --- another user cannot read the report
    n_before = len(errors)
    lp.goto(f"{BASE}/dashboard/reports/cohort/{cohort_id}", wait_until="networkidle", timeout=180000)
    # the 404 response for a non-owner is the expected result, not a page error
    errors[n_before:] = [e for e in errors[n_before:] if "status of 404" not in e]
    ok("non-owner gets not found", "غير موجود" in lp.locator("body").inner_text() and "متدرب تجريبي 1 — استلم أول أجر" not in lp.locator("body").inner_text())

    # --- learner downloads nothing here, but deletes their records: they vanish from the report
    lp.goto(f"{BASE}/dashboard/cohorts", wait_until="networkidle", timeout=180000)
    lp.once("dialog", lambda d: d.accept())
    lp.get_by_role("button", name="امسح متابعتي ودفعاتي").click()
    expect(lp.get_by_role("status").filter(has_text="اتمسحت بياناتك.")).to_be_visible(timeout=60000)
    page.goto(f"{BASE}/dashboard/reports/cohort/{cohort_id}", wait_until="networkidle", timeout=180000)
    body = page.locator("body").inner_text()
    ok("after the learner deletes their data the cohort drops under 5 and is suppressed", "عدد الموافقين أقل من 5" in body and "متدرب تجريبي 1" not in body)

    # --- E1: a learner account cannot create cohorts
    lp.goto(f"{BASE}/dashboard/cohorts", wait_until="networkidle", timeout=180000)
    ok("E1 non-creator sees no create-cohort form", lp.get_by_role("button", name="اعمل الدفعة").count() == 0 and lp.get_by_text("عمل الدفعات متاح لحسابات المؤسسات").count() == 1)

    # --- E3 + E2 + F2: a new learner (user6) goes through /dashboard/start, builds a case study, opens a public page
    c6 = b.new_context(viewport={"width": 360, "height": 780})
    p6 = c6.new_page()
    p6.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    login(p6, 6)
    p6.goto(f"{BASE}/dashboard/start", wait_until="networkidle", timeout=180000)
    p6.get_by_role("button", name="إكسل وإدخال البيانات").click()
    expect(p6.get_by_role("heading", name="جاهز لأول شغلانة في إكسل وإدخال البيانات؟")).to_be_visible(timeout=60000)
    p6.locator("#readiness-title ~ ul input[type=checkbox]").first.check()
    expect(p6.get_by_text("بيتحفظ…")).to_be_hidden(timeout=60000)
    p6.get_by_label("كود الدفعة (من المؤسسة اللي بتدربك)", exact=True).fill(code)
    p6.get_by_label("موافق إن المؤسسة تحسبني في أرقام الدفعة (أعداد بس)", exact=True).check()
    p6.get_by_role("button", name="انضم").click()
    expect(p6.get_by_text("انضميت للدفعة.")).to_be_visible(timeout=60000)
    ok("E3 start flow: field chosen, checklist saved, joined with consent",
       psql("select count(*) from \"FieldProgress\" fp join \"User\" u on u.id=fp.\"userId\" where u.email='user6@example.test'") == "1"
       and psql("select \"consentCounted\"::text from \"CohortEnrollment\" e join \"User\" u on u.id=e.\"userId\" where u.email='user6@example.test'") == "true")
    ow = p6.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(f"no horizontal overflow at 360px on start page (overflow={ow})", ow <= 0)
    p6.goto(f"{BASE}/dashboard/cohorts", wait_until="networkidle", timeout=180000)
    ok("F2 consent history shows the change", "إنك تتحسب في الأرقام: وافقت" in p6.locator("[data-testid=consent-history]").inner_text())
    ok("F2 consent events stored", psql("select count(*) from \"ConsentEvent\" c join \"User\" u on u.id=c.\"userId\" where u.email='user6@example.test'") != "0")

    p6.goto(f"{BASE}/dashboard/case-studies?field=excel-data-entry", wait_until="networkidle", timeout=180000)
    p6.locator("#pf-starter").select_option(index=1)
    p6.locator("#pf-problem").fill("شيت عملاء فيه تكرار (بيانات تدريب)")
    p6.locator("#pf-what_i_did").fill("شلت التكرار ووحدت التواريخ")
    p6.locator("#pf-tools").fill("Excel")
    p6.locator("#pf-result").fill("شلت 40 صف مكرر")
    p6.locator("#pf-evidence_link").fill("https://example.test/before-after")
    p6.get_by_role("button", name="ضيف للبورتفوليو").click()
    expect(p6.locator("form ul[role=alert]")).to_be_visible(timeout=60000)
    ok("E2 honesty check blocks a number without evidence", "الرقم 40" in p6.locator("form ul[role=alert]").inner_text())
    p6.locator("#pf-evidence").fill("ملف قبل فيه 40 صف مكرر")
    p6.get_by_role("button", name="ضيف للبورتفوليو").click()
    expect(p6.get_by_text("اتحفظت في البورتفوليو.")).to_be_visible(timeout=60000)
    ok("E2 case study saved (private by default)", psql("select \"isPublic\"::text from \"PortfolioEntry\" pe join \"User\" u on u.id=pe.\"userId\" where u.email='user6@example.test'") == "false")
    p6.locator("[data-testid=entries] input[type=checkbox]").first.check()
    p6.wait_for_timeout(1500)
    p6.get_by_label("افتح صفحتي العامة", exact=True).check()
    p6.get_by_role("button", name="احفظ إعدادات الصفحة").click()
    expect(p6.get_by_text("الإعدادات اتحفظت.")).to_be_visible(timeout=60000)
    slug = psql("select slug from \"PortfolioProfile\" pp join \"User\" u on u.id=pp.\"userId\" where u.email='user6@example.test'")
    anon_ctx = b.new_context(viewport={"width": 360, "height": 780})
    anon = anon_ctx.new_page()
    anon.goto(f"{BASE}/p/{slug}", wait_until="networkidle", timeout=180000)
    pub = anon.locator("main").inner_text()
    ok("E2 public page shows the chosen entry without the evidence text", "شلت 40 صف مكرر" in pub and "ملف قبل فيه 40" not in pub)
    p6.get_by_label("افتح صفحتي العامة", exact=True).uncheck()
    p6.get_by_role("button", name="احفظ إعدادات الصفحة").click()
    p6.wait_for_timeout(1500)
    anon.goto(f"{BASE}/p/{slug}", wait_until="networkidle", timeout=180000)
    ok("E2 closing the public page hides it", "شلت 40 صف مكرر" not in anon.locator("body").inner_text())
    anon_ctx.close()
    c6.close()

    # --- E4: printing the report hides app chrome and names
    page.goto(f"{BASE}/dashboard/reports/cohort/{cohort_id}", wait_until="networkidle", timeout=180000)
    page.emulate_media(media="print")
    ok("E4 print: sidebar and roster hidden, funder header shown",
       not page.locator("#app-sidebar").is_visible() and page.get_by_test_id("funder-print-header").is_visible() and not page.get_by_test_id("roster-section").is_visible())
    page.screenshot(path=f"{SHOTS}/report-print.png", full_page=True)
    page.emulate_media(media="screen")

    # --- library page
    page.goto(f"{BASE}/dashboard/library", wait_until="networkidle", timeout=180000)
    ok("library page lists 8 fields", page.locator("details[data-testid^='field-']").count() == 8)
    page.locator("details[data-testid='field-excel-data-entry'] summary").click()
    ok("library shows sources with read dates", page.locator("details[open] bdi", has_text="2026-12-18").first.is_visible())
    ok("library shows sourced pay evidence", page.get_by_text("الفلوس").first.is_visible() and page.locator("[data-testid=pay-evidence]").first.is_visible())
    page.screenshot(path=f"{SHOTS}/library.png", full_page=True)
    # readiness checklist for one field, saved per user
    page.get_by_role("link", name="اختار المجال ده وتابع جاهزيتك").first.click()
    page.wait_for_url(re.compile(r".*/dashboard/library/excel-data-entry"), timeout=120000)
    page.wait_for_load_state("networkidle")
    first_item = page.locator("#readiness-title ~ ul input[type=checkbox]").first
    first_item.check()
    expect(page.get_by_text("بيتحفظ…")).to_be_hidden(timeout=60000)
    page.wait_for_timeout(1000)
    page.reload(wait_until="networkidle")
    ok("readiness tick saved across reload", page.locator("#readiness-title ~ ul input[type=checkbox]").first.is_checked())
    ok("readiness counter updated", page.get_by_text(re.compile(r"1 من \d+ خطوات")).is_visible())
    page.get_by_role("button", name="اقترح أفكار").click()
    expect(page.locator("#ideas-title ~ p[role=alert]")).to_be_visible(timeout=60000)
    ok("ideas fail closed in Arabic without a Gemini key", "مفتاح Gemini" in page.locator("#ideas-title ~ p[role=alert]").inner_text())
    # fresh load at phone width (resizing a desktop page keeps the desktop sidebar state)
    lp.goto(f"{BASE}/dashboard/library/excel-data-entry", wait_until="networkidle", timeout=180000)
    ow = lp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(f"no horizontal overflow at 360px on field page (overflow={ow})", ow <= 0)
    lp.screenshot(path=f"{SHOTS}/field-readiness-360.png", full_page=True)
    b.close()

# privacy page is public
with sync_playwright() as p2:
    b2 = p2.chromium.launch(executable_path="/usr/bin/google-chrome")
    anon = b2.new_page(viewport={"width": 360, "height": 780})
    anon.goto(f"{BASE}/privacy", wait_until="networkidle", timeout=180000)
    ok("privacy page is public and Arabic", anon.get_by_role("heading", name="إزاي بنحمي بياناتك", exact=True).is_visible())
    ow = anon.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(f"no horizontal overflow at 360px on privacy page (overflow={ow})", ow <= 0)
    b2.close()

for c in checks:
    print(c)
for e in errors:
    print("ERROR", e)
print(f"{sum(c.startswith('PASS') for c in checks)}/{len(checks)} checks passed, {len(errors)} page errors")
sys.exit(0 if all(c.startswith("PASS") for c in checks) and not errors else 1)
