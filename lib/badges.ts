// Rozetler — oyuncunun istatistiklerinden hesaplanır (ayrıca saklanmaz).

export type PlayerStats = {
  xp: number;
  bestStreak: number;
  sessions: number;
  perfectSessions: number;
  reviewSessions: number;
  learnedItems: number;
  bossesPassed: number;
};

export type Badge = {
  id: string;
  emoji: string;
  title: string;
  description: string;
  stat: keyof PlayerStats;
  target: number;
};

export const BADGES: Badge[] = [
  { id: "ilk-adim", emoji: "👣", title: "İlk Adım", description: "İlk bölümünü bitir", stat: "sessions", target: 1 },
  { id: "caliskan", emoji: "📖", title: "Çalışkan", description: "25 oyun bitir", stat: "sessions", target: 25 },
  { id: "kusursuz", emoji: "🌟", title: "Kusursuz", description: "Bir bölümü 3 yıldızla bitir", stat: "perfectSessions", target: 1 },
  { id: "yildiz-avcisi", emoji: "✨", title: "Yıldız Avcısı", description: "10 kez 3 yıldız al", stat: "perfectSessions", target: 10 },
  { id: "seri-3", emoji: "🔥", title: "Isınma Turu", description: "3 gün üst üste oyna", stat: "bestStreak", target: 3 },
  { id: "seri-7", emoji: "📅", title: "Haftalık Seri", description: "7 gün üst üste oyna", stat: "bestStreak", target: 7 },
  { id: "seri-30", emoji: "🏆", title: "Aylık Seri", description: "30 gün üst üste oyna", stat: "bestStreak", target: 30 },
  { id: "xp-500", emoji: "⭐", title: "500 XP", description: "Toplam 500 XP kazan", stat: "xp", target: 500 },
  { id: "xp-2500", emoji: "💫", title: "2.500 XP", description: "Toplam 2.500 XP kazan", stat: "xp", target: 2500 },
  { id: "xp-10000", emoji: "🌠", title: "10.000 XP", description: "Toplam 10.000 XP kazan", stat: "xp", target: 10000 },
  { id: "tekrar-1", emoji: "🔁", title: "Tekrar Zamanı", description: "İlk günlük tekrarını yap", stat: "reviewSessions", target: 1 },
  { id: "tekrar-10", emoji: "🧠", title: "Hafıza Ustası", description: "10 günlük tekrar yap", stat: "reviewSessions", target: 10 },
  { id: "kelime-25", emoji: "📚", title: "Kelime Avcısı", description: "25 kelimeyi öğren (4. kutu)", stat: "learnedItems", target: 25 },
  { id: "kelime-100", emoji: "🎓", title: "Kelime Ustası", description: "100 kelimeyi öğren (4. kutu)", stat: "learnedItems", target: 100 },
  { id: "boss-1", emoji: "👑", title: "Boss Avcısı", description: "Bir Boss sınavını geç", stat: "bossesPassed", target: 1 },
];

export type BadgeStatus = Badge & { earned: boolean; current: number };

export function badgeStatuses(stats: PlayerStats): BadgeStatus[] {
  return BADGES.map((b) => ({
    ...b,
    current: Math.min(stats[b.stat], b.target),
    earned: stats[b.stat] >= b.target,
  }));
}

/** `before` ile `after` arasında yeni kazanılan rozetler. */
export function newlyEarned(before: PlayerStats, after: PlayerStats): Badge[] {
  return BADGES.filter((b) => before[b.stat] < b.target && after[b.stat] >= b.target);
}
