export class DomainError extends Error {}

export function isDuplicateKey(err: unknown, index?: string): boolean {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { code?: number; message?: string };
  if (e.code !== 11000) return false;
  return index ? Boolean(e.message?.includes(index)) : true;
}

export function isValidationFailure(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 121;
}

export function messageOf(err: unknown): string {
  if (err instanceof DomainError) return err.message;
  console.error(err);
  if (isValidationFailure(err)) return "The database rejected this record as invalid. Check the fields and try again.";
  return "Something went wrong. Try again.";
}
