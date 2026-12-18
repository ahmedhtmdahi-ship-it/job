import { notFound } from "next/navigation";
import FieldLibraryView from "@/components/library/FieldLibraryView";
import ReadinessChecklist from "@/components/library/ReadinessChecklist";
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
      <FieldLibraryView library={{ ...library, fields: [field] }} open />
    </div>
  );
}
