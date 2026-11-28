import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KitForm, type KitFormValue } from "@/components/kit-form";
import { getKit } from "@/lib/kit";
import { toObjectId } from "@/lib/query";
import { requireAdmin } from "@/lib/session";
import { updateKitAction } from "../../../actions";

export const metadata: Metadata = { title: "Edit item" };

export default async function EditKitPage({ params }: PageProps<"/kit/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const oid = toObjectId(id);
  const item = oid ? await getKit(oid) : null;
  if (!item) notFound();

  const value: KitFormValue = {
    type: item.type,
    name: item.name,
    platform: item.platform,
    region: item.region,
    languages: item.languages.join(", "),
    condition: item.condition,
    notes: item.notes,
    ...item.specs,
  };

  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <header className="page-head fade-up">
        <div>
          <span className="plate">{item.tag}</span>
          <h1 style={{ marginTop: 8 }}>Edit {item.name}</h1>
        </div>
      </header>
      <div className="fade-up" style={{ ["--d" as string]: 1 }}>
        <KitForm action={updateKitAction.bind(null, id)} value={value} cancelHref={`/kit/${id}`} submitLabel="Save changes" />
      </div>
    </div>
  );
}
