<div dir="rtl" align="right">

# التسليم — فرع `hatrix/next` (أول شغلانة)

- **التاريخ:** 18 ديسمبر 2026. الجلسة الأولى من 03:21 لـ 04:19 UTC، ووقفت بسبب حد الاستخدام. والجلسة التانية من 15:15 UTC (التوقيت حسب `date -u`).
- **مين:** تيم HATRIX (Claude كقائد ومراجع).
- **الفرع:** `hatrix/next`. **ما اترفعش أي حاجة على main، وما اتعملش merge ولا close لأي PR، وما اتلمسش أي فرع تاني.**
- **ملخص بالمصري:** المنتج دلوقتي بقى يتابع المتدرب لحد ما يقبض فعلًا (M4)، والهيئة بقى عندها دفعات حقيقية بكود دعوة وتقرير 30/60/90 يوم من بيانات حقيقية مش وهمية (M5). كمان اتضافت مكتبة المجالات بمصادر تيم البحث، ومعاها قايمة جاهزية لكل مجال وأفكار مشاريع بالذكاء الاصطناعي من المكتبة. والهيئة بقى عندها سجل اطلاع وتصدير CSV للممول، وفيه صفحة خصوصية. كل ده اتجرّب على قاعدة بيانات حقيقية وفي متصفح.

## 0) جاهزية التجربة (Pilot) — الجلسة التالتة (18 ديسمبر، 15:56 لحد 20:46 UTC)
**الهدف:** مؤسسة واحدة تشغّل دفعة من 20 لـ30 متدرب لمدة 6 أسابيع جوه التطبيق من الأول للآخر. **ده بقى ممكن ومتجرّب في المتصفح على نسخة الإنتاج** (`41/41`، تحت). المسار: المؤسسة تعمل الدفعة ← المتدرب ينضم ← يختار مجال ← يمشي على قايمة الجاهزية ← يكتب دراسات حالة لازم تعدّي فحص الصدق ← يسجّل تقديماته ونتايجها ← المؤسسة تطبع التقرير أو تنزّله.

