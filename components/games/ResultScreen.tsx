"use client";

import Link from "next/link";
import type { SessionResult } from "@/lib/game/engine";

export function Stars({ count, size = "text-2xl" }: { count: number; size?: string }) {
  return (
    <span className={size} aria-label={`${count} yıldız`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= count ? "text-amber-400" : "text-slate-300 dark:text-slate-700"}>
          ★
        </span>
      ))}
    </span>
  );
}

function PlacementResult({
  result,
  placement,
}: {
  result: SessionResult;
  placement: NonNullable<SessionResult["placement"]>;
}) {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="card space-y-5 text-center">
        <p className="text-sm font-medium text-slate-500">Seviye testi sonucu</p>
        <div className="animate-pop">
          <span className="inline-block rounded-2xl bg-indigo-600 px-6 py-3 text-5xl font-bold text-white">
            {placement.cefr}
          </span>
        </div>
        <h1 className="text-xl font-bold">
          {placement.raised
            ? `Harika! ${placement.cefr} dünyasına kadar her şey açıldı. 🎉`
            : placement.cefr === "A1"
              ? "A1'den başlamak en doğrusu. Bölümleri oynadıkça hızla ilerlersin!"
              : `Seviyen zaten ${placement.cefr} ya da üstü; açık dünyaların değişmedi.`}
        </h1>

        <ul className="space-y-2 text-left text-sm">
          {placement.scores.map((s) => {
            const ok = s.total > 0 && s.correct >= Math.min(3, s.total);
            return (
              <li key={s.cefr} className="flex items-center gap-3">
                <span className="w-8 font-bold">{s.cefr}</span>
                <span className="flex flex-1 gap-1" aria-hidden="true">
                  {Array.from({ length: s.total }, (_, i) => (
                    <span
                      key={i}
                      className={`h-3 flex-1 rounded-full ${
                        i < s.correct ? (ok ? "bg-emerald-500" : "bg-amber-400") : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    />
                  ))}
                </span>
                <span className="w-24 text-right tabular-nums text-slate-500">
                  {s.correct}/{s.total} {ok ? "✓" : ""}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-slate-500">
          Genel doğruluk %{Math.round(result.accuracy * 100)} · bir seviyede 4 sorudan en az 3 doğru = o seviye biliniyor.
        </p>

        <Link href="/" className="btn-primary w-full">
          Haritaya git →
        </Link>
      </div>
    </div>
  );
}

export function ResultScreen({
  result,
  onReplay,
}: {
  result: SessionResult;
  /** null: "Tekrar oyna" düğmesi gösterilmez (günlük tekrar) */
  onReplay: (() => void) | null;
}) {
  const pct = Math.round(result.accuracy * 100);
  if (result.placement) return <PlacementResult result={result} placement={result.placement} />;
  const headline = result.isPractice
    ? result.mistakes.length === 0
      ? "Hepsi doğru, harikasın! 🎉"
      : pct >= 70
        ? "Güzel çalışma! 💪"
        : "Pratik yaptıkça oturacak, devam! 📚"
    : result.isReview
    ? result.mistakes.length === 0
      ? "Tekrar tamam, hepsini hatırladın! 🧠"
      : "Tekrar tamam! Unuttukların yarın yine gelecek. 🔁"
    : result.isBoss
    ? result.passed
      ? "👑 Boss yenildi! Sonraki dünya açıldı."
      : "Boss bu sefer kazandı. %75'e ulaşınca geçersin!"
    : result.stars === 3
      ? "Mükemmel! 🎉"
      : result.passed
        ? "Bölüm geçildi! 👏"
        : result.stars === 1
          ? "İyi deneme! Kilidi açmak için 2 yıldız (%85) lazım."
          : "Biraz daha pratik yapalım 💪";

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="card space-y-4 text-center">
        <div className="animate-pop">
          <Stars count={result.stars} size="text-6xl" />
        </div>
        <h1 className="text-2xl font-bold">{headline}</h1>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
            <div className="text-2xl font-bold">%{pct}</div>
            <div className="text-xs text-slate-500">
              doğruluk ({result.correctCount}/{result.answerCount})
            </div>
          </div>
          <div className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
            <div className="text-2xl font-bold">+{result.xp}</div>
            <div className="text-xs text-slate-500">XP</div>
          </div>
          <div className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
            <div className="text-2xl font-bold">🔥 {result.dailyStreak}</div>
            <div className="text-xs text-slate-500">gün seri</div>
          </div>
        </div>

        {result.newBadges.length > 0 && (
          <div className="animate-pop rounded-xl border-2 border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950/40">
            <p className="mb-2 font-bold text-amber-800 dark:text-amber-200">
              Yeni rozet{result.newBadges.length > 1 ? "ler" : ""}!
            </p>
            <ul className="flex flex-wrap justify-center gap-3">
              {result.newBadges.map((b) => (
                <li key={b.id} className="w-28 text-center" title={b.description}>
                  <div className="text-4xl">{b.emoji}</div>
                  <div className="text-sm font-semibold">{b.title}</div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          {onReplay ? (
            <button type="button" onClick={onReplay} className="btn-secondary flex-1">
              Tekrar oyna
            </button>
          ) : (
            <Link href="/profile" className="btn-secondary flex-1">
              Profilim
            </Link>
          )}
          {result.isPractice ? (
            <Link href="/kelime-avi" className="btn-primary flex-1">
              Kelime Avı&apos;na git
            </Link>
          ) : result.nextLevelId && result.nextUnlocked ? (
            <Link href={`/lesson/${result.nextLevelId}`} className="btn-primary flex-1">
              Sonraki bölüm →
            </Link>
          ) : (
            <Link href="/" className="btn-primary flex-1">
              Haritaya dön
            </Link>
          )}
        </div>
      </div>

      {result.mistakes.length > 0 && (
        <div className="card">
          <h2 className="mb-3 font-bold">Yanlışların ({result.mistakes.length})</h2>
          <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
            {result.mistakes.map((m, i) => (
              <li key={i} className="py-2">
                <b>{m.term}</b>
                <div className="text-emerald-700 dark:text-emerald-300">✓ {m.correct}</div>
                <div className="text-red-600 line-through opacity-70 dark:text-red-400">{m.given}</div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Bu kelimeler tekrar kutusuna eklendi; yarın tekrar sorulacak.
          </p>
        </div>
      )}
    </div>
  );
}
