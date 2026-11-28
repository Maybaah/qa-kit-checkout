import type { Metadata } from "next";
import Link from "next/link";
import { SortTh } from "@/components/ui";
import { fullName } from "@/lib/checkouts";
import { fmtDate } from "@/lib/format";
import { one, pick } from "@/lib/query";
import { requireAdmin } from "@/lib/session";
import { MAX_ACTIVE_CHECKOUTS } from "@/lib/types";
import { listUsers, type UserSort } from "@/lib/users";

export const metadata: Metadata = { title: "Testers" };

const SORTS = ["name", "newest", "active"] as const;

export default async function TestersPage({ searchParams }: PageProps<"/testers">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q) ?? "";
  const sort = pick<UserSort>(one(sp.sort), SORTS, "name");
  const params = { q: q || undefined, sort: sort === "name" ? undefined : sort };
  const users = await listUsers({ q, sort });

  return (
    <div className="container">
      <header className="page-head fade-up">
        <div>
          <span className="eyebrow">{users.length} account{users.length === 1 ? "" : "s"}</span>
          <h1>Testers</h1>
          <p className="lead">Everyone who can hold kit. Click a name to edit details or see what they have out.</p>
        </div>
        <Link className="btn btn-primary" href="/testers/new">Add tester</Link>
      </header>

      <div className="stack fade-up" style={{ ["--d" as string]: 1 }}>
        <form className="toolbar" action="/testers">
          <input className="input" type="search" name="q" defaultValue={q} placeholder="Search name, email, phone, address" />
          {params.sort ? <input type="hidden" name="sort" value={params.sort} /> : null}
          <button className="btn btn-secondary" type="submit">Search</button>
        </form>

        {users.length === 0 ? (
          <div className="empty">No testers match.</div>
        ) : (
          <div className="card flush table-wrap">
            <table className="board-table">
              <thead>
                <tr>
                  <th className="rank">#</th>
                  <SortTh base="/testers" params={params} value="name" current={sort}>Name</SortTh>
                  <th className="hide-sm">Phone</th>
                  <th className="hide-sm">Address or desk</th>
                  <SortTh base="/testers" params={params} value="newest" current={sort}>Registered</SortTh>
                  <SortTh base="/testers" params={params} value="active" current={sort}>Out</SortTh>
                </tr>
              </thead>
              <tbody>
                {users.map((u, i) => (
                  <tr key={u._id.toHexString()}>
                    <td className="rank">{i + 1}</td>
                    <td>
                      <Link className="title" href={`/testers/${u._id.toHexString()}`}>{fullName(u)}</Link>
                      <div className="sub">
                        {u.email}
                        {u.role === "admin" ? " · admin" : ""}
                      </div>
                    </td>
                    <td className="num hide-sm">{u.phone}</td>
                    <td className="hide-sm small muted">{u.location}</td>
                    <td className="num">{fmtDate(u.registeredAt)}</td>
                    <td className="num">
                      {u.activeCount}/{MAX_ACTIVE_CHECKOUTS}
                    </td>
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
