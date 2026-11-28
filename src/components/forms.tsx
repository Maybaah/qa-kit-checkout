"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/types";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

export function SubmitButton({
  children,
  variant = "primary",
  size,
  pendingLabel,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm";
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`btn btn-${variant}${size ? ` btn-${size}` : ""}`}>
      {pending ? (pendingLabel ?? "Saving...") : children}
    </button>
  );
}

export function StateAlert({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error) return <p className="alert error" role="alert">{state.error}</p>;
  if (state.ok) return <p className="alert ok" role="status">{state.ok}</p>;
  return null;
}

export function ActionForm({
  action,
  children,
  className = "form",
  resetOnOk = false,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnOk?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (resetOnOk && state?.ok) ref.current?.reset();
  }, [state, resetOnOk]);

  return (
    <form ref={ref} action={formAction} className={className}>
      <StateAlert state={state} />
      {children}
    </form>
  );
}

export function ConfirmButton({
  action,
  confirm,
  children,
  variant = "secondary",
  size = "sm",
  pendingLabel,
}: {
  action: Action;
  confirm?: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  pendingLabel?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="inline-form"
    >
      <SubmitButton variant={variant} size={size === "sm" ? "sm" : undefined} pendingLabel={pendingLabel}>
        {children}
      </SubmitButton>
      {state?.error ? <span className="inline-error" role="alert">{state.error}</span> : null}
    </form>
  );
}
