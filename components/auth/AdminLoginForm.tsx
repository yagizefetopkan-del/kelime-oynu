"use client";

import { useActionState } from "react";
import { adminLogin, type FormState } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/SubmitButton";

export function AdminLoginForm() {
  const [state, formAction] = useActionState<FormState, FormData>(adminLogin, {});
  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="label">Yönetici şifresi</span>
        <input name="password" type="password" required autoComplete="current-password" className="input" />
      </label>
      {state.error && <p className="alert-error">{state.error}</p>}
      <SubmitButton pendingText="Kontrol ediliyor...">Giriş</SubmitButton>
    </form>
  );
}