| البند | الحالة | الـ commit | إزاي اتأكدنا |
| --- | --- | --- | --- |
| دمج محتوى PR #6 (M3.1) في `hatrix/next` (مش في main، والـ PR نفسه ما اتلمسش) | ✅ | `a857731` | اتحل تعارض `messages/{en,ar}.json` و`docs/PROPOSALS.md` (وشلنا ذكر Ollama). والاختبارات كلها خضرا |
| **E1** مين يقدر يعمل مؤسسة: ممنوع افتراضيًا، والمسموح بس الإيميلات اللي في `INSTITUTION_CREATOR_EMAILS` (مفصولة بفاصلة). والإيميل بيتقري من قاعدة البيانات مش من الجلسة | ✅ | `f044ea1` | اختبارات + قاعدة حقيقية + المتصفح |
| **F1** عدّ 30/60/90 يوم من `startDate` بتاع الدفعة، و`graduationDate` بقى اختياري (CHECK إنه مش قبل البداية) | ✅ | `0d9efe6` | اختبار للقبض أثناء الدفعة، واختبار ليوم 30 بالظبط، واختبار لدفعة من غير تاريخ نهاية |
| **F2** سجل موافقات `ConsentEvent` بيتضاف بس: trigger في القاعدة بيمنع أي تعديل، وبيتمسح مع الحساب بس. بيتسجّل عند الانضمام والتغيير والخروج ومسح البيانات، ومعاه نسخة النموذج. المتدرب بيشوفه وبينزل في التصدير | ✅ | `4116eb2` | قاعدة حقيقية: التعديل اترفض بـ `append-only` |
| **E2** البورتفوليو (M6): دراسة حالة من قوالب تيم البحث (`case_study_templates.json`، 8 قوالب، والتحقق 0 أخطاء، ومعاه قالب احتياطي)، وفحص الصدق شغال في الشاشة وعلى السيرفر، والشغل خاص افتراضيًا. وفيه صفحة عامة `/p/[slug]` بالاختيار، من غير الدليل | ✅ | `9c9ccc3` و`35a0344` | الوحدات + المتصفح |
| **E3** أول دخول: `/dashboard/start` (مجال ← قايمة ← انضمام بالكود والموافقة). وأي حساب جديد بيروحها بعد التسجيل | ✅ | `6d8c4e6` | الوحدات + المتصفح |
| **E4** تقرير مطبوع للممول: الطباعة بتشيل القايمة والهيدر، وفيه عنوان رسمي، والأسامي وسجل الاطلاع ما بيتطبعوش. أعداد بس وبنفس قاعدة الإخفاء تحت 5 | ✅ | `1f6a02c` و`ad8e92e` | اختبار الصفحة + طباعة في المتصفح (`emulate_media(print)`) |
| **E5** مسح الحساب كله (شوف القسم 4 للي مش متغطي) | ✅ | `1d48187` و`aa5eec4` | قاعدة حقيقية: متدرب مشي في المسار كله واتمسح، وكل الجداول بقت 0 |
| صفحة M5 الوهمية القديمة بقت بتحوّل لـ `/dashboard/cohorts`. وملف `demoCohort.ts` فضل علشان اختبار بيستخدمه | ✅ | `56e4b1f` | اختبار |
| مدة الاحتفاظ بالبيانات من `DATA_RETENTION_MONTHS` (الافتراضي 12 شهر بعد نهاية الدفعة)، ومكتوبة في صفحة الخصوصية كمسودة. واسم المسؤول عن البيانات مكانه فاضي وباين. **المسح الأوتوماتيك بعد المدة ما اتبناش** ومكتوب كده | ✅ (العرض بس) | `b89bdeb` | اختبار |
| الصياغة: اقتراحات تيم البحث (`0c32295`) اتطبقت حسب القاعدة: عامية مصرية للمتدرب، وعربي رسمي بسيط للمؤسسة والممول، و«مؤسسة» بدل «هيئة» | ✅ | `67b5c5b` و`ad8e92e` | اختبارات النصوص |
| **E6** ملف القفل: `npm ci` كان بيفشل وبقى شغال | ✅ | `f6399e5` | فولدر نضيف: قبل `EUSAGE`، وبعد `added 886 packages`، exit 0 |
| **E6** تحذير hydration بتاع Radix | ⬜ ما اتصلّحش | — | بيظهر في `next dev` بس وأحيانًا. نسخة الإنتاج `0 page errors` |

**نتيجة المتصفح النهائية على نسخة الإنتاج** (`next build` ← EXIT 0، وبعدين `next start`، والكود من `f6399e5` ماعدا ملف القفل، والتشغيل كان بعد `ad8e92e`):
```
PASS cohorts page renders Arabic heading
PASS invite code shown (FHV77F7JYF)
PASS learner joined via UI
PASS learner consent stored as opted-in
PASS no horizontal overflow at 360px on cohorts (overflow=0)
PASS outcome tracker shown after applying
PASS server rejects paid-before-applied with Arabic reasons
PASS verified badge shown
PASS old errors cleared after a successful save
PASS verified payment saved
PASS report suppressed under 5 counted learners
PASS no names while suppressed
PASS report shows 5 counted learners
PASS 30-day paid row shows 1 of 5 (20%)
PASS roster shows only the opted-in learner
PASS amount never shown to the institution
PASS funnel shows 1 paid of the counted learners
PASS audit log lists report views
PASS funder CSV has the 30-day row and no names/amounts
PASS CSV export is logged
PASS non-owner gets not found
PASS after the learner deletes their data the cohort drops under 5 and is suppressed
PASS E1 non-creator sees no create-cohort form
PASS E3 start flow: field chosen, checklist saved, joined with consent
PASS no horizontal overflow at 360px on start page (overflow=0)
PASS F2 consent history shows the change
PASS F2 consent events stored
PASS E2 honesty check blocks a number without evidence
PASS E2 case study saved (private by default)
PASS E2 public page shows the chosen entry without the evidence text
PASS E2 closing the public page hides it
PASS E4 print: sidebar and roster hidden, funder header shown
PASS library page lists 8 fields
PASS library shows sources with read dates
PASS library shows sourced pay evidence
PASS readiness tick saved across reload
PASS readiness counter updated
PASS ideas fail closed in Arabic without a Gemini key
PASS no horizontal overflow at 360px on field page (overflow=0)
PASS privacy page is public and Arabic
PASS no horizontal overflow at 360px on privacy page (overflow=0)
41/41 checks passed, 0 page errors
```

