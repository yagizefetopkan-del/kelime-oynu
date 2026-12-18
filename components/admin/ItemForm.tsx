"use client";

import { useActionState } from "react";
import { saveItemAction, type ItemFormState } from "@/app/admin/actions";
import type { Item } from "@/lib/content";
import { CEFR_LEVELS, ITEM_TYPE_LABELS, ITEM_TYPES } from "@/lib/content-validate";

const HINTS: Record<string, string> = {
  word: "Oyunda Çoktan Seçmeli, Harf Dizme ve Eşleştir'de sorulur. Yanlış seçenek gerekmez.",
  collocation: "Kalıp Tamamla: Türkçe anlam gösterilir, doğru İngilizce kalıp seçilir. En az 2 yanlış kalıp yaz.",
  preposition: "Kalıp Tamamla: Türkçe anlam gösterilir, doğru edatlı kalıp seçilir. En az 2 yanlış kalıp yaz.",
  sentence_pattern: "Türkçe cümle gösterilir, doğru İngilizce cümle (örnek cümle alanı) seçilir. En az 2 yanlış cümle yaz.",
  false_friend: "Tuzak Avı: yanlış seçenekler, Türklerin sandığı yanlış anlamlar olmalı.",
  phrasal_verb: "İngilizce → Türkçe çoktan seçmeli olarak sorulur.",
};

export function ItemForm({ item, topics }: { item: Item | null; topics: string[] }) {
  const [state, action, pending] = useActionState<ItemFormState, FormData>(saveItemAction, {});
  const isNew = !item;
  // Hatalı gönderimden sonra yazılanları geri koy; yoksa öğenin kayıtlı değeri
  const v = (field: string, saved: string | null | undefined) =>
    state.values ? (state.values[field] ?? "") : (saved ?? "");
  const approvedDefault = state.values ? state.values.approved === "on" : (item?.approved ?? true);

  return (
    // key: geri gönderilen değerler ya da kayıtlı öğe değişince (ör. "geri al" sonrası)
    // alanlar yeni varsayılanlarla yeniden kurulur
    <form action={action} className="space-y-4" key={JSON.stringify(state.values ?? item)}>
      {item && <input type="hidden" name="id" value={item.id} />}

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="text-sm font-medium">Tür</span>
          {isNew ? (
            <select name="type" className="input mt-1" defaultValue={v("type", "word")}>
              {ITEM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ITEM_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          ) : (
            <div className="input mt-1 bg-slate-50 dark:bg-slate-900">{ITEM_TYPE_LABELS[item.type]}</div>
          )}
        </label>
        <label className="block sm:col-span-2">
          <span className="text-sm font-medium">İngilizce terim</span>
          {isNew ? (
            <input name="term" defaultValue={v("term", "")} required maxLength={80} className="input mt-1" lang="en" placeholder="ör. apple, make a decision" />
          ) : (
            <div className="input mt-1 bg-slate-50 font-semibold dark:bg-slate-900" lang="en">
              {item.term}
            </div>
          )}
          {!isNew && <span className="text-xs text-slate-500">Terim değiştirilemez (oyuncu ilerlemesi buna bağlı).</span>}
        </label>
      </div>

      <details className="text-sm text-slate-500">
        <summary className="cursor-pointer">Türler oyunda nasıl soruluyor?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {ITEM_TYPES.map((t) => (
            <li key={t}>
              <b>{ITEM_TYPE_LABELS[t]}:</b> {HINTS[t]}
            </li>
          ))}
        </ul>
      </details>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">Türkçe anlam</span>
          <input name="meaningTr" defaultValue={v("meaningTr", item?.meaningTr)} maxLength={200} className="input mt-1" />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className="text-sm font-medium">Seviye</span>
            <select name="cefr" defaultValue={v("cefr", item?.cefr ?? "A1")} className="input mt-1">
              {CEFR_LEVELS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="col-span-2 block">
            <span className="text-sm font-medium">Konu</span>
            <input name="topic" defaultValue={v("topic", item?.topic)} list="topics" maxLength={40} className="input mt-1" />
            <datalist id="topics">
              {topics.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </label>
        </div>
      </div>
      <p className="-mt-2 text-xs text-slate-500">
        A1 kelimesinin konusu bir bölümün konusuyla aynıysa (ör. food, family) kelime o bölüme de eklenir.
      </p>

      <label className="block sm:w-1/3">
        <span className="text-sm font-medium">Sözcük türü</span>
        <input name="pos" defaultValue={v("pos", item?.pos)} maxLength={30} className="input mt-1" placeholder="noun, verb..." />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">Örnek cümle (İngilizce)</span>
          <textarea name="exampleEn" defaultValue={v("exampleEn", item?.exampleEn)} rows={2} maxLength={300} className="input mt-1" lang="en" />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Örnek cümle (Türkçe)</span>
          <textarea name="exampleTr" defaultValue={v("exampleTr", item?.exampleTr)} rows={2} maxLength={300} className="input mt-1" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">Yanlış seçenekler (her satıra bir tane)</span>
          <textarea
            name="distractors"
            defaultValue={v("distractors", (item?.distractors ?? []).join("\n"))}
            rows={4}
            className="input mt-1"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Açıklama (yanlış cevapta gösterilir)</span>
          <textarea name="explanation" defaultValue={v("explanation", item?.explanation)} rows={4} maxLength={400} className="input mt-1" />
        </label>
      </div>

      <label className="flex items-center gap-2">
        <input type="checkbox" name="approved" defaultChecked={approvedDefault} className="h-5 w-5" />
        <span>
          <b>Onaylı</b> — oyunda sorulsun
        </span>
      </label>

      {state.error && (
        <p className="alert-error" role="alert">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Kaydediliyor..." : isNew ? "Ekle" : "Kaydet"}
      </button>
    </form>
  );
}
