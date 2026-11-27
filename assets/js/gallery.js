/* Public gallery: hero slideshow, justified photo wall, filters, lightbox. */
(function () {
  const { CFG, configured, esc, src, srcset, placeholder, ratio, exifLine, loadPublicPhotos, categoriesOf, toast } = window.Lens;
  const $ = (s) => document.querySelector(s);

  let photos = [];
  let view = [];
  let filter = "all";
  let lbIndex = 0;

  /* ---------- Text from settings ---------- */
  function get(path) { return path.split(".").reduce((o, k) => (o ? o[k] : ""), CFG); }
  document.querySelectorAll("[data-cfg]").forEach((el) => (el.textContent = get(el.dataset.cfg) || ""));
  document.title = `${CFG.brand.name} — ${CFG.brand.tagline}`;
  // Hero title: last line in italic accent
  const lines = String(CFG.brand.heroTitle || CFG.brand.name).split("\n");
  $("#heroTitle").innerHTML = lines.map((l, i) => (i === lines.length - 1 && lines.length > 1 ? `<em>${esc(l)}</em>` : esc(l))).join("<br>");
  $("#aboutText").innerHTML = (CFG.about.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join("");
  $("#services").innerHTML = (CFG.about.services || []).map((s) => `<li>${esc(s)}</li>`).join("");
  $("#year").textContent = new Date().getFullYear();

  const mail = CFG.contact.email || "";
  $("#contactMail").textContent = mail;
  $("#contactMail").href = "mailto:" + mail;
  $("#copyMail").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(mail); toast("Email address copied"); }
    catch { toast(mail); }
  });
  if (CFG.contact.phone) {
    const a = $("#phoneLink");
    a.hidden = false; a.textContent = CFG.contact.phone; a.href = "tel:" + CFG.contact.phone.replace(/\s/g, "");
  }
  if (CFG.contact.instagram) {
    const a = $("#igLink");
    a.hidden = false; a.textContent = "@" + CFG.contact.instagram.replace(/^@/, "");
    a.href = "https://instagram.com/" + encodeURIComponent(CFG.contact.instagram.replace(/^@/, ""));
  }

  /* ---------- Header ---------- */
  const nav = $("#nav"), menuBtn = $("#menuBtn"), links = $("#navLinks");
  const onScroll = () => nav.classList.toggle("solid", window.scrollY > window.innerHeight * 0.6);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  menuBtn.addEventListener("click", () => {
    const open = menuBtn.getAttribute("aria-expanded") !== "true";
    menuBtn.setAttribute("aria-expanded", open);
    links.classList.toggle("open", open);
    document.body.style.overflow = open ? "hidden" : "";
  });
  links.addEventListener("click", (e) => {
    if (e.target.tagName === "A" && links.classList.contains("open")) menuBtn.click();
  });
  // highlight current section
  const sections = ["work", "about", "contact"].map((id) => document.getElementById(id));
  const navObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) links.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach((s) => navObs.observe(s));

  /* ---------- Hero slideshow ---------- */
  let heroTimer = null, heroIdx = 0, heroList = [];
  function buildHero() {
    heroList = photos.filter((p) => p.featured);
    if (!heroList.length) heroList = photos.slice(0, 4);
    heroList = heroList.slice(0, 6);
    const box = $("#heroSlides");
    box.innerHTML = heroList.map((p, i) => `
      <div class="hero-slide${i === 0 ? " on" : ""}">
        <img src="${esc(src(p, 1600))}" ${p.demo ? "" : `srcset="${esc(srcset(p))}" sizes="100vw"`} alt="${esc(p.title || "")}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} />
      </div>`).join("");
    $("#heroDots").innerHTML = heroList.length > 1
      ? heroList.map((p, i) => `<button role="tab" aria-selected="${i === 0}" aria-label="Show ${esc(p.title || "photo " + (i + 1))}" data-i="${i}"></button>`).join("")
      : "";
    $("#heroDots").onclick = (e) => { const b = e.target.closest("button"); if (b) { showHero(+b.dataset.i); restartHero(); } };
    showHero(0);
    restartHero();
  }
  function showHero(i) {
    if (!heroList.length) return;
    heroIdx = (i + heroList.length) % heroList.length;
    document.querySelectorAll(".hero-slide").forEach((s, k) => s.classList.toggle("on", k === heroIdx));
    document.querySelectorAll("#heroDots button").forEach((b, k) => b.setAttribute("aria-selected", k === heroIdx));
    const p = heroList[heroIdx];
    $("#heroCaption").innerHTML = p ? `<b>${esc(p.title || "Untitled")}</b>${p.category ? " · " + esc(p.category) : ""}` : "";
  }
  function restartHero() {
    clearInterval(heroTimer);
    if (heroList.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      heroTimer = setInterval(() => showHero(heroIdx + 1), 6500);
  }
  document.addEventListener("visibilitychange", () => (document.hidden ? clearInterval(heroTimer) : restartHero()));

  /* ---------- Filters ---------- */
  function buildFilters() {
    const cats = categoriesOf(photos);
    const count = (c) => photos.filter((p) => (p.category || "").toLowerCase() === c.toLowerCase()).length;
    const chips = [`<button class="chip" role="tab" data-c="all" aria-selected="${filter === "all"}">All<sup>${photos.length}</sup></button>`]
      .concat(cats.map((c) => `<button class="chip" role="tab" data-c="${esc(c)}" aria-selected="${filter === c}">${esc(c)}<sup>${count(c)}</sup></button>`));
    $("#filters").innerHTML = cats.length > 1 ? chips.join("") : "";
    $("#statPhotos").textContent = photos.length;
    $("#statCats").textContent = cats.length || "—";
  }
  $("#filters").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    filter = b.dataset.c;
    document.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-selected", c === b));
    renderGrid();
  });

  /* ---------- Photo wall ---------- */
  const tileObs = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const img = en.target.querySelector("img.main");
      if (img && img.dataset.src) {
        if (img.dataset.srcset) { img.sizes = img.dataset.sizes; img.srcset = img.dataset.srcset; }
        img.src = img.dataset.src;
        delete img.dataset.src;
      }
      tileObs.unobserve(en.target);
    });
  }, { rootMargin: "600px 0px" });

  function renderGrid() {
    view = filter === "all" ? photos : photos.filter((p) => (p.category || "").toLowerCase() === filter.toLowerCase());
    const grid = $("#grid");
    $("#workCount").textContent = `${view.length} photograph${view.length === 1 ? "" : "s"}${filter !== "all" ? " in " + filter : ""}`;
    if (!view.length) {
      grid.innerHTML = `<div class="empty"><h3>New work coming soon</h3><p>Photographs will appear here as soon as they're uploaded.</p></div>`;
      return;
    }
    grid.innerHTML = view.map((p, i) => {
      const ar = Math.min(Math.max(ratio(p), 0.5), 2.6).toFixed(4);
      const ph = placeholder(p);
      return `<button class="tile in" style="--ar:${ar};animation-delay:${Math.min(i, 12) * 40}ms" data-i="${i}" aria-label="Open ${esc(p.title || "photo")}">
        ${ph ? `<img class="ph" src="${esc(ph)}" alt="" aria-hidden="true">` : ""}
        <img class="main" alt="${esc(p.title || "")}" data-src="${esc(src(p, 800))}" ${p.demo ? "" : `data-srcset="${esc(srcset(p))}" data-sizes="(max-width: 520px) 60vw, (max-width: 1100px) 45vw, 36vw"`} decoding="async">
        <span class="cap"><span class="cap-title">${esc(p.title || "")}</span><span class="cap-cat">${esc(p.category || "")}</span></span>
      </button>`;
    }).join("");
    grid.querySelectorAll(".tile").forEach((t) => {
      const img = t.querySelector("img.main");
      img.addEventListener("load", () => { img.classList.add("loaded"); const ph = t.querySelector(".ph"); if (ph) setTimeout(() => ph.remove(), 700); }, { once: true });
      tileObs.observe(t);
    });
  }
  $("#grid").addEventListener("click", (e) => {
    const t = e.target.closest(".tile:not(.sk)");
    if (t && t.dataset.i != null) openLb(+t.dataset.i);
  });

  /* ---------- About photo ---------- */
  function buildAbout() {
    const fig = $("#aboutPhoto");
    if (CFG.about.portrait) {
      fig.innerHTML = `<img src="${esc(CFG.about.portrait)}" alt="Portrait of the photographer" loading="lazy">`;
      return;
    }
    const p = photos.find((x) => ratio(x) < 1) || photos[1] || photos[0];
    fig.innerHTML = p ? `<img src="${esc(src(p, 1200))}" alt="${esc(p.title || "")}" loading="lazy">` : "";
  }

  /* ---------- Lightbox ---------- */
  const lb = $("#lb"), lbImg = $("#lbImg"), spin = $("#lbSpin");
  let lastFocus = null;
  function openLb(i) {
    lastFocus = document.activeElement;
    lb.hidden = false;
    requestAnimationFrame(() => lb.classList.add("open"));
    document.body.style.overflow = "hidden";
    showLb(i);
    $("#lbClose").focus();
  }
  function closeLb() {
    lb.classList.remove("open");
    document.body.style.overflow = "";
    setTimeout(() => (lb.hidden = true), 250);
    if (lastFocus) lastFocus.focus();
  }
  function lbUrl(p) {
    const w = Math.min(2600, Math.round(window.innerWidth * (window.devicePixelRatio || 1)));
    const pick = [1200, 1600, 2048, 2600].find((x) => x >= w) || 2600;
    return src(p, pick);
  }
  function showLb(i) {
    if (!view.length) return;
    lbIndex = (i + view.length) % view.length;
    const p = view[lbIndex];
    lbImg.classList.add("fade");
    spin.classList.add("on");
    const pre = new Image();
    pre.onload = pre.onerror = () => {
      if (view[lbIndex] !== p) return;
      lbImg.src = pre.src;
      lbImg.alt = p.title || "";
      spin.classList.remove("on");
      requestAnimationFrame(() => lbImg.classList.remove("fade"));
    };
    pre.src = lbUrl(p);
    $("#lbCount").textContent = `${lbIndex + 1} / ${view.length}`;
    $("#lbTitle").textContent = p.title || "Untitled";
    $("#lbDesc").innerHTML = [p.category ? `<span class="cat">${esc(p.category)}</span>` : "", esc(p.description || "")].filter(Boolean).join(" — ");
    $("#lbExif").innerHTML = exifLine(p.exif).map((x) => `<li>${esc(x)}</li>`).join("");
    // preload neighbours
    [1, -1].forEach((d) => { const n = view[(lbIndex + d + view.length) % view.length]; if (n) new Image().src = lbUrl(n); });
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
    if (e.key === "Tab") { // keep focus inside the viewer
      const f = [...lb.querySelectorAll("button")].filter((b) => b.offsetParent);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // swipe
  let sx = null, sy = null;
  $("#lbStage").addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  $("#lbStage").addEventListener("touchend", (e) => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showLb(lbIndex + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) closeLb();
    sx = sy = null;
  });

  /* ---------- Start ---------- */
  (async function init() {
    try {
      photos = await loadPublicPhotos();
    } catch (err) {
      console.error(err);
      photos = [];
      toast("Couldn't load photos. Please refresh the page.", "err");
    }
    $("#demoNote").hidden = configured;
    buildHero();
    buildFilters();
    renderGrid();
    buildAbout();
  })();
})();
