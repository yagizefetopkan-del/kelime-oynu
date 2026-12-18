import "server-only";

// Yönetim paneli analizleri: oyuncuların cevap kayıtlarından hesaplanır.

import { cache } from "react";
import { getActivity, getAnswerLog } from "@/lib/game/engine";
import { listPlayers } from "@/lib/players";

export type ItemAnswerStats = { attempts: number; wrong: number; errorRate: number; players: number };

export function aggregateAnswers(
  logs: { username: string; results: { itemId: string; correct: boolean }[] }[],
): Map<string, ItemAnswerStats> {
  const acc = new Map<string, { attempts: number; wrong: number; players: Set<string> }>();
  for (const log of logs) {
    for (const r of log.results) {
      if (!r.itemId) continue;
      const a = acc.get(r.itemId) ?? { attempts: 0, wrong: 0, players: new Set<string>() };
      a.attempts += 1;
      if (!r.correct) a.wrong += 1;
      a.players.add(log.username);
      acc.set(r.itemId, a);
    }
  }
  const out = new Map<string, ItemAnswerStats>();
  for (const [id, a] of acc) {
    out.set(id, { attempts: a.attempts, wrong: a.wrong, errorRate: a.wrong / a.attempts, players: a.players.size });
  }
  return out;
}

/** Tüm oyuncular için öğe bazında cevap istatistikleri (istek başına bir kez hesaplanır). */
export const getItemAnswerStats = cache(async (): Promise<Map<string, ItemAnswerStats>> => {
  const players = await listPlayers();
  const logs = await Promise.all(
    players.map(async (p) =>
      (await getAnswerLog(p.username)).map((entry) => ({ username: p.username, results: entry.results })),
    ),
  );
  return aggregateAnswers(logs.flat());
});

/** En çok yanlış yapılanlar: en az `minAttempts` cevap almış, yanlış oranına göre. */
export function hardestItems(stats: Map<string, ItemAnswerStats>, minAttempts = 3, limit = 20) {
  return [...stats.entries()]
    .filter(([, s]) => s.attempts >= minAttempts && s.wrong > 0)
    .sort(([, a], [, b]) => b.errorRate - a.errorRate || b.wrong - a.wrong)
    .slice(0, limit)
    .map(([itemId, s]) => ({ itemId, ...s }));
}

export type LevelStats = {
  levelId: string;
  levelTitle: string;
  plays: number;
  players: number;
  avgAccuracy: number;
  avgDurationSec: number;
};

export const getLevelStats = cache(async (): Promise<LevelStats[]> => {
  const activity = await getActivity();
  const acc = new Map<string, { title: string; plays: number; players: Set<string>; acc: number; dur: number }>();
  for (const s of activity) {
    const a = acc.get(s.levelId) ?? { title: s.levelTitle, plays: 0, players: new Set<string>(), acc: 0, dur: 0 };
    a.plays += 1;
    a.players.add(s.username);
    a.acc += s.accuracy;
    a.dur += s.durationSec;
    acc.set(s.levelId, a);
  }
  return [...acc.entries()].map(([levelId, a]) => ({
    levelId,
    levelTitle: a.title,
    plays: a.plays,
    players: a.players.size,
    avgAccuracy: a.acc / a.plays,
    avgDurationSec: Math.round(a.dur / a.plays),
  }));
});
