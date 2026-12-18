export const WORLDS = [
  { cefr: "A1", order: 1, name: "Başlangıç", emoji: "🌱", topics: "Selamlaşma, aile, sayılar, renkler, yiyecek, günlük rutin" },
  { cefr: "A2", order: 2, name: "Temel", emoji: "🧭", topics: "Alışveriş, seyahat, hava durumu, sağlık, geçmiş olaylar" },
  { cefr: "B1", order: 3, name: "Orta", emoji: "💡", topics: "İş, eğitim, duygular, teknoloji, fikir bildirme" },
  { cefr: "B2", order: 4, name: "Orta Üstü", emoji: "🗣️", topics: "Toplum, çevre, bilim, medya, tartışma dili" },
  { cefr: "C1", order: 5, name: "İleri", emoji: "🎓", topics: "Akademik dil, soyut kavramlar, IELTS Writing/Speaking" },
] as const;

export type Cefr = (typeof WORLDS)[number]["cefr"];

export function worldIndex(cefr: string): number {
  return WORLDS.findIndex((w) => w.cefr === cefr);
}

/**
 * Dünya açık mı? Oyuncunun seviyesine (currentCefr) kadar olan dünyalar açıktır.
 * Seviye, Boss sınavını geçince ya da seviye testiyle yükselir.
 */
export function isWorldOpen(worldCefr: string, playerCefr: string): boolean {
  const w = worldIndex(worldCefr);
  return w >= 0 && w <= Math.max(0, worldIndex(playerCefr));
}
