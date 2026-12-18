import type { Metadata } from "next";
import { LessonPlayer } from "@/components/games/LessonPlayer";
import { requirePlayer } from "@/lib/auth";
import { PLACEMENT_ID, PLACEMENT_PASS, PLACEMENT_PER_LEVEL } from "@/lib/game/placement";

export const metadata: Metadata = { title: "Seviye Testi" };

export default async function PlacementPage() {
  const player = await requirePlayer();
  return (
    <LessonPlayer
      levelId={PLACEMENT_ID}
      title="Seviye belirleme testi"
      cefr={player.currentCefr}
      isBoss={false}
      isPlacement
      bestStars={0}
      preview={[]}
      info={
        `${PLACEMENT_PER_LEVEL * 5} soru; A1'den C1'e doğru zorlaşır. Bir seviyede ${PLACEMENT_PER_LEVEL} sorudan ` +
        `en az ${PLACEMENT_PASS}'ünü bilirsen bir sonraki dünya açılır. Seviyen hiçbir zaman düşmez ` +
        `(şu an: ${player.currentCefr}). Bu testte XP kazanılmaz.`
      }
    />
  );
}
