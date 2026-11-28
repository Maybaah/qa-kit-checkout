import type { Metadata } from "next";
import { KitForm } from "@/components/kit-form";
import { requireAdmin } from "@/lib/session";
import { createKitAction } from "../../actions";

export const metadata: Metadata = { title: "Add item" };

export default async function NewKitPage() {
  await requireAdmin();
  return (
    <div className="container" style={{ maxWidth: 760 }}>
      <header className="page-head fade-up">
        <div>
          <span className="eyebrow">Kit</span>
          <h1>Add item</h1>
          <p className="lead">A tag like DEV-011 or ACC-005 is given automatically.</p>
        </div>
      </header>
      <div className="fade-up" style={{ ["--d" as string]: 1 }}>
        <KitForm action={createKitAction} cancelHref="/kit" submitLabel="Add item" />
      </div>
    </div>
  );
}
