import FieldLibraryView from "@/components/library/FieldLibraryView";
import { getFieldLibrary } from "@/lib/library";

export const metadata = { title: "مكتبة المجالات" };

export default function Page() {
  return <FieldLibraryView library={getFieldLibrary()} />;
}
