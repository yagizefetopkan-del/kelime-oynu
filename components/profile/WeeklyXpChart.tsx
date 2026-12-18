// Son 7 günün XP'si — tek seri, tek renk çubuk grafik (sunucu bileşeni, JS gerektirmez).
// Çubuğun üzerine gelince/dokununca değer görünür; ekran okuyucular için tablo da var.

type Day = { day: string; label: string; xp: number; isToday: boolean };

export function WeeklyXpChart({ days }: { days: Day[] }) {
  const max = Math.max(...days.map((d) => d.xp), 1);
  const total = days.reduce((s, d) => s + d.xp, 0);

  return (
    <figure>
      <figcaption className="mb-3 flex items-baseline justify-between">
        <h2 className="font-bold">Son 7 gün</h2>
        <span className="text-sm text-slate-500">toplam {total} XP</span>
      </figcaption>

      {/* pt-7: en uzun çubuğun değer etiketine yer */}
      <div className="flex h-44 items-end gap-2 border-b pt-7 border-slate-200 dark:border-slate-700" aria-hidden="true">
        {days.map((d) => {
          const h = d.xp === 0 ? 0 : Math.max(4, Math.round((d.xp / max) * 100));
          return (
            <div key={d.day} tabIndex={0} className="group relative flex h-full flex-1 items-end justify-center outline-none">
              {/* Değer etiketi: yalnızca bugün sürekli, diğerleri üzerine gelince */}
              <span
                className={`pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-md bg-slate-900 px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-white tabular-nums dark:bg-slate-100 dark:text-slate-900 ${
                  d.isToday && d.xp > 0 ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus:opacity-100"
                }`}
                style={{ bottom: `calc(${h}% + 4px)` }}
              >
                {d.xp} XP
              </span>
              <div
                className={`w-full max-w-10 rounded-t ${
                  d.isToday ? "bg-indigo-500 dark:bg-indigo-400" : "bg-indigo-300 dark:bg-indigo-700"
                } transition-colors group-hover:bg-indigo-600 dark:group-hover:bg-indigo-300`}
                style={{ height: `${h}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-2 text-center text-xs text-slate-500" aria-hidden="true">
        {days.map((d) => (
          <span key={d.day} className={`flex-1 ${d.isToday ? "font-bold text-slate-700 dark:text-slate-200" : ""}`}>
            {d.isToday ? "Bugün" : d.label}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>Son 7 günde kazanılan XP</caption>
        <thead>
          <tr>
            <th>Gün</th>
            <th>XP</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <td>{d.isToday ? "Bugün" : d.label}</td>
              <td>{d.xp}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
