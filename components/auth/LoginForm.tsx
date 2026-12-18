"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type FormState } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { NAME_MAX } from "@/lib/username";

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState<FormState, FormData>(login, {});

  return (
    <form action={formAction} className="space-y-4" key={state.username ?? ""}>
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="label">Adın</span>
        <input
          name="username"
          defaultValue={state.username ?? ""}
          required
          autoFocus
          maxLength={NAME_MAX}
          autoComplete="nickname"
          placeholder="ör. Ayşe Yılmaz"
          className="input"
        />
        <span className="mt-1 block text-xs text-slate-500">
          Türkçe harf ve boşluk kullanabilirsin. Daha önce oynadıysan aynı adı yaz (büyük/küçük
          harf fark etmez), ilerlemen kaldığı yerden devam eder.
        </span>
      </label>

      <label className="flex items-start gap-3 text-sm text-slate-600 dark:text-slate-300">
        <input name="consent" type="checkbox" required className="mt-1 h-5 w-5 shrink-0" />
        <span>
          Cevaplarımın ve puanlarımın öğrenme istatistikleri için kaydedileceğini okudum.{" "}
          <Link href="/about#gizlilik" className="link" target="_blank">
            Gizlilik notu
          </Link>
        </span>
      </label>

      {state.error && <p className="alert-error">{state.error}</p>}
      <SubmitButton pendingText="Giriliyor...">Başla</SubmitButton>
    </form>
  );
}
