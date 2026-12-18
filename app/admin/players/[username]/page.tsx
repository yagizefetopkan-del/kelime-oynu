import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Stars } from "@/components/games/ResultScreen";
import { isAdmin } from "@/lib/auth";
import { badgeStatuses } from "@/lib/badges";
import { getItem, getLevels } from "@/lib/content";
import { ensureContent } from "@/lib/content-store";
import { formatDateTimeTr } from "@/lib/format";
import { getDueItemIds, getLevelResults, getPlayerStats, getProgress, getSessionHistory } from "@/lib/game/engine";
import { getPlayer } from "@/lib/players";
import { boxCounts } from "@/lib/review";

export const metadata: Metadata = { title: "Oyuncu" };

export default async function AdminPlayerPage({ params }: { params: Promise<{ username: string }> }) {
  if (!(await isAdmin())) return null;
  await ensureContent();
  const username = decodeURIComponent((await params).username);
  const player = await getPlayer(username);
  if (!player) notFound();

  const [stats, sessions, progress, results, dueIds] = await Promise.all([
    getPlayerStats(username),
    getSessionHistory(username),
    getProgress(username),
    getLevelResults(username),
    getDueItemIds(username),
  ]);

  const boxes = boxCounts(progress);
  const avgAccuracy = sessions.length ? sessions.reduce((s, x) => s + x.accuracy, 0) / sessions.length : 0;
  const totalMinutes = Math.round(sessions.reduce((s, x) => s + x.durationSec, 0) / 60);
  const badges = badgeStatuses(stats).filter((b) => b.earned);
  const hard = Object.entries(progress)
    .filter(([, p]) => p.wrongCount > 0)
    .sort(([, a], [, b]) => b.wrongCount - a.wrongCount || a.correctCount - b.correctCount)
    .slice(0, 10);
  const levelRows = getLevels().filter((l) => results[l.id]);

  const tiles = [
    ["Seviye", player.currentCefr],
    ["XP", player.xp.toLocaleString("tr-TR")],
    ["Seri (en iyi)", `${player.streak} (${stats.bestStreak})`],
    ["Oyun", String(stats.sessions)],
    ["Ort. doğruluk", `%${Math.round(avgAccuracy * 100)}`],
    ["Toplam süre", `${totalMinutes} dk`],
    ["Görülen / öğrenilen", `${Object.keys(progress).length} / ${stats.learnedItems}`],
    ["Bugün tekrar", String(dueIds.length)],
  ];

  return (
    <div className="space-y-6">
      <Link href="/admin" className="link text-sm">
        ← Genel bakış
      </Link>
      <div>
        <h1 className="text-2xl font-bold">{player.displayName}</h1>
        <p className="text-sm text-slate-500">
          Katılım {formatDateTimeTr(player.createdAt)} · son giriş {formatDateTimeTr(player.lastLoginAt)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="card p-4">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-bold">Bölümler</h2>
          {levelRows.length === 0 ? (
            <p className="text-sm text-slate-500">Henüz bölüm bitirmedi.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-1">Bölüm</th>
                  <th>Yıldız</th>
                  <th className="text-right">En iyi</th>
                  <th className="text-right">Oynanma</th>
                </tr>
              </thead>
              <tbody>
                {levelRows.map((l) => {
                  const r = results[l.id]!;
                  return (
                    <tr key={l.id} className="border-t border-slate-200 dark:border-slate-800">
                      <td className="py-1.5">{l.title}</td>
                      <td>{l.isBoss ? (r.passed ? "✅ geçti" : "❌") : <Stars count={r.stars} size="text-base" />}</td>
                      <td className="text-right tabular-nums">%{Math.round(r.bestAccuracy * 100)}</td>
                      <td className="text-right tabular-nums">{r.plays}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <section className="card">
          <h2 className="mb-3 font-bold">Hafıza kutuları</h2>
          <div className="flex items-end gap-2">
            {boxes.map((c, i) => (
              <div key={i} className="flex-1 rounded-lg bg-slate-100 p-2 text-center dark:bg-slate-800">
                <div className="text-lg font-bold tabular-nums">{c}</div>
                <div className="text-xs text-slate-500">{i + 1}. kutu</div>
              </div>
            ))}
          </div>
          <h3 className="mt-4 mb-2 text-sm font-semibold">Rozetler ({badges.length})</h3>
          <p className="text-2xl" title={badges.map((b) => b.title).join(", ")}>
            {badges.length ? badges.map((b) => b.emoji).join(" ") : <span className="text-sm text-slate-500">Yok</span>}
          </p>
        </section>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-bold">En çok yanlış yaptığı</h2>
          {hard.length === 0 ? (
            <p className="text-sm text-slate-500">Yanlış kaydı yok.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {hard.map(([id, p]) => {
                const item = getItem(id);
                return (
                  <li key={id} className="flex justify-between gap-3 py-1.5">
                    <span>
                      <b lang="en">{item?.term ?? id}</b> <span className="text-slate-500">{item?.meaningTr}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                      ✓{p.correctCount} ✗{p.wrongCount} · {p.box}. kutu
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="mb-3 font-bold">Son oyunlar</h2>
          {sessions.length === 0 ? (
            <p className="text-sm text-slate-500">Henüz oyun yok.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {sessions.slice(0, 15).map((s) => (
                <li key={s.id} className="flex justify-between gap-3 py-1.5">
                  <span>
                    <b>{s.levelTitle}</b>
                    <span className="block text-xs text-slate-500">
                      {formatDateTimeTr(s.finishedAt)} · {s.durationSec} sn · +{s.xp} XP
                    </span>
                  </span>
                  <span className="tabular-nums">%{Math.round(s.accuracy * 100)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
