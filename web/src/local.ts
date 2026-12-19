/**
 * Read a localStorage value holding a map of objects (e.g. { halflife: {...} }).
 * Anything else (missing, damaged, null, an array, non-object entries) reads as empty,
 * so a bad value can never stop the site from loading.
 */
export function readObjectMap<T extends object>(key: string, storage: Pick<Storage, "getItem"> = localStorage): Record<string, T> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(storage.getItem(key) ?? "{}");
  } catch {
    return {};
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (typeof v === "object" && v !== null && !Array.isArray(v)) out[k] = v as T;
  }
  return out;
}
