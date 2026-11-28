export class DomainError extends Error {}

export function isDuplicateKey(err: unknown, index?: string): boolean {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { code?: number; message?: string };
  if (e.code !== 11000) return false;
  return index ? Boolean(e.message?.includes(index)) : true;
}

export function messageOf(err: unknown): string {
  if (err instanceof DomainError) return err.message;
  console.error(err);
  return "Something went wrong. Try again.";
}
