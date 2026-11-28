"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm, SubmitButton } from "./forms";
import { PLATFORMS, REGIONS, type FormState, type KitType } from "@/lib/types";

export type KitFormValue = {
  type: KitType;
  name: string;
  platform: string;
  region: string;
  languages: string;
  condition: number;
  notes: string;
  model?: string;
  firmware?: string;
  serial?: string;
  service?: string;
  handle?: string;
  environment?: string;
  vaultRef?: string;
};

export function KitForm({
  action,
  value,
  cancelHref,
  submitLabel,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  value?: KitFormValue;
  cancelHref: string;
  submitLabel: string;
}) {
  const [type, setType] = useState<KitType>(value?.type ?? "device");
  const editing = Boolean(value);

  return (
    <ActionForm action={action} className="form card">
      {editing ? (
        <input type="hidden" name="type" value={type} />
      ) : (
        <div className="sub-pills" role="radiogroup" aria-label="Item type">
          {(["device", "account"] as const).map((t) => (
            <label key={t} className="pill" aria-pressed={type === t} style={{ cursor: "pointer" }}>
              <input
                type="radio"
                name="type"
                value={t}
                checked={type === t}
                onChange={() => setType(t)}
                style={{ position: "absolute", opacity: 0, pointerEvents: "none" }}
              />
              {t === "device" ? "Device" : "Test account"}
            </label>
          ))}
        </div>
      )}

      <div className="form-grid">
        <label className="label" style={{ gridColumn: "1 / -1" }}>
          Name
          <input className="input" name="name" defaultValue={value?.name} required minLength={2} placeholder={type === "device" ? "PS5 Devkit EU 2" : "PSN Test Account EU 2"} />
          <span className="hint">Must be unique across the whole kit.</span>
        </label>
        <label className="label">
          Platform
          <input className="input" name="platform" list="platforms" defaultValue={value?.platform} required />
          <datalist id="platforms">
            {PLATFORMS.map((p) => <option key={p} value={p} />)}
          </datalist>
        </label>
        <label className="label">
          Region
          <select className="select" name="region" defaultValue={value?.region ?? "EU"}>
            {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className="label">
          Languages
          <input className="input" name="languages" defaultValue={value?.languages} placeholder="en, pl, de" />
          <span className="hint">System or store languages, comma separated.</span>
        </label>
        <label className="label">
          Condition
          <input className="input" name="condition" type="number" min={1} max={10} step={1} defaultValue={value?.condition ?? 10} required />
          <span className="hint">1 is broken, 10 is new.</span>
        </label>
      </div>

      {type === "device" ? (
        <fieldset>
          <legend>Device</legend>
          <div className="form-grid">
            <label className="label">
              Model
              <input className="input" name="model" defaultValue={value?.model} required />
            </label>
            <label className="label">
              Firmware
              <input className="input" name="firmware" defaultValue={value?.firmware} />
            </label>
            <label className="label">
              Serial
              <input className="input" name="serial" defaultValue={value?.serial} />
            </label>
          </div>
        </fieldset>
      ) : (
        <fieldset>
          <legend>Test account</legend>
          <div className="form-grid">
            <label className="label">
              Service
              <input className="input" name="service" defaultValue={value?.service} placeholder="PSN, Xbox Live, Steam" required />
            </label>
            <label className="label">
              Handle or login ID
              <input className="input" name="handle" defaultValue={value?.handle} required />
            </label>
            <label className="label">
              Environment
              <input className="input" name="environment" defaultValue={value?.environment} placeholder="sp-int, XDKS.1" />
            </label>
            <label className="label">
              Vault reference
              <input className="input" name="vaultRef" defaultValue={value?.vaultRef} placeholder="vault://lqa/psn/eu-01" />
              <span className="hint">Where the password lives. Never type the password itself here.</span>
            </label>
          </div>
        </fieldset>
      )}

      <label className="label">
        Notes
        <textarea className="textarea" name="notes" defaultValue={value?.notes} placeholder="Quirks, setup steps, what it is used for" />
      </label>

      <div className="form-actions">
        <SubmitButton>{submitLabel}</SubmitButton>
        <Link className="btn btn-ghost" href={cancelHref}>Cancel</Link>
      </div>
    </ActionForm>
  );
}
