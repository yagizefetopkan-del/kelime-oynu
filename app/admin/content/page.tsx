import type { Metadata } from "next";
import Link from "next/link";
import { toggleApprovedAction } from "@/app/admin/actions";
import { isAdmin } from "@/lib/auth";
import { getItems } from "@/lib/content";
import { ensureContent, getContentEdits } from "@/lib/content-store";
import { CEFR_LEVELS, ITEM_TYPE_LABELS, ITEM_TYPES } from "@/lib/content-validate";

export const metadata: Metadata = { title: "İçerik yönetimi" };

const PAGE_SIZE = 50;

type Search = { q?: string; tur?: string; seviye?: string; durum?: string; sayfa?: string; silindi?: string };

export default async function ContentPage({ searchParams }: { searchParams: Promise<Search> }) {
  if (!(await isAdmin())) return null;
  await ensureContent();
  const sp = await searchParams;
  const edits = await getContentEdits();
  const addedIds = new Set(edits.added.map((a) => a.id));

  const q = (sp.q ?? "").trim().toLocaleLowerCase("tr-TR");
  const all = getItems();
  const filtered = all
    .filter((i) => !sp.tur || i.type === sp.tur)
    .filter((i) => !sp.seviye || i.cefr === sp.seviye)
    .filter((i) => {
      switch (sp.durum) {
        case "onayli":
          return i.approved;
        case "onaysiz":
          return !i.approved;
        case "degisen":
          return addedIds.has(i.id) || i.id in edits.patches;
        default:
          return true;
      }
    })
    .filter(
      (i) =>
        !q ||
        i.term.toLowerCase().includes(q) ||
        (i.meaningTr ?? "").toLocaleLowerCase("tr-TR").includes(q),
    )
    .sort((a, b) => a.cefr.localeCompare(b.cefr) || a.term.localeCompare(b.term));

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(sp.sayfa) || 1));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pendingCount = all.filter((i) => !i.approved).length;

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (v && k !== "sayfa" && k !== "silindi") params.set(k, v);
    if (p > 1) params.set("sayfa", String(p));
    const s = params.toString();
    return `/admin/content${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold">İçerik</h1>
        {pendingCount > 0 && (
          <Link href="/admin/content?durum=onaysiz" className="text-sm text-amber-600 hover:underline dark:text-amber-400">
            ⏳ {pendingCount} öğe onay bekliyor
          </Link>
        )}
        <Link href="/admin/content/new" className="btn-primary">
          + Yeni öğe
        </Link>
      </div>

      {sp.silindi && <p className="alert-success">Öğe silindi.</p>}

      <form className="card flex flex-wrap items-end gap-3 p-4" method="get">
        <label className="min-w-48 flex-1">
          <span className="text-xs text-slate-500">Ara (İngilizce veya Türkçe)</span>
          <input name="q" defaultValue={sp.q ?? ""} className="input mt-1" placeholder="ör. apple, elma" />
        </label>
        <label>
          <span className="text-xs text-slate-500">Tür</span>
          <select name="tur" defaultValue={sp.tur ?? ""} className="input mt-1">
            <option value="">Hepsi</option>
            {ITEM_TYPES.map((t) => (
              <option key={t} value={t}>
                {ITEM_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="text-xs text-slate-500">Seviye</span>
          <select name="seviye" defaultValue={sp.seviye ?? ""} className="input mt-1">
            <option value="">Hepsi</option>
            {CEFR_LEVELS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="text-xs text-slate-500">Durum</span>
          <select name="durum" defaultValue={sp.durum ?? ""} className="input mt-1">
            <option value="">Hepsi</option>
            <option value="onayli">Onaylı</option>
            <option value="onaysiz">Onay bekleyen</option>
            <option value="degisen">Panelden eklenen/düzenlenen</option>
          </select>
        </label>
        <button type="submit" className="btn-secondary">
          Filtrele
        </button>
      </form>

      <section className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="px-4 py-3">Terim</th>
              <th className="px-2">Türkçe</th>
              <th className="px-2">Tür</th>
              <th className="px-2">Seviye</th>
              <th className="px-2">Durum</th>
              <th className="px-4 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id} className="border-t border-slate-200 dark:border-slate-800">
                <td className="px-4 py-2 font-semibold" lang="en">
                  <Link href={`/admin/content/${encodeURIComponent(i.id)}`} className="hover:underline">
                    {i.term}
                  </Link>
                  {addedIds.has(i.id) && <span className="ml-2 rounded bg-sky-100 px-1.5 text-xs font-normal text-sky-700 dark:bg-sky-950 dark:text-sky-300">yeni</span>}
                  {i.id in edits.patches && <span className="ml-2 rounded bg-violet-100 px-1.5 text-xs font-normal text-violet-700 dark:bg-violet-950 dark:text-violet-300">düzenlendi</span>}
                </td>
                <td className="max-w-64 truncate px-2 text-slate-600 dark:text-slate-400">{i.meaningTr ?? <i className="text-slate-400">—</i>}</td>
                <td className="px-2 whitespace-nowrap">{ITEM_TYPE_LABELS[i.type]}</td>
                <td className="px-2">{i.cefr}</td>
                <td className="px-2 whitespace-nowrap">{i.approved ? "✅ Onaylı" : "⏳ Bekliyor"}</td>
                <td className="px-4 py-1 text-right whitespace-nowrap">
                  <form action={toggleApprovedAction} className="inline">
                    <input type="hidden" name="id" value={i.id} />
                    <button type="submit" className="rounded-lg px-2 py-1 text-xs hover:bg-slate-100 dark:hover:bg-slate-800">
                      {i.approved ? "Onayı kaldır" : "Onayla"}
                    </button>
                  </form>
                  <Link
                    href={`/admin/content/${encodeURIComponent(i.id)}`}
                    className="rounded-lg px-2 py-1 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Düzenle
                  </Link>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                  Sonuç yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>
          {filtered.length} öğe · sayfa {page}/{pages}
        </span>
        <span className="flex gap-2">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="btn-secondary">
              ← Önceki
            </Link>
          )}
          {page < pages && (
            <Link href={pageHref(page + 1)} className="btn-secondary">
              Sonraki →
            </Link>
          )}
        </span>
      </div>
    </div>
  );
}
