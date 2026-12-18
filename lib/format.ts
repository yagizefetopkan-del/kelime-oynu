// Türkçe tarih biçimleri (sunucu ve istemcide aynı sonucu vermesi için saat dilimi sabit).

const TZ = "Europe/Istanbul";

/** "2026-03-17" -> "yarın" / "17 Mart Salı" */
export function formatDayTr(day: string, now: Date = new Date()): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
  const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(
    new Date(now.getTime() + 24 * 60 * 60 * 1000),
  );
  if (day === today) return "bugün";
  if (day === tomorrow) return "yarın";
  // Öğlen UTC: her saat diliminde aynı güne düşer
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );
}

/** Kısa gün adı: "Pzt" */
export function shortWeekdayTr(day: string): string {
  return new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
}

/** Son `n` günün YYYY-MM-DD listesi (eskiden yeniye, bugün dahil) */
export function lastDaysTr(n: number, now: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(
      new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(now.getTime() - i * 24 * 60 * 60 * 1000)),
    );
  }
  return out;
}

export function formatDateTimeTr(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  }).format(new Date(iso));
}
