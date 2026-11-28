import Link from "next/link";
import type { ReactNode } from "react";
import { dueLabel, hrefWith } from "@/lib/format";

type Params = Record<string, string | undefined>;

export function SortTh({
  base,
  params,
  value,
  current,
  children,
}: {
  base: string;
  params: Params;
  value: string;
  current: string;
  children: ReactNode;
}) {
  const active = current === value;
  return (
    <th>
      <Link href={hrefWith(base, params, { sort: value })} aria-sort={active ? "ascending" : undefined}>
        {children}
        {active ? <span aria-hidden>↓</span> : null}
      </Link>
    </th>
  );
}

export function Pills({
  base,
  params,
  name,
  current,
  options,
}: {
  base: string;
  params: Params;
  name: string;
  current: string;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="sub-pills" role="group">
      {options.map((o) => (
        <Link
          key={o.value}
          className="pill"
          href={hrefWith(base, params, { [name]: o.value === options[0].value ? undefined : o.value })}
          aria-pressed={current === o.value}
        >
          {o.label}
        </Link>
      ))}
    </div>
  );
}

export function StatusBadge({ active, dueAt, now = new Date() }: { active: boolean; dueAt: Date; now?: Date }) {
  if (!active) {
    return (
      <span className="badge">
        <span className="dot off" />
        returned
      </span>
    );
  }
  const overdue = dueAt.getTime() < now.getTime();
  return (
    <span className="badge">
      <span className={`dot ${overdue ? "bad" : "warn"}`} />
      {dueLabel(dueAt, now)}
    </span>
  );
}

export function AvailabilityBadge({ holder, now }: { holder: { name: string; dueAt: Date } | null; now: Date }) {
  if (!holder) {
    return (
      <span className="badge">
        <span className="dot" />
        available
      </span>
    );
  }
  const overdue = holder.dueAt.getTime() < now.getTime();
  return (
    <span className="badge">
      <span className={`dot ${overdue ? "bad" : "warn"}`} />
      {overdue ? "overdue" : "out"} · {holder.name}
    </span>
  );
}

export function TypeLabel({ type }: { type: "device" | "account" }) {
  return <>{type === "device" ? "device" : "test account"}</>;
}