## 1) خريطة المراحل (اتعمل إيه وإيه الناقص)
اتعمل fetch للفروع (`--depth=50`)، وكل فرع من دول اتعمل من main (`380492c`، دمج PR #5):

| المرحلة | الفرع | الحالة | ملاحظة |
| --- | --- | --- | --- |
| M0 لحد M2 (JobSync + عربي RTL + مصادر الفرص) | `m0-jobsync`, `m1-*`, `m2-sources` | **في main** | 0 commits زيادة عن main |
| M3 (العروض + بوابة الصدق) | `m3-proposals` | **في main** (PR #5) | |
| M3.1 (جمل بمراجع + تأكيد كلام المستخدم) | `m31-proposals` (PR #6، **draft، مفتوح**) | **مستني حاتم** | GitHub بيقول `mergeable_state: clean` على main. لو اتدمج مع `hatrix/next` فيه تعارض بسيط في `web/messages/en.json` بس (اتجرّب محليًا ومن غير ما يترفع) |
| M5 جزء 1 (حساب 30/60/90 + صفحة بداتا وهمية) | `hatrix/m5-cohort-metrics` | **اتدمج في hatrix/next** | |
| شيل Ollama (قرار حاتم 14 ديسمبر) | `hatrix/remove-ollama` | **اتدمج في hatrix/next** | |
| نسخة الديسكتوب القديمة | `codex/job-desktop-0.3` | ما اتلمسش | مش جزء من تطبيق الويب |
| M6.0 (معالج البورتفوليو) | — | **مش على GitHub** | الـ6 patches عند GLM لسه |
| M4 (المتابعة لحد القبض) | `hatrix/next` | **اتعمل دلوقتي** | تحت |
| M5 بداتا حقيقية (هيئات ودفعات وموافقة) | `hatrix/next` | **اتعمل دلوقتي** | تحت |
| مكتبة المجالات | `hatrix/next` | **اتعملت دلوقتي** | تحت |
| M6.1، M8 (صفحة الخصوصية، تصدير ومسح البيانات)، النشر | — | **ناقص** | |

**نقطة بداية `hatrix/next`:** main + دمج `hatrix/m5-cohort-metrics` + دمج `hatrix/remove-ollama`. أما M3.1 فـ**ما اتدمجش** علشان القرار في PR #6 بتاعك.

## 2) اللي اتعمل على `hatrix/next` (الـcommits)
| commit | إيه |
| --- | --- |
| `3c4aa81` و`13dd1d4` | دمج فرعي M5 جزء 1 وشيل Ollama |
| `44ef561` | مكتبة المجالات (schema v1، نفس schema تيم البحث) + صفحة `/dashboard/library` + الجاهزية وفحص الصدق (اتنقلوا من النسخة الخفيفة اللي متجرّبة) |
| `4d7a3ba` | **M4:** جدول `Outcome` + migration فيها قواعد CHECK في القاعدة نفسها (القبض لازم مبلغ أكبر من صفر وعملة وطريقة تأكيد، والتواريخ بالترتيب)، وقواعد المراحل، والحفظ لصاحب الحساب بس مع حماية من الكتابة فوق تعديل حد تاني (`version`)، والربط بين M4 وM5 |
| `38428ca` | **M4 واجهة:** «بعد التقديم: وصلت لحد فين؟» في صفحة العرض بعد ما المستخدم يسجّل إنه قدّم |
| `3f90142` | **M5 بداتا حقيقية:** جداول `Institution` و`Cohort` و`CohortEnrollment` (الافتراضي: مش محسوب واسمه مش ظاهر)، والانضمام بكود دعوة، وتقرير الدفعة لصاحب الهيئة بس. ومعاه اختبار على Postgres حقيقي |
| `3bd8389` | صفحة `/dashboard/cohorts` (المتدرب ينضم بالكود ويختار الموافقة، والهيئة تعمل دفعة وتاخد الكود) وصفحة التقرير الحقيقي `/dashboard/reports/cohort/[id]` |
| `364c533` | روابط «الدفعات» و«مكتبة المجالات» في القايمة الجانبية |
| `d2db818` | تصليحات وصول (label مربوط بكل خانة) + مسح رسايل الغلط بعد الحفظ الناجح + سكريبت فحص في المتصفح `web/scripts/awel-e2e/` |
| `b32347a` | استخدام مكتبة تيم البحث (8 مجالات، 31 مصدر) |
| `549fb98` | تحديث فحص المتصفح |
| `4f54f40` | **M8 (جزء):** المتدرب يقدر ينزّل أو يمسح متابعته ودفعاته (بعد ما يأكد). والمسح بيشيله من تقارير الهيئات على طول |
| `c061241` و`2be6f9f` | **قايمة الجاهزية لكل مجال** في صفحة `/dashboard/library/[fieldId]`، متحفظة لكل مستخدم (جدول `FieldProgress`)، وداخلة في التنزيل والمسح |
| **الجلسة التانية:** | |
| `a29ca8a` | **E6 سجل اطلاع الهيئة:** كل فتح أو تنزيل للتقرير بيتسجّل بالأعداد بس، وفيه CHECK إن التقرير المستخبي ما يتسجلش إنه أظهر أسامي. **E3 تصدير CSV للممول:** أعداد ونسب بس، والمستخبي بيطلع `SUPPRESSED (n<5)`، ومحمي من حقن المعادلات في Excel |
| `eaecb03` و`5dfff90` و`b1f56ee` | **صفحة خصوصية عامة** `/privacy` بالعربي، بتقول اللي التطبيق بيعمله فعلًا بس (مسودة لحد المراجعة القانونية)، ولينك ليها من صفحة الدفعات وصفحة التسجيل |
| `45959c4` | التقرير المستخبي بقى بيخبّي «المؤهلين» كمان (زي ملف CSV) |
| `7e48848` و`518407e` | **A3 أفكار مشاريع بالذكاء الاصطناعي** في صفحة المجال. بنبعت لـ Gemini محتوى المكتبة واللي المتدرب بيكتبه في الخانة بس. كل فكرة لازم تقول مبنية على أنهي مشروع أو مهارة من المكتبة، وأي فكرة فيها كلام عن فلوس أو مش من المكتبة بتترفض. ولو مفيش مفتاح، بيقفل ويقول ده بالعربي. وكل نداء بيتسجّل كـ `field_ideas`. وصفحة الخصوصية بتقول ده |
| `7601240` | فحص المتصفح بقى بيغطي كل ده |
| `6851ce9` | **مراحل الدفعة في التقرير وفي CSV:** قدّم، اترد عليه، انترفيو، اتعيّن، قبض. العدد في كل مرحلة للمحسوبين بس، وبيشمل اللي وصلها أو عدّاها. وأي متابعة فيها غلط ما بتتحسبش. وكله بيستخبّى لو المحسوبين أقل من 5 |

### قواعد الخصوصية والصدق اللي اتطبقت
- الهيئة **ما بتشوفش المبلغ أبدًا**. بتشوف أعداد بس.
- المتدرب **مش محسوب** غير لو وافق (`consentCounted`، الافتراضي false). و**اسمه مش ظاهر** غير لو وافق كمان (`consentNameSharing`). وفيه CHECK في القاعدة إن الاسم ما يظهرش من غير موافقة الحساب.
- لو المحسوبين أقل من 5: كل الأرقام والأسامي بتستخبّى.
- القبض **ما بيتحسبش** غير لو المبلغ أكبر من صفر، والعملة معروفة، وطريقة التأكيد واحدة من 4 (إيصال، رسالة من العميل، سجل منصة، خطاب صاحب الشغل)، والتواريخ بالترتيب ومش في المستقبل. والقاعدة بتتأكد تاني بـ CHECK.
- المكتبة: أي رقم عن فلوس لازم يبقى معاه مصدر. والملف اللي ما يعدّيش الفحص بيترفض في الاختبارات.
- سجل الاطلاع فيه أعداد بس، من غير أي بيانات عن المتدربين. وملف CSV ما فيهوش أسامي ولا مبالغ.
- أفكار الذكاء الاصطناعي: ما بنبعتش اسم ولا إيميل ولا متابعة. وأي فكرة فيها فلوس أو مش مبنية على المكتبة بتترفض.

## 3) الأوامر اللي اتشغّلت ونتايجها الحقيقية
البيئة: Node v22.23.5، و PostgreSQL 16 محلي (قاعدة مؤقتة)، و Chrome headless.

**التسطيب:** `npm ci` **فشل**: `Missing: @swc/helpers@0.5.24 from lock file`. معناه إن ملف القفل (`package-lock.json`) مش متطابق مع نسخة npm هنا. فاشتغلنا بـ `npm install --ignore-scripts`، وبعدين رجّعنا `package-lock.json` زي ما كان (**ما اتغيّرش في الريبو**). الاختلاف 9 سطور بس (dependency اختيارية لـ next-intl).

**Prisma:**
```
$ npx prisma generate            → ✔ Generated Prisma Client (v6.19.0)
$ npx prisma validate            → The schema at prisma/schema.prisma is valid 🚀
$ npx prisma migrate deploy      (Postgres 16 محلي، 7 migrations)
  → All migrations have been successfully applied.
$ npx prisma migrate diff --from-url <db> --to-schema-datamodel prisma/schema.prisma
  → مفيش أي فرق خاص بالجداول الجديدة. فيه فروق شكلية قديمة من main (default لتواريخ و FK) مش من الشغل ده.
```
فحص الـ CHECK يدويًا بـ psql: صف «قبض» من غير مبلغ اترفض (`Outcome_paid_needs_amount_and_proof`)، وتواريخ مش بالترتيب اترفضت (`Outcome_stage_dates_in_order`)، وطريقة تأكيد مش معروفة اترفضت (`Outcome_verification_method_known`). والصف السليم اتسجّل (`INSERT 0 1`).

**الاختبارات (vitest):**
- **قبل أي تعديل** (على `13dd1d4`، main + الفرعين المدموجين):
```
 Test Files  317 passed | 1 skipped (318)
      Tests  3795 passed | 12 skipped (3807)
EXIT 0
```
- **بعد التعديل:** شوف القسم 3ب تحت.
- الاختبارات الجديدة لوحدها:
```
__tests__/fieldLibrary.spec.tsx   7 tests  ✓
__tests__/readiness.spec.ts       6 tests  ✓
__tests__/outcomes.spec.ts       13 tests  ✓   (قواعد M4 + الربط مع M5 + الحفظ)
__tests__/OutcomeTracker.spec.tsx 3 tests  ✓   (الواجهة بالعربي)
__tests__/cohorts.spec.ts         6 tests  ✓
__tests__/CohortsHub.spec.tsx     4 tests  ✓
__tests__/awelPrivacy.spec.ts     2 tests  ✓   (تنزيل ومسح بيانات المتدرب)
__tests__/cohorts.db.spec.ts      1 test   ✓ على Postgres حقيقي (TEST_DATABASE_URL=... ) — ومن غيره بيتعمله skip
```
- `npx tsc --noEmit -p tsconfig.json` ← exit 0 (مفيش أخطاء).
- `npx eslint` على كل الملفات الجديدة والمعدّلة ← exit 0.

**فحص في متصفح حقيقي (نسخة الإنتاج):** `npx next build` ← `EXIT 0`، والتحذير الوحيد اللي طلع («Critical dependency» في مكتبة `unpdf` الخارجية) قديم. وبعدين `next start` على Postgres محلي، ومستخدمين وهميين `@example.test`. السكريبت `web/scripts/awel-e2e/run.py`، على commit `6851ce9`:
```
PASS cohorts page renders Arabic heading
PASS invite code shown (WD7BGB84Z9)
PASS learner joined via UI
PASS learner consent stored as opted-in
PASS no horizontal overflow at 360px on cohorts (overflow=0)
PASS outcome tracker shown after applying
PASS server rejects paid-before-applied with Arabic reasons
PASS verified badge shown
PASS old errors cleared after a successful save
PASS verified payment saved
PASS report suppressed under 5 counted learners
PASS no names while suppressed
PASS report shows 5 counted learners
PASS 30-day paid row shows 1 of 5 (20%)
PASS roster shows only the opted-in learner
PASS amount never shown to the institution
PASS funnel shows 1 paid of the counted learners
PASS audit log lists report views
PASS funder CSV has the 30-day row and no names/amounts
PASS CSV export is logged
PASS non-owner gets not found
PASS after the learner deletes their data the cohort drops under 5 and is suppressed
PASS library page lists 8 fields
PASS library shows sources with read dates
PASS library shows sourced pay evidence
PASS readiness tick saved across reload
PASS readiness counter updated
PASS ideas fail closed in Arabic without a Gemini key
PASS no horizontal overflow at 360px on field page (overflow=0)
PASS privacy page is public and Arabic
PASS no horizontal overflow at 360px on privacy page (overflow=0)
31/31 checks passed, 0 page errors
```
ونفس الفحص على `next dev` نجح كمان (`31/31`)، بس فيه 2 «page error» وهما تحذير الـ hydration اللي تحت.

ملحوظة صريحة: تحذير hydration mismatch بيظهر في `next dev` بس في الـ tooltip/dropdown بتوع القايمة اللي فوق (Radix). اتجرّب وطلع إنه **بيظهر كمان في صفحات ما اتلمستش خالص** (`/dashboard/questions` و`/dashboard/myjobs` و`/dashboard/tasks`)، يعني **مشكلة قديمة في الهيكل العام، مش من الشغل ده**. والسبب بالتحديد: الـ `id` اللي Radix بيحطه لزرار قايمة المستخدم (`ProfileDropdown`، «قائمة المستخدم») بيطلع مختلف بين السيرفر والمتصفح. ما اتصلّحش. وما بيظهرش في نسخة الإنتاج (`0 page errors` فوق).

**مكتبة تيم البحث:** الملف `docs/awel-shoghlana/library/fields.json` من hatrix-team (فرع `awel-shoghlana-research`، commit `8a0c0a1`) **عدّى الفحص** (0 أخطاء) بعد ما قاعدة الأرقام اتظبطت: الرقم في ملاحظة «تلاقي شغل فين» مسموح بس لو المكان ده معاه مصدر. وكل الأرقام عندهم كان ليها مصادر. فحص لينكات الـ31 مصدر بـ curl يوم 2026-12-18: 17 رجّعوا 200، و3 رجّعوا 302، و9 رجّعوا 403 (Upwork وFiverr وPeopleperhour وPayoneer وCanva، وغالبًا دي حماية ضد البوتات)، و**s53 (toloka.ai/annotator_apply) رجّع 404**، و**s21 (sis.gov.eg) ما ردّش**. الاتنين الأخيرين اتعلّم عليهم في الواجهة (`check_note_ar`)، ولازم تيم البحث يراجعهم. **ما اتغيّرش أي حاجة في hatrix-team.**

### 3ب) النتيجة النهائية للاختبارات كلها
`npx vitest run --reporter=dot --maxWorkers=2` على commit `f6399e5`:
```
 Test Files  331 passed | 3 skipped (334)
      Tests  3906 passed | 14 skipped (3920)
EXIT 0
```
الـ 3 ملفات اللي اتعملهم skip: واحد قديم، واتنين على قاعدة حقيقية (`cohorts.db.spec.ts` و`deleteAccount.db.spec.ts`)، ودول بيتعملهم skip من غير `TEST_DATABASE_URL`. ولما اتشغّلوا بالمتغير ده: `Test Files 2 passed (2)`، `Tests 2 passed (2)`.
- `npx tsc --noEmit -p tsconfig.json` ← exit 0.
- `npx eslint` على الـ44 ملف الجديدين والمعدّلين ← exit 0.
- `npx prisma migrate deploy` على قاعدة فاضية ← الـ9 migrations كلها اتطبقت. منهم 4 جداد: `outcomes` و`cohorts` و`field_progress` و`institution_audit_log`.

## 4) اللي **لسه ناقص**
- **مسح الحساب (E5) ما بيغطيش** حاجات JobSync القديمة اللي فيها سلاسل ربط طويلة: `Profile` (السير الذاتية وأقسامها والمهارات وخطابات التقديم)، و`Contact`، و`Question`، و`Automation`. لو المستخدم عنده أي حاجة منهم، المسح **ما بيتعملش خالص** وبتظهرله أساميهم. وكمان صاحب المؤسسة لازم يسلّم المؤسسة أو يقفلها الأول.
- **المسح الأوتوماتيك بعد مدة الاحتفاظ** ما اتبناش (لسه بإيد صاحب التطبيق).
- **نص الموافقة النهائي، واسم المسؤول عن البيانات**: محتاجين مراجعة قانونية. وصفحة الخصوصية متعلّمة إنها مسودة.
- **تحذير hydration في وضع التطوير** ما اتصلّحش (ما بيظهرش في الإنتاج).
- **مفيش CI على GitHub للفرع ده**، لأنه بيشتغل بس على PR لـ main، وما اتفتحش PR.
- **أفكار الذكاء الاصطناعي ما اتجرّبتش على Gemini حقيقي** (مفيش مفتاح).
- **مفيش نشر.**
- **ملحوظة تقنية:** النسخة المحلية من الريبو بقت shallow بعد ما السيرفر اترستر. اتأكدنا من GitHub (`compare main...hatrix/next`: ‏`ahead_by 60, behind_by 0`) إن التاريخ كامل هناك.

## 5) القرارات
**اتحسمت من الـ lead engineer بتفويض من حاتم (18 ديسمبر):** دمج M3.1 في `hatrix/next` بس، وقايمة المسموح لهم يعملوا مؤسسة من متغير بيئة والافتراضي منع، والتقرير بيعد اللي وافقوا بس، وصفحة M5 الوهمية بقت تحويل، ومدة الاحتفاظ 12 شهر من الإعدادات كمسودة، ومبلغ القبض اختياري وعمره ما بيظهر في تقرير، والعامية للمتدرب والرسمي للمموّل، و«مؤسسة» بدل «هيئة».

**لسه محتاجة حاتم:**
1. يحط إيميلات المؤسسات الحقيقية في `INSTITUTION_CREATOR_EMAILS` على السيرفر.
2. المراجعة القانونية لنص الموافقة، واسم المسؤول عن البيانات، ومدة الاحتفاظ.
3. فتح PR من `hatrix/next` لـ main علشان الـ CI يشتغل، والموافقة على النشر.
4. يحط مفتاح Gemini لو عايز «اقترح أفكار» والعروض يشتغلوا.

## 6) الخطوات الـ5 الجاية
1. حاتم: يحسم بنود القسم 5 (الإيميلات، والمراجعة القانونية، والـ PR، والنشر).
2. تجربة داخلية بـ 3 حسابات قبل الناس: مؤسسة، ومتدربين اتنين، ويمشوا السكريبت `web/scripts/awel-e2e/run.py` بإيديهم.
3. بناء المسح الأوتوماتيك بعد مدة الاحتفاظ (job مجدولة)، ومعاها اختبار على قاعدة حقيقية.
4. توسيع مسح الحساب لـ `Profile` و`Contact` و`Question` و`Automation`، أو إضافة زرار «امسحهم» في صفحاتهم.
5. تصليح تحذير hydration بتاع Radix في وضع التطوير (`ProfileDropdown`).

</div>
