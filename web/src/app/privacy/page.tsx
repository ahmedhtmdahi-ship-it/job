import Link from "next/link";
import { retentionMonths, retentionPhraseAr } from "@/lib/privacy/retention";

export const metadata = { title: "الخصوصية — أول شغلانة" };

/**
 * M8: plain-Arabic privacy page. It only states what this app actually does today.
 * Draft, based on the hatrix-team consent draft (docs/awel-shoghlana/pilot/consent-ar.md, 2026-12-18);
 * it needs a legal review before a real pilot.
 */
export default function PrivacyPage() {
  const months = retentionMonths();
  return (
    <main dir="rtl" lang="ar" className="mx-auto max-w-2xl space-y-5 p-4 leading-relaxed sm:p-8">
      <h1 className="text-2xl font-bold">إزاي بنحمي بياناتك</h1>
      <p role="note" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
        مسودة قبل التجربة. لسه محتاجة مراجعة قانونية، ومش استشارة قانونية.
      </p>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">بنسجّل إيه</h2>
        <ul className="list-disc space-y-1 ps-5">
          <li>اسمك وإيميلك علشان تدخل حسابك.</li>
          <li>الفرص اللي بتلزقها والعروض اللي بتكتبها.</li>
          <li>المتابعة بعد التقديم: تواريخ الرد والانترفيو والتعيين وأول قبض، والمبلغ وطريقة التأكيد اللي إنت بتختارها.</li>
          <li>الدفعات اللي انضميت لها، واختياراتك في الموافقة.</li>
          <li>قايمة جاهزيتك لكل مجال.</li>
          <li>شغل البورتفوليو اللي بتكتبه، والدليل على الأرقام فيه.</li>
          <li>سجل موافقاتك: كل مرة وافقت أو غيّرت رأيك، بالتاريخ.</li>
        </ul>
        <p>
          لو دوست «اقترح أفكار» في صفحة مجال: اللي بتكتبه في الخانة دي بس، مع محتوى المكتبة، بيتبعت لـ Gemini من Google.
          ومعاملة Google للكلام ده بتتحدد بشروطها للمفتاح المستخدم. ما بنبعتش اسمك ولا إيميلك ولا متابعتك.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">عمرنا ما هنطلب منك</h2>
        <p>باسورد حساب تاني، أو رقم قومي أو صورة بطاقة، أو رقم حساب بنك أو محفظة، أو كشف حساب. لو حد طلب منك ده باسمنا، ما تبعتش.</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">المؤسسة بتشوف إيه</h2>
        <ul className="list-disc space-y-1 ps-5">
          <li>أعداد بس: كام واحد في الدفعة قبض أول فلوس خلال 30 و60 و90 يوم من نهاية التدريب.</li>
          <li>إنت مش محسوب في الأرقام دي غير لو وافقت. واسمك مش ظاهر غير لو وافقت كمان.</li>
          <li>لو المحسوبين أقل من 5، الأرقام والأسامي بتستخبّى كلها.</li>
          <li><strong>المبلغ اللي قبضته عمره ما بيظهر لأي مؤسسة</strong>، ولا بيطلع في أي تقرير أو ملف.</li>
          <li>كل مرة المؤسسة بتفتح تقرير الدفعة أو تنزّله، ده بيتسجّل (من غير بياناتك).</li>
          <li>صفحة البورتفوليو العامة مقفولة لحد ما تفتحها إنت، وبيظهر فيها بس الشغل اللي تختاره، من غير الدليل.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">حقوقك</h2>
        <ul className="list-disc space-y-1 ps-5">
          <li>تغيّر موافقتك أو تخرج من أي دفعة في أي وقت.</li>
          <li>تنزّل نسخة من متابعتك ودفعاتك وقايمة جاهزيتك.</li>
          <li>تمسحهم كلهم. المسح بيشيلك من تقارير المؤسسات على طول، ومش بيرجع.</li>
          <li>تمسح حسابك كله.</li>
        </ul>
        <p>
          كل ده من صفحة{" "}
          <Link href="/dashboard/cohorts" className="underline underline-offset-2">
            الدفعات
          </Link>{" "}
          بعد ما تدخل حسابك.
        </p>
      </section>

      <section className="space-y-2" data-testid="retention">
        <h2 className="text-lg font-semibold">بنحتفظ بالبيانات قد إيه</h2>
        <p>
          الافتراضي دلوقتي: بنحتفظ ببياناتك {retentionPhraseAr(months)} بعد نهاية الدفعة. وتقدر تطلب مسحها أو تمسحها بنفسك في أي وقت.
          المسح الأوتوماتيك بعد المدة دي لسه ما اتبناش، فلحد ما يتبني بيتعمل بإيد صاحب التطبيق.
        </p>
        <p className="text-muted-foreground text-sm">ده إعداد افتراضي بيتغيّر من إعدادات التطبيق، ولسه مسودة لحد المراجعة القانونية.</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">المسؤول عن البيانات</h2>
        <p data-testid="controller-placeholder">[اسم المسؤول عن البيانات وطريقة التواصل معاه — لسه ما اتحددش]</p>
      </section>
    </main>
  );
}
