import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import { ProfileFields } from "@/components/profile-fields";
import { StatusBadge } from "@/components/ui";
import { fullName, listCheckouts } from "@/lib/checkouts";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { toObjectId } from "@/lib/query";
import { requireAdmin } from "@/lib/session";
import { MAX_ACTIVE_CHECKOUTS } from "@/lib/types";
import { getUser } from "@/lib/users";
import { deleteTesterAction, returnAction, updateTesterAction } from "../../actions";

export const metadata: Metadata = { title: "Tester" };

export default async function TesterPage({ params }: PageProps<"/testers/[id]">) {
  const admin = await requireAdmin();
  const { id } = await params;
  const oid = toObjectId(id);
  const user = oid ? await getUser(oid) : null;
  if (!user || !oid) notFound();

  const history = await listCheckouts({ testerId: oid, sort: "newest" });
  const isSelf = admin.id === id;

  return (
    <div className="container">
      <header className="page-head fade-up">
        <div>
          <span className="plate">{user.role === "admin" ? "ADMIN" : "TESTER"}</span>
          <h1 style={{ marginTop: 8 }}>{fullName(user)}</h1>
          <p className="lead">
            {user.activeCount}/{MAX_ACTIVE_CHECKOUTS} out · registered {fmtDate(user.registeredAt)} · ID <span className="mono small">{id}</span>
          </p>
        </div>
        {isSelf ? null : (
          <ConfirmButton
            action={deleteTesterAction.bind(null, id)}
            confirm={`Delete ${fullName(user)}? Their checkout history stays.`}
            variant="danger"
            size="md"
            pendingLabel="Deleting..."
          >
            Delete tester
          </ConfirmButton>
        )}
      </header>

      <div className="fade-up" style={{ ["--d" as string]: 1 }}>
        <ActionForm action={updateTesterAction.bind(null, id)} className="form card">
          <ProfileFields value={user} />
          <label className="label" style={{ maxWidth: 360 }}>
            New password
            <input className="input" name="password" type="password" autoComplete="new-password" minLength={8} />
            <span className="hint">Leave empty to keep the current one.</span>
          </label>
          <div className="form-actions">
            <SubmitButton>Save changes</SubmitButton>
            <Link className="btn btn-ghost" href="/testers">Back to testers</Link>
          </div>
        </ActionForm>
      </div>

      <section className="stack fade-up" style={{ marginTop: 40, ["--d" as string]: 2 }}>
        <h2>Checkouts</h2>
        {history.length === 0 ? (
          <div className="empty">Nothing checked out yet.</div>
        ) : (
          <div className="card flush table-wrap">
            <table className="board-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Out</th>
                  <th>Due</th>
                  <th>Returned</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.map((c) => (
                  <tr key={c._id.toHexString()} className={c.active ? undefined : "dim"}>
                    <td>
                      <Link className="title" href={`/kit/${c.kit._id.toHexString()}`}>{c.kit.name}</Link>
                      <div className="sub">{c.kit.tag} · {c.kit.platform}</div>
                    </td>
                    <td className="num">{fmtDateTime(c.checkedOutAt)}</td>
                    <td className="num">{fmtDateTime(c.dueAt)}</td>
                    <td className="num">{fmtDateTime(c.returnedAt) || "not yet"}</td>
                    <td><StatusBadge active={c.active} dueAt={c.dueAt} /></td>
                    <td>
                      {c.active ? (
                        <ConfirmButton action={returnAction.bind(null, c._id.toHexString())} confirm={`Take ${c.kit.name} back from ${fullName(user)}?`} pendingLabel="Returning...">
                          Return
                        </ConfirmButton>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
