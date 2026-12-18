import type { Metadata } from "next";
import { LessonPlayer } from "@/components/games/LessonPlayer";
import { requirePlayer } from "@/lib/auth";
import { formatDayTr } from "@/lib/format";
import { getDueItemIds, getProgress } from "@/lib/game/engine";
import { nextReviewDay, REVIEW_ID, REVIEW_LIMIT } from "@/lib/review";

export const metadata: Metadata = { title: "Günlük Tekrar" };

export default async function ReviewPage() {
  const player = await requirePlayer();
  const [progress, dueIds] = await Promise.all([getProgress(player.username), getDueItemIds(player.username)]);
  const due = dueIds.length;
  const count = Math.min(due, REVIEW_LIMIT);
  const next = due === 0 ? nextReviewDay(progress) : null;

  // Her durumda aynı bileşen döner: oyun bitince sayfa yenilense de sonuç ekranı kalır.
  return (
    <LessonPlayer
      levelId={REVIEW_ID}
      title="Günlük Tekrar"
      cefr={player.currentCefr}
      isBoss={false}
      isReview
      bestStars={0}
      preview={[]}
      info={
        due > REVIEW_LIMIT
          ? `Bugün ${due} kelimenin sırası geldi; en zayıf ${count} tanesiyle başlıyoruz.`
          : `Bugün ${count} kelimenin sırası geldi. Bildiklerin bir üst kutuya çıkar, unuttukların yarın tekrar gelir.`
      }
      emptyState={
        due === 0
          ? {
              title: "Bugün tekrar edilecek kelime yok",
              text: next
                ? `Sıradaki tekrar ${formatDayTr(next.day)}: ${next.count} kelime.`
                : "Bölüm oynadıkça öğrendiğin kelimeler burada tekrar karşına çıkacak.",
            }
          : null
      }
    />
  );
}
