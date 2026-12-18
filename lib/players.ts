import "server-only";

import { getStore } from "@/lib/store";

export type Player = {
  /** Küçük harfli anahtar (ör. "çağrı öztürk"); bkz. lib/username.ts */
  username: string;
  /** Oyuncunun yazdığı hâli (ör. "Çağrı Öztürk") */
  displayName: string;
  currentCefr: string;
  xp: number;
  streak: number;
  /** En uzun günlük seri (eski kayıtlarda olmayabilir) */
  bestStreak?: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  createdAt: string;
  lastLoginAt: string;
};

/** Türkiye saatine göre gün (YYYY-MM-DD). Seri ve "bugün" hesapları bununla yapılır. */
export function trDay(date: Date | string = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(date));
}

const key = (username: string) => `player:${username}`;
const ALL_PLAYERS = "players";

export async function getPlayer(username: string): Promise<Player | null> {
  return getStore().get<Player>(key(username));
}

export async function savePlayer(player: Player): Promise<void> {
  const store = getStore();
  await store.set(key(player.username), player);
  await store.sadd(ALL_PLAYERS, player.username);
}

/** Kullanıcı adı yoksa yeni oyuncu oluşturur, varsa son giriş zamanını günceller. */
export async function ensurePlayer(username: string, displayName?: string): Promise<Player> {
  const now = new Date().toISOString();
  const existing = await getPlayer(username);
  const player: Player = existing
    ? { ...existing, lastLoginAt: now, displayName: displayName || existing.displayName }
    : {
        username,
        displayName: displayName || username,
        currentCefr: "A1",
        xp: 0,
        streak: 0,
        lastActiveDate: null,
        createdAt: now,
        lastLoginAt: now,
      };
  await savePlayer(player);
  return player;
}

export async function listPlayers(): Promise<Player[]> {
  const store = getStore();
  const names = await store.smembers(ALL_PLAYERS);
  const players = await Promise.all(names.map((n) => getPlayer(n)));
  return players.filter((p): p is Player => p !== null);
}
