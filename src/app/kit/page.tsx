import type { Metadata } from "next";
import Link from "next/link";
import { AvailabilityBadge, Pills, SortTh, TypeLabel } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { listKit, type KitAvailability, type KitSort } from "@/lib/kit";
import { one, pick } from "@/lib/query";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Kit" };

const SORTS = ["name", "tag", "platform", "condition", "newest"] as const;
const AVAIL = ["all", "available", "out"] as const;
const TYPES = ["all", "device", "account"] as const;

export default async function KitPage({ searchParams }: PageProps<"/kit">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = one(sp.q) ?? "";
  const sort = pick<KitSort>(one(sp.sort), SORTS, "name");
  const availability = pick<KitAvailability>(one(sp.avail), AVAIL, "all");
  const type = pick(one(sp.type), TYPES, "all");
  const params = { q: q || undefined, sort: sort === "name" ? undefined : sort, avail: availability === "all" ? undefined : availability, type: type === "all" ? undefined : type };

  const items = await listKit({ q, sort, availability, type });
  const isAdmin = user.role === "admin";
  const now = new Date();

  return (
    <div className="container">
      <header className="page-head fade-up">
        <div>
          <span className="eyebrow">{items.length} item{items.length === 1 ? "" : "s"}</span>
          <h1>Kit</h1>
          <p className="lead">Devkits, retail units and test accounts. Click an item for specs, notes and history.</p>
        </div>
        {isAdmin ? (
          <div className="toolbar">
            <Link className="btn btn-secondary" href="/checkouts/new">Lend item</Link>
            <Link className="btn btn-primary" href="/kit/new">Add item</Link>
          </div>
        ) : null}
      </header>

      <div className="stack fade-up" style={{ ["--d" as string]: 1 }}>
        <form className="toolbar" action="/kit">
          <input className="input" type="search" name="q" defaultValue={q} placeholder="Search name, tag, platform, language" />
          <select className="select" name="type" defaultValue={type}>
            <option value="all">All types</option>
            <option value="device">Devices</option>
            <option value="account">Test accounts</option>
          </select>
          {params.avail ? <input type="hidden" name="avail" value={params.avail} /> : null}
          {params.sort ? <input type="hidden" name="sort" value={params.sort} /> : null}
          <button className="btn btn-secondary" type="submit">Search</button>
        </form>

        <Pills
          base="/kit"
          params={params}
          name="avail"
          current={availability}
          options={[
            { value: "all", label: "All" },
            { value: "available", label: "Available" },
            { value: "out", label: "Checked out" },
          ]}
        />

        {items.length === 0 ? (
          <div className="empty">Nothing matches. Try a shorter search.</div>
        ) : (
          <div className="card flush table-wrap">
            <table className="board-table">
              <thead>
                <tr>
                  <th className="rank">#</th>
                  <SortTh base="/kit" params={params} value="name" current={sort}>Item</SortTh>
                  <SortTh base="/kit" params={params} value="platform" current={sort}>Platform</SortTh>
                  <th className="hide-sm">Region</th>
                  <SortTh base="/kit" params={params} value="condition" current={sort}>Condition</SortTh>
                  <SortTh base="/kit" params={params} value="newest" current={sort}>Added</SortTh>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((k, i) => (
                  <tr key={k._id.toHexString()}>
                    <td className="rank">{i + 1}</td>
                    <td>
                      <Link className="title" href={`/kit/${k._id.toHexString()}`}>{k.name}</Link>
                      <div className="sub">
                        {k.tag} · <TypeLabel type={k.type} />
                      </div>
                    </td>
                    <td>{k.platform}</td>
                    <td className="num hide-sm">{k.region}</td>
                    <td className="num">{k.condition}/10</td>
                    <td className="num">{fmtDate(k.addedAt)}</td>
                    <td><AvailabilityBadge holder={k.holder} now={now} /></td>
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
