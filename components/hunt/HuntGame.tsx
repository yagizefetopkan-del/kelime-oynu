"use client";

import { useEffect, useRef, useState } from "react";
import { huntAnswer, huntPair, huntShown, huntStart, saveHunt } from "@/app/(game)/kelime-avi/actions";
import type { HuntData, HuntRow, HuntSource } from "@/lib/hunt/words";
import { HUNT_DATA_VERSION } from "@/lib/hunt/version";
import { mountHunt } from "./engine";
import "./hunt.css";

type Props = {
  meta: unknown;
  /** Ortak tekrar kutusu: öğe kimliği → [kutu 1–5, yanlış sayısı] */
  boxes: Record<string, [number, number]>;
  player: { xp: number; streak: number };
  /** Dünya kelimeleri (yönetim panelindeki düzenlemelerle) sunucudan gelir; büyük listeler /api/hunt-words'ten. */
  gameSource: HuntSource;
  gameRows: HuntRow[];
};

/** Yüklenirken son açılan bölümün rengi görünsün (yeşilden renge sıçramasın). */
function startBook(meta: unknown): string {
  const b = (meta as { s?: { book?: unknown } } | null)?.s?.book;
  return typeof b === "string" && ["B", "F", "K", "O", "S"].includes(b) ? b : "F";
}

export function HuntGame({ meta, boxes, player, gameSource, gameRows }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let off: (() => void) | undefined;
    let alive = true;
    fetch(`/api/hunt-words?v=${HUNT_DATA_VERSION}`)
      .then((r) => (r.ok ? (r.json() as Promise<HuntData>) : Promise.reject(new Error(String(r.status)))))
      .then((data) => {
        if (!alive || !ref.current) return;
        const merged: HuntData = { sources: [...data.sources, gameSource], rows: [...data.rows, ...gameRows] };
        setLoading(false);
        off = mountHunt(ref.current, {
          data: merged,
          meta,
          boxes,
          player,
          actions: { start: huntStart, shown: huntShown, answer: huntAnswer, pair: huntPair, save: saveHunt },
        });
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
      off?.();
    };
    // Oyun bir kez kurulur; kendi durumunu kendisi yönetir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={ref} className={`hunt b${startBook(meta)}`}>
      <header className="top">
        <div className="wrap">
          <h1 className="brand">
            <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
              <rect x="4" y="9" width="24" height="18" rx="3" fill="rgba(255,255,255,.22)" />
              <rect x="7" y="5" width="18" height="10" rx="2" fill="#fff" />
              <path d="M11 9h10M11 12h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".6" />
            </svg>
            Kelime Avı
          </h1>
          <div className="day">
            <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="5" />
              <circle id="harc" cx="22" cy="22" r="18" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="0 113.1" transform="rotate(-90 22 22)" />
            </svg>
            <span>
              <b id="hdayN">0/30</b>
              <br />
              <span id="hstreak">bugün</span>
            </span>
          </div>
          <div className="srcs" id="hsrcs" role="group" aria-label="Kelime kaynağı">
            <button className="src" data-src="B" aria-pressed="false">Kitap</button>
            <button className="src" data-src="F" aria-pressed="true">En Sık 3000</button>
            <button className="src" data-src="K" aria-pressed="false">Kalıplar</button>
            <button className="src" data-src="O" aria-pressed="false">Dünyalar</button>
            <button className="src" data-src="S" aria-pressed="false">💬 Sohbet</button>
          </div>
          <div className="ctl">
            <button className="pill" id="hpill" aria-label="Ünite seç">
              <span id="hpillT">Yükleniyor…</span>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <button className="dirb" id="hdirb" aria-label="Soru yönü">EN → TR</button>
          </div>
        </div>
      </header>

      <main>
        <section className="field" id="hgame">
          <div className="wrap">
            <div className="tabs" id="htabs" role="tablist" aria-label="Oyun modu" />
            <div id="hstage" aria-live="polite">
              <div className="icard">
                <div className="qw">
                  <div className="word long">
                    {error ? "Kelimeler yüklenemedi. Sayfayı yenilemeyi dene." : loading ? "Kelimeler yükleniyor…" : ""}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="boxs wrap" aria-labelledby="hboxH">
          <div className="bxh">
            <h2 id="hboxH">Kart kutun</h2>
            <span className="lbl" id="hboxS" />
          </div>
          <div className="lb" id="hlb" />
          <p className="lbl note">
            Bildiğin kelime bir sonraki bölmeye geçer, bilemediğin “Tekrar”a döner. Tekrar bölmesindekiler daha sık
            sorulur. Bir bölmeye dokun, içindeki kelimeleri gör.
          </p>
        </section>

        <section className="units wrap" id="hunits" aria-labelledby="hunH">
          <div className="uh">
            <h2 id="hunH">
              Üniteler · <span id="hunT" />
            </h2>
            <button className="btn" id="hlistB">Kelime listesi</button>
          </div>
          <div className="ul" id="hul" />
          <div className="acts">
            <button className="btn" id="hhardB">Zor kelimelerim (0)</button>
          </div>
          <div className="set">
            <div>
              <span className="lbl">Günlük hedef</span>
              <div className="seg" id="hgoalSeg">
                <button data-goal="20" aria-pressed="false">20</button>
                <button data-goal="30" aria-pressed="true">30</button>
                <button data-goal="50" aria-pressed="false">50</button>
              </div>
            </div>
            <label className="sw" id="hautoW">
              <input type="checkbox" id="hautoC" /> Kelimeyi otomatik seslendir
            </label>
          </div>
        </section>
      </main>

      <footer className="foot wrap">
        <p className="lbl" id="hcredit">
          Kitap: Oxford Insight Elementary ve Pre-Intermediate Wordlist.
        </p>
        <p className="lbl">
          Kelime Avı ana oyunla ortak: cevaplar sunucuda kontrol edilir, XP ve seri hesabına yazılır. Kart kutun
          dünyalardaki tekrar kutusuyla aynıdır; burada çalıştığın kelimeler Günlük Tekrar&apos;a da gelir. Kart
          modunda (kendin değerlendirdiğin için) XP yoktur.
        </p>
      </footer>

      <div className="sheet" id="hsheet" hidden>
        <div className="sbox" role="dialog" aria-modal="true" aria-labelledby="hshH">
          <div className="shh">
            <div>
              <h2 id="hshH">Kelime listesi</h2>
              <span className="lbl" id="hshN" />
            </div>
            <button className="x" id="hshX" aria-label="Kapat">×</button>
          </div>
          <input className="q" id="hq" type="search" placeholder="İngilizce ya da Türkçe ara…" aria-label="Kelime ara" />
          <div className="chips" id="hchips" />
          <ul className="wl" id="hwl" />
        </div>
      </div>
      <div className="toast" id="htoast" role="status" hidden />
    </div>
  );
}
