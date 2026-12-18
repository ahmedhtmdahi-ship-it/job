import Link from "next/link";
import { notFound } from "next/navigation";
import FieldLibraryView from "@/components/library/FieldLibraryView";
import ReadinessChecklist from "@/components/library/ReadinessChecklist";
import IdeasPanel from "@/components/library/IdeasPanel";
import { getReadiness } from "@/actions/readiness.actions";
import { getFieldLibrary } from "@/lib/library";

export const metadata = { title: "مجال — مكتبة المجالات" };

export default async function Page({ params }: { params: Promise<{ fieldId: string }> }) {
  const { fieldId } = await params;
  const library = getFieldLibrary();
  const field = library.fields.find((f) => f.id === fieldId);
  if (!field) notFound();
  const initial = await getReadiness(field.id);
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <ReadinessChecklist field={field} initial={initial} />
      <p>
        <Link href={`/dashboard/case-studies?field=${field.id}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-2">
          ضيف شغلانة للبورتفوليو من المجال ده
        </Link>
      </p>
      <IdeasPanel fieldId={field.id} />
      <FieldLibraryView library={{ ...library, fields: [field] }} open />
    </div>
  );
}
