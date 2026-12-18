import type { Metadata } from "next";
import Link from "next/link";
import { Stars } from "@/components/games/ResultScreen";
import { WeeklyXpChart } from "@/components/profile/WeeklyXpChart";
import { requirePlayer } from "@/lib/auth";
import { badgeStatuses } from "@/lib/badges";
import { getItem } from "@/lib/content";
import { getDueItemIds, getPlayerStats, getProgress, getSessionHistory } from "@/lib/game/engine";
import { formatDateTimeTr, lastDaysTr, shortWeekdayTr } from "@/lib/format";
import { trDay } from "@/lib/players";
import { boxCounts, LEARNED_BOX } from "@/lib/review";
import { BOX_INTERVAL_DAYS } from "@/lib/srs";

export const metadata: Metadata = { title: "Profilim" };

export default async function ProfilePage() {
  const player = await requirePlayer();
  const [stats, sessions, progress, dueIds] = await Promise.all([
    getPlayerStats(player.username),
    getSessionHistory(player.username),
    getProgress(player.username),
    getDueItemIds(player.username),
  ]);

  // Son 7 gün XP
  const today = trDay();
  const xpByDay = new Map<string, number>();
  for (const s of sessions) {
    const d = trDay(s.finishedAt);
    xpByDay.set(d, (xpByDay.get(d) ?? 0) + s.xp);
  }
  const week = lastDaysTr(7).map((day) => ({
    day,
    label: shortWeekdayTr(day),
    xp: xpByDay.get(day) ?? 0,
    isToday: day === today,
  }));

  // Doğruluk (tüm oyunlar)
  const avgAccuracy = sessions.length ? sessions.reduce((s, x) => s + x.accuracy, 0) / sessions.length : 0;

  const boxes = boxCounts(progress);
  const seen = Object.keys(progress).length;
  const due = dueIds.length;

  // Zorlandığın kelimeler: en az bir kez yanlış, yanlış oranı en yüksek
  const hard = Object.entries(progress)
    .filter(([, p]) => p.wrongCount > 0)
    .sort(
      ([, a], [, b]) =>
        b.wrongCount / (b.wrongCount + b.correctCount) - a.wrongCount / (a.wrongCount + a.correctCount) ||
        b.wrongCount - a.wrongCount,
    )
    .slice(0, 8)
    .map(([id, p]) => ({ item: getItem(id), p }))
    .filter((x) => x.item);

  const badges = badgeStatuses(stats);
  const earnedCount = badges.filter((b) => b.earned).length;

  const tiles = [
    { value: `⭐ ${player.xp}`, label: "toplam XP" },
    { value: `🔥 ${player.streak}`, label: `gün seri (en iyi ${stats.bestStreak})` },
    { value: String(stats.learnedItems), label: "öğrenilen kelime" },
    { value: `%${Math.round(avgAccuracy * 100)}`, label: "ortalama doğruluk" },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-500 text-3xl font-bold text-white">
          {player.displayName.charAt(0).toLocaleUpperCase("tr-TR")}
        </div>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{player.displayName}</h1>
          <p className="text-slate-600 dark:text-slate-400">
            Seviye <b>{player.currentCefr}</b> · {stats.sessions} oyun · {earnedCount}/{badges.length} rozet
          </p>
        </div>
        <Link href="/placement" className="btn-secondary">
          🧭 Seviye testi
        </Link>
        {due > 0 && (
          <Link href="/review" className="btn-primary">
            🔁 {due} kelime tekrar bekliyor
          </Link>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="card p-4 text-center">
            <div className="text-2xl font-bold tabular-nums">{t.value}</div>
            <div className="text-xs text-slate-500">{t.label}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card">
          <WeeklyXpChart days={week} />
        </section>

        <section className="card">
          <h2 className="mb-1 font-bold">Hafıza kutuları</h2>
          <p className="mb-3 text-sm text-slate-500">
            {seen === 0
              ? "Henüz kelime görmedin."
              : `${seen} kelime gördün. Doğru bildikçe kelime bir üst kutuya çıkar ve daha seyrek sorulur; ${LEARNED_BOX}. kutu ve sonrası "öğrenildi" sayılır.`}
          </p>
          <ol className="space-y-2">
            {boxes.map((count, i) => {
              const box = i + 1;
              const pct = seen ? Math.round((count / seen) * 100) : 0;
              return (
                <li key={box} className="flex items-center gap-3 text-sm">
                  <span className="w-36 shrink-0 whitespace-nowrap">
                    <b>{box}. kutu</b>{" "}
                    <span className="text-slate-500">
                      ({BOX_INTERVAL_DAYS[box] === 1 ? "her gün" : `${BOX_INTERVAL_DAYS[box]} günde`})
                    </span>
                  </span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${box >= LEARNED_BOX ? "bg-emerald-500" : "bg-indigo-400"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right tabular-nums">{count}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <section className="card">
        <h2 className="mb-3 font-bold">
          Rozetler <span className="text-sm font-normal text-slate-500">({earnedCount}/{badges.length})</span>
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {badges.map((b) => (
            <li
              key={b.id}
              className={`rounded-xl border p-3 text-center ${
                b.earned
                  ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40"
                  : "border-slate-200 dark:border-slate-800"
              }`}
            >
              <div className={`text-3xl ${b.earned ? "" : "opacity-30 grayscale"}`}>{b.emoji}</div>
              <div className="mt-1 text-sm font-semibold">{b.title}</div>
              <div className="text-xs text-slate-500">{b.description}</div>
              {!b.earned && (
                <div className="mt-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-indigo-400" style={{ width: `${(b.current / b.target) * 100}%` }} />
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    {b.current}/{b.target}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-bold">Zorlandığın kelimeler</h2>
          {hard.length === 0 ? (
            <p className="text-sm text-slate-500">Henüz yanlış yaptığın kelime yok. 👌</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {hard.map(({ item, p }) => (
                <li key={item!.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <b lang="en">{item!.term}</b> <span className="text-slate-500">— {item!.meaningTr}</span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                    ✓{p.correctCount} ✗{p.wrongCount}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="mb-3 font-bold">Son oyunlar</h2>
          {sessions.length === 0 ? (
            <p className="text-sm text-slate-500">
              Henüz oyun yok. <Link href="/" className="link">Haritaya git</Link>
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {sessions.slice(0, 8).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <b>{s.levelTitle}</b>
                    <span className="block text-xs text-slate-500">
                      {formatDateTimeTr(s.finishedAt)} · %{Math.round(s.accuracy * 100)} · +{s.xp} XP
                    </span>
                  </span>
                  <Stars count={s.stars} size="text-base" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
