import type { Metadata } from "next";
import { HuntGame } from "@/components/hunt/HuntGame";
import { requirePlayer } from "@/lib/auth";
import { getItems } from "@/lib/content";
import { ensureContent } from "@/lib/content-store";
import { getHuntBoxes, getHuntMeta } from "@/lib/hunt/state";
import { gameRows, gameSource } from "@/lib/hunt/words";

export const metadata: Metadata = { title: "Kelime Avı" };

export default async function KelimeAviPage() {
  const player = await requirePlayer();
  await ensureContent();
  const [meta, boxes] = await Promise.all([getHuntMeta(player.username), getHuntBoxes(player.username)]);
  return (
    <HuntGame
      meta={meta}
      boxes={boxes}
      player={{ xp: player.xp, streak: player.streak }}
      gameSource={gameSource()}
      gameRows={gameRows(getItems())}
    />
  );
}
