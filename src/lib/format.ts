const timeZone = process.env.APP_TIMEZONE ?? "Europe/Warsaw";

const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone,
});

const dateOnly = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone });

export function fmtDateTime(d: Date | null | undefined) {
  return d ? dateTime.format(d) : "";
}

export function fmtDate(d: Date | null | undefined) {
  return d ? dateOnly.format(d) : "";
}

export function fmtDuration(ms: number) {
  const abs = Math.abs(ms);
  const h = Math.round(abs / 3_600_000);
  if (h < 1) return `${Math.max(1, Math.round(abs / 60_000))} min`;
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} d`;
}

export function dueLabel(dueAt: Date, now = new Date()) {
  const diff = dueAt.getTime() - now.getTime();
  return diff >= 0 ? `due in ${fmtDuration(diff)}` : `overdue ${fmtDuration(diff)}`;
}

export function hrefWith(base: string, params: Record<string, string | undefined>, overrides: Record<string, string | undefined>) {
  const merged = { ...params, ...overrides };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) if (v) qs.set(k, v);
  const s = qs.toString();
  return s ? `${base}?${s}` : base;
}
