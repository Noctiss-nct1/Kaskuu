"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/actions";
import { useT } from "./lang-provider";

export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText = "Menyimpan…",
}: {
  children: React.ReactNode;
  className?: string;
  pendingText?: string;
}) {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? t(pendingText) : children}
    </button>
  );
}

/** <form> yang memanggil server action dan menampilkan pesan galat/sukses di bawahnya. */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {} as ActionState);
  const t = useT();

  return (
    <form action={formAction} className={className}>
      {children}
      {state.error && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-700">
          {t(state.error)}
        </p>
      )}
      {state.ok && state.message && (
        <p role="status" className="mt-2 text-sm font-medium text-green-700">
          {t(state.message)}
        </p>
      )}
    </form>
  );
}
