/* GRID Gaming Lounge — page behaviour. Content comes from js/config.js. */
(() => {
  "use strict";

  const C = window.GRID_CONFIG;
  if (!C) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => C.currency + Math.round(n).toLocaleString("en-IN");
  const wa = (msg) => `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(msg)}`;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(C.mapsQuery)}`;
  const icon = (id, cls = "i") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

  /* ------------------------------------------------------------------
     Time: hours, open-now status, happy hour (in the lounge's timezone)
     ------------------------------------------------------------------ */
  const toMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
  const fmtTime = (s) => {
    const [h, m] = s.split(":").map(Number);
    if (h === 0 && m === 0) return "midnight";
    const hh = h % 12 || 12, ap = h < 12 ? "AM" : "PM";
    return m ? `${hh}:${String(m).padStart(2, "0")} ${ap}` : `${hh} ${ap}`;
  };
  const fmtRange = (a, b) => {
    const A = fmtTime(a), B = fmtTime(b);
    const sa = A.split(" "), sb = B.split(" ");
    return sa[1] && sa[1] === sb[1] ? `${sa[0]}–${B}` : `${A} – ${B}`;
  };
  const dayRange = (days) => {
    const d = [...days].sort((a, b) => a - b);
    const contiguous = d.every((v, i) => i === 0 || v === d[i - 1] + 1);
    if (d.length > 2 && contiguous) return `${DAYS[d[0]]}–${DAYS[d[d.length - 1]]}`;
    return d.map((x) => DAYS[x]).join(", ");
  };
  function nowParts() {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: C.timezone, weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" });
    const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { day: DAYS.indexOf(p.weekday), min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  // A day is null, one { open, close } window, or a list of windows (a split day).
  function windowsFor(day) {
    const h = C.hours[day];
    if (!h) return [];
    return (Array.isArray(h) ? h : [h]).map((w) => {
      const s = toMin(w.open);
      let e = toMin(w.close);
      if (e <= s) e += 1440;
      return { s, e, h: w };
    });
  }
  function status() {
    const { day, min } = nowParts();
    for (const w of windowsFor((day + 6) % 7)) {
      if (w.e > 1440 && min < w.e - 1440) return { open: true, text: `till ${fmtTime(w.h.close)}` };
    }
    const today = windowsFor(day);
    for (const w of today) {
      if (min >= w.s && min < w.e) return { open: true, text: `till ${fmtTime(w.h.close)}` };
    }
    const later = today.find((w) => min < w.s);
    if (later) return { open: false, text: `opens ${fmtTime(later.h.open)}` };
    for (let i = 1; i <= 7; i++) {
      const d = (day + i) % 7, ws = windowsFor(d);
      if (ws.length) return { open: false, text: `opens ${i === 1 ? "tomorrow" : DAYS[d]} ${fmtTime(ws[0].h.open)}` };
    }
    return { open: false, text: "" };
  }
  function isHappyNow() {
    const hh = C.happyHour;
    if (!hh) return false;
    const { day, min } = nowParts();
    return hh.days.includes(day) && min >= toMin(hh.from) && min < toMin(hh.until);
  }

  /* ------------------------------------------------------------------
     Derived facts
     ------------------------------------------------------------------ */
  const allRates = Object.values(C.rates).flatMap((r) => r.rows.flatMap((row) => row.prices));
  const fromPrice = Math.min(...Object.values(C.rates).flatMap((r) => r.rows.map((row) => row.prices[0])));
  const happyShort = C.happyHour ? `${dayRange(C.happyHour.days)}, ${fmtRange(C.happyHour.from, C.happyHour.until)}` : "";
  const latestClose = (() => {
    let best = null;
    for (let d = 0; d < 7; d++) for (const w of windowsFor(d)) if (!best || w.e > best.e) best = w;
    return best ? fmtTime(best.h.close).replace(" ", " ") : "";
  })();
  const findRate = (station, rowTest, colLabel) => {
    const r = C.rates[station];
    if (!r) return null;
    const row = r.rows.find(rowTest);
    const ci = r.columns.indexOf(colLabel);
    return row && ci > -1 ? row.prices[ci] : null;
  };
  // "{board.row.column}" becomes that price, e.g. {ps5.4P.1 hr}; a few named tokens too.
  const fillTokens = (s) => String(s)
    .replace(/\{(\w+)\.([^.{}]+)\.([^{}]+)\}/g, (m, b, row, col) => {
      const p = findRate(b, (r) => r.label === row, col);
      return p == null ? "" : money(p);
    })
    .replace(/\{(happy_hour|happy_discount)\}/g, (m, k) => (!C.happyHour ? "" : k === "happy_hour" ? happyShort : String(C.happyHour.discount)))
    .replace(/\{games\}/g, () => {
      const t = [C.featuredGame && C.featuredGame.title, ...C.games.map((g) => g.title)].filter(Boolean);
      return t.length > 1 ? `${t.slice(0, -1).join(", ")} and ${t[t.length - 1]}` : t.join("");
    })
    .replace(/\{address\}/g, () => C.addressLines.join(", "));

  const TEXT = {
    area: C.area,
    city: C.city,
    place: [C.area, C.city].filter(Boolean).join(", "),
    phoneDisplay: C.phoneDisplay,
    instagram: C.instagram,
    fromPrice: money(fromPrice),
    happyShort,
    happyDiscount: C.happyHour ? `${C.happyHour.discount}% off` : "",
    happyLong: C.happyHour ? `Happy hour ${happyShort}, ${C.happyHour.discount}% off` : "",
    stationCount: String(C.stations.length),
    gameCount: `${C.games.length + (C.featuredGame ? 1 : 0)}+`,
    latestClose,
    email: C.email || "",
    setupLong: C.stations.map((s) => `${s.count || 1} × ${s.name}`).join(" · "),
    setupShort: C.stations.map((s) => `${s.count || 1}× ${s.short || s.name}`).join(" · "),
  };
  C.stations.forEach((s) => { TEXT[`count_${s.id}`] = String(s.count || 1); });

  /* ------------------------------------------------------------------
     Fill text and links
     ------------------------------------------------------------------ */
  function fillStatic() {
    $$("[data-text]").forEach((el) => { el.textContent = TEXT[el.dataset.text] ?? ""; });
    $$("[data-wa]").forEach((a) => { a.href = wa(a.dataset.wa); a.target = "_blank"; a.rel = "noopener"; });
    $$("[data-tel]").forEach((a) => { a.href = `tel:${C.phoneE164}`; });
    $$("[data-maps]").forEach((a) => { a.href = mapsUrl; });
    if (C.instagram) $$("[data-insta]").forEach((a) => { a.href = `https://www.instagram.com/${C.instagram}/`; });
    else $$("[data-insta-item]").forEach((li) => li.remove());
    $$("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
    if (!C.happyHour) $$("[data-happy-promo]").forEach((el) => el.remove());
    if (C.email) $$("[data-email]").forEach((a) => { a.href = `mailto:${C.email}`; });
    else $$("[data-email-item]").forEach((li) => li.remove());

    // No passes on sale: drop the section and every link to it.
    if (!C.passes || !C.passes.length) {
      $("#passes")?.remove();
      $$('a[href="#passes"]').forEach((a) => (a.closest("li") || a).remove());
    }

    const addr = $("[data-address]");
    if (addr) addr.innerHTML = C.addressLines.map(esc).join("<br>");
    const short = $("[data-address-short]");
    if (short) short.innerHTML = C.addressLines.slice(-2).map(esc).join("<br>");
  }

  function fillStatus() {
    const s = status();
    $$("[data-status-long]").forEach((el) => { el.textContent = `${s.open ? "Open now" : "Closed"} · ${s.text}`; });
    $$("[data-status-short]").forEach((el) => { el.textContent = `${s.open ? "Open" : "Closed"} · ${s.text}`; });
    $$("[data-status-dot]").forEach((el) => { el.classList.toggle("is-open", s.open); el.classList.toggle("is-closed", !s.open); });
  }

  function renderHours() {
    const t = $("[data-hours]");
    if (!t) return;
    const today = nowParts().day;
    const order = [1, 2, 3, 4, 5, 6, 0];
    const body = order.map((d) => {
      const ws = windowsFor(d);
      const text = ws.length ? ws.map((w) => fmtRange(w.h.open, w.h.close)).join(", ") : "Closed";
      return `<tr class="${d === today ? "is-today" : ""}"><th scope="row">${DAYS[d]}</th><td>${text}</td></tr>`;
    }).join("");
    t.insertAdjacentHTML("beforeend", `<tbody>${body}</tbody>`);
  }

  /* ------------------------------------------------------------------
     Stations: the four quadrants
     ------------------------------------------------------------------ */
  const ART = {
    controller: `<svg viewBox="0 0 424 272"><use href="#i-ctrl" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/><circle class="lit-fill" cx="312" cy="62" r="12"/></svg>`,
    screen: `<svg viewBox="0 0 240 150" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="8" width="212" height="120" rx="3"/><path d="M120 16v104M22 68h196" stroke-dasharray="2 7" opacity=".55"/><path d="M98 128l-8 14M142 128l8 14M76 142h88"/><rect class="lit-fill" x="28" y="22" width="14" height="6"/><rect class="lit-fill" x="132" y="22" width="14" height="6"/><rect class="lit-fill" x="28" y="76" width="14" height="6"/><rect class="lit-fill" x="132" y="76" width="14" height="6"/></svg>`,
    wheel: `<svg viewBox="0 0 240 150" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="120" cy="75" r="64"/><circle cx="120" cy="75" r="52"/><circle cx="120" cy="80" r="17"/><path d="M68 80h35M137 80h35M120 97v30"/><path d="M50 50l-16-10M190 50l16-10"/><path class="lit" stroke-width="6" d="M120 11v12"/><circle class="lit-fill" cx="84" cy="80" r="4"/><circle class="lit-fill" cx="156" cy="80" r="4"/></svg>`,
    headset: `<svg viewBox="0 0 240 150" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M62 42c22-26 94-26 116 0"/><path d="M40 74c0-20 13-32 33-32h94c20 0 33 12 33 32v18c0 20-13 32-33 32h-25l-10-13h-24l-10 13H73c-20 0-33-12-33-32z"/><path d="M40 82H24c-8 0-12 7-12 16M200 82h16c8 0 12 7 12 16"/><path class="lit" d="M70 104h18M152 104h18"/><circle class="lit-fill" cx="64" cy="62" r="4"/><circle class="lit-fill" cx="176" cy="62" r="4"/></svg>`,
  };

  function renderStations() {
    const host = $("[data-stations]");
    if (!host) return;
    host.innerHTML = C.stations.map((s) => {
      const r = C.rates[s.id];
      const from = r ? Math.min(...r.rows.map((x) => x.prices[0])) : null;
      const firstCol = r ? r.columns[0] : "";
      const players = s.maxPlayers > 1 ? `Up to ${s.maxPlayers} players` : "1 player";
      const bookName = s.name.replace(/^The /, "the ");
      return `<article class="q" id="station-${esc(s.id)}" aria-labelledby="st-${esc(s.id)}">
        <div class="q-top mono"><span><b>${esc(s.code)}</b> / ${esc(s.kind)}</span><span>${players}</span></div>
        <div class="q-art" aria-hidden="true">${ART[s.icon] || ART.controller}</div>
        <div>
          <h3 class="q-name${s.name.length > 8 ? " is-long" : ""}" id="st-${esc(s.id)}">${esc(s.name)}</h3>
          <p class="q-line">${esc(s.line)}</p>
          <p class="q-text">${esc(s.text)}</p>
          <ul class="specs">${s.specs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        </div>
        <div class="q-foot">
          ${from != null ? `<p class="q-price">From<b>${money(from)}</b>/ ${esc(firstCol)}</p>` : "<span></span>"}
          <a class="btn btn-ink btn-sm" href="${wa(`Hi GRID, I'd like to book ${bookName}`)}" target="_blank" rel="noopener">${icon("i-wa")}<span>Book ${esc(bookName)}</span></a>
        </div>
      </article>`;
    }).join("") + `<svg class="quad-hub" viewBox="0 0 424 272" aria-hidden="true"><use href="#i-ctrl"/></svg>`;
    host.classList.toggle("is-uneven", C.stations.length !== 4);
  }

  /* ------------------------------------------------------------------
     Games shelf
     ------------------------------------------------------------------ */
  // A 5x5 mirrored pixel badge drawn from the title: every game gets its own mark.
  function glyph(title, cls = "tile-glyph") {
    let h = 2166136261;
    for (const ch of title) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    h >>>= 0;
    let bits = h;
    if (((bits & 0x7fff).toString(2).match(/1/g) || []).length < 6) bits |= 0x5a52;
    const on = [];
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 3; x++) {
        if ((bits >> (y * 3 + x)) & 1) {
          on.push([x, y]);
          if (x < 2) on.push([4 - x, y]);
        }
      }
    }
    const hot = (h >>> 20) % on.length;
    const rects = on.map(([x, y], i) => `<rect${i === hot ? ' class="hot"' : ""} x="${x + 0.08}" y="${y + 0.08}" width=".84" height=".84"/>`).join("");
    return `<svg class="${cls}" viewBox="0 0 5 5" fill="currentColor" aria-hidden="true">${rects}</svg>`;
  }
  const playersText = (p) => (/v/.test(p) ? p : p === "1" ? "1 player" : `${p} players`);

  function renderGames() {
    const spot = $("[data-spot]"), host = $("[data-collage]");
    if (!host) return;

    // The featured game: poster, oversized title, its own rates and one booking button.
    const f = C.featuredGame;
    if (spot && !f) spot.remove();
    if (spot && f) {
      const words = f.title.trim().split(/\s+/), last = words.pop();
      const board = f.rateBoard && C.rates[f.rateBoard];
      const rates = board ? board.columns.map((c, i) => `<div class="spot-rate"><span>${esc(c)}</span><b>${money(board.rows[0].prices[i])}</b></div>`).join("") : "";
      spot.innerHTML = `
        <figure class="spot-poster">
          ${f.cover ? `<img src="${esc(f.cover)}" alt="${esc(f.title)} cover art" loading="lazy" decoding="async">` : glyph(f.title, "spot-glyph")}
          <span class="badge badge-red spot-badge">${esc(f.badge || "New on the shelf")}</span>
        </figure>
        <div class="spot-copy">
          <p class="label mono"><span class="plus" aria-hidden="true">+</span> ${esc(f.kicker || "Now playing")}</p>
          <h3 class="spot-title" id="spot-title">${words.length ? `${esc(words.join(" "))} ` : ""}<span class="o">${esc(last)}</span></h3>
          <p class="spot-lede">${esc(fillTokens(f.blurb || ""))}</p>
          ${rates ? `<div class="spot-rates">${rates}</div>` : ""}
          ${f.chips && f.chips.length ? `<ul class="specs">${f.chips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
          <a class="btn btn-primary btn-lg" href="${wa(`Hi GRID, I'd like to book a PS5 to play ${f.title}`)}" target="_blank" rel="noopener">${icon("i-wa")}<span>Book ${esc(f.title)} on WhatsApp</span></a>
        </div>`;
    }

    // The collage: each cover at its own shape with a caption above it.
    const item = (g) => {
      const shape = ["portrait", "square"].includes(g.shape) ? g.shape : "landscape";
      const media = g.cover
        ? `<img src="${esc(g.cover)}" alt="" loading="lazy" decoding="async"${g.coverPos ? ` style="object-position:${esc(g.coverPos)}"` : ""}>`
        : glyph(g.title);
      return `<li class="cg cg--${shape}">
        <a class="cg-link" data-cursor="Book" href="${wa(`Hi GRID, I'd like to book a station to play ${g.title}`)}" target="_blank" rel="noopener" aria-label="Book a station to play ${esc(g.title)} on WhatsApp">
          <span class="cg-cap mono"><span><b>${esc(g.title)}</b> · ${esc(playersText(g.players))} / ${esc(g.genre)}</span>${icon("i-arrow")}</span>
          <span class="cg-media">${media}</span>
        </a>
      </li>`;
    };
    host.innerHTML = C.games.map(item).join("") + `<li class="cg cg--more">
        <a class="cg-link" data-cursor="Ask" href="${wa("Hi GRID, which games do you have installed?")}" target="_blank" rel="noopener" aria-label="Ask GRID on WhatsApp which games are installed">
          <span class="cg-cap mono"><span><b>And more</b> · ask what's installed</span>${icon("i-arrow")}</span>
          <span class="cg-media"><span class="cg-more-word">And <span class="o">more</span></span></span>
        </a>
      </li>`;

    // Covers start in black and white and light up once they reach the middle of the screen.
    const tiles = $$(".cg", host);
    if (reduced || !("IntersectionObserver" in window)) {
      tiles.forEach((t) => t.classList.add("is-lit"));
    } else {
      const io = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-lit"); io.unobserve(e.target); }
      }), { rootMargin: "-30% 0px -30% 0px" });
      tiles.forEach((t) => io.observe(t));
    }
  }

  /* ------------------------------------------------------------------
     Rates: calculator + board, kept in sync
     ------------------------------------------------------------------ */
  function renderRates() {
    const calc = $("[data-calc]");
    const tabsHost = $("[data-rate-tabs]");
    const panelsHost = $("[data-rate-panels]");
    if (!calc || !tabsHost || !panelsHost) return;

    // Every rate board is a tab and a calculator option (PS5, GTA 6, the simulator…).
    const stations = Object.entries(C.rates).map(([id, r]) => ({ id, name: r.name || id, note: r.note || "" }));
    const byPlayers = (r) => r.rows.every((x) => /^\dP$/.test(x.label));
    const state = { st: stations[0].id, row: 0, col: Math.min(1, C.rates[stations[0].id].columns.length - 1), happy: isHappyNow() };

    // Board
    tabsHost.innerHTML = stations.map((s, i) => `<button type="button" class="tab" role="tab" id="tab-${s.id}" aria-controls="panel-${s.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-st="${s.id}">${esc(s.name)}</button>`).join("");
    panelsHost.innerHTML = stations.map((s, i) => {
      const r = C.rates[s.id];
      const head = byPlayers(r) ? "Players" : "Setup";
      return `<div class="panel" role="tabpanel" id="panel-${s.id}" aria-labelledby="tab-${s.id}" ${i ? "hidden" : ""}>
        <div class="panel-head"><h3>${esc(s.name)}</h3><p>${esc(s.note)}</p></div>
        <table class="rate-table">
          <caption class="sr-only">${esc(s.name)} prices for the whole station</caption>
          <thead><tr><th scope="col">${head}</th>${r.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
          <tbody>${r.rows.map((row, ri) => `<tr><th scope="row"><span>${esc(row.label)}</span></th>${row.prices.map((p, ci) => `<td><button type="button" class="rate-cell" data-st="${s.id}" data-row="${ri}" data-col="${ci}" aria-label="${esc(s.name)}, ${esc(row.label)}, ${esc(r.columns[ci])}: ${money(p)}. Use in calculator">${money(p)}</button></td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </div>`;
    }).join("");

    const tabs = $$(".tab", tabsHost);
    function selectTab(id, focus) {
      tabs.forEach((t) => {
        const on = t.dataset.st === id;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      $$(".panel", panelsHost).forEach((p) => { p.hidden = p.id !== `panel-${id}`; });
    }
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => setStation(t.dataset.st));
      t.addEventListener("keydown", (e) => {
        const k = e.key;
        if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(k)) return;
        e.preventDefault();
        let n = k === "ArrowRight" ? i + 1 : k === "ArrowLeft" ? i - 1 : k === "Home" ? 0 : tabs.length - 1;
        n = (n + tabs.length) % tabs.length;
        setStation(tabs[n].dataset.st, true);
      });
    });
    panelsHost.addEventListener("click", (e) => {
      const b = e.target.closest(".rate-cell");
      if (!b) return;
      state.st = b.dataset.st; state.row = +b.dataset.row; state.col = +b.dataset.col;
      drawCalc();
    });

    // Calculator
    const segStation = $("[data-calc-station]", calc);
    const segRow = $("[data-calc-row]", calc);
    const segCol = $("[data-calc-col]", calc);
    const happy = $("[data-calc-happy]", calc);
    const seg = (name, items, checked) => items.map((label, i) =>
      `<label><input type="radio" name="${name}" value="${i}" ${i === checked ? "checked" : ""}><span>${esc(label)}</span></label>`).join("");

    segStation.innerHTML = seg("calc-st", stations.map((s) => s.name), 0);
    segStation.addEventListener("change", (e) => setStation(stations[+e.target.value].id));
    segRow.addEventListener("change", (e) => { state.row = +e.target.value; drawCalc(true); });
    segCol.addEventListener("change", (e) => { state.col = +e.target.value; drawCalc(true); });
    if (C.happyHour) {
      happy.checked = state.happy;
      happy.addEventListener("change", () => { state.happy = happy.checked; drawCalc(true); });
    } else {
      happy.closest(".toggle").remove();
    }

    function setStation(id, focusTab) {
      state.st = id;
      const r = C.rates[id];
      state.row = Math.min(state.row, r.rows.length - 1);
      state.col = Math.min(state.col, r.columns.length - 1);
      drawCalc(false, focusTab);
    }

    function drawCalc(keepSegs, focusTab) {
      const r = C.rates[state.st];
      const s = stations.find((x) => x.id === state.st);
      const row = r.rows[state.row];
      if (!keepSegs) {
        const si = stations.indexOf(s);
        $$("input", segStation).forEach((inp, i) => { inp.checked = i === si; });
        segRow.innerHTML = seg("calc-row", r.rows.map((x) => x.label), state.row);
        segCol.innerHTML = seg("calc-col", r.columns, state.col);
        $("[data-calc-row-legend]", calc).textContent = byPlayers(r) ? "Players" : "Setup";
      } else {
        $$("input", segRow).forEach((inp, i) => { inp.checked = i === state.row; });
        $$("input", segCol).forEach((inp, i) => { inp.checked = i === state.col; });
      }
      selectTab(state.st, focusTab);

      const base = row.prices[state.col];
      const disc = state.happy && C.happyHour ? Math.round((base * (1 - C.happyHour.discount / 100)) / 10) * 10 : base;
      $("[data-calc-total]", calc).textContent = money(disc);
      $("[data-calc-was]", calc).textContent = disc !== base ? money(base) : "";
      const n = row.players || 1;
      $("[data-calc-each]", calc).innerHTML = n > 1
        ? `<b>${money(Math.ceil(disc / n))} each</b> · ${n} players · whole station`
        : `Whole station · ${esc(r.columns[state.col])}`;

      const who = byPlayers(r) ? `${n} player${n > 1 ? "s" : ""}` : row.label;
      const msg = `Hi GRID, I'd like to book ${s.name} (${who}, ${r.columns[state.col]}, ${money(disc)}${disc !== base ? ", happy hour" : ""}).`;
      $("[data-calc-book]", calc).href = wa(msg);
      $("[data-calc-book]", calc).target = "_blank";
      $("[data-calc-book]", calc).rel = "noopener";

      $$(".rate-cell", panelsHost).forEach((b) => {
        b.classList.toggle("is-picked", b.dataset.st === state.st && +b.dataset.row === state.row && +b.dataset.col === state.col);
      });
    }
    drawCalc();
  }

  /* ------------------------------------------------------------------
     Passes
     ------------------------------------------------------------------ */
  function renderPasses() {
    const host = $("[data-passes]");
    if (!host) return;
    const std = findRate("ps5", (r) => r.players === 1, "1 hr");
    const maxLevel = Math.max(...C.passes.map((p) => p.level));
    host.innerHTML = C.passes.map((p) => {
      const perHour = p.ps5Hours ? p.price / p.ps5Hours : null;
      const save = perHour && std ? Math.round((1 - perHour / std) * 100) : 0;
      const levels = Array.from({ length: maxLevel }, (_, i) => `<i class="${i < p.level ? "on" : ""}"></i>`).join("");
      return `<li class="pass${p.best ? " is-best" : ""}">
        <div class="pass-top">${p.best ? '<span class="badge badge-red">Best value</span>' : `<span class="pass-tier">Tier ${String(p.level).padStart(2, "0")}</span>`}<span class="levels" role="img" aria-label="Level ${p.level} of ${maxLevel}">${levels}</span></div>
        <h3 class="pass-name">${esc(p.name)}</h3>
        <div><p class="pass-price">${money(p.price)}</p>${perHour ? `<p class="pass-rate">≈ ${money(perHour)} per PS5 hour${save > 0 ? ` · save ${save}%` : ""}</p>` : ""}</div>
        <ul>${p.includes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <div class="pass-foot">
          <p class="pass-valid">Valid ${p.validDays} days</p>
          <a class="btn ${p.best ? "btn-primary" : "btn-ghost"}" href="${wa(`Hi GRID, I'd like the ${p.name} pass (${money(p.price)})`)}" target="_blank" rel="noopener">${icon("i-wa")}<span>Get ${esc(p.name)}</span></a>
        </div>
      </li>`;
    }).join("");
  }

  /* ------------------------------------------------------------------
     Reviews (real ones only; otherwise an invitation)
     ------------------------------------------------------------------ */
  function renderReviews() {
    const host = $("[data-reviews]");
    if (!host) return;
    const reviewUrl = C.googleReviewUrl || mapsUrl;
    const stars = (n) => Array.from({ length: n }, () => icon("i-star", "")).join("");
    if (C.reviews && C.reviews.length) {
      host.innerHTML = `<div class="review-head">
          <div><p class="label mono"><span class="plus" aria-hidden="true">+</span> <span data-num></span> / Reviews</p><h2 class="h2" id="reviews-title">Heard at <span class="o">GRID</span></h2></div>
          ${C.googleRating ? `<div class="rating"><b>${esc(C.googleRating)}</b><span>${C.googleReviewCount ? `from ${esc(C.googleReviewCount)} Google reviews` : "on Google"}</span></div>` : ""}
        </div>
        <div class="review-list">${C.reviews.map((r) => `<figure class="review"><div class="stars" role="img" aria-label="${r.stars || 5} out of 5 stars">${stars(r.stars || 5)}</div><blockquote>“${esc(r.text)}”</blockquote><figcaption>${esc(r.name)}</figcaption></figure>`).join("")}</div>
        <a class="btn btn-ink" href="${esc(reviewUrl)}" target="_blank" rel="noopener" style="margin-top:28px">${icon("i-star")}<span>Review us on Google</span></a>`;
    } else {
      const rated = C.googleRating != null;
      const count = C.googleReviewCount ? `${C.googleReviewCount} Google review${C.googleReviewCount === 1 ? "" : "s"}` : "Google";
      host.innerHTML = `<div class="reviews-empty">
          <div>
            <p class="label mono"><span class="plus" aria-hidden="true">+</span> <span data-num></span> / Reviews</p>
            <h2 class="h2" id="reviews-title">Played at <span class="o">GRID?</span></h2>
            <p class="section-intro">${rated ? `Rated ${esc(C.googleRating)} from ${esc(count)}. ` : ""}Leave us a review and tell the next squad what they're walking into.</p>
            <a class="btn btn-ink" href="${esc(reviewUrl)}" target="_blank" rel="noopener">${icon("i-star")}<span>Review us on Google</span></a>
          </div>
          <div class="rating-box">
            ${rated ? `<p class="rating-num"><b>${esc(C.googleRating)}</b><span class="mono">on Google</span></p>` : ""}
            <a class="star-grid" href="${esc(reviewUrl)}" target="_blank" rel="noopener" aria-label="Rate GRID on Google" tabindex="-1">${Array.from({ length: 5 }, () => `<span>${icon("i-star", "")}</span>`).join("")}</a>
            ${rated ? `<p class="rating-count mono">From ${esc(count)}</p>` : ""}
          </div>
        </div>`;
    }
  }

  /* ------------------------------------------------------------------
     FAQ (tokens in answers are filled from the rates)
     ------------------------------------------------------------------ */
  function renderFaq() {
    const host = $("[data-faq]");
    if (!host) return;
    host.innerHTML = C.faq.map((f) => `<details class="faq-item"><summary>${esc(fillTokens(f.q))}</summary><p>${esc(fillTokens(f.a))}</p></details>`).join("");
  }

  /* ------------------------------------------------------------------
     Structured data for search
     ------------------------------------------------------------------ */
  function jsonLd() {
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const data = {
      "@context": "https://schema.org",
      "@type": "EntertainmentBusiness",
      name: C.name,
      url: location.origin + location.pathname,
      image: new URL("assets/share.png", location.href).href,
      telephone: C.phoneE164,
      priceRange: `${money(Math.min(...allRates))}–${money(Math.max(...allRates))}`,
      address: { "@type": "PostalAddress", streetAddress: C.addressLines.slice(0, -1).join(", "), addressLocality: C.city },
      openingHoursSpecification: Object.keys(C.hours).flatMap((d) => windowsFor(+d).map((w) => ({
        "@type": "OpeningHoursSpecification", dayOfWeek: dayNames[d], opens: w.h.open, closes: w.h.close === "00:00" ? "23:59" : w.h.close,
      }))),
    };
    const pin = C.addressLines.join(" ").match(/\b\d{6}\b/);
    if (pin) data.address.postalCode = pin[0];
    data.address.addressCountry = "IN";
    if (C.email) data.email = C.email;
    if (C.instagram) data.sameAs = [`https://www.instagram.com/${C.instagram}/`];
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------------
     Hero: the pixel grid. "GRID" is set in lit cells; the pointer heats
     the cells around it and the heat cools off behind it.
     ------------------------------------------------------------------ */
  function heroGrid() {
    const hero = $(".hero"), canvas = $(".hero-canvas"), stage = $(".hero-stage");
    const ctx = canvas && canvas.getContext && canvas.getContext("2d");
    if (!ctx) { root.classList.add("no-canvas"); return { start() {} }; }

    let W = 0, H = 0, cell = 22, cols = 0, rows = 0, heat = new Float32Array(0);
    let word = [];               // [{i, x, y, delay}]
    let started = false, t0 = 0, raf = 0, hot = false;
    const ENTER = 1100;

    function layout() {
      const r = hero.getBoundingClientRect();
      W = r.width; H = r.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = W < 600 ? 13 : W < 1000 ? 17 : 21;
      cols = Math.ceil(W / cell) + 1; rows = Math.ceil(H / cell) + 1;
      heat = new Float32Array(cols * rows);
      raster();
    }

    function raster() {
      // the word fills .hero-word (CSS places and sizes it)
      const box = $(".hero-word") || stage;
      const hr = hero.getBoundingClientRect(), sr = box.getBoundingClientRect();
      const ac = Math.floor(sr.width / cell), ar = Math.floor(sr.height / cell);
      word = [];
      if (ac < 8 || ar < 4) return;
      const k = 8, off = document.createElement("canvas");
      off.width = ac * k; off.height = ar * k;
      const o = off.getContext("2d", { willReadFrequently: true });
      const fam = '"Red Hat Display", "Helvetica Neue", Arial, sans-serif';
      o.font = `900 100px ${fam}`;
      let m = o.measureText("GRID");
      const cap = m.actualBoundingBoxAscent || 72;
      const fs = 100 * Math.min(off.width / (m.width * 1.01), (off.height * 0.98) / cap);
      o.font = `900 ${fs}px ${fam}`;
      m = o.measureText("GRID");
      const capH = m.actualBoundingBoxAscent || fs * 0.72;
      o.fillStyle = "#000";
      o.fillText("GRID", (off.width - m.width) / 2, (off.height + capH) / 2);
      const data = o.getImageData(0, 0, off.width, off.height).data;
      const gx0 = Math.round((sr.left - hr.left + (sr.width - ac * cell) / 2) / cell);
      const gy0 = Math.round((sr.top - hr.top + (sr.height - ar * cell) / 2) / cell);
      for (let cy = 0; cy < ar; cy++) {
        for (let cx = 0; cx < ac; cx++) {
          let sum = 0;
          for (let y = 0; y < k; y++) {
            const row = ((cy * k + y) * off.width + cx * k) * 4 + 3;
            for (let x = 0; x < k; x++) sum += data[row + x * 4];
          }
          if (sum / (k * k * 255) > 0.42) {
            const gx = gx0 + cx, gy = gy0 + cy;
            const jitter = ((Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1 + 1) % 1;
            word.push({ i: gy * cols + gx, x: gx, y: gy, delay: (cx / ac) * 650 + jitter * 180 });
          }
        }
      }
    }

    function frame(now) {
      raf = 0;
      ctx.clearRect(0, 0, W, H);

      // grid lines
      ctx.beginPath();
      for (let x = 0; x <= cols; x++) { ctx.moveTo(x * cell + 0.5, 0); ctx.lineTo(x * cell + 0.5, H); }
      for (let y = 0; y <= rows; y++) { ctx.moveTo(0, y * cell + 0.5); ctx.lineTo(W, y * cell + 0.5); }
      ctx.strokeStyle = "rgba(12,12,13,0.07)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // warm cells under and behind the pointer
      let maxHeat = 0;
      for (let i = 0; i < heat.length; i++) {
        const h = heat[i];
        if (h < 0.01) { heat[i] = 0; continue; }
        if (h > maxHeat) maxHeat = h;
        const x = i % cols, y = (i / cols) | 0;
        ctx.fillStyle = `rgba(255,59,33,${(h * 0.32).toFixed(3)})`;
        ctx.fillRect(x * cell + 1, y * cell + 1, cell - 1, cell - 1);
        heat[i] = h * 0.94;
      }

      // the word
      const el = started ? now - t0 : -1;
      let entering = false;
      for (const c of word) {
        const p = reduced ? 1 : Math.max(0, Math.min(1, (el - c.delay) / 260));
        if (p <= 0) { entering = true; continue; }
        if (p < 1) entering = true;
        const e = 1 - Math.pow(1 - p, 3);
        const s = (cell - 2) * e, pad = (cell - s) / 2;
        const h = heat[c.i] || 0;
        ctx.fillStyle = h > 0.05 ? `rgb(${Math.round(12 + 243 * h)},${Math.round(12 + 47 * h)},${Math.round(13 + 20 * h)})` : "#0c0c0d";
        ctx.fillRect(c.x * cell + pad + 0.5, c.y * cell + pad + 0.5, s, s);
      }

      hot = maxHeat > 0.01;
      if (hot || entering) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

    function warm(px, py, power) {
      if (reduced) return;
      const R = cell * 4.2;
      const x0 = Math.max(0, Math.floor((px - R) / cell)), x1 = Math.min(cols - 1, Math.ceil((px + R) / cell));
      const y0 = Math.max(0, Math.floor((py - R) / cell)), y1 = Math.min(rows - 1, Math.ceil((py + R) / cell));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x * cell + cell / 2 - px, y * cell + cell / 2 - py);
          if (d < R) { const i = y * cols + x; heat[i] = Math.max(heat[i], (1 - d / R) * power); }
        }
      }
      kick();
    }
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      warm(e.clientX - r.left, e.clientY - r.top, e.pointerType === "mouse" ? 1 : 0.9);
    }, { passive: true });
    hero.addEventListener("pointerdown", (e) => {
      const r = hero.getBoundingClientRect();
      warm(e.clientX - r.left, e.clientY - r.top, 1);
    }, { passive: true });

    let rt = 0;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { layout(); kick(); }, 120); };
    window.addEventListener("resize", onResize);
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(stage);

    layout();
    kick();
    if (document.fonts && document.fonts.load) {
      document.fonts.load('900 100px "Red Hat Display"').then(() => { raster(); kick(); }).catch(() => {});
    }
    return { start() { if (!started) { started = true; t0 = performance.now(); kick(); } } };
  }

  /* ------------------------------------------------------------------
     Intro: five red lights, then lights out
     ------------------------------------------------------------------ */
  function intro(done) {
    const el = $("#lights");
    if (!root.classList.contains("intro") || !el) { done(); return; }
    try { sessionStorage.setItem("grid-intro", "1"); } catch (e) { /* storage off: plays each visit */ }
    root.style.overflow = "hidden";
    const cols = $$(".lights-col", el), msg = $("[data-lights-msg]", el);
    const timers = [];
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      cols.forEach((c) => c.classList.remove("is-lit"));
      msg.textContent = "Lights out";
      ["keydown", "wheel", "touchstart", "pointerdown"].forEach((t) => window.removeEventListener(t, finish));
      setTimeout(() => {
        el.classList.add("is-leaving");
        root.style.overflow = "";
        done();
        setTimeout(() => { root.classList.remove("intro"); el.hidden = true; }, 750);
      }, 260);
    };
    msg.textContent = "Starting grid";
    cols.forEach((c, i) => timers.push(setTimeout(() => { c.classList.add("is-lit"); if (i === cols.length - 1) msg.textContent = "Hold…"; }, 320 + i * 340)));
    timers.push(setTimeout(finish, 320 + cols.length * 340 + 520));
    $(".lights-skip", el).addEventListener("click", finish);
    ["keydown", "wheel", "touchstart", "pointerdown"].forEach((t) => window.addEventListener(t, finish, { passive: true }));
  }

  /* ------------------------------------------------------------------
     Chrome: header, menu, dock, active nav, smooth scroll
     ------------------------------------------------------------------ */
  let lenis = null;
  function scrollToHash(hash) {
    const target = hash === "#top" ? 0 : $(hash);
    if (target === null) return false;
    const header = $("#header").offsetHeight;
    if (lenis) lenis.scrollTo(target, { offset: target === 0 ? 0 : -header });
    else if (target === 0) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    else window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - header, behavior: reduced ? "auto" : "smooth" });
    return true;
  }

  function chrome() {
    const header = $("#header"), menu = $("#menu"), btn = $(".menu-btn"), dock = $("[data-dock]"), hero = $(".hero"), footer = $(".footer");

    function setMenu(open) {
      btn.setAttribute("aria-expanded", String(open));
      $(".menu-btn-label", btn).textContent = open ? "Close" : "Menu";
      menu.hidden = !open;
      root.style.overflow = open ? "hidden" : "";
      header.classList.toggle("is-solid", open || window.scrollY > 8);
      if (lenis) open ? lenis.stop() : lenis.start();
    }
    btn.addEventListener("click", () => setMenu(btn.getAttribute("aria-expanded") !== "true"));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { setMenu(false); btn.focus(); } });

    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const hash = a.getAttribute("href");
      if (hash.length < 2) return;
      if (!menu.hidden) setMenu(false);
      if (scrollToHash(hash)) {
        e.preventDefault();
        history.replaceState(null, "", hash);
        const t = hash === "#top" ? null : $(hash);
        if (t) { t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true }); }
      }
    });

    let footerVisible = false;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => { footerVisible = en.isIntersecting; onScroll(); }).observe(footer);
      const links = $$(".nav a");
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          links.forEach((l) => l.toggleAttribute("aria-current", l.getAttribute("href") === `#${en.target.id}`));
          links.forEach((l) => { if (l.hasAttribute("aria-current")) l.setAttribute("aria-current", "true"); });
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      $$("main > section[id]").forEach((s) => io.observe(s));
    }

    function onScroll() {
      const y = window.scrollY;
      header.classList.toggle("is-solid", y > 8 || !menu.hidden);
      const show = y > hero.offsetHeight * 0.6 && !footerVisible;
      if (dock.classList.contains("is-shown") !== show) {
        dock.classList.toggle("is-shown", show);
        dock.setAttribute("aria-hidden", String(!show));
        $$("a", dock).forEach((a) => { a.tabIndex = show ? 0 : -1; });
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    if (lenis) lenis.on("scroll", onScroll);
    onScroll();
  }

  /* ------------------------------------------------------------------
     Scroll colour change: when a section reaches the middle of the screen,
     the whole page fades to its colour (black, grey or paper). The background
     lines (.topo) drift at a quarter of the scroll speed for a bit of depth.
     ------------------------------------------------------------------ */
  function tones() {
    const secs = [...$$("main > section"), $(".footer")].filter(Boolean);
    if (secs.length < 2) return;
    const lines = $(".topo-lines"), TILE = 1600, DRIFT = 0.25;
    const toneOf = (s) =>
      s.classList.contains("dark") ? "ink"
      : s.classList.contains("tone-mid") ? "mid"
      : "paper";
    let current = "", raf = 0;
    function update() {
      raf = 0;
      const line = window.innerHeight * 0.55;
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      let active = secs[0];
      if (atEnd) active = secs[secs.length - 1];
      else for (const s of secs) { if (s.getBoundingClientRect().top <= line) active = s; else break; }
      const tone = toneOf(active);
      if (tone !== current) { current = tone; root.dataset.tone = tone; }
      if (lines && !reduced) lines.style.transform = `translate3d(0, ${-((window.scrollY * DRIFT) % TILE).toFixed(1)}px, 0)`;
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    root.classList.add("toned");
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    if (lenis) lenis.on("scroll", onScroll);
  }

  /* ------------------------------------------------------------------
     Reviews: two rows of giant faint text behind the section slide in
     opposite directions while it scrolls through the screen.
     ------------------------------------------------------------------ */
  function marquee() {
    const sec = $(".reviews"), rows = $$("[data-mq-row]");
    if (!sec || !rows.length) return;
    const sep = '<span class="mq-sep">+</span>';
    const games = [C.featuredGame && C.featuredGame.title, ...(C.games || []).map((g) => g.title)].filter(Boolean);
    const text = {
      rating: [C.googleRating != null ? `${C.googleRating} on Google` : "", "Played at GRID", "Five PS5s", "One sim"].filter(Boolean),
      games: games.length ? games : ["PS5", "Steering sim"],
    };
    rows.forEach((row) => {
      const words = text[row.dataset.mqRow] || [];
      const once = words.map((w) => esc(w) + sep).join("");
      row.innerHTML = once.repeat(Math.max(2, Math.ceil(12 / words.length)));
    });
    if (reduced) return;
    const SPEED = 0.45; // px of sideways travel per px scrolled
    let raf = 0;
    function update() {
      raf = 0;
      const r = sec.getBoundingClientRect();
      if (r.bottom < -50 || r.top > window.innerHeight + 50) return;
      const travel = (window.innerHeight - r.top) * SPEED;
      rows.forEach((row) => {
        row.style.transform = `translate3d(calc(-20% + ${(travel * +row.dataset.mqDir).toFixed(1)}px), 0, 0)`;
      });
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    if (lenis) lenis.on("scroll", onScroll);
  }

  function smoothScroll() {
    if (reduced || !window.Lenis) return;
    lenis = new window.Lenis({ lerp: 0.12, wheelMultiplier: 1 });
    const loop = (t) => { lenis.raf(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------
     Manifesto: words light up as the paragraph scrolls through
     ------------------------------------------------------------------ */
  function manifesto() {
    const el = $("[data-words]");
    if (!el) return;
    if (reduced) { el.classList.add("no-words"); return; }
    const hot = new Set(["rematch."]);
    el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="w${hot.has(w) ? " is-hot-word" : ""}">${esc(w)}</span>`).join(" ");
    const words = $$(".w", el);
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      const p = Math.max(0, Math.min(1, (vh * 0.82 - r.top) / (r.height + vh * 0.3)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => {
        w.classList.toggle("is-on", i < n);
        w.classList.toggle("is-hot", i < n && w.classList.contains("is-hot-word"));
      });
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ------------------------------------------------------------------
     Crosshair cursor (mouse and trackpad only; touch keeps the default)
     The dot sits exactly on the pointer; the ring follows a touch behind
     and locks on, red and turned 45°, over anything clickable.
     ------------------------------------------------------------------ */
  function reticle() {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const ring = document.createElement("div");
    ring.className = "reticle-ring";
    ring.setAttribute("aria-hidden", "true");
    ring.innerHTML = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15"/><path d="M20 5v7M20 28v7M5 20h7M28 20h7"/></svg>';
    const dot = document.createElement("div");
    dot.className = "reticle-dot";
    dot.setAttribute("aria-hidden", "true");
    // A small tag that rides with the cursor over anything with data-cursor ("Book", "Ask").
    const tag = document.createElement("div");
    tag.className = "reticle-tag";
    tag.setAttribute("aria-hidden", "true");
    document.body.append(ring, dot, tag);
    root.classList.add("has-reticle");

    const HOT = 'a, button, label, summary, select, [role="tab"], .rate-cell, input[type="checkbox"], input[type="radio"]';
    const ease = reduced ? 1 : 0.3;
    let x = -100, y = -100, rx = -100, ry = -100, raf = 0, shown = false;
    const place = () => {
      raf = 0;
      rx += (x - rx) * ease; ry += (y - ry) * ease;
      dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      tag.style.transform = `translate3d(${x + 16}px, ${y + 14}px, 0)`;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      if (Math.abs(x - rx) > 0.1 || Math.abs(y - ry) > 0.1) raf = requestAnimationFrame(place);
    };
    const show = (on) => {
      if (shown === on) return;
      shown = on;
      ring.classList.toggle("is-on", on);
      dot.classList.toggle("is-on", on);
      if (!on) tag.classList.remove("is-on");
    };

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") { show(false); root.classList.remove("has-reticle"); return; }
      root.classList.add("has-reticle");
      x = e.clientX; y = e.clientY;
      if (!shown) { rx = x; ry = y; }
      show(true);
      const t = e.target instanceof Element ? e.target : null;
      const hotEl = t && t.closest(HOT);
      const onRed = !!(hotEl && hotEl.matches(".btn-primary, .rate-cell.is-picked"));
      ring.classList.toggle("is-hot", !!hotEl);
      dot.classList.toggle("is-hot", !!hotEl);
      ring.classList.toggle("on-red", onRed);
      dot.classList.toggle("on-red", onRed);
      const label = hotEl && hotEl.closest("[data-cursor]");
      if (label) tag.textContent = label.dataset.cursor;
      tag.classList.toggle("is-on", !!label);
      if (!raf) raf = requestAnimationFrame(place);
    }, { passive: true });
    window.addEventListener("pointerdown", () => ring.classList.add("is-down"), { passive: true });
    window.addEventListener("pointerup", () => ring.classList.remove("is-down"), { passive: true });
    document.documentElement.addEventListener("pointerleave", () => show(false));
    window.addEventListener("blur", () => show(false));
  }

  /* ------------------------------------------------------------------
     Games collage parallax: while you scroll, each cover drifts at its
     own speed, so the collage shifts like layered posters. Desktop
     layout only (961px and up; the stacked tablet/phone layouts have
     no room for it) and off for reduced motion. Speeds are kept small
     enough that covers never run into each other.
     ------------------------------------------------------------------ */
  function collageParallax() {
    const host = $("[data-collage]");
    if (!host || reduced) return;
    const wide = matchMedia("(min-width: 961px)");
    const SPEEDS = [0.05, -0.08, 0.12, 0.06, -0.05, 0.12, 0.08, -0.04]; // one per slot of the eight-slot layout
    const MAX = 90;
    let items = [], ticking = false;

    const update = () => {
      ticking = false;
      if (!wide.matches) return;
      const mid = window.scrollY + window.innerHeight / 2;
      for (const it of items) {
        if (!it.speed) continue;
        const t = Math.max(-MAX, Math.min(MAX, -(it.mid - mid) * it.speed));
        it.el.style.transform = `translate3d(0, ${t.toFixed(1)}px, 0)`;
      }
    };
    const measure = () => {
      items = $$(".cg", host).map((el, i) => {
        el.style.transform = "";
        const r = el.getBoundingClientRect();
        return { el, mid: r.top + window.scrollY + r.height / 2, speed: el.classList.contains("cg--more") ? 0 : SPEEDS[i % SPEEDS.length] };
      });
      update();
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    let rt = 0;
    const remeasure = () => { clearTimeout(rt); rt = setTimeout(measure, 120); };

    window.addEventListener("scroll", onScroll, { passive: true });
    if (lenis) lenis.on("scroll", onScroll);
    window.addEventListener("resize", remeasure);
    window.addEventListener("load", remeasure);
    if (window.ResizeObserver) new ResizeObserver(remeasure).observe($("main"));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    const onWide = () => { if (wide.matches) measure(); else items.forEach((it) => { it.el.style.transform = ""; }); };
    if (wide.addEventListener) wide.addEventListener("change", onWide);
    measure();
  }

  /* ------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------ */
  fillStatic();
  fillStatus();
  renderHours();
  renderStations();
  renderGames();
  renderRates();
  renderPasses();
  renderReviews();
  renderFaq();
  jsonLd();
  // Number the sections and menu items in page order (sections can be switched off in config).
  $$("main [data-num]").forEach((el, i) => { el.textContent = String(i + 1).padStart(2, "0"); });
  $$(".menu-inner > a > .mono").forEach((el, i) => { el.textContent = String(i + 1).padStart(2, "0"); });
  setInterval(fillStatus, 60 * 1000);

  smoothScroll();
  chrome();
  tones();
  marquee();
  reticle();
  collageParallax();
  // If the 3D module never arrives (CDN blocked, old browser), show the rendered still instead.
  setTimeout(() => {
    const h = $("[data-hero-3d]");
    if (h && !h.classList.contains("is-3d")) h.classList.add("no-3d");
  }, 5000);
  manifesto();
  const grid = heroGrid();
  intro(() => {
    root.classList.add("is-ready");
    grid.start();
  });

  if (location.hash && location.hash.length > 1) setTimeout(() => scrollToHash(location.hash), 60);
})();
