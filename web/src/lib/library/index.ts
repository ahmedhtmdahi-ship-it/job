import defaultData from "./fields.default.json";
import { parseFieldsJson, type FieldLibrary } from "./schema";

export * from "./schema";

let cached: FieldLibrary | null = null;

/**
 * The bundled field library. To update it, replace fields.default.json with a
 * newer schema-v1 file (e.g. hatrix-team's docs/awel-shoghlana/library/fields.json);
 * the tests reject a file that breaks the schema or the "numbers need sources" rule.
 */
export function getFieldLibrary(): FieldLibrary {
  if (!cached) cached = parseFieldsJson(defaultData);
  return cached;
}
