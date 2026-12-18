import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { getItems, getLevels } from "@/lib/content";
import { ensureContent } from "@/lib/content-store";
import { getActivity } from "@/lib/game/engine";
import { listPlayers, trDay } from "@/lib/players";
import { storageMode } from "@/lib/store";

export const metadata: Metadata = { title: "Yönetim paneli" };

const ITEM_TYPES = [
  ["word", "Kelime"],
  ["collocation", "Collocation"],
  ["phrasal_verb", "Phrasal verb"],
  ["preposition", "Edat kalıbı"],
  ["sentence_pattern", "Cümle kalıbı"],
  ["false_friend", "Tuzak (false friend)"],
] as const;

const dateFmt = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

export default async function AdminHome() {
  // Layout giriş formunu gösterse de sayfa verisi ayrıca korunur.
  if (!(await isAdmin())) return null;

  await ensureContent();
  const items = getItems();
  const [allPlayers, activity] = await Promise.all([listPlayers(), getActivity(30)]);
  const players = allPlayers.sort((a, b) => b.lastLoginAt.localeCompare(a.lastLoginAt));
  const today = trDay();
  const todaysGames = activity.filter((s) => trDay(s.finishedAt) === today);

  const stats = [
    { label: "Oyuncu", value: players.length },
    { label: "Bugün giriş yapan", value: players.filter((p) => trDay(p.lastLoginAt) === today).length },
    { label: "Bölüm", value: getLevels().length },
    { label: "Onaylı öğe", value: items.filter((i) => i.approved).length },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Yönetim paneli</h1>
      <p className="text-sm text-slate-500">
        Veri deposu: {storageMode() === "redis" ? "Upstash Redis" : "yerel dosya (.data/db.json)"}
      </p>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <div className="text-sm text-slate-500">{s.label}</div>
            <div className="mt-1 text-3xl font-bold">{s.value.toLocaleString("tr-TR")}</div>
          </div>
        ))}
      </div>

      <section className="card overflow-x-auto">
        <h2 className="mb-3 text-lg font-bold">Oyuncular</h2>
        {players.length === 0 ? (
          <p className="text-slate-500">Henüz kimse giriş yapmadı.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2">Kullanıcı adı</th>
                <th>Seviye</th>
                <th className="text-right">XP</th>
                <th className="text-right">Seri</th>
                <th className="text-right">Son giriş</th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.username} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-2 font-medium">
                    <Link href={`/admin/players/${encodeURIComponent(p.username)}`} className="hover:underline">
                      {p.displayName}
                    </Link>
                  </td>
                  <td>{p.currentCefr}</td>
                  <td className="text-right">{p.xp}</td>
                  <td className="text-right">{p.streak}</td>
                  <td className="text-right">{dateFmt.format(new Date(p.lastLoginAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="mb-1 text-lg font-bold">Son etkinlik</h2>
        <p className="mb-3 text-sm text-slate-500">Bugün {todaysGames.length} oyun oynandı (son 30 oyun içinden).</p>
        {activity.length === 0 ? (
          <p className="text-slate-500">Henüz oyun oynanmadı.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2">Zaman</th>
                <th>Oyuncu</th>
                <th>Bölüm</th>
                <th className="text-right">Doğruluk</th>
                <th className="text-right">XP</th>
                <th className="text-right">Süre</th>
              </tr>
            </thead>
            <tbody>
              {activity.map((s) => (
                <tr key={s.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="py-2 whitespace-nowrap text-slate-500">{dateFmt.format(new Date(s.finishedAt))}</td>
                  <td>
                    <Link href={`/admin/players/${encodeURIComponent(s.username)}`} className="hover:underline">
                      {s.displayName}
                    </Link>
                  </td>
                  <td>{s.levelTitle}</td>
                  <td className="text-right tabular-nums">%{Math.round(s.accuracy * 100)}</td>
                  <td className="text-right tabular-nums">+{s.xp}</td>
                  <td className="text-right tabular-nums">{s.durationSec} sn</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h2 className="mb-3 text-lg font-bold">İçerik türleri</h2>
        <table className="w-full text-left text-sm">
          <tbody>
            {ITEM_TYPES.map(([type, label]) => (
              <tr key={type} className="border-t border-slate-200 dark:border-slate-800">
                <td className="py-2">{label}</td>
                <td className="py-2 text-right font-semibold">
                  {items.filter((i) => i.type === type).length}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
