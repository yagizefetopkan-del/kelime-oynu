import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resetItemAction } from "@/app/admin/actions";
import { ItemForm } from "@/components/admin/ItemForm";
import { isAdmin } from "@/lib/auth";
import { getItem, getItems } from "@/lib/content";
import { ensureContent, getContentEdits, isAddedItem } from "@/lib/content-store";
import { approvalProblem, ITEM_TYPE_LABELS } from "@/lib/content-validate";
import { getItemAnswerStats } from "@/lib/admin-stats";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ kaydedildi?: string; eksik?: string; sifirlandi?: string }>;
};

export const metadata: Metadata = { title: "Öğe düzenle" };

function topicList(): string[] {
  return Array.from(new Set(getItems().map((i) => i.topic).filter((t): t is string => Boolean(t)))).sort();
}

export default async function EditItemPage({ params, searchParams }: Props) {
  if (!(await isAdmin())) return null;
  await ensureContent();
  const id = decodeURIComponent((await params).id);
  const sp = await searchParams;
  const item = getItem(id);
  if (!item) notFound();

  const edits = await getContentEdits();
  const added = isAddedItem(edits, id);
  const edited = id in edits.patches;
  const problem = item.approved ? null : approvalProblem(item.type, item);
  const stats = (await getItemAnswerStats()).get(id);

  return (
    <div className="space-y-4">
      <Link href="/admin/content" className="link text-sm">
        ← İçerik listesi
      </Link>
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-2xl font-bold" lang="en">
          {item.term}
        </h1>
        <span className="text-slate-500">
          {ITEM_TYPE_LABELS[item.type]} · {item.cefr} · kaynak: {added ? "panel" : item.source}
        </span>
        {stats && (
          <span className="text-sm text-slate-500">
            · {stats.attempts} cevap, %{Math.round(stats.errorRate * 100)} yanlış
          </span>
        )}
      </div>

      {sp.kaydedildi && <p className="alert-success">Kaydedildi. Değişiklik oyunda hemen geçerli.</p>}
      {sp.sifirlandi && <p className="alert-success">Düzeltmeler geri alındı; öğe orijinal hâline döndü.</p>}
      {sp.eksik && problem && <p className="alert-error">Bu öğe henüz onaylanamaz — {problem}</p>}

      <div className="card">
        <ItemForm item={item} topics={topicList()} />
      </div>

      {(added || edited) && (
        <details className="card border-red-200 dark:border-red-900">
          <summary className="cursor-pointer font-semibold text-red-700 dark:text-red-400">
            {added ? "Öğeyi sil" : "Düzeltmeleri geri al"}
          </summary>
          <p className="my-3 text-sm text-slate-600 dark:text-slate-400">
            {added
              ? "Panelden eklenen bu öğe tamamen silinir; oyuncuların bu kelimedeki tekrar kayıtları artık sorulmaz."
              : "Panelde yapılan tüm değişiklikler silinir ve öğe JSON dosyasındaki hâline döner."}
          </p>
          <form action={resetItemAction}>
            <input type="hidden" name="id" value={item.id} />
            {added && <input type="hidden" name="deleted" value="1" />}
            <button type="submit" className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700">
              {added ? "Evet, sil" : "Evet, geri al"}
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
