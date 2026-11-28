import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ObjectId } from "mongodb";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import { AvailabilityBadge, StatusBadge, TypeLabel } from "@/components/ui";
import { fullName, listCheckouts } from "@/lib/checkouts";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { getKit } from "@/lib/kit";
import { toObjectId } from "@/lib/query";
import { requireUser } from "@/lib/session";
import { MAX_ACTIVE_CHECKOUTS, LOAN_DAYS } from "@/lib/types";
import { getUser, listUsers } from "@/lib/users";
import { deleteKitAction, lendAction, returnAction, selfCheckoutAction } from "../../actions";

export async function generateMetadata({ params }: PageProps<"/kit/[id]">): Promise<Metadata> {
  const oid = toObjectId((await params).id);
  const item = oid ? await getKit(oid) : null;
  return { title: item?.name ?? "Item" };
}

export default async function KitItemPage({ params }: PageProps<"/kit/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const oid = toObjectId(id);
  const item = oid ? await getKit(oid) : null;
  if (!item || !oid) notFound();

  const isAdmin = user.role === "admin";
  const [history, me, testers] = await Promise.all([
    listCheckouts({ kitId: oid, testerId: isAdmin ? undefined : new ObjectId(user.id), sort: "newest" }),
    getUser(new ObjectId(user.id)),
    isAdmin ? listUsers() : Promise.resolve([]),
  ]);
  const myCount = me?.activeCount ?? 0;
  const now = new Date();

  return (
    <div className="container">
      <header className="page-head fade-up">
        <div>
          <span className="plate">{item.tag}</span>
          <h1 style={{ marginTop: 8 }}>{item.name}</h1>
          <p className="lead">
            {item.platform} · {item.region} · <TypeLabel type={item.type} />
          </p>
        </div>
        {isAdmin ? (
          <div className="toolbar">
            <Link className="btn btn-secondary" href={`/kit/${id}/edit`}>Edit</Link>
            <ConfirmButton
              action={deleteKitAction.bind(null, id)}
              confirm={`Delete ${item.name}? Its checkout history stays.`}
              variant="danger"
              size="md"
              pendingLabel="Deleting..."
            >
              Delete
            </ConfirmButton>
          </div>
        ) : null}
      </header>

      <div className="cols fade-up" style={{ ["--d" as string]: 1 }}>
        <section className="card stack">
          <div className="card-header">
            <h2 className="card-title">Details</h2>
            <AvailabilityBadge holder={item.holder} now={now} />
          </div>
          <dl className="field-list">
            {item.type === "device" ? (
              <>
                <div className="field"><dt>Model</dt><dd>{item.specs.model}</dd></div>
                <div className="field"><dt>Firmware</dt><dd>{item.specs.firmware || "unknown"}</dd></div>
                <div className="field"><dt>Serial</dt><dd>{item.specs.serial || "none"}</dd></div>
              </>
            ) : (
              <>
                <div className="field"><dt>Service</dt><dd>{item.specs.service}</dd></div>
                <div className="field"><dt>Handle</dt><dd>{item.specs.handle}</dd></div>
                <div className="field"><dt>Environment</dt><dd>{item.specs.environment || "none"}</dd></div>
                <div className="field"><dt>Vault</dt><dd>{item.specs.vaultRef || "none"}</dd></div>
              </>
            )}
            <div className="field"><dt>Condition</dt><dd>{item.condition}/10</dd></div>
            <div className="field"><dt>Added</dt><dd>{fmtDate(item.addedAt)}</dd></div>
            <div className="field">
              <dt>Languages</dt>
              <dd>
                {item.languages.length ? (
                  <div className="stack-strip">{item.languages.map((l) => <span key={l}>{l}</span>)}</div>
                ) : "none"}
              </dd>
            </div>
          </dl>
          {item.notes ? <p className="small muted" style={{ whiteSpace: "pre-wrap" }}>{item.notes}</p> : null}
        </section>

        <section className="card stack">
          <h2 className="card-title">Checkout</h2>
          {item.holder ? (
            <p className="small muted">
              Out with <b style={{ color: "var(--text-primary)" }}>{item.holder.name}</b>, due back {fmtDateTime(item.holder.dueAt)}.
              {isAdmin ? " Return it from the history below." : " Ask a lead to take the return."}
            </p>
          ) : isAdmin ? (
            <ActionForm action={lendAction} resetOnOk>
              <input type="hidden" name="kit" value={id} />
              <label className="label">
                Tester
                <input className="input" name="tester" list="testers" placeholder="Name, email or ID" required />
                <datalist id="testers">
                  {testers.map((t) => (
                    <option key={t._id.toHexString()} value={t.email}>{`${fullName(t)} · ${t.activeCount}/${MAX_ACTIVE_CHECKOUTS} out`}</option>
                  ))}
                </datalist>
              </label>
              <div className="form-actions">
                <SubmitButton pendingLabel="Lending...">Lend for {LOAN_DAYS} days</SubmitButton>
              </div>
            </ActionForm>
          ) : myCount >= MAX_ACTIVE_CHECKOUTS ? (
            <p className="small muted">You already have {MAX_ACTIVE_CHECKOUTS} items out. Return one to a lead first.</p>
          ) : (
            <>
              <p className="small muted">
                Loans last {LOAN_DAYS} days. You have {myCount} of {MAX_ACTIVE_CHECKOUTS} out.
              </p>
              <ConfirmButton action={selfCheckoutAction.bind(null, id)} variant="primary" size="md" pendingLabel="Checking out...">
                Check out to me
              </ConfirmButton>
            </>
          )}
        </section>
      </div>

      <section className="stack fade-up" style={{ marginTop: 40, ["--d" as string]: 2 }}>
        <h2>{isAdmin ? "History" : "Your history with this item"}</h2>
        {history.length === 0 ? (
          <div className="empty">Never checked out{isAdmin ? "" : " by you"}.</div>
        ) : (
          <div className="card flush table-wrap">
            <table className="board-table">
              <thead>
                <tr>
                  <th>Tester</th>
                  <th>Out</th>
                  <th>Due</th>
                  <th>Returned</th>
                  <th>Status</th>
                  {isAdmin ? <th /> : null}
                </tr>
              </thead>
              <tbody>
                {history.map((c) => (
                  <tr key={c._id.toHexString()} className={c.active ? undefined : "dim"}>
                    <td>
                      <div className="title">{fullName(c.tester)}</div>
                      <div className="sub">{c.tester.email}</div>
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
      </section>
    </div>
  );
}
