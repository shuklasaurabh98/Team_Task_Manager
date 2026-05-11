/** Express 5 types `req.params` values as `string | string[]`. */
export function asStringParam(value: string | string[] | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "string") return value;
  return value[0];
}
