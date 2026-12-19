import Link from "next/link";
import { Stars } from "@/components/games/ResultScreen";
import { requirePlayer } from "@/lib/auth";
import { getLevelsByCefr } from "@/lib/content";
import { ensureContent } from "@/lib/content-store";
import { getDueItemIds, getLevelResults, getProgress } from "@/lib/game/engine";
import { formatDayTr } from "@/lib/format";
import { nextReviewDay } from "@/lib/review";
import { isLevelUnlocked } from "@/lib/game/unlock";
import { isWorldOpen, WORLDS } from "@/lib/worlds";

export default async function MapPage() {
  const player = await requirePlayer();
  await ensureContent();
  const [results, progress, dueIds] = await Promise.all([
    getLevelResults(player.username),
    getProgress(player.username),
    getDueItemIds(player.username),
  ]);
  const due = dueIds.length;
  const nextReview = due === 0 ? nextReviewDay(progress) : null;
  // Yeni oyuncu (henüz hiç bölüm bitirmemiş, A1'de): seviye testini öner
  const isNewcomer = Object.keys(results).length === 0 && player.currentCefr === "A1";

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-3xl font-bold">Merhaba, {player.displayName}! 👋</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-400">
          Seviyen: <b>{player.currentCefr}</b> · ⭐ {player.xp} XP · 🔥 {player.streak} gün seri
        </p>
      </section>

      {due > 0 ? (
        <Link
          href="/review"
          className="flex items-center gap-4 rounded-2xl bg-indigo-600 p-5 text-white shadow-lg transition hover:bg-indigo-700 active:scale-[0.99]"
        >
          <span className="text-4xl">🔁</span>
          <span className="flex-1">
            <span className="block text-lg font-bold">Günlük Tekrar</span>
            <span className="text-indigo-100">Bugün tekrar edilecek: {due} kelime</span>
          </span>
          <span className="rounded-xl bg-white/20 px-4 py-2 font-semibold">Başla →</span>
        </Link>
      ) : (
        Object.keys(progress).length > 0 && (
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span className="text-3xl">✅</span>
            <span>
              Bugünlük tekrar yok.
              {nextReview && ` Sıradaki tekrar ${formatDayTr(nextReview.day)}: ${nextReview.count} kelime.`}
            </span>
          </div>
        )
      )}

      {isNewcomer && (
        <Link
          href="/placement"
          className="flex items-center gap-4 rounded-2xl border-2 border-indigo-300 bg-indigo-50 p-5 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:hover:bg-indigo-950"
        >
          <span className="text-4xl">🧭</span>
          <span className="flex-1">
            <span className="block text-lg font-bold">İngilizcen biraz var mı?</span>
            <span className="text-slate-600 dark:text-slate-400">
              20 soruluk seviye testiyle bildiğin dünyaları atla. A1&apos;den başlamak istersen hemen aşağıdan başla.
            </span>
          </span>
          <span className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">Teste gir →</span>
        </Link>
      )}

      <Link
        href="/sohbet"
        className="flex items-center gap-4 rounded-2xl border-2 border-pink-300 bg-pink-50 p-4 transition hover:bg-pink-100 dark:border-pink-900 dark:bg-pink-950/30 dark:hover:bg-pink-950/60"
      >
        <span className="text-3xl">💬</span>
        <span className="flex-1">
          <span className="block font-bold">İzmir&apos;de Sohbet</span>
          <span className="text-sm text-slate-600 dark:text-slate-400">
            Yabancı biriyle İngilizce konuşmak için hazır cümleler: tanışma, İzmir&apos;i gezdirme, buluşma, hafif
            flört, dil bariyeri. Dinle, alıştırma yap.
          </span>
        </span>
        <span className="font-semibold text-pink-700 dark:text-pink-300">Aç →</span>
      </Link>

      <Link
        href="/kelime-avi"
        className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 transition hover:border-indigo-400 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
      >
        <span className="text-3xl">🗂️</span>
        <span className="flex-1">
          <span className="block font-bold">Kelime Avı</span>
          <span className="text-sm text-slate-600 dark:text-slate-400">
            Kitap kelimeleri, en sık 3000 kelime, 270+ kalıp ve dünyaların kelimeleri. Seç,
            harf birleştir, cümle, eşleştir, kart, yaz.
          </span>
        </span>
        <span className="font-semibold text-indigo-600 dark:text-indigo-400">Aç →</span>
      </Link>

      <div className="grid gap-4 sm:grid-cols-2">
        {WORLDS.map((world) => {
          const worldOpen = isWorldOpen(world.cefr, player.currentCefr);
          const previousWorld = WORLDS[world.order - 2];
          const worldLevels = getLevelsByCefr(world.cefr);
          const lessons = worldLevels.filter((l) => !l.isBoss);
          const boss = worldLevels.find((l) => l.isBoss);
          const totalStars = lessons.reduce((s, l) => s + (results[l.id]?.stars ?? 0), 0);
          return (
            <article key={world.cefr} className={`card ${worldOpen ? "" : "opacity-75"}`}>
              <header className="mb-3 flex items-center gap-3">
                <span className={`text-3xl ${worldOpen ? "" : "grayscale"}`}>{worldOpen ? world.emoji : "🔒"}</span>
                <div className="flex-1">
                  <h2 className="text-xl font-bold">
                    Dünya {world.order} · {world.name}{" "}
                    <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-sm text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {world.cefr}
                    </span>
                  </h2>
                  <p className="text-sm text-slate-500">{world.topics}</p>
                </div>
                {lessons.length > 0 && (
                  <span className="text-sm font-semibold text-amber-500">
                    ★ {totalStars}/{lessons.length * 3}
                  </span>
                )}
              </header>

              {!worldOpen && (
                <p className="mb-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  🔒 {previousWorld ? `${previousWorld.cefr} Boss sınavını geçince` : "Önceki dünyayı bitirince"} ya
                  da{" "}
                  <Link href="/placement" className="link">
                    seviye testiyle
                  </Link>{" "}
                  açılır.
                </p>
              )}
              {lessons.length === 0 ? (
                <p className="text-sm text-slate-500">Bu dünyanın bölümleri henüz hazırlanmadı.</p>
              ) : (
                <ol className="space-y-2">
                  {lessons.map((l) => {
                    const unlocked = isLevelUnlocked(l, worldLevels, results, worldOpen);
                    const stars = results[l.id]?.stars ?? 0;
                    const content = (
                      <>
                        <span>
                          <b>{l.lessonOrder}.</b> {l.title}
                        </span>
                        {unlocked ? (
                          <Stars count={stars} size="text-lg" />
                        ) : (
                          <span title="Önceki bölümü 2 yıldızla bitir">🔒</span>
                        )}
                      </>
                    );
                    return (
                      <li key={l.id}>
                        {unlocked ? (
                          <Link
                            href={`/lesson/${l.id}`}
                            className="flex min-h-12 items-center justify-between rounded-xl bg-slate-100 px-4 py-3 transition hover:bg-indigo-100 active:scale-[0.99] dark:bg-slate-800 dark:hover:bg-indigo-950"
                          >
                            {content}
                          </Link>
                        ) : (
                          <div className="flex min-h-12 items-center justify-between rounded-xl bg-slate-100/50 px-4 py-3 text-slate-400 dark:bg-slate-800/40">
                            {content}
                          </div>
                        )}
                      </li>
                    );
                  })}
                  {boss &&
                    (isLevelUnlocked(boss, worldLevels, results, worldOpen) ? (
                      <li>
                        <Link
                          href={`/lesson/${boss.id}`}
                          className="flex min-h-12 items-center justify-between rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 font-semibold text-amber-800 transition hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200"
                        >
                          <span>👑 Boss Sınavı</span>
                          {results[boss.id]?.passed ? <span>✅ Geçildi</span> : <span>30 soru · %75</span>}
                        </Link>
                      </li>
                    ) : (
                      <li className="flex min-h-12 items-center justify-between rounded-xl border-2 border-dashed border-slate-300 px-4 py-3 text-slate-400 dark:border-slate-700">
                        <span>👑 Boss Sınavı</span>
                        <span title="Tüm bölümleri 2 yıldızla bitir">🔒</span>
                      </li>
                    ))}
                </ol>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
