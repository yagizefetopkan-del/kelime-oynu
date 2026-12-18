import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ensurePlayer, getPlayer, type Player } from "@/lib/players";
import { isValidKey } from "@/lib/username";

// Giriş: şifre yok, oyuncu sadece kullanıcı adı yazar; ad bir cookie'de tutulur.
// Yönetim paneli ise ADMIN_PASSWORD ile korunur (imzalı ayrı bir cookie).

export const PLAYER_COOKIE = "oyuncu";
const ADMIN_COOKIE = "yonetici";
const ONE_YEAR = 60 * 60 * 24 * 365;

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

/** Oturumdaki oyuncu (istek başına bir kez okunur). */
export const getCurrentPlayer = cache(async (): Promise<Player | null> => {
  const raw = (await cookies()).get(PLAYER_COOKIE)?.value;
  if (!raw) return null;
  let username: string;
  try {
    username = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (!isValidKey(username)) return null;
  // Kayıt silinmiş olabilir (ör. yerel veri dosyası sıfırlandı): yeniden oluştur.
  return (await getPlayer(username)) ?? ensurePlayer(username);
});

export async function requirePlayer(): Promise<Player> {
  const player = await getCurrentPlayer();
  if (!player) redirect("/login");
  return player;
}

export async function setPlayerCookie(username: string) {
  // Türkçe harf ve boşluklar cookie'de güvenle taşınsın diye kodlanır.
  (await cookies()).set(PLAYER_COOKIE, encodeURIComponent(username), cookieOptions(ONE_YEAR));
}

export async function clearPlayerCookie() {
  (await cookies()).delete(PLAYER_COOKIE);
}

// ---------------------------------------------------------------- Admin
export function adminEnabled(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

function adminToken(): string {
  return createHmac("sha256", process.env.ADMIN_PASSWORD ?? "")
    .update("kelime-oyunu-admin")
    .digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkAdminPassword(password: string): boolean {
  return adminEnabled() && safeEqual(password, process.env.ADMIN_PASSWORD!);
}

export async function isAdmin(): Promise<boolean> {
  if (!adminEnabled()) return false;
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return Boolean(token && safeEqual(token, adminToken()));
}

export async function setAdminCookie() {
  (await cookies()).set(ADMIN_COOKIE, adminToken(), cookieOptions(60 * 60 * 12));
}

export async function clearAdminCookie() {
  (await cookies()).delete(ADMIN_COOKIE);
}
