// @ts-nocheck — Kelime Avı'nın DOM kodu (bağımsız sayfa olarak yazılmıştı); düz JavaScript
// olarak bırakıldı. Veri ve sunucu tipleri lib/hunt/*.ts ve app/(game)/kelime-avi/actions.ts'de.
//
// Ana oyunla birleşik: sorular SUNUCUDA üretilir, her cevap sunucuda kontrol edilir; XP,
// seri, rozetler ve tekrar kutusu ana oyunla ortaktır. Bu dosya yalnız ekranı çizer.

import type { HuntData } from "@/lib/hunt/words";

type Opts = {
  data: HuntData;
  meta: unknown;
  /** öğe kimliği → [tekrar kutusu 1–5, yanlış sayısı] */
  boxes: Record<string, [number, number]>;
  player: { xp: number; streak: number };
  /** Sunucu aksiyonları (app/(game)/kelime-avi/actions.ts) */
  actions: {
    start: (input: any) => Promise<any>;
    shown: (sessionId: string, index: number) => Promise<void>;
    answer: (input: any) => Promise<any>;
    pair: (input: any) => Promise<any>;
    save: (meta: unknown) => Promise<{ ok: boolean }>;
  };
};

export function mountHunt(root: HTMLElement, opts: Opts): () => void {
  const $ = (s) => root.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const SRC = Object.fromEntries(opts.data.sources.map((s) => [s.id, s]));
  const SRCS = opts.data.sources.map((s) => s.id);
  const UNITS = Object.fromEntries(opts.data.sources.map((s) => [s.id, s.units.map((u) => u.id)]));
  const UL = Object.fromEntries(opts.data.sources.map((s) => [s.id, Object.fromEntries(s.units.map((u) => [u.id, u.label]))]));
  const BSH = Object.fromEntries(opts.data.sources.map((s) => [s.id, s.short]));
  const POS = { n: "isim", v: "fiil", adj: "sıfat", adv: "zarf", prep: "edat", phrase: "kalıp", "n pl": "isim, çoğul", pron: "zamir", conj: "bağlaç", det: "belirleyici", num: "sayı", noun: "isim", verb: "fiil", adjective: "sıfat", adverb: "zarf", preposition: "edat", pronoun: "zamir", conjunction: "bağlaç", determiner: "belirleyici", number: "sayı" };
  const LV = ["Yeni", "Tekrar", "Tanıdık", "İyi", "Ezber"];
  const MODES = { sec: "Seç", harf: "Harf Birleştir", cumle: "Cümle", es: "Eşleştir", kart: "Kart", yaz: "Yaz", edat: "Edat" };
  const MODES_FOR = { B: ["sec", "harf", "es", "kart", "yaz", "edat"], F: ["sec", "harf", "es", "kart", "yaz"], K: ["sec", "cumle", "es", "kart", "yaz"], O: ["sec", "harf", "cumle", "es", "kart", "yaz"], S: ["sec", "cumle", "es", "kart", "yaz"] };
  const DIRS = { en: "EN → TR", tr: "TR → EN", mix: "Karışık" };
  const un = (u, b = S.book) => (UL[b] && UL[b][u] ? UL[b][u].split(" · ")[0] : u);
  const SPK = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const TIP = {
    ed: "-ed ile biten sıfat hissi yaşayanı anlatır (I’m bored = sıkıldım); -ing ile biten o hissi vereni anlatır (It’s boring = sıkıcı).",
    ful: "-ful “-li, dolu” demek (harmful = zararlı); -less “-siz” demek (harmless = zararsız).",
    fuln: "Eksiz hali isimdir; -ful / -less eki ondan sıfat yapar (harm = zarar → harmful = zararlı).",
    neg: "un-, in-, im-, il-, ir-, dis- önekleri anlamı tersine çevirir (possible = mümkün → impossible = imkânsız).",
    ence: "-ence / -ance ile biten kelime isimdir (patience = sabır); -ent / -ant ile biten sıfattır (patient = sabırlı).",
    noun: "-tion, -sion, -ment ile biten kelime isimdir (decision = karar); eksiz hali fiildir (decide = karar vermek).",
  };

  const fold = (s) => s.toLowerCase().replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const key = (s) => fold(s).replace(/[^a-z0-9]/g, "");
  const core = (en) => en.replace(/[¹²]/g, "").replace(/\([^)]*\)/g, " ").replace(/…|\.\.\./g, " ").replace(/\s+/g, " ").trim();
  const ymd = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const today = () => ymd(new Date());
  const fmtT = (ms) => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

  let W = [], BYID = {};
  const S = { book: "F", unit: "1", dir: "en", mode: "sec", goal: 30, auto: false, ub: Object.fromEntries(SRCS.map((b) => [b, UNITS[b][0]])) };
  const M = { day: "", n: 0 };
  const BOX = { ...opts.boxes };
  let XP = opts.player.xp, STREAK = opts.player.streak;
  let R = null, SP = null, adv = 0, touched = false, alive = true;
  const stage = $("#hstage");
  const timers = [];

  /* Ortak tekrar kutusu → kart kutusu bölmeleri: hiç görülmemiş = Yeni, Kutu 1 = Tekrar,
     Kutu 2 = Tanıdık, Kutu 3–4 = İyi, Kutu 5 = Ezber */
  const lvl = (w) => { const b = (BOX[w.itemId] || [0])[0] || 0; return b === 0 ? 0 : b === 1 ? 1 : b === 2 ? 2 : b >= 5 ? 4 : 3; };
  const isHard = (w) => { const p = BOX[w.itemId]; return !!p && p[1] > 0 && p[0] < 5; };

  /* ---------- ayarları kaydet (kelime ilerlemesi zaten sunucuda) ---------- */
  let ftmr = 0;
  const metaBody = () => ({ ts: Date.now(), s: { ...S }, m: { ...M } });
  function touchMeta() { clearTimeout(ftmr); ftmr = setTimeout(flushMeta, 1500); }
  function flushMeta() { clearTimeout(ftmr); opts.actions.save(metaBody()).catch(() => {}); }
  function fixS() {
    if (S.book === "E" || S.book === "P") S.book = "B";
    if (!UNITS[S.book]) S.book = "F";
    S.ub = Object.assign(Object.fromEntries(SRCS.map((b) => [b, UNITS[b][0]])), S.ub && typeof S.ub === "object" ? S.ub : {});
    for (const b of SRCS) if (!UNITS[b].includes(S.ub[b])) S.ub[b] = UNITS[b][0];
    if (S.unit !== "all" && !UNITS[S.book].includes(S.unit)) S.unit = S.ub[S.book];
    if (!DIRS[S.dir]) S.dir = "en";
    if (!MODES_FOR[S.book].includes(S.mode)) S.mode = "sec";
    if (![20, 30, 50].includes(S.goal)) S.goal = 30;
    S.auto = !!S.auto;
  }
  function load() {
    const v = opts.meta;
    if (v && typeof v === "object") {
      if (v.s && typeof v.s === "object") Object.assign(S, v.s);
      if (v.m && typeof v.m.day === "string" && v.m.day === today()) { M.day = v.m.day; M.n = +v.m.n || 0; }
    }
    // Bağlantıyla doğrudan bir bölüm: /kelime-avi?src=S (&unit=3)
    try {
      const q = new URLSearchParams(window.location.search);
      const src = q.get("src"), unit = q.get("unit");
      if (src && UNITS[src]) {
        S.book = src;
        S.unit = unit && (unit === "all" || UNITS[src].includes(unit)) ? unit : "all";
        if (!MODES_FOR[src].includes(S.mode)) S.mode = "sec";
      }
    } catch {}
    fixS();
  }

  /* ---------- ses ---------- */
  const ss = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
  const canSpeak = () => !!ss;
  const spk = (w) => (canSpeak() && w ? `<button class="spk" data-say="${esc(w.id)}" aria-label="${esc(w.say)}: sesli oku">${SPK}</button>` : "");
  function say(w) {
    if (!w || !ss) return;
    try { ss.cancel(); const u = new SpeechSynthesisUtterance(w.say); u.lang = "en-GB"; const vs = ss.getVoices(); const v = vs.find((v) => /^en[-_]GB/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)); if (v) u.voice = v; u.rate = 0.92; ss.speak(u); } catch {}
  }
  const autoSay = (w) => { if (S.auto && touched) say(w); };
  function drawSpeak() { $("#hautoW").hidden = !canSpeak(); $("#hautoC").checked = S.auto; }

  /* ---------- "Neden karıştı?" ipuçları ---------- */
  function why(a, b) {
    if (!a || !b) return "";
    if (/\s/.test(a.c) || /\s/.test(b.c)) return a.pg !== b.pg ? posTip(a, b) : "";
    const x = a.ck, y = b.ck;
    const ed = (s) => (s.endsWith("ed") ? s.slice(0, -2) : null), ing = (s) => (s.endsWith("ing") ? s.slice(0, -3) : null);
    const same = (p, q) => !!p && !!q && (p === q || p + "e" === q || q + "e" === p);
    if (same(ed(x), ing(y)) || same(ing(x), ed(y))) return TIP.ed;
    const FL = /(ful|less)$/, fl = (s) => s.replace(FL, "");
    if (x !== y && FL.test(x) && FL.test(y) && fl(x) === fl(y)) return TIP.ful;
    if ((FL.test(x) && fl(x) === y) || (FL.test(y) && fl(y) === x)) return TIP.fuln;
    const NG = /^(un|in|im|il|ir|dis)/;
    if (x.replace(NG, "") === y || y.replace(NG, "") === x) return TIP.neg;
    const st = (s) => s.replace(/(ence|ance|ent|ant)$/, "");
    if (x !== y && st(x) === st(y) && st(x).length >= 3 && /(ence|ance)$/.test(x) !== /(ence|ance)$/.test(y)) return TIP.ence;
    let cp = 0; while (cp < x.length && x[cp] === y[cp]) cp++;
    if (/(ment|tion|sion|ion)$/.test(x) !== /(ment|tion|sion|ion)$/.test(y) && cp >= 4 && cp >= 0.6 * Math.min(x.length, y.length)) return TIP.noun;
    return a.pg !== b.pg ? posTip(a, b) : "";
  }
  const posTip = (a, b) => `Türüne bak: <b>${esc(a.c)}</b> bir ${esc(POS[a.pos] || a.pos)}, <b>${esc(b.c)}</b> bir ${esc(POS[b.pos] || b.pos)}.`;
  const tipHTML = (a, b) => { const t = why(a, b); return t ? `<div class="tip"><b>Neden karıştı?</b> ${t}</div>` : ""; };
  const pair = (w) => (w ? `<b>${esc(w.en)}</b> <span class="lbl">(${esc(w.pos)})</span> = ${esc(w.tr)}` : "");
  const xpTag = (n) => (n > 0 ? ` <span class="xp">+${n} XP</span>` : "");

  /* ---------- sunucu ile konuşma ---------- */
  function countAnswered(n) {
    const d = today();
    if (M.day !== d) { M.day = d; M.n = 0; }
    const before = M.n;
    M.n += n;
    if (before < S.goal && M.n >= S.goal) toast("Günlük hedef tamam!");
    touchMeta(); drawDay();
  }
  async function send(answer) {
    const q = R.qs[R.i];
    R.busy = true;
    try {
      const fb = await opts.actions.answer({ sessionId: R.sid, index: R.i, answer, responseMs: Date.now() - R.shownAt });
      if (!fb || !fb.ok) throw new Error(fb?.error || "Bir sorun oldu.");
      if (!fb.retry) {
        // XP hesaba tur bitince yazılır (ana oyundaki gibi); üstteki toplam da o zaman artar
        R.xp = fb.sessionXp;
        if (fb.finished) XP += fb.finished.xp || 0;
        const words = fb.total || 1; countAnswered(words);
        R.ok += fb.correctCount || 0; R.n += words;
        if (fb.finished) R.result = fb.finished;
        if (fb.boxes) { Object.assign(BOX, fb.boxes); drawBox(); drawUnits(); }
      }
      return fb;
    } catch (e) {
      toast(e && e.message ? e.message : "Bağlantı sorunu, tekrar dene.");
      return null;
    } finally { R.busy = false; }
  }

  /* ---------- turlar ---------- */
  const selName = () => (SP ? SP.name : BSH[S.book] + " · " + (S.unit === "all" ? "Tümü" : un(S.unit)));
  function loadingCard(text) {
    stage.innerHTML = `<div class="icard"><div class="ch"><span class="lbl">${esc(selName())}</span></div><div class="prog"></div><div class="qw"><div><div class="word long">${esc(text)}</div></div></div></div>`;
  }
  let startSeq = 0;
  async function start() {
    clearTimeout(adv);
    const seq = ++startSeq;
    const input = SP ? (SP.kind === "hard" ? { src: S.book, unit: S.unit, mode: S.mode, dir: S.dir, hard: true } : { src: S.book, unit: S.unit, mode: S.mode, dir: S.dir, ids: SP.ids }) : { src: S.book, unit: S.unit, mode: S.mode, dir: S.dir };
    R = { m: S.mode, name: selName(), sid: "", qs: [], i: 0, ok: 0, n: 0, xp: 0, miss: [], busy: true, t1: 0, shownAt: 0, result: null };
    loadingCard("Sorular hazırlanıyor…");
    const res = await opts.actions.start(input).catch(() => null);
    if (!alive || seq !== startSeq) return;
    if (!res || !res.ok) return empty(res?.error || "Bağlantı sorunu. Sayfayı yenilemeyi dene.");
    R.sid = res.sessionId; R.qs = res.questions; R.busy = false;
    show();
  }
  function show() {
    clearTimeout(adv);
    if (R.i >= R.qs.length) return finish();
    const q = R.qs[R.i];
    R.shownAt = Date.now();
    opts.actions.shown(R.sid, R.i).catch(() => {});
    if (q.kind === "match") return showMatch(q);
    if (q.kind === "scramble") return showHarf(q);
    if (q.kind === "type") return showYaz(q);
    if (q.kind === "card") return showKart(q);
    return showChoice(q);
  }
  const next = () => { clearTimeout(adv); if (!R || R.busy) return; R.i++; show(); };
  const head = (x) => `<div class="ch"><span class="lbl">${esc(R.name)}</span><span class="lbl"><b>${R.i + 1}</b>/${R.qs.length}${x || ""}${R.xp ? ` · ⭐ ${R.xp}` : ""}</span></div><div class="prog"><i style="width:${Math.round((100 * R.i) / Math.max(1, R.qs.length))}%"></i></div>`;
  const tagOf = (w) => (w ? `<span class="tag">${POS[w.pos] ? esc(w.pos) + " · " + esc(POS[w.pos]) : esc(w.pos)}</span>` : "");
  function empty(msg) {
    const hard = SP && SP.kind === "hard";
    stage.innerHTML = `<div class="icard"><div class="ch"><span class="lbl">${esc(selName())}</span></div><div class="prog"></div><div class="qw"><div><div class="word long">${esc(hard ? "Zor kelimen kalmadı." : msg)}</div><p class="lbl">${hard ? "Yanlış yaptığın kelimeler burada birikir; ezberleyince listeden çıkar." : S.mode === "edat" ? "Edatlı kelimeler en çok Kitap Ünite 12, 13 ve 19'da." : "Başka bir mod ya da ünite seç."}</p></div></div><div class="row">${SP ? '<button class="btn pri" data-act="home">Üniteye dön</button>' : ""}</div></div>`;
  }
  function addMiss(w, extra) { if (w && !R.miss.some((m) => m.w.id === w.id)) R.miss.push({ w, ...extra }); }

  /* Seç / Cümle / Edat: dört şık */
  function showChoice(q) {
    const w = BYID[q.ref];
    R.q = { q, w, done: false };
    let body;
    if (q.mode === "cloze") {
      const [a, b] = q.prompt.split("_____");
      body = `<div class="qw"><div><div class="sent" lang="en">${esc(a ?? "")}<span class="gap">&nbsp;</span>${esc(b ?? "")}</div><div class="meta">${w && (w.b === "K" || w.b === "S") ? `<span class="tag">${esc(UL[w.b][w.u] || "")}</span>` : tagOf(w)}${q.hint ? `<span class="lbl">“${esc(q.hint)}”</span>` : ""}</div></div></div><p class="lbl" style="margin:8px 0 0">${esc(q.instruction)}</p>`;
    } else if (q.mode === "prep") {
      body = `<div class="qw"><div><div class="word${q.prompt.length > 22 ? " long" : ""}" lang="en">${esc(q.prompt)}</div><div class="meta">${tagOf(w)}<span class="lbl">“${esc(q.hint || "")}”</span></div></div>${spk(w)}</div><p class="lbl" style="margin:8px 0 0">${esc(q.instruction)}</p>`;
    } else {
      const en = q.mode === "mc_en_tr";
      body = `<div class="qw"><div><div class="word${q.prompt.length > 22 ? " long" : ""}" lang="${en ? "en" : "tr"}">${esc(q.prompt)}</div><div class="meta">${tagOf(w)}<span class="lbl">${esc(q.instruction)}</span></div></div>${en ? spk(w) : ""}</div>`;
      if (en) autoSay(w);
    }
    const optLang = q.mode === "mc_en_tr" ? "tr" : "en";
    stage.innerHTML = `<div class="icard">${head()}${body}
     <div class="opts">${q.options.map((o, k) => `<button class="opt" data-k="${k}"><span class="k">${k + 1}</span><span lang="${optLang}">${esc(o)}</span></button>`).join("")}</div>
     <div class="fb" id="hfb" aria-live="polite"></div></div>`;
  }
  async function pickOpt(k) {
    const st = R.q; if (!st || st.done || R.busy || st.q.options[k] == null) return;
    st.done = true;
    const btns = stage.querySelectorAll(".opt");
    btns.forEach((b) => (b.disabled = true));
    const chosen = st.q.options[k];
    const fb = await send(chosen);
    if (!fb) { st.done = false; btns.forEach((b) => (b.disabled = false)); return; }
    btns.forEach((b, j) => { if (st.q.options[j] === fb.correctAnswer) b.classList.add("ok"); else if (j === k) b.classList.add("bad"); });
    const w = st.w, other = fb.chosenRef ? BYID[fb.chosenRef] : null, ok = fb.correct;
    if (st.q.mode === "cloze") { const gap = stage.querySelector(".gap"); if (gap) gap.textContent = fb.correctAnswer; }
    let said = "";
    if (!ok) {
      if (st.q.mode === "prep") said = `Bu kalıpta “${esc(chosen)}” değil, <b>${esc(fb.correctAnswer)}</b> kullanılır. Edatı fiille ya da sıfatla birlikte tek parça öğren.`;
      else if (st.q.mode === "cloze") said = other ? (w && w.b === "S" ? `“${esc(chosen)}” ( = ${esc(other.tr)}) bu söze uygun bir cevap değil.` : `Seçtiğin “${esc(chosen)}” bu cümlenin anlamına uymuyor.`) : `“${esc(chosen)}” diye bir kalıp yok; doğrusu <b>${esc(fb.correctAnswer)}</b>.`;
      else if (other) said = st.q.mode === "mc_en_tr" ? `Seçtiğin “${esc(other.tr)}”, <b>${esc(other.en)}</b> kelimesinin anlamı.` : `Seçtiğin <b>${esc(other.en)}</b>, “${esc(other.tr)}” demek.`;
      addMiss(w, { said: other, picked: chosen, mode: st.q.mode, right: fb.correctAnswer });
    }
    const fbEl = $("#hfb");
    fbEl.className = "fb show " + (ok ? "good" : "bad");
    fbEl.innerHTML = `<b class="v">${ok ? "Doğru!" : "Yanlış."}</b>${xpTag(fb.xpGained)} ${ok ? "" : "Doğrusu: "}${pair(w)}${ok ? "" : `<div class="said">${said}</div>${st.q.mode === "mc_en_tr" || st.q.mode === "mc_tr_en" ? tipHTML(w, other) : ""}`}<div class="row">${spk(w)}<button class="btn pri" data-act="next">${R.i + 1 >= R.qs.length ? "Sonucu gör" : "Devam"}</button></div>`;
    if (ok) adv = setTimeout(next, 1400);
  }

  /* Harf Birleştir */
  function showHarf(q) {
    const w = BYID[q.ref];
    R.q = { q, w, letters: q.letters, picked: [], done: false, shown: null };
    stage.innerHTML = `<div class="icard">${head()}
     <div class="qw"><div><div class="word${q.prompt.length > 22 ? " long" : ""}">${esc(q.prompt)}</div><div class="meta">${tagOf(w)}<span class="lbl">${esc(q.instruction)}</span></div></div></div>
     <div class="slots" id="hslots" lang="en"></div>
     <div class="tiles" id="htiles" lang="en"></div>
     <div class="row"><button class="btn" data-act="hsil">⌫ Sil</button><button class="btn" data-act="hgive">Bilmiyorum</button></div>
     <div class="fb" id="hfb" aria-live="polite"></div></div>`;
    drawHarf();
  }
  function drawHarf() {
    const st = R.q;
    const word = st.shown;
    $("#hslots").innerHTML = (word ? word.split("") : st.letters.map((_, i) => (st.picked[i] != null ? st.letters[st.picked[i]] : null)))
      .map((ch, i) => `<button class="slot${ch ? " f" : ""}" data-slot="${i}" ${st.done ? "disabled" : ""} aria-label="${ch || "boş"}">${ch ? esc(ch) : ""}</button>`).join("");
    $("#htiles").innerHTML = st.done ? "" : st.letters.map((l, i) => `<button class="tile" data-tile="${i}" ${st.picked.includes(i) ? "disabled" : ""}>${esc(l)}</button>`).join("");
  }
  function harfAdd(i) {
    const st = R.q; if (!st || st.done || R.busy || st.picked.includes(i)) return;
    st.picked.push(i); drawHarf();
    if (st.picked.length === st.letters.length) harfCheck(st.picked.map((j) => st.letters[j]).join(""));
  }
  function harfType(ch) { const st = R.q; if (!st || st.done) return; const i = st.letters.findIndex((l, j) => l === ch && !st.picked.includes(j)); if (i >= 0) harfAdd(i); }
  function harfDel(slot) { const st = R.q; if (!st || st.done || R.busy || !st.picked.length) return; if (slot == null) st.picked.pop(); else st.picked.splice(slot, 1); drawHarf(); }
  async function harfCheck(made) {
    const st = R.q;
    const fb = await send(made);
    if (!fb) { st.picked = []; drawHarf(); return; }
    const fbEl = $("#hfb"), sl = $("#hslots");
    if (fb.retry) {
      // Harfler hemen boşalır (gecikmeli silme, hızlı yazanın yeni harflerini de silerdi)
      st.picked = []; drawHarf();
      const s2 = $("#hslots"); s2.classList.add("no");
      fbEl.className = "fb show bad";
      fbEl.innerHTML = `<b class="v">Olmadı.</b> Senin dizdiğin “${esc(made)}”. Bir kez daha dene.`;
      return;
    }
    harfEnd(fb, made);
  }
  function harfEnd(fb, made) {
    const st = R.q;
    st.done = true; st.shown = fb.correctAnswer; drawHarf();
    const fbEl = $("#hfb");
    if (fb.correct || fb.secondTry) {
      $("#hslots").classList.add("ok");
      fbEl.className = "fb show good";
      fbEl.innerHTML = `<b class="v">Doğru!</b>${xpTag(fb.xpGained)} ${pair(st.w)}${fb.secondTry ? '<div class="said">İkinci denemede bildin: XP yok, kelime tekrar kutusuna döndü.</div>' : ""}<div class="row">${spk(st.w)}<button class="btn pri" data-act="next">Devam</button></div>`;
      if (fb.secondTry) addMiss(st.w, { typed: "" });
      autoSay(st.w);
      if (fb.correct) adv = setTimeout(next, 1400);
      return;
    }
    addMiss(st.w, { typed: made || "" });
    fbEl.className = "fb show bad";
    fbEl.innerHTML = `<b class="v">Doğrusu:</b> ${pair(st.w)}${made ? `<div class="said">Senin dizdiğin: “${esc(made)}”</div>` : ""}<div class="row">${spk(st.w)}<button class="btn pri" data-act="next">Devam</button></div>`;
  }
  async function harfGive() {
    const st = R.q; if (!st || st.done || R.busy) return;
    const fb = await send("");
    if (fb) harfEnd(fb, "");
  }

  /* Yaz */
  function showYaz(q) {
    const w = BYID[q.ref];
    R.q = { q, w, hint: false, done: false };
    stage.innerHTML = `<div class="icard">${head()}
     <div class="qw"><div><div class="word${q.fallbackPrompt.length > 22 ? " long" : ""}">${esc(q.fallbackPrompt)}</div><div class="meta">${tagOf(w)}<span class="lbl">${esc(q.instruction)}</span></div></div></div>
     <div class="mask" id="hmask" aria-label="Harf sayısı">${esc(q.mask.split("").join(" "))}</div>
     <form class="yrow" id="hyf" autocomplete="off"><input id="hyin" aria-label="İngilizce cevap" lang="en" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="İngilizcesi…"><button class="btn pri">Kontrol</button></form>
     <div class="row"><button class="btn" data-act="hint">İpucu harf</button><button class="btn" data-act="give">Bilmiyorum</button></div>
     <div class="fb" id="hfb" aria-live="polite"></div></div>`;
    if (touched) $("#hyin").focus({ preventScroll: true });
  }
  async function check() {
    const st = R.q; if (!st || st.done || R.busy) return;
    const inp = $("#hyin"), v = inp.value.trim(); if (!v) return;
    const fb = await send(v);
    if (!fb) return;
    const fbEl = $("#hfb");
    if (fb.retry) {
      fbEl.className = "fb show bad";
      fbEl.innerHTML = fb.near ? '<b class="v">Az kaldı!</b> Bir harf farkı var, tekrar dene.' : '<b class="v">Olmadı.</b> Bir kez daha dene; istersen ipucu harf al.';
      inp.select();
      return;
    }
    yazEnd(fb, v);
  }
  function yazEnd(fb, typed) {
    const st = R.q;
    st.done = true;
    $("#hyin").disabled = true; $("#hmask").textContent = fb.correctAnswer;
    const fbEl = $("#hfb");
    if (fb.correct || fb.secondTry) {
      fbEl.className = "fb show good";
      fbEl.innerHTML = `<b class="v">Doğru!</b>${xpTag(fb.xpGained)} ${pair(st.w)}${fb.secondTry ? '<div class="said">İkinci denemede bildin: XP yok, kelime tekrar kutusuna döndü.</div>' : ""}<div class="row">${spk(st.w)}<button class="btn pri" data-act="next">Devam</button></div>`;
      if (fb.secondTry) addMiss(st.w, { typed });
      if (fb.correct) adv = setTimeout(next, 1600);
      return;
    }
    addMiss(st.w, { typed });
    fbEl.className = "fb show bad";
    fbEl.innerHTML = `<b class="v">Doğrusu:</b> ${pair(st.w)}${typed ? `<div class="said">Senin yazdığın: “${esc(typed)}”</div>` : ""}<div class="row">${spk(st.w)}<button class="btn pri" data-act="next">Devam</button></div>`;
  }
  async function giveUp() {
    const st = R.q; if (!st || st.done || R.busy) return;
    const fb = await send("");
    if (fb) yazEnd(fb, "");
  }
  function hint() {
    const st = R.q; if (!st || st.done || st.hint || !st.q.firstLetter) return;
    st.hint = true;
    const m = st.q.mask.replace("_", st.q.firstLetter);
    $("#hmask").textContent = m.split("").join(" ");
    $("#hyin").focus({ preventScroll: true });
  }

  /* Kart (kendini değerlendirme; XP yok, tekrar kutusu işler) */
  function showKart(q) {
    const w = BYID[q.ref];
    R.q = { q, w, open: false, done: false };
    const enFront = w && q.front === w.en;
    stage.innerHTML = `<div class="icard">${head()}
     <button class="face" data-act="flip" aria-label="Kartı çevir"><span class="word${q.front.length > 22 ? " long" : ""}">${esc(q.front)}</span>${tagOf(w)}<span class="lbl" id="hfl">Dokun, kartı çevir</span></button>
     <div class="back" id="hback" hidden><div class="ans">${esc(q.back)}</div>${q.example ? `<p class="lbl" lang="en">${esc(q.example)}</p>` : ""}<div class="row two"><button class="btn no" data-act="no">Bilemedim</button><button class="btn yes" data-act="yes">Bildim</button></div><p class="lbl">Kartta XP yok; kelime tekrar kutunda ilerler.</p></div>
     <div class="row" id="hkspk"${enFront ? "" : " hidden"}>${spk(w)}</div></div>`;
    if (enFront) autoSay(w);
  }
  function flip() {
    const st = R.q; if (!st || st.open) return;
    st.open = true; $("#hback").hidden = false; $("#hfl").textContent = "Bildin mi?";
    $("#hkspk").hidden = false;
    if (st.w && st.q.back === st.w.en) autoSay(st.w);
  }
  async function rate(ok) {
    const st = R.q; if (!st || !st.open || st.done || R.busy) return;
    st.done = true;
    const fb = await send(ok ? "yes" : "no");
    if (!fb) { st.done = false; return; }
    if (!ok) addMiss(st.w, {});
    next();
  }

  /* Eşleştir: her çift sunucuda kontrol edilir; bir kez yanlış eşleşen kelime doğru sayılmaz */
  function showMatch(q) {
    R.sel = null; R.left = q.left.length; R.matched = {};
    if (!R.t1) R.t1 = Date.now();
    R.q = { q };
    stage.innerHTML = `<div class="icard">${head(' tahta · <span id="htm">' + fmtT(Date.now() - R.t1) + "</span>")}
     <p class="lbl" style="margin:14px 0 0">${esc(q.instruction)}</p>
     <div class="match"><div class="mcol">${q.left.map((x) => `<button class="mb" data-m="en" data-id="${esc(x.id)}" lang="en">${esc(x.text)}</button>`).join("")}</div><div class="mcol">${q.right.map((x) => `<button class="mb tr" data-m="tr" data-id="${esc(x.id)}">${esc(x.text)}</button>`).join("")}</div></div>
     <div class="fb" id="hfb" aria-live="polite"></div></div>`;
  }
  async function matchTap(b) {
    if (b.disabled || R.busy) return;
    const side = b.dataset.m, id = b.dataset.id;
    if (!R.sel || R.sel.side === side) {
      stage.querySelectorAll(".mb.sel").forEach((x) => x.classList.remove("sel"));
      b.classList.add("sel"); R.sel = { side, id, b };
      if (side === "en" && S.auto) { const w = W.find((x) => x.en === b.textContent); if (w) say(w); }
      return;
    }
    const a = R.sel; R.sel = null; a.b.classList.remove("sel");
    const leftId = side === "en" ? id : a.id, rightId = side === "tr" ? id : a.id;
    R.busy = true;
    const res = await opts.actions.pair({ sessionId: R.sid, index: R.i, leftId, rightId }).catch(() => null);
    R.busy = false;
    if (!res || !res.ok) return toast(res?.error || "Bağlantı sorunu, tekrar dene.");
    const wl = BYID[res.leftRef], wr = BYID[res.rightRef];
    if (res.correct) {
      for (const x of [a.b, b]) { x.classList.add("ok"); x.disabled = true; }
      R.matched[leftId] = rightId;
      if (--R.left === 0) {
        const fb = await send(JSON.stringify(R.matched));
        if (fb) { R.i++; adv = setTimeout(show, 500); }
      }
    } else {
      for (const x of [a.b, b]) { x.classList.remove("no"); void x.offsetWidth; x.classList.add("no"); timers.push(setTimeout(() => x.classList.remove("no"), 700)); }
      if (wl) addMiss(wl, { said: wr });
      const fbEl = $("#hfb"); fbEl.className = "fb show bad";
      fbEl.innerHTML = wl && wr ? `<b>${esc(wl.en)}</b> “${esc(wr.tr)}” demek değil. ${tipHTML(wl, wr)}` : "Bu ikisi eşleşmiyor.";
    }
  }

  /* Tur sonu */
  function finish() {
    clearTimeout(adv);
    const res = R.result;
    const n = res ? res.answerCount : R.n, ok = res ? res.correctCount : R.ok, pc = n ? ok / n : 0;
    if (res) { STREAK = res.dailyStreak || STREAK; drawDay(); }
    const ms = R.miss;
    const msg = pc === 1 ? "Kusursuz tur!" : pc >= 0.8 ? "Harika gidiyorsun!" : pc >= 0.5 ? "İyi; birkaç kelime daha tekrar istiyor." : "Bu kelimeler zorladı; hemen bir tekrar yapalım.";
    const li = (m) => `<li><div class="top1"><div>${pair(m.w)}</div>${spk(m.w)}</div>${m.said ? `<div class="lbl">Karıştırdığın: “${esc(m.said.tr)}” (= ${esc(m.said.en)})</div>${tipHTML(m.w, m.said)}` : ""}${m.typed ? `<div class="lbl">Yazdığın: “${esc(m.typed)}”</div>` : ""}${m.mode === "prep" ? `<div class="lbl">Seçtiğin edat: “${esc(m.picked)}” · doğrusu: <b>${esc(m.right || "")}</b></div>` : ""}${m.mode === "cloze" ? `<div class="lbl">Seçtiğin: “${esc(m.picked)}” · cümle: <span lang="en">${esc(m.w.exEn)}</span></div>` : ""}</li>`;
    const badges = res && res.newBadges && res.newBadges.length ? `<h3>Yeni rozet!</h3><ul class="miss">${res.newBadges.map((b) => `<li><b>${esc(b.emoji)} ${esc(b.title)}</b><div class="lbl">${esc(b.description)}</div></li>`).join("")}</ul>` : "";
    stage.innerHTML = `<div class="icard res"><div class="ch"><span class="lbl">${esc(R.name)} · ${MODES[R.m]}</span></div><div class="prog"><i style="width:100%"></i></div>
     <div class="score"><span><b>${ok}</b>/${n}</span><span class="lbl">${R.m === "es" && R.t1 ? "süre " + fmtT(Date.now() - R.t1) : "doğru"}</span>${res && res.xp ? `<span class="xp">+${res.xp} XP</span>` : ""}</div><p class="msg">${msg}</p>
     ${R.m === "kart" ? '<p class="lbl">Kart modunda XP yok; bildiğin kelimeler tekrar kutunda ilerledi.</p>' : ""}
     ${badges}
     ${ms.length ? `<h3>Karıştırdıkların</h3><ul class="miss">${ms.map(li).join("")}</ul>` : '<p class="lbl">Bu turda hiç hata yok.</p>'}
     <div class="row">${ms.length ? `<button class="btn" data-act="retry">Yanlışları tekrar et (${ms.length})</button>` : ""}<button class="btn pri" data-act="again">Yeni tur</button></div>
     ${SP ? '<button class="lnk" data-act="home">Üniteye dön</button>' : ""}</div>`;
    R.ms = ms;
    flushMeta();
  }

  /* ---------- diğer bölümler ---------- */
  function drawDay() {
    const n = M.day === today() ? M.n : 0, g = S.goal;
    $("#hdayN").textContent = Math.min(n, 999) + "/" + g;
    $("#harc").setAttribute("stroke-dasharray", (113.1 * Math.min(1, n / g)).toFixed(1) + " 113.1");
    $("#hstreak").textContent = STREAK ? `🔥 ${STREAK} gün · ⭐ ${XP}` : `⭐ ${XP} XP`;
    root.querySelectorAll("#hgoalSeg button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.goal === g));
  }
  function drawSel() {
    root.className = "hunt b" + S.book;
    $("#hpillT").textContent = SP ? SP.name : BSH[S.book] + " · " + (S.unit === "all" ? "Tümü" : UL[S.book][S.unit]);
    $("#hdirb").textContent = DIRS[S.dir];
    $("#hdirb").hidden = !["sec", "kart"].includes(S.mode);
    $("#htabs").innerHTML = MODES_FOR[S.book].map((m) => `<button class="tab" role="tab" data-mode="${m}" aria-selected="${m === S.mode}">${S.book === "S" && m === "cumle" ? "Cevap ver" : MODES[m]}</button>`).join("");
    root.querySelectorAll("#hsrcs .src").forEach((b) => b.setAttribute("aria-pressed", b.dataset.src === S.book));
    $("#hunT").textContent = SRC[S.book].name;
  }
  const selPool = () => W.filter((w) => w.b === S.book && (S.unit === "all" || w.u === S.unit));
  function drawBox() {
    if (!W.length) return;
    const pool = selPool(), c = [0, 0, 0, 0, 0];
    pool.forEach((w) => c[lvl(w)]++);
    const mx = Math.max(1, ...c);
    $("#hboxS").textContent = BSH[S.book] + " · " + (S.unit === "all" ? "tümü" : un(S.unit)) + " · " + pool.length + " kelime";
    $("#hlb").innerHTML = c.map((n, i) => `<button class="cmp l${i}" data-l="${i}" aria-label="${LV[i]}: ${n} kelime"><span class="tab1"><span>${LV[i]}</span><b>${n}</b></span><span class="pit"><span class="stk" style="height:${n ? Math.max(6, Math.round((100 * n) / mx)) : 0}%"></span></span></button>`).join("");
  }
  function drawUnits() {
    if (!W.length) return;
    const rows = [["all", "Tümü", W.filter((w) => w.b === S.book)], ...UNITS[S.book].map((u) => [u, UL[S.book][u], W.filter((w) => w.b === S.book && w.u === u)])];
    $("#hul").innerHTML = rows.map(([u, t, ws]) => {
      const c = [0, 0, 0, 0, 0]; ws.forEach((w) => c[lvl(w)]++);
      return `<button class="urow${!SP && S.unit === u ? " on" : ""}" data-u="${u}"><span class="ut"><b>${esc(t)}</b><span class="lbl">${c[4]}/${ws.length} ezber</span></span><span class="sb">${[4, 3, 2, 1].map((i) => (c[i] ? `<i class="l${i}" style="width:${((100 * c[i]) / Math.max(1, ws.length)).toFixed(1)}%"></i>` : "")).join("")}</span></button>`;
    }).join("");
    const seen = new Set(), h = W.filter((w) => isHard(w) && !seen.has(w.itemId) && seen.add(w.itemId)).length;
    $("#hhardB").textContent = "Zor kelimelerim (" + h + ")";
  }
  function drawAll() { drawSel(); drawDay(); drawBox(); drawUnits(); drawSpeak(); }
  let tt = 0;
  function toast(t) { const el = $("#htoast"); el.textContent = t; el.hidden = false; clearTimeout(tt); tt = setTimeout(() => (el.hidden = true), 3200); }
  const tick = setInterval(() => { const t = root.querySelector("#htm"); if (t && R && R.t1) t.textContent = fmtT(Date.now() - R.t1); }, 1000);

  /* ---------- kelime listesi paneli ---------- */
  const LF = { lv: -1, all: false };
  let lastFocus = null;
  function openSheet(lv) {
    LF.lv = lv == null ? -1 : lv; LF.all = false;
    lastFocus = document.activeElement;
    $("#hq").value = ""; $("#hsheet").hidden = false; drawList();
    $("#hq").focus({ preventScroll: true });
  }
  function closeSheet() { $("#hsheet").hidden = true; if (lastFocus) lastFocus.focus({ preventScroll: true }); }
  function drawList() {
    const q = fold($("#hq").value.trim());
    const base = LF.all ? W : selPool();
    const list = base.filter((w) => (LF.lv < 0 || lvl(w) === LF.lv) && (!q || fold(w.en).includes(q) || fold(w.tr).includes(q)));
    $("#hchips").innerHTML = `<button class="chip" data-scope="0" aria-pressed="${!LF.all}">${esc(BSH[S.book] + " · " + (S.unit === "all" ? "tümü" : un(S.unit)))}</button><button class="chip" data-scope="1" aria-pressed="${LF.all}">Tüm kaynaklar</button>` +
      [-1, 0, 1, 2, 3, 4].map((l) => `<button class="chip" data-lv="${l}" aria-pressed="${LF.lv === l}">${l < 0 ? "Hepsi" : LV[l]}</button>`).join("");
    $("#hshN").textContent = list.length + " kelime" + (list.length > 400 ? " · ilk 400 gösteriliyor, aramayla daralt" : "");
    $("#hwl").innerHTML = list.slice(0, 400).map((w) => `<li><span class="dot l${lvl(w)}" title="${LV[lvl(w)]}"></span><div><b lang="en">${esc(w.en)}</b> <span class="lbl">${esc(w.pos)} · ${esc((LF.all ? BSH[w.b] + " " : "") + un(w.u, w.b))} · ${LV[lvl(w)]}</span><div>${esc(w.tr)}</div></div>${spk(w)}</li>`).join("") || '<li><span></span><span class="lbl">Bu filtrede kelime yok.</span><span></span></li>';
  }

  /* ---------- olaylar ---------- */
  const offs = [];
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); offs.push(() => el.removeEventListener(ev, fn, o)); };
  on(root, "pointerdown", () => { touched = true; }, { capture: true });
  on(stage, "click", (e) => {
    const b = e.target.closest("button"); if (!b || b.disabled) return;
    if (b.dataset.say) return say(BYID[b.dataset.say]);
    if (b.dataset.k != null) return pickOpt(+b.dataset.k);
    if (b.dataset.tile != null) return harfAdd(+b.dataset.tile);
    if (b.dataset.slot != null) return harfDel(+b.dataset.slot);
    if (b.dataset.m) return matchTap(b);
    const a = b.dataset.act;
    if (a === "next") return next();
    if (a === "flip") return flip();
    if (a === "yes" || a === "no") return rate(a === "yes");
    if (a === "hint") return hint();
    if (a === "give") return giveUp();
    if (a === "hsil") return harfDel();
    if (a === "hgive") return harfGive();
    if (a === "again") return start();
    if (a === "retry") { SP = { name: "Yanlışların", ids: R.ms.map((m) => m.w.id) }; drawSel(); return start(); }
    if (a === "home") { SP = null; drawAll(); return start(); }
  });
  on(stage, "submit", (e) => { e.preventDefault(); check(); });
  on($("#hpill"), "click", () => $("#hunits").scrollIntoView({ behavior: "smooth", block: "start" }));
  on($("#hdirb"), "click", () => {
    const k = Object.keys(DIRS); S.dir = k[(k.indexOf(S.dir) + 1) % k.length]; touchMeta(); drawSel();
    // Yön yeni turda geçerli; tur henüz başlamadıysa hemen yenile
    if (R && R.i === 0 && !R.n && (R.m === "sec" || R.m === "kart")) start();
  });
  on($("#htabs"), "click", (e) => { const t = e.target.closest(".tab"); if (!t || t.dataset.mode === S.mode) return; S.mode = t.dataset.mode; touchMeta(); drawSel(); start(); });
  on($("#hsrcs"), "click", (e) => {
    const b = e.target.closest(".src"); if (!b || b.dataset.src === S.book || !UNITS[b.dataset.src]) return;
    S.book = b.dataset.src; SP = null; S.unit = S.ub[S.book];
    if (!MODES_FOR[S.book].includes(S.mode)) S.mode = "sec";
    touchMeta(); drawAll(); start();
  });
  function chooseUnit(u) { SP = null; S.unit = u; if (u !== "all") S.ub[S.book] = u; touchMeta(); drawAll(); start(); $("#hgame").scrollIntoView({ behavior: "smooth", block: "start" }); }
  on($("#hul"), "click", (e) => { const b = e.target.closest(".urow"); if (b) chooseUnit(b.dataset.u); });
  on($("#hgoalSeg"), "click", (e) => { const b = e.target.closest("button"); if (!b) return; S.goal = +b.dataset.goal; touchMeta(); drawDay(); });
  on($("#hautoC"), "change", (e) => { S.auto = e.target.checked; touchMeta(); });
  on($("#hhardB"), "click", () => {
    if (!W.some(isHard)) return toast("Henüz zor kelimen yok. Yanlış yaptığın kelimeler burada birikir.");
    SP = { name: "Zor kelimelerim", kind: "hard" }; drawAll(); start(); $("#hgame").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  on($("#hlistB"), "click", () => openSheet(-1));
  on($("#hlb"), "click", (e) => { const b = e.target.closest(".cmp"); if (b) openSheet(+b.dataset.l); });
  on($("#hshX"), "click", closeSheet);
  on($("#hsheet"), "click", (e) => {
    if (e.target.id === "hsheet") return closeSheet();
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.say) return say(BYID[b.dataset.say]);
    if (b.dataset.scope != null) { LF.all = b.dataset.scope === "1"; return drawList(); }
    if (b.dataset.lv != null) { LF.lv = +b.dataset.lv; return drawList(); }
  });
  let qt = 0;
  on($("#hq"), "input", () => { clearTimeout(qt); qt = setTimeout(drawList, 120); });
  on(document, "keydown", (e) => {
    if (!root.isConnected) return;
    touched = true;
    if (!$("#hsheet").hidden) { if (e.key === "Escape") closeSheet(); return; }
    if (e.target.closest && e.target.closest("input,textarea,select")) return;
    if (!R || !R.q || e.metaKey || e.ctrlKey || e.altKey || R.i >= R.qs.length) return;
    const kind = R.qs[R.i]?.kind, st = R.q;
    if (kind === "choice") {
      if (!st.done && /^[1-4]$/.test(e.key)) { e.preventDefault(); pickOpt(+e.key - 1); }
      else if (st.done && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); next(); }
    } else if (kind === "scramble") {
      if (st.done && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); next(); }
      else if (!st.done && e.key === "Backspace") { e.preventDefault(); harfDel(); }
      else if (!st.done && /^[a-z'-]$/i.test(e.key)) { e.preventDefault(); harfType(e.key.toLowerCase()); }
    } else if (kind === "card") {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); rate(true); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); rate(false); }
    } else if (kind === "type" && st.done && e.key === "Enter") { e.preventDefault(); next(); }
  });
  on(document, "visibilitychange", () => { if (document.hidden) flushMeta(); });

  /* ---------- başlat ---------- */
  function prep(rows) {
    W = rows.map(([id, b, u, en, pos, tr, exEn, , , itemId]) => {
      const c = core(en);
      return {
        id: String(id), b, u: String(u), en, pos, tr, c, ck: key(c), pg: pos === "n pl" ? "n" : pos, itemId, exEn: exEn || "",
        say: en.replace(/[¹²]/g, "").replace(/\([^)]*\)/g, " ").replace(/(…|\.\.\.)(?=\s*[a-z])/gi, " something ").replace(/…|\.\.\./g, " ").replace(/\s*\/\s*/g, ", ").replace(/\s+/g, " ").trim().replace(/[,.]+$/, ""),
      };
    }).filter((w) => UNITS[w.b] && UNITS[w.b].includes(w.u));
    BYID = Object.fromEntries(W.map((w) => [w.id, w]));
    const cnt = (b) => W.filter((w) => w.b === b).length;
    $("#hcredit").textContent = `Kitap: Oxford Insight Elementary ve Pre-Intermediate Wordlist (${cnt("B")} kelime, tek listede); Türkçe karşılıklar kitaptaki tanımlara göre yazıldı. En sık ${cnt("F")} kelime ve ${cnt("K")} kalıp bu oyun için hazırlandı.`;
  }
  load();
  prep(opts.data.rows); drawAll(); start();

  return () => {
    alive = false;
    clearInterval(tick); clearTimeout(adv); clearTimeout(tt); timers.forEach(clearTimeout);
    offs.forEach((f) => f());
    flushMeta();
  };
}
