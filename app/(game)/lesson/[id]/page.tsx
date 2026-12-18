import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/games/LessonPlayer";
import { requirePlayer } from "@/lib/auth";
import { getItem, getLevel } from "@/lib/content";
import { ensureContent } from "@/lib/content-store";
import { canPlay, getLevelResults } from "@/lib/game/engine";
import { BOSS_PASS_ACCURACY, BOSS_QUESTION_COUNT } from "@/lib/scoring";
import { isWorldOpen } from "@/lib/worlds";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const level = getLevel(decodeURIComponent((await params).id));
  return { title: level?.title ?? "Bölüm" };
}

export default async function LessonPage({ params }: Props) {
  const player = await requirePlayer();
  await ensureContent();
  const level = getLevel(decodeURIComponent((await params).id));
  if (!level) notFound();

  if (!(await canPlay(player.username, level))) {
    return (
      <div className="card mx-auto max-w-md space-y-4 text-center">
        <div className="text-5xl">🔒</div>
        <h1 className="text-xl font-bold">{level.title} henüz kilitli</h1>
        <p className="text-slate-600 dark:text-slate-400">
          {!isWorldOpen(level.cefr, player.currentCefr)
            ? `${level.cefr} dünyası henüz kapalı: önceki dünyanın Boss sınavını geç ya da seviye testine gir.`
            : level.isBoss
              ? "Boss sınavı için dünyadaki tüm bölümleri en az 2 yıldızla bitir."
              : "Önceki bölümü en az 2 yıldızla (%85) bitirince açılır."}
        </p>
        {!isWorldOpen(level.cefr, player.currentCefr) && (
          <Link href="/placement" className="link block">
            🧭 Seviye testine gir
          </Link>
        )}
        <Link href="/" className="btn-primary">
          Haritaya dön
        </Link>
      </div>
    );
  }

  const best = (await getLevelResults(player.username))[level.id];
  const preview = level.isBoss
    ? []
    : level.itemIds
        .map((id) => getItem(id))
        .filter((i) => i?.approved)
        .map((i) => ({ term: i!.term, meaning: i!.meaningTr ?? "" }));

  return (
    <LessonPlayer
      levelId={level.id}
      title={level.title}
      cefr={level.cefr}
      isBoss={level.isBoss}
      bestStars={best?.stars ?? 0}
      preview={preview}
      info={
        level.isBoss
          ? `${BOSS_QUESTION_COUNT} karışık soru · geçmek için %${BOSS_PASS_ACCURACY * 100} doğru`
          : null
      }
    />
  );
}
