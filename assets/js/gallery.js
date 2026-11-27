/* Public website: loader, smooth scroll, hero, bento, collections, photo wall,
   services, process, about, FAQ, contact form, lightbox + motion effects. */
(function () {
  const L = window.Lens;
  const { CFG, configured, esc, rich, fallbackAttr, src, srcset, placeholder, ratio, exifLine, loadPublicPhotos, categoriesOf, toast } = L;
  const $ = (s) => document.querySelector(s);
  const html = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const PAGE = 18;
  let photos = [], view = [], filter = "all", shown = PAGE;

  /* =============== Smooth scrolling =============== */
  let lenis = null;
  if (window.Lenis && !reduced) {
    try { lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 1 }); } catch (e) { lenis = null; }
  }
  const stopScroll = () => { lenis ? lenis.stop() : (document.body.style.overflow = "hidden"); };
  const startScroll = () => { lenis ? lenis.start() : (document.body.style.overflow = ""); };
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href");
    const target = id === "#top" ? document.body : document.querySelector(id);
    if (!target || id === "#") return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(id === "#top" ? 0 : target, { offset: id === "#top" ? 0 : -70, duration: 1.5 });
    else (id === "#top" ? window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }) : target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }));
  });

  /* =============== Static text from settings =============== */
  const get = (path) => path.split(".").reduce((o, k) => (o ? o[k] : ""), CFG);
  document.querySelectorAll("[data-cfg]").forEach((el) => (el.textContent = get(el.dataset.cfg) || ""));
  document.title = `${CFG.brand.name} | ${CFG.brand.tagline}`;
  $("#heroAvail").textContent = [CFG.brand.availability, CFG.brand.location].filter(Boolean).join(" · ");
  $("#heroTitle").innerHTML = String(CFG.brand.heroTitle || CFG.brand.name).split("\n").map((l) => `<span class="ln"><span>${rich(l)}</span></span>`).join("");
  $("#badgeText").textContent = (CFG.brand.availability ? `${CFG.brand.availability} · Get in touch · ` : "Get in touch · Say hello · ");

  const marqueeWords = [...new Set([...(CFG.services || []).map((s) => s.title), ...CFG.categories])].slice(0, 8);
  const mq = marqueeWords.map((w) => `<span>${esc(w)}<i></i></span>`).join("");
  $("#marquee").innerHTML = mq + mq;

  $("#statement").innerHTML = rich(CFG.intro?.statement || "");
  $("#stats").innerHTML = (CFG.intro?.stats || []).map((s, i) => `<div data-reveal style="transition-delay:${i * 90}ms"><dd>${esc(s.value)}</dd><dt>${esc(s.label)}</dt></div>`).join("");
  $("#stats").hidden = !(CFG.intro?.stats || []).length;
  $("#steps").innerHTML = (CFG.process || []).map((s, i) => `<li data-reveal style="transition-delay:${i * 70}ms"><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join("");
  $("#aboutH").innerHTML = rich(CFG.about.heading);
  $("#aboutText").innerHTML = (CFG.about.paragraphs || []).map((p) => `<p>${rich(p)}</p>`).join("");
  $("#signature").textContent = CFG.about.signature || "";
  $("#faqList").innerHTML = (CFG.faq || []).map((f, i) => `<details class="qa" data-reveal ${i === 0 ? "open" : ""}><summary>${esc(f.q)}<i aria-hidden="true"></i></summary><div class="ans"><p>${esc(f.a)}</p></div></details>`).join("");
  $("#faq").hidden = !(CFG.faq || []).length;

  const C = CFG.contact;
  $("#contactH").innerHTML = rich(C.heading);
  const ig = (C.instagram || "").replace(/^@/, "");
  $("#contactLines").innerHTML = [
    C.email && ["Email", `<a href="mailto:${esc(C.email)}">${esc(C.email)}</a>`],
    C.phone && ["Phone", `<a href="tel:${esc(C.phone.replace(/\s/g, ""))}">${esc(C.phone)}</a>`],
    ig && ["Instagram", `<a href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">@${esc(ig)}</a>`],
    C.facebook && ["Facebook", `<a href="${esc(C.facebook)}" target="_blank" rel="noopener">Facebook page</a>`],
    CFG.brand.location && ["Studio", esc(CFG.brand.location)],
  ].filter(Boolean).map(([k, v]) => `<li><span>${k}</span>${v}</li>`).join("");
  $("#footSocial").innerHTML = [ig && `<a href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">Instagram</a>`, C.facebook && `<a href="${esc(C.facebook)}" target="_blank" rel="noopener">Facebook</a>`].filter(Boolean).join("");
  $("#shootType").innerHTML = (C.shootTypes || []).map((t) => `<option>${esc(t)}</option>`).join("");
  $("#year").textContent = new Date().getFullYear();

  /* =============== Split headings into words (rise-in animation) =============== */
  function splitWords(el, cls) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let i = 0;
    nodes.forEach((node) => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
        if (cls) {
          const s = document.createElement("span");
          s.className = cls + (node.parentElement.closest("em") ? " acc" : "");
          s.textContent = part;
          frag.appendChild(s);
        } else {
          const w = document.createElement("span"), inner = document.createElement("span");
          w.className = "w"; inner.style.setProperty("--i", i++); inner.textContent = part;
          w.appendChild(inner); frag.appendChild(w);
        }
      });
      node.replaceWith(frag);
    });
  }
  document.querySelectorAll(".split").forEach((el) => splitWords(el));
  splitWords($("#statement"), "sw");
  const statementWords = [...document.querySelectorAll("#statement .sw")];
  if (reduced) statementWords.forEach((w) => w.classList.add("lit"));

  /* =============== Header & menu =============== */
  const nav = $("#nav"), menuBtn = $("#menuBtn"), links = $("#navLinks");
  let lastY = 0;
  function navState(y) {
    nav.classList.toggle("solid", y > 40);
    if (document.body.classList.contains("menu-open")) return;
    if (y > window.innerHeight && y > lastY + 3) nav.classList.add("hide");
    else if (y < lastY - 3 || y < window.innerHeight) nav.classList.remove("hide");
    lastY = y;
  }
  const setMenu = (open) => {
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    links.classList.toggle("open", open);
    document.body.classList.toggle("menu-open", open);
    open ? stopScroll() : startScroll();
  };
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  links.addEventListener("click", (e) => { if (e.target.tagName === "A") setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && links.classList.contains("open")) setMenu(false); });
  const navObs = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) links.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["work", "services", "about", "faq", "contact"].forEach((id) => { const el = document.getElementById(id); if (el) navObs.observe(el); });

  /* =============== Reveal on scroll =============== */
  const revealObs = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("in"); revealObs.unobserve(en.target); }
  }), { rootMargin: "0px 0px -10% 0px", threshold: 0.01 });
  const watchReveal = () => document.querySelectorAll("[data-reveal]:not(.in)").forEach((el) => revealObs.observe(el));

  /* =============== Lightbox (works with any list of photos) =============== */
  const lb = $("#lb"), lbImg = $("#lbImg"), spin = $("#lbSpin");
  let lbList = [], lbIndex = 0, lastFocus = null;
  function openLb(list, i) {
    lbList = list; lastFocus = document.activeElement;
    lb.hidden = false; requestAnimationFrame(() => lb.classList.add("open"));
    stopScroll(); document.body.style.overflow = "hidden";
    showLb(i); $("#lbClose").focus();
  }
  function closeLb() {
    lb.classList.remove("open"); startScroll(); document.body.style.overflow = "";
    setTimeout(() => (lb.hidden = true), 300);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  const lbW = () => [1200, 1600, 2048, 2600].find((x) => x >= window.innerWidth * (window.devicePixelRatio || 1)) || 2600;
  function showLb(i) {
    if (!lbList.length) return;
    lbIndex = (i + lbList.length) % lbList.length;
    const p = lbList[lbIndex];
    lbImg.classList.add("fade"); spin.classList.add("on");
    const pre = new Image();
    const show = (url) => { if (lbList[lbIndex] !== p) return; lbImg.src = url; lbImg.alt = p.title || ""; spin.classList.remove("on"); requestAnimationFrame(() => lbImg.classList.remove("fade")); };
    pre.onload = () => show(pre.src);
    pre.onerror = () => show(p.demo ? p.src : pre.src);
    pre.src = src(p, lbW());
    $("#lbCount").textContent = `${lbIndex + 1} / ${lbList.length}`;
    $("#lbTitle").textContent = p.title || "Untitled";
    $("#lbDesc").innerHTML = [p.category ? `<span class="cat">${esc(p.category)}</span>` : "", esc(p.description || "")].filter(Boolean).join(" · ");
    $("#lbExif").innerHTML = exifLine(p.exif).map((x) => `<li>${esc(x)}</li>`).join("");
    [1, -1].forEach((d) => { const n = lbList[(lbIndex + d + lbList.length) % lbList.length]; if (n) new Image().src = src(n, lbW()); });
  }
  $("#lbClose").addEventListener("click", closeLb);
  $("#lbPrev").addEventListener("click", () => showLb(lbIndex - 1));
  $("#lbNext").addEventListener("click", () => showLb(lbIndex + 1));
  $("#lbStage").addEventListener("click", (e) => { if (e.target.id === "lbStage") closeLb(); });
  document.addEventListener("keydown", (e) => {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowRight") showLb(lbIndex + 1);
    if (e.key === "ArrowLeft") showLb(lbIndex - 1);
    if (e.key === "Tab") {
      const f = [...lb.querySelectorAll("button")].filter((b) => b.offsetParent);
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  let sx = null, sy = null;
  $("#lbStage").addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  $("#lbStage").addEventListener("touchend", (e) => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showLb(lbIndex + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) closeLb();
    sx = sy = null;
  });

  /* =============== Hero slideshow =============== */
  const DUR = 6500;
  let heroTimer = null, heroIdx = 0, heroList = [];
  function buildHero() {
    heroList = photos.filter((p) => p.featured && ratio(p) >= 1.2);
    if (heroList.length < 2) heroList = photos.filter((p) => ratio(p) >= 1.2).slice(0, 5);
    if (!heroList.length) heroList = photos.slice(0, 5);
    heroList = heroList.slice(0, 6);
    $("#heroSlides").innerHTML = heroList.map((p, i) => `<div class="hero-slide${i === 0 ? " on" : ""}"><img src="${esc(src(p, 1920))}" srcset="${esc(srcset(p))}" sizes="100vw"${fallbackAttr(p)} alt="${esc(p.title || "")}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}></div>`).join("");
    $("#heroDots").innerHTML = heroList.length > 1 ? heroList.map((p, i) => `<button role="tab" aria-selected="${i === 0}" aria-label="Show ${esc(p.title || "photo " + (i + 1))}" data-i="${i}" style="--dur:${DUR}ms"><i></i></button>`).join("") : "";
    $("#heroDots").onclick = (e) => { const b = e.target.closest("button"); if (b) { showHero(+b.dataset.i); restartHero(); } };
  }
  function showHero(i) {
    if (!heroList.length) return;
    heroIdx = (i + heroList.length) % heroList.length;
    document.querySelectorAll(".hero-slide").forEach((s, k) => s.classList.toggle("on", k === heroIdx));
    document.querySelectorAll("#heroDots button").forEach((b, k) => {
      b.setAttribute("aria-selected", k === heroIdx);
      b.classList.remove("on"); void b.offsetWidth;
      b.classList.toggle("done", k < heroIdx);
      if (k === heroIdx) b.classList.add("on");
    });
    const p = heroList[heroIdx];
    $("#heroCaption").innerHTML = p ? `<b>${esc(p.title || "Untitled")}</b>${p.category ? " · " + esc(p.category) : ""}` : "";
  }
  function restartHero() { clearInterval(heroTimer); if (heroList.length > 1 && !reduced) heroTimer = setInterval(() => showHero(heroIdx + 1), DUR); }
  document.addEventListener("visibilitychange", () => (document.hidden ? clearInterval(heroTimer) : (showHero(heroIdx), restartHero())));

  /* =============== Featured bento =============== */
  function buildBento() {
    const cats = categoriesOf(photos);
    const used = new Set();
    const take = (fn) => { const p = photos.find((x) => !used.has(x) && fn(x)) || photos.find((x) => !used.has(x)); if (p) used.add(p); return p; };
    const wide = (p) => ratio(p) >= 1.2, tall = (p) => ratio(p) < 0.95;
    const b1 = take((p) => p.featured && wide(p)), b2 = take(tall), b3 = take(wide), b6 = take((p) => ratio(p) >= 1.5 || wide(p)), b7 = take(() => true);
    const picks = [b1, b2, b3, b6, b7].filter(Boolean);
    if (picks.length < 3) { $(".bento-sec").hidden = true; return; }
    const cell = (p, cls) => p ? `<button class="bc ${cls} reveal-img" data-reveal data-id="${esc(p.id)}" aria-label="Open ${esc(p.title || "photo")}">
        <img src="${esc(src(p, cls === "b1" ? 1600 : 900))}"${fallbackAttr(p)} alt="${esc(p.title || "")}" loading="lazy">
        <span class="bc-label"><span class="bc-title">${esc(p.title || "")}</span><span class="bc-cat">${esc(p.category || "")}</span></span></button>` : "";
    $("#bento").innerHTML =
      cell(b1, "b1") + cell(b2, "b2") + cell(b3, "b3") +
      `<div class="bc bc-text b4" data-reveal><span class="bc-small">In the portfolio</span><span class="bc-big">${photos.length}<em> photos</em></span><span class="bc-small">across ${cats.length} collection${cats.length === 1 ? "" : "s"}</span></div>` +
      `<a class="bc bc-text bc-accent b5" href="#contact" data-reveal><span class="bc-small">${esc(CFG.brand.availability || "Enquiries open")}</span><span class="bc-big">Let's plan your shoot</span><span class="go">→</span></a>` +
      cell(b6, "b6") + cell(b7, "b7");
    $("#bento").onclick = (e) => {
      const b = e.target.closest("button.bc");
      if (!b) return;
      const i = picks.findIndex((p) => String(p.id) === b.dataset.id);
      if (i >= 0) openLb(picks, i);
    };
  }

  /* =============== Collections (pinned horizontal scroll) =============== */
  const hs = $("#collections"), track = $("#rail");
  let hsTravel = 0, hsPinned = false;
  function buildCollections() {
    const cats = categoriesOf(photos);
    if (cats.length < 2) { hs.hidden = true; return; }
    track.innerHTML = cats.map((c, i) => {
      const inCat = photos.filter((p) => (p.category || "").toLowerCase() === c.toLowerCase());
      const cover = inCat.find((p) => p.featured && ratio(p) < 1.6) || inCat.find((p) => ratio(p) < 1.6) || inCat[0];
      return `<button class="col-card" data-c="${esc(c)}" aria-label="Show ${esc(c)} photos">
        <img src="${esc(src(cover, 1000))}"${fallbackAttr(cover)} alt="" loading="lazy">
        <span class="col-top"><span>${String(i + 1).padStart(2, "0")}</span><span>Explore →</span></span>
        <span class="col-meta"><span class="col-name">${esc(c)}</span><span class="col-count">${inCat.length} photo${inCat.length === 1 ? "" : "s"}</span></span>
      </button>`;
    }).join("") + `<div class="col-end"><p>Every photograph, <em>in one place.</em></p><a class="btn btn-light magnetic" href="#work">View all work <span class="arrow">→</span></a></div>`;
    track.onclick = (e) => {
      const card = e.target.closest(".col-card");
      if (!card) return;
      setFilter(card.dataset.c);
      if (lenis) lenis.scrollTo("#work", { offset: -70, duration: 1.4 }); else $("#work").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    };
    layoutHS();
  }
  function layoutHS() {
    hsPinned = window.innerWidth > 900 && !reduced && !hs.hidden;
    if (!hsPinned) { hs.style.height = ""; track.style.transform = ""; return; }
    hsTravel = Math.max(0, track.scrollWidth - window.innerWidth);
    hs.style.height = window.innerHeight + hsTravel + "px";
  }

  /* =============== Filters + photo wall =============== */
  function buildFilters() {
    const cats = categoriesOf(photos);
    const count = (c) => photos.filter((p) => (p.category || "").toLowerCase() === c.toLowerCase()).length;
    $("#filters").innerHTML = cats.length > 1
      ? [`<button class="chip" role="tab" data-c="all" aria-selected="${filter === "all"}">All<sup>${photos.length}</sup></button>`]
        .concat(cats.map((c) => `<button class="chip" role="tab" data-c="${esc(c)}" aria-selected="${filter === c}">${esc(c)}<sup>${count(c)}</sup></button>`)).join("") : "";
    $("#statPhotos").textContent = photos.length;
    $("#statCats").textContent = cats.length || "—";
  }
  function setFilter(c) {
    filter = c; shown = PAGE;
    document.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-selected", b.dataset.c === c));
    renderGrid();
  }
  $("#filters").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) setFilter(b.dataset.c); });

  const tileObs = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    const img = en.target.querySelector("img.main");
    if (img && img.dataset.src) {
      if (img.dataset.srcset) { img.sizes = img.dataset.sizes; img.srcset = img.dataset.srcset; }
      img.src = img.dataset.src; delete img.dataset.src;
    }
    tileObs.unobserve(en.target);
  }), { rootMargin: "800px 0px" });

  function renderGrid(append = false) {
    view = filter === "all" ? photos : photos.filter((p) => (p.category || "").toLowerCase() === filter.toLowerCase());
    const grid = $("#grid");
    $("#workCount").textContent = `${view.length} photograph${view.length === 1 ? "" : "s"}${filter !== "all" ? " in " + filter : ""}`;
    if (!view.length) {
      grid.innerHTML = `<div class="empty"><h3>New work coming soon</h3><p>Photographs will appear here as soon as they're uploaded.</p></div>`;
      $("#moreBtn").hidden = true; return;
    }
    const start = append ? grid.querySelectorAll(".tile").length : 0;
    const htmlStr = view.slice(start, shown).map((p, k) => {
      const i = start + k, ar = clamp(ratio(p), 0.55, 2.6).toFixed(4), ph = placeholder(p);
      return `<button class="tile" data-reveal style="--ar:${ar};--d:${(k % 3) * 90}ms" data-i="${i}" aria-label="Open ${esc(p.title || "photo")}">
        ${ph ? `<img class="ph" src="${esc(ph)}" alt="" aria-hidden="true">` : ""}
        <img class="main" alt="${esc(p.title || "")}" data-src="${esc(src(p, 900))}" data-srcset="${esc(srcset(p))}" data-sizes="(max-width: 700px) 70vw, (max-width: 1100px) 45vw, 38vw"${fallbackAttr(p)} decoding="async">
        <span class="cap"><span class="cap-title">${esc(p.title || "")}</span><span class="cap-cat">${esc(p.category || "")}</span></span>
      </button>`;
    }).join("");
    if (append) grid.insertAdjacentHTML("beforeend", htmlStr); else grid.innerHTML = htmlStr;
    [...grid.querySelectorAll(".tile")].slice(start).forEach((t) => {
      const img = t.querySelector("img.main");
      img.addEventListener("load", () => { img.classList.add("loaded"); const ph = t.querySelector(".ph"); if (ph) setTimeout(() => ph.remove(), 800); });
      tileObs.observe(t);
    });
    watchReveal();
    const left = view.length - shown;
    $("#moreBtn").hidden = left <= 0;
    $("#moreBtn").textContent = `Show more photos (${Math.max(left, 0)})`;
    requestAnimationFrame(() => lenis && lenis.resize && lenis.resize());
  }
  $("#moreBtn").addEventListener("click", () => { shown += PAGE; renderGrid(true); });
  $("#grid").addEventListener("click", (e) => { const t = e.target.closest(".tile:not(.sk)"); if (t && t.dataset.i != null) openLb(view, +t.dataset.i); });

  /* =============== Services (hover list + floating preview) =============== */
  function buildServices() {
    const used = new Set();
    $("#svcList").innerHTML = (CFG.services || []).map((s) => {
      const pool = photos.filter((p) => (p.category || "").toLowerCase() === (s.category || "").toLowerCase());
      const cover = pool.find((p) => !used.has(p.id)) || pool[0] || photos.find((p) => !used.has(p.id)) || photos[0];
      if (cover) used.add(cover.id);
      const img = cover ? src(cover, 700) : "";
      const fb = cover && cover.demo && cover.remote ? cover.src : "";
      return `<a class="svc-row" href="#contact" data-type="${esc(s.title)}" data-img="${esc(img)}" data-fb="${esc(fb)}" data-reveal>
        <span class="svc-thumb">${cover ? `<img src="${esc(img)}"${fallbackAttr(cover)} alt="" loading="lazy">` : ""}</span>
        <span class="svc-title">${esc(s.title)}</span>
        <span class="svc-desc">${esc(s.text)}${(s.includes || []).length ? `<small>${(s.includes || []).map(esc).join(" · ")}</small>` : ""}</span>
        <span class="svc-price${s.price ? "" : " ask"}">${esc(s.price || "Enquire for pricing")}</span>
        <span class="svc-arrow" aria-hidden="true">→</span>
      </a>`;
    }).join("");
    $("#services").hidden = !(CFG.services || []).length;
    $("#svcList").addEventListener("click", (e) => {
      const a = e.target.closest(".svc-row");
      if (!a) return;
      const sel = $("#shootType");
      const first = a.dataset.type.toLowerCase().split(/[\s&/]+/)[0];
      const opt = [...sel.options].find((o) => o.text.toLowerCase().split(/[\s/]+/)[0] === first);
      if (opt) sel.value = opt.value;
    });
  }

  /* =============== About photo & testimonials =============== */
  function buildAbout() {
    const fig = $("#aboutPhoto");
    if (CFG.about.portrait) { fig.innerHTML = `<img src="${esc(CFG.about.portrait)}" alt="Portrait of the photographer" loading="lazy">`; return; }
    const p = photos.find((x) => x.featured && !/portrait|wedding/i.test(x.category || "") && x !== heroList[0]) || photos[0];
    fig.innerHTML = p ? `<img src="${esc(src(p, 1200))}"${fallbackAttr(p)} alt="${esc(p.title || "")}" loading="lazy">` : "";
  }
  function buildQuotes() {
    const list = CFG.testimonials || [];
    if (!list.length) return;
    $("#quotes").hidden = false;
    $("#quoteTrack").innerHTML = list.map((t, i) => `<figure class="quote${i === 0 ? " on" : ""}"><blockquote>“${esc(t.quote)}”</blockquote><figcaption><b>${esc(t.name)}</b>${t.detail ? " · " + esc(t.detail) : ""}</figcaption></figure>`).join("");
    if (list.length < 2) return;
    $("#quoteDots").innerHTML = list.map((_, i) => `<button aria-label="Show review ${i + 1}" aria-selected="${i === 0}" data-i="${i}"></button>`).join("");
    let qi = 0, qt;
    const go = (i) => { qi = (i + list.length) % list.length; document.querySelectorAll(".quote").forEach((q, k) => q.classList.toggle("on", k === qi)); document.querySelectorAll("#quoteDots button").forEach((b, k) => b.setAttribute("aria-selected", k === qi)); };
    const auto = () => { clearInterval(qt); if (!reduced) qt = setInterval(() => go(qi + 1), 7000); };
    $("#quoteDots").onclick = (e) => { const b = e.target.closest("button"); if (b) { go(+b.dataset.i); auto(); } };
    auto();
  }

  /* =============== Contact form =============== */
  $("#form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, msg = $("#formMsg"), btn = $("#sendBtn");
    const data = Object.fromEntries(new FormData(f).entries());
    let bad = false;
    ["name", "email", "message"].forEach((n) => {
      const ok = n === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data[n] || "") : (data[n] || "").trim().length > 1;
      f.elements[n].closest(".fld").classList.toggle("bad", !ok);
      if (!ok) bad = true;
    });
    if (bad) { msg.className = "form-msg err"; msg.textContent = "Please fill in your name, a valid email and a short message."; return; }
    if (data.botcheck) return;
    const subject = `New enquiry: ${data.type || "Photography"} from ${data.name}`;
    const body = `Name: ${data.name}\nEmail: ${data.email}\nInterested in: ${data.type || "-"}\nDate: ${data.date || "-"}\n\n${data.message}`;
    if (!C.formAccessKey) {
      window.location.href = `mailto:${C.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      msg.className = "form-msg"; msg.innerHTML = `Your email app should open with the message ready. If it doesn't, write to <a href="mailto:${esc(C.email)}">${esc(C.email)}</a>.`;
      return;
    }
    btn.disabled = true; btn.firstChild.textContent = "Sending… ";
    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ access_key: C.formAccessKey, subject, from_name: data.name, replyto: data.email, name: data.name, email: data.email, interested_in: data.type, date: data.date, message: data.message }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || out.success === false) throw new Error(out.message || "Send failed");
      f.reset();
      msg.className = "form-msg ok"; msg.textContent = "Thank you! Your message is on its way. I'll be in touch within two working days.";
    } catch (err) {
      msg.className = "form-msg err"; msg.innerHTML = `Sorry, that didn't send. Please email <a href="mailto:${esc(C.email)}">${esc(C.email)}</a> directly.`;
    } finally { btn.disabled = false; btn.firstChild.textContent = "Send enquiry "; }
  });
  $("#form").addEventListener("input", (e) => e.target.closest(".fld")?.classList.remove("bad"));

  /* =============== Pointer effects: cursor, preview, magnetic buttons =============== */
  const cursor = $("#cursor"), preview = $("#preview"), previewImg = preview.querySelector("img");
  const ptr = { x: -400, y: -400 }, cur = { x: -400, y: -400 }, pre = { x: -400, y: -400, s: 0, ts: 0 };
  let cursorOn = false;
  if (finePointer && !reduced) {
    document.addEventListener("mousemove", (e) => {
      ptr.x = e.clientX; ptr.y = e.clientY;
      const over = e.target.closest(".tile:not(.sk), .col-card, button.bc");
      if (over) cursor.querySelector("span").textContent = over.classList.contains("col-card") ? "Explore" : "View";
      if (!!over !== cursorOn) { cursorOn = !!over; if (cursorOn) { cur.x = ptr.x; cur.y = ptr.y; } cursor.classList.toggle("on", cursorOn); }
      const row = e.target.closest(".svc-row");
      if (row && row.dataset.img) {
        if (previewImg.dataset.for !== row.dataset.type) {
          previewImg.dataset.for = row.dataset.type;
          if (row.dataset.fb) previewImg.dataset.fallback = row.dataset.fb; else delete previewImg.dataset.fallback;
          previewImg.src = row.dataset.img;
        }
        if (!pre.ts) { pre.x = ptr.x; pre.y = ptr.y; }
        pre.ts = 1;
      } else pre.ts = 0;
    }, { passive: true });
    document.addEventListener("mouseleave", () => { cursorOn = false; cursor.classList.remove("on"); pre.ts = 0; });
    document.addEventListener("mousemove", (e) => {
      const m = e.target.closest(".magnetic");
      document.querySelectorAll(".magnetic.pull").forEach((el) => { if (el !== m) { el.classList.remove("pull"); el.style.transform = ""; } });
      if (!m) return;
      const r = m.getBoundingClientRect();
      m.classList.add("pull");
      m.style.transform = `translate(${(e.clientX - (r.left + r.width / 2)) * 0.22}px, ${(e.clientY - (r.top + r.height / 2)) * 0.3}px)`;
    }, { passive: true });
  } else { cursor.remove(); preview.remove(); }

  /* =============== Scroll-driven effects (one animation loop) =============== */
  const heroMedia = $("#heroMedia"), heroInner = $("#heroInner"), heroEl = $(".hero");
  const marquee = $("#marquee"), ring = $("#ring"), toTop = $("#toTop"), hsBar = $("#hsBar");
  let mqX = 0, mqDir = 1, prevY = window.scrollY, litCount = -1;
  function tick() {
    const y = window.scrollY, vh = window.innerHeight;
    const vel = lenis ? lenis.velocity : y - prevY;
    if (Math.abs(y - prevY) > 0.5) mqDir = y > prevY ? 1 : -1;
    prevY = y;
    navState(y);

    // hero parallax
    if (!reduced && y < vh * 1.2) {
      heroMedia.style.transform = `translate3d(0, ${y * 0.38}px, 0) scale(${1 + (y / vh) * 0.08})`;
      heroInner.style.opacity = clamp(1 - y / (vh * 0.55), 0, 1);
      heroInner.style.transform = `translate3d(0, ${y * 0.18}px, 0)`;
    }

    // marquee: drifts constantly, speeds up and follows scroll direction
    if (!reduced) {
      const half = marquee.scrollWidth / 2 || 1;
      mqX -= (0.6 + Math.min(Math.abs(vel) * 0.35, 18)) * mqDir;
      if (-mqX >= half) mqX += half;
      if (mqX > 0) mqX -= half;
      marquee.style.transform = `translate3d(${mqX}px,0,0) skewX(${clamp(-vel * 0.25, -7, 7)}deg)`;
    }

    // statement words light up as it scrolls through the screen
    if (!reduced && statementWords.length) {
      const r = $("#statement").getBoundingClientRect();
      const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0, 1);
      const n = Math.round(p * statementWords.length);
      if (n !== litCount) { statementWords.forEach((w, i) => w.classList.toggle("lit", i < n)); litCount = n; }
    }

    // pinned horizontal collections
    if (hsPinned) {
      const r = hs.getBoundingClientRect();
      const p = clamp(-r.top / (hsTravel || 1), 0, 1);
      track.style.transform = `translate3d(${-p * hsTravel}px,0,0)`;
      hsBar.style.transform = `scaleX(${p})`;
      if (r.top < vh && r.bottom > 0) track.querySelectorAll(".col-card").forEach((c) => {
        const cr = c.getBoundingClientRect();
        c.style.setProperty("--px", `${clamp(((cr.left + cr.width / 2 - window.innerWidth / 2) / window.innerWidth) * -5, -4, 4)}%`);
      });
    }

    // back-to-top ring
    const max = document.documentElement.scrollHeight - vh;
    ring.style.strokeDashoffset = 150.8 * (1 - clamp(y / (max || 1), 0, 1));
    toTop.classList.toggle("show", y > vh * 0.9);

    // pointer followers (re-check what's under the mouse while scrolling)
    if (finePointer && !reduced) {
      if (Math.abs(vel) > 0.1 && ptr.x > 0) {
        const el = document.elementFromPoint(ptr.x, ptr.y);
        if (!el || !el.closest(".svc-row")) pre.ts = 0;
        const over = el && el.closest(".tile:not(.sk), .col-card, button.bc");
        if (!!over !== cursorOn) { cursorOn = !!over; cursor.classList.toggle("on", cursorOn); }
      }
      cur.x += (ptr.x - cur.x) * 0.2; cur.y += (ptr.y - cur.y) * 0.2;
      cursor.style.setProperty("--x", cur.x + "px"); cursor.style.setProperty("--y", cur.y + "px");
      const dx = ptr.x - pre.x;
      pre.x += dx * 0.13; pre.y += (ptr.y - pre.y) * 0.13; pre.s += (pre.ts - pre.s) * 0.15;
      preview.style.setProperty("--x", pre.x + "px"); preview.style.setProperty("--y", pre.y + "px");
      preview.style.setProperty("--r", clamp(dx * 0.06, -10, 10) + "deg"); preview.style.setProperty("--s", pre.s.toFixed(3));
    }
  }
  function loop(t) { if (lenis) lenis.raf(t); tick(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  let rz;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { layoutHS(); lenis && lenis.resize && lenis.resize(); }, 150); });

  /* =============== Intro loader =============== */
  function runLoader(firstImg) {
    if (!html.classList.contains("loading")) return Promise.resolve();
    const loader = $("#loader"), countEl = $("#loaderCount"), bar = $("#loaderBar");
    loader.classList.add("show");
    stopScroll();
    let ready = false;
    const markReady = () => (ready = true);
    if (firstImg && !firstImg.complete) { firstImg.addEventListener("load", markReady, { once: true }); firstImg.addEventListener("error", markReady, { once: true }); } else ready = true;
    setTimeout(markReady, 3200);
    const t0 = performance.now(), MIN = 1500;
    return new Promise((resolve) => {
      const step = (t) => {
        const p = clamp((t - t0) / MIN, 0, 1);
        const shown = ready ? p : Math.min(p, 0.9);
        const eased = 1 - Math.pow(1 - shown, 3);
        countEl.textContent = Math.round(eased * 100);
        bar.style.transform = `scaleX(${eased})`;
        if (shown >= 1) {
          loader.classList.add("done");
          html.classList.remove("loading");
          startScroll();
          setTimeout(() => loader.classList.remove("show"), 1200);
          resolve();
        } else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* =============== Start =============== */
  (async function init() {
    try { photos = await loadPublicPhotos(); }
    catch (err) { console.error(err); photos = []; toast("Couldn't load photos. Please refresh the page.", "err"); }
    $("#demoNote").hidden = configured;
    buildHero();
    await runLoader(document.querySelector(".hero-slide img"));
    showHero(0); restartHero();
    buildBento();
    buildCollections();
    buildFilters();
    renderGrid();
    buildServices();
    buildAbout();
    buildQuotes();
    watchReveal();
    setTimeout(() => { layoutHS(); lenis && lenis.resize && lenis.resize(); }, 600);
    window.addEventListener("load", () => { layoutHS(); lenis && lenis.resize && lenis.resize(); });
  })();
})();
