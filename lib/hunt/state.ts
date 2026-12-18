import "server-only";

// Kelime Avı'nın yalnızca ayarları ve günlük hedef sayacı burada saklanır.
// Kelime ilerlemesi (tekrar kutusu), XP ve seri ana oyunla ortaktır (lib/game/engine.ts).

import { getProgress } from "@/lib/game/engine";
import { getStore } from "@/lib/store";

export type HuntMeta = {
  ts: number;
  s: Record<string, unknown>;
  m: { day: string; n: number };
};

/** öğe kimliği → [tekrar kutusu 1–5, yanlış sayısı] */
export type HuntBoxes = Record<string, [number, number]>;

const key = (username: string) => `hunt:${username}`;

export async function getHuntMeta(username: string): Promise<HuntMeta | null> {
  const s = await getStore().get<{ meta?: HuntMeta | null }>(key(username));
  return s?.meta ?? null;
}

function cleanMeta(input: unknown): HuntMeta | null {
  if (!input || typeof input !== "object") return null;
  const v = input as Partial<HuntMeta>;
  const m = (v.m ?? {}) as Partial<HuntMeta["m"]>;
  const s: Record<string, unknown> = {};
  if (v.s && typeof v.s === "object") {
    // Sadece bilinen ayarlar (küçük, düz değerler)
    for (const k of ["book", "unit", "dir", "mode", "goal", "auto", "ub"]) {
      const x = (v.s as Record<string, unknown>)[k];
      if (k === "ub" && x && typeof x === "object") {
        s.ub = Object.fromEntries(
          Object.entries(x as Record<string, unknown>)
            .filter(([a, b]) => a.length <= 2 && typeof b === "string" && b.length <= 4)
            .slice(0, 10),
        );
      } else if (["string", "number", "boolean"].includes(typeof x)) {
        s[k] = typeof x === "string" ? x.slice(0, 12) : x;
      }
    }
  }
  return {
    ts: Number(v.ts) || Date.now(),
    s,
    m: { day: typeof m.day === "string" ? m.day.slice(0, 10) : "", n: Math.min(100_000, Math.max(0, Number(m.n) || 0)) },
  };
}

export async function saveHuntMeta(username: string, meta: unknown): Promise<void> {
  const clean = cleanMeta(meta);
  if (clean) await getStore().set(key(username), { meta: clean });
}

/** Ortak tekrar kutusundaki her öğenin kutusu ve yanlış sayısı (kart kutusu ekranı için). */
export async function getHuntBoxes(username: string): Promise<HuntBoxes> {
  const progress = await getProgress(username);
  return Object.fromEntries(Object.entries(progress).map(([id, p]) => [id, [p.box, p.wrongCount]]));
}
