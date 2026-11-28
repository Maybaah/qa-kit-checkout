import type { Metadata } from "next";
import Link from "next/link";
import { ObjectId } from "mongodb";
import { ConfirmButton } from "@/components/forms";
import { Pills, SortTh, StatusBadge } from "@/components/ui";
import { checkoutStats, fullName, listCheckouts, type CheckoutSort, type CheckoutStatus } from "@/lib/checkouts";
import { fmtDateTime } from "@/lib/format";
import { one, parseDay, pick } from "@/lib/query";
import { requireUser } from "@/lib/session";
import { MAX_ACTIVE_CHECKOUTS } from "@/lib/types";
import { returnAction } from "../actions";

export const metadata: Metadata = { title: "Checkouts" };

const STATUSES = ["all", "active", "overdue", "returned"] as const;
const SORTS = ["newest", "oldest", "tester", "due"] as const;

export default async function CheckoutsPage({ searchParams }: PageProps<"/checkouts">) {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const sp = await searchParams;
  const q = one(sp.q) ?? "";
  const day = parseDay(one(sp.day)) ? one(sp.day) : undefined;
  const status = pick<CheckoutStatus>(one(sp.status), STATUSES, "all");
  const sort = pick<CheckoutSort>(one(sp.sort), SORTS, "newest");
  const params = {
    q: q || undefined,
    day,
    status: status === "all" ? undefined : status,
    sort: sort === "newest" ? undefined : sort,
  };

  const testerId = isAdmin ? undefined : new ObjectId(user.id);
  const [rows, stats] = await Promise.all([
    listCheckouts({ q, day, status, sort, testerId }),
    checkoutStats(testerId),
  ]);
  const now = new Date();

  return (
    <div className="container">
      <header className="page-head fade-up">
        <div>
          <span className="eyebrow">{rows.length} shown</span>
          <h1>{isAdmin ? "Checkouts" : "My checkouts"}</h1>
          <p className="lead">
            {isAdmin
              ? "Every loan across the team. Search by tester, item name, tag or ID, or pick a day."
              : `Up to ${MAX_ACTIVE_CHECKOUTS} items at once, 2 days each. A lead takes returns.`}
          </p>
        </div>
        {isAdmin ? <Link className="btn btn-primary" href="/checkouts/new">Lend item</Link> : null}
      </header>

      <div className="stack fade-up" style={{ ["--d" as string]: 1 }}>
        <div className="stats">
          <div className="stat"><label>Out now</label><span>{stats.active}</span></div>
          <div className={`stat${stats.overdue ? " warn" : ""}`}><label>Overdue</label><span>{stats.overdue}</span></div>
          <div className="stat"><label>Returned, 7 days</label><span>{stats.returnedWeek}</span></div>
          <div className="stat"><label>All time</label><span>{stats.total}</span></div>
        </div>

        <form className="toolbar" action="/checkouts">
          <input className="input" type="search" name="q" defaultValue={q} placeholder={isAdmin ? "Tester name, email, item, tag or ID" : "Item name or tag"} />
          <input className="input" type="date" name="day" defaultValue={day} style={{ flex: "none", minWidth: 0 }} aria-label="Checked out on" />
          {params.status ? <input type="hidden" name="status" value={params.status} /> : null}
          {params.sort ? <input type="hidden" name="sort" value={params.sort} /> : null}
          <button className="btn btn-secondary" type="submit">Search</button>
          {q || day ? <Link className="btn btn-ghost" href="/checkouts">Clear</Link> : null}
        </form>

        <Pills
          base="/checkouts"
          params={params}
          name="status"
          current={status}
          options={[
            { value: "all", label: "All" },
            { value: "active", label: "Out" },
            { value: "overdue", label: "Overdue" },
            { value: "returned", label: "Returned" },
          ]}
        />

        {rows.length === 0 ? (
          <div className="empty">{isAdmin ? "No checkouts match." : "Nothing here yet. Pick something from the kit list."}</div>
        ) : (
          <div className="card flush table-wrap">
            <table className="board-table">
              <thead>
                <tr>
                  {isAdmin ? <SortTh base="/checkouts" params={params} value="tester" current={sort}>Tester</SortTh> : null}
                  <th>Item</th>
                  <SortTh base="/checkouts" params={params} value="newest" current={sort}>Out</SortTh>
                  <SortTh base="/checkouts" params={params} value="due" current={sort}>Due</SortTh>
                  <th>Returned</th>
                  <th>Status</th>
                  {isAdmin ? <th /> : null}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c._id.toHexString()} className={c.active ? undefined : "dim"}>
                    {isAdmin ? (
                      <td>
                        <Link className="title" href={`/testers/${c.tester._id.toHexString()}`}>{fullName(c.tester)}</Link>
                        <div className="sub">{c.tester.email}</div>
                      </td>
                    ) : null}
                    <td>
                      <Link className="title" href={`/kit/${c.kit._id.toHexString()}`}>{c.kit.name}</Link>
                      <div className="sub">{c.kit.tag} · {c.kit.platform}</div>
                    </td>
                    <td className="num">{fmtDateTime(c.checkedOutAt)}</td>
                    <td className="num">{fmtDateTime(c.dueAt)}</td>
                    <td className="num">{fmtDateTime(c.returnedAt) || "not yet"}</td>
                    <td><StatusBadge active={c.active} dueAt={c.dueAt} now={now} /></td>
                    {isAdmin ? (
                      <td>
                        {c.active ? (
                          <ConfirmButton action={returnAction.bind(null, c._id.toHexString())} confirm={`Take ${c.kit.name} back from ${fullName(c.tester)}?`} pendingLabel="Returning...">
                            Return
                          </ConfirmButton>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
