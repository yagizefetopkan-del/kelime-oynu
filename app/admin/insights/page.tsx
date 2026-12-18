import type { Metadata } from "next";
import Link from "next/link";
import { getItemAnswerStats, getLevelStats, hardestItems } from "@/lib/admin-stats";
import { isAdmin } from "@/lib/auth";
import { getItem, getLevels } from "@/lib/content";
import { ensureContent } from "@/lib/content-store";
import { ITEM_TYPE_LABELS } from "@/lib/content-validate";

export const metadata: Metadata = { title: "İçerik analizi" };

const fmtDuration = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)} dk ${sec % 60} sn` : `${sec} sn`);

export default async function InsightsPage({ searchParams }: { searchParams: Promise<{ min?: string }> }) {
  if (!(await isAdmin())) return null;
  await ensureContent();
  const min = Math.min(50, Math.max(1, Number((await searchParams).min) || 3));
  const [stats, levelStats] = await Promise.all([getItemAnswerStats(), getLevelStats()]);
  const hardest = hardestItems(stats, min, 25);

  // Bölümler oyundaki sırasıyla; tekrar oturumları ayrı satır
  const order = new Map(getLevels().map((l, i) => [l.id, i]));
  const levels = [...levelStats].sort((a, b) => (order.get(a.levelId) ?? 999) - (order.get(b.levelId) ?? 999));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">İçerik analizi</h1>

      <section className="card overflow-x-auto">
        <div className="mb-3 flex flex-wrap items-baseline gap-3">
          <h2 className="mr-auto text-lg font-bold">En çok yanlış yapılan öğeler</h2>
          <form method="get" className="flex items-center gap-2 text-sm text-slate-500">
            <label htmlFor="min">En az</label>
            <input id="min" name="min" type="number" min={1} max={50} defaultValue={min} className="input w-20 py-1" />
            <span>cevap</span>
            <button type="submit" className="btn-secondary py-1">
              Uygula
            </button>
          </form>
        </div>
        {hardest.length === 0 ? (
          <p className="text-slate-500">
            Henüz yeterli veri yok (en az {min} kez cevaplanmış ve yanlış yapılmış öğe bulunmuyor).
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2">Öğe</th>
                <th>Türkçe</th>
                <th>Tür</th>
                <th className="text-right">Cevap</th>
                <th className="text-right">Yanlış</th>
                <th className="w-40 text-right">Yanlış oranı</th>
                <th className="text-right">Oyuncu</th>
              </tr>
            </thead>
            <tbody>
              {hardest.map((h) => {
                const item = getItem(h.itemId);
                const pct = Math.round(h.errorRate * 100);
                return (
                  <tr key={h.itemId} className="border-t border-slate-200 dark:border-slate-800">
                    <td className="py-2 font-semibold" lang="en">
                      {item ? (
                        <Link href={`/admin/content/${encodeURIComponent(h.itemId)}`} className="hover:underline">
                          {item.term}
                        </Link>
                      ) : (
                        <span className="text-slate-400">{h.itemId} (silinmiş)</span>
                      )}
                    </td>
                    <td className="text-slate-600 dark:text-slate-400">{item?.meaningTr}</td>
                    <td className="whitespace-nowrap">{item ? ITEM_TYPE_LABELS[item.type] : "—"}</td>
                    <td className="text-right tabular-nums">{h.attempts}</td>
                    <td className="text-right tabular-nums">{h.wrong}</td>
                    <td className="text-right">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-2 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <span className="block h-full rounded-full bg-red-500" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="w-10 tabular-nums">%{pct}</span>
                      </span>
                    </td>
                    <td className="text-right tabular-nums">{h.players}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Yanlış oranı yüksek bir öğe gerçekten zor olabilir ya da Türkçe karşılığı / seçenekleri kafa karıştırıyor olabilir.
          Öğeye tıklayıp kontrol edebilirsin.
        </p>
      </section>

      <section className="card overflow-x-auto">
        <h2 className="mb-3 text-lg font-bold">Bölüm istatistikleri</h2>
        {levels.length === 0 ? (
          <p className="text-slate-500">Henüz oynanan bölüm yok.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2">Bölüm</th>
                <th className="text-right">Oynanma</th>
                <th className="text-right">Oyuncu</th>
                <th className="text-right">Ort. doğruluk</th>
                <th className="text-right">Ort. süre</th>
              </tr>
            </thead>
            <tbody>
              {levels.map((l) => (
                <tr key={l.levelId} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-2 font-medium">{l.levelTitle}</td>
                  <td className="text-right tabular-nums">{l.plays}</td>
                  <td className="text-right tabular-nums">{l.players}</td>
                  <td className="text-right tabular-nums">%{Math.round(l.avgAccuracy * 100)}</td>
                  <td className="text-right tabular-nums">{fmtDuration(l.avgDurationSec)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-3 text-xs text-slate-500">Son 500 oyuna göre.</p>
      </section>
    </div>
  );
}
