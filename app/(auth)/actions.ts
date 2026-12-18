"use server";

import { redirect } from "next/navigation";
import {
  checkAdminPassword,
  clearAdminCookie,
  clearPlayerCookie,
  setAdminCookie,
  setPlayerCookie,
} from "@/lib/auth";
import { ensurePlayer } from "@/lib/players";
import { parseName } from "@/lib/username";

/** `username`: hata olunca yazılan ad geri gönderilir (React 19 formu sıfırlar). */
export type FormState = { error?: string; username?: string };

/** Açık yönlendirme olmasın diye sadece site içi yolları kabul et. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = String(formData.get("username") ?? "").slice(0, 100);
  const name = parseName(raw);
  if (!name.ok) return { error: name.error, username: raw };
  if (formData.get("consent") !== "on") {
    return { error: "Devam etmek için gizlilik notunu onaylamalısın.", username: raw };
  }

  await ensurePlayer(name.key, name.display);
  await setPlayerCookie(name.key);
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await clearPlayerCookie();
  redirect("/login");
}

export async function adminLogin(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  if (!checkAdminPassword(password)) return { error: "Şifre hatalı." };
  await setAdminCookie();
  redirect("/admin");
}

export async function adminLogout() {
  await clearAdminCookie();
  redirect("/");
}
