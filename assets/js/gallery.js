/* Public website: hero, collections, photo wall, services, about, FAQ, contact, lightbox. */
(function () {
  const L = window.Lens;
  const { CFG, configured, esc, rich, fallbackAttr, src, srcset, placeholder, ratio, exifLine, loadPublicPhotos, categoriesOf, toast } = L;
  const $ = (s) => document.querySelector(s);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");

  const PAGE = 18;
  let photos = [], view = [], filter = "all", shown = PAGE, lbIndex = 0;

  /* =============== Static text from settings =============== */
  const get = (path) => path.split(".").reduce((o, k) => (o ? o[k] : ""), CFG);
  document.querySelectorAll("[data-cfg]").forEach((el) => (el.textContent = get(el.dataset.cfg) || ""));
  document.title = `${CFG.brand.name} | ${CFG.brand.tagline}`;
  $("#heroAvail").textContent = [CFG.brand.availability, CFG.brand.location].filter(Boolean).join(" · ");
  $("#heroTitle").innerHTML = String(CFG.brand.heroTitle || CFG.brand.name).split("\n")
    .map((l) => `<span class="ln"><span>${rich(l)}</span></span>`).join("");

  const marqueeWords = [...new Set([...(CFG.services || []).map((s) => s.title), ...CFG.categories])].slice(0, 8);
  const mq = marqueeWords.map((w) => `<span>${esc(w)}<i></i></span>`).join("");
  $("#marquee").innerHTML = mq + mq;

  $("#statement").innerHTML = rich(CFG.intro?.statement || "");
  $("#stats").innerHTML = (CFG.intro?.stats || []).map((s) => `<div data-reveal><dd>${esc(s.value)}</dd><dt>${esc(s.label)}</dt></div>`).join("");
  $("#stats").hidden = !(CFG.intro?.stats || []).length;

  $("#steps").innerHTML = (CFG.process || []).map((s, i) => `<li data-reveal style="transition-delay:${i * 90}ms"><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join("");

  $("#aboutH").innerHTML = rich(CFG.about.heading);
  $("#aboutText").innerHTML = (CFG.about.paragraphs || []).map((p) => `<p>${rich(p)}</p>`).join("");
  $("#signature").textContent = CFG.about.signature || "";

  $("#faqList").innerHTML = (CFG.faq || []).map((f, i) => `
    <details class="qa" data-reveal ${i === 0 ? "open" : ""}><summary>${esc(f.q)}<i aria-hidden="true"></i></summary><div class="ans"><p>${esc(f.a)}</p></div></details>`).join("");
  $("#faq").hidden = !(CFG.faq || []).length;

  /* Contact details */
  const C = CFG.contact;
  $("#contactH").innerHTML = rich(C.heading);
  const ig = (C.instagram || "").replace(/^@/, "");
  const lines = [
    C.email && ["Email", `<a href="mailto:${esc(C.email)}">${esc(C.email)}</a>`],
    C.phone && ["Phone", `<a href="tel:${esc(C.phone.replace(/\s/g, ""))}">${esc(C.phone)}</a>`],
    ig && ["Instagram", `<a href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">@${esc(ig)}</a>`],
    C.facebook && ["Facebook", `<a href="${esc(C.facebook)}" target="_blank" rel="noopener">Facebook page</a>`],
    CFG.brand.location && ["Studio", esc(CFG.brand.location)],
  ].filter(Boolean);
  $("#contactLines").innerHTML = lines.map(([k, v]) => `<li><span>${k}</span>${v}</li>`).join("");
  $("#footSocial").innerHTML = [ig && `<a href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">Instagram</a>`, C.facebook && `<a href="${esc(C.facebook)}" target="_blank" rel="noopener">Facebook</a>`].filter(Boolean).join("");
  $("#shootType").innerHTML = (C.shootTypes || []).map((t) => `<option>${esc(t)}</option>`).join("");
  $("#year").textContent = new Date().getFullYear();

  /* =============== Header =============== */
  const nav = $("#nav"), menuBtn = $("#menuBtn"), links = $("#navLinks");
  let lastY = 0;
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle("solid", y > 40);
    nav.classList.toggle("hide", y > window.innerHeight && y > lastY + 4 && !document.body.classList.contains("menu-open"));
    if (y < lastY - 4 || y < window.innerHeight) nav.classList.remove("hide");
    lastY = y;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const setMenu = (open) => {
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    links.classList.toggle("open", open);
    document.body.classList.toggle("menu-open", open);
    document.body.style.overflow = open ? "hidden" : "";
  };
  menuBtn.addEventListener("click", () => setMenu(menuBtn.getAttribute("aria-expanded") !== "true"));
  links.addEventListener("click", (e) => { if (e.target.tagName === "A") setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && links.classList.contains("open")) setMenu(false); });
  const navObs = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) links.querySelectorAll("a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["work", "services", "about", "faq", "contact"].forEach((id) => { const el = document.getElementById(id); if (el) navObs.observe(el); });

  /* =============== Scroll reveal =============== */
  const revealObs = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("in"); revealObs.unobserve(en.target); }
  }), { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
  const watchReveal = () => document.querySelectorAll("[data-reveal]:not(.in)").forEach((el) => revealObs.observe(el));
  watchReveal();

  /* =============== Hero slideshow =============== */
  const DUR = 6500;
  let heroTimer = null, heroIdx = 0, heroList = [];
  function buildHero() {
    heroList = photos.filter((p) => p.featured && ratio(p) >= 1.2);
    if (heroList.length < 2) heroList = photos.filter((p) => ratio(p) >= 1.2).slice(0, 5);
    if (!heroList.length) heroList = photos.slice(0, 5);
    heroList = heroList.slice(0, 6);
    $("#heroSlides").innerHTML = heroList.map((p, i) => `
      <div class="hero-slide${i === 0 ? " on" : ""}"><img src="${esc(src(p, 1920))}" srcset="${esc(srcset(p))}" sizes="100vw"${fallbackAttr(p)} alt="${esc(p.title || "")}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}></div>`).join("");
    $("#heroDots").innerHTML = heroList.length > 1
      ? heroList.map((p, i) => `<button role="tab" aria-selected="${i === 0}" aria-label="Show ${esc(p.title || "photo " + (i + 1))}" data-i="${i}" style="--dur:${DUR}ms"><i></i></button>`).join("") : "";
    $("#heroDots").onclick = (e) => { const b = e.target.closest("button"); if (b) { showHero(+b.dataset.i); restartHero(); } };
    showHero(0); restartHero();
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
  function restartHero() {
    clearInterval(heroTimer);
    if (heroList.length > 1 && !reduced) heroTimer = setInterval(() => showHero(heroIdx + 1), DUR);
  }
  document.addEventListener("visibilitychange", () => (document.hidden ? clearInterval(heroTimer) : (showHero(heroIdx), restartHero())));

  /* =============== Collections rail =============== */
  function buildCollections() {
    const cats = categoriesOf(photos);
    if (cats.length < 2) { $("#collections").hidden = true; return; }
    $("#rail").innerHTML = cats.map((c) => {
      const inCat = photos.filter((p) => (p.category || "").toLowerCase() === c.toLowerCase());
      const cover = inCat.find((p) => p.featured) || inCat[0];
      return `<button class="col-card" data-c="${esc(c)}" data-reveal aria-label="Show ${esc(c)} photos">
        <img src="${esc(src(cover, 800))}"${fallbackAttr(cover)} alt="" loading="lazy">
        <span class="col-meta"><span class="col-name">${esc(c)}</span><span class="col-count">${inCat.length} photo${inCat.length === 1 ? "" : "s"}</span></span>
      </button>`;
    }).join("");
    $("#rail").onclick = (e) => {
      const card = e.target.closest(".col-card");
      if (!card) return;
      setFilter(card.dataset.c);
      $("#work").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    };
    const step = () => Math.min(720, $("#rail").clientWidth * 0.8);
    $("#colPrev").onclick = () => $("#rail").scrollBy({ left: -step(), behavior: "smooth" });
    $("#colNext").onclick = () => $("#rail").scrollBy({ left: step(), behavior: "smooth" });
  }

  /* =============== Filters + photo wall =============== */
  function buildFilters() {
    const cats = categoriesOf(photos);
    const count = (c) => photos.filter((p) => (p.category || "").toLowerCase() === c.toLowerCase()).length;
    $("#filters").innerHTML = cats.length > 1
      ? [`<button class="chip" role="tab" data-c="all" aria-selected="${filter === "all"}">All<sup>${photos.length}</sup></button>`]
        .concat(cats.map((c) => `<button class="chip" role="tab" data-c="${esc(c)}" aria-selected="${filter === c}">${esc(c)}<sup>${count(c)}</sup></button>`)).join("")
      : "";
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
      img.src = img.dataset.src;
      delete img.dataset.src;
    }
    tileObs.unobserve(en.target);
  }), { rootMargin: "700px 0px" });

  function tileHTML(p, i, delay) {
    const ar = Math.min(Math.max(ratio(p), 0.55), 2.6).toFixed(4);
    const ph = placeholder(p);
    return `<button class="tile in" style="--ar:${ar};animation-delay:${delay}ms" data-i="${i}" aria-label="Open ${esc(p.title || "photo")}">
      ${ph ? `<img class="ph" src="${esc(ph)}" alt="" aria-hidden="true">` : ""}
      <img class="main" alt="${esc(p.title || "")}" data-src="${esc(src(p, 900))}" data-srcset="${esc(srcset(p))}" data-sizes="(max-width: 700px) 70vw, (max-width: 1100px) 45vw, 38vw"${fallbackAttr(p)} decoding="async">
      <span class="cap"><span class="cap-title">${esc(p.title || "")}</span><span class="cap-cat">${esc(p.category || "")}</span></span>
    </button>`;
  }
  function bindTiles(from) {
    [...$("#grid").querySelectorAll(".tile")].slice(from).forEach((t) => {
      const img = t.querySelector("img.main");
      const done = () => { img.classList.add("loaded"); const ph = t.querySelector(".ph"); if (ph) setTimeout(() => ph.remove(), 800); };
      img.addEventListener("load", done);
      tileObs.observe(t);
    });
  }
  function renderGrid(append = false) {
    view = filter === "all" ? photos : photos.filter((p) => (p.category || "").toLowerCase() === filter.toLowerCase());
    const grid = $("#grid");
    $("#workCount").textContent = `${view.length} photograph${view.length === 1 ? "" : "s"}${filter !== "all" ? " in " + filter : ""}`;
    if (!view.length) {
      grid.innerHTML = `<div class="empty"><h3>New work coming soon</h3><p>Photographs will appear here as soon as they're uploaded.</p></div>`;
      $("#moreBtn").hidden = true;
      return;
    }
    const start = append ? grid.querySelectorAll(".tile").length : 0;
    const html = view.slice(start, shown).map((p, k) => tileHTML(p, start + k, Math.min(k, 10) * 45)).join("");
    if (append) grid.insertAdjacentHTML("beforeend", html); else grid.innerHTML = html;
    bindTiles(start);
    const left = view.length - shown;
    $("#moreBtn").hidden = left <= 0;
    $("#moreBtn").textContent = `Show more photos (${Math.max(left, 0)})`;
  }
  $("#moreBtn").addEventListener("click", () => { shown += PAGE; renderGrid(true); });
  $("#grid").addEventListener("click", (e) => { const t = e.target.closest(".tile:not(.sk)"); if (t && t.dataset.i != null) openLb(+t.dataset.i); });

  /* Custom "View" cursor (mouse only) */
  const cursor = $("#cursor");
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !reduced) {
    let tx = 0, ty = 0, cx = 0, cy = 0, active = false, raf = 0;
    const loop = () => {
      cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
      cursor.style.setProperty("--x", cx + "px"); cursor.style.setProperty("--y", cy + "px");
      raf = active || Math.abs(tx - cx) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    document.addEventListener("mousemove", (e) => {
      tx = e.clientX; ty = e.clientY;
      const over = e.target.closest(".tile:not(.sk), .col-card");
      if (over) cursor.querySelector("span").textContent = over.classList.contains("col-card") ? "Open" : "View";
      if (!!over !== active) { active = !!over; if (active) { cx = tx; cy = ty; } cursor.classList.toggle("on", active); }
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener("mouseleave", () => { active = false; cursor.classList.remove("on"); });
  } else cursor.remove();

  /* =============== Services =============== */
  function buildServices() {
    const used = new Set();
    $("#svcList").innerHTML = (CFG.services || []).map((s, i) => {
      const pool = photos.filter((p) => (p.category || "").toLowerCase() === (s.category || "").toLowerCase() && ratio(p) >= 1);
      const any = photos.filter((p) => ratio(p) >= 1);
      const cover = pool.find((p) => !used.has(p.id)) || pool[0] || any.find((p) => !used.has(p.id)) || photos[i % Math.max(photos.length, 1)];
      if (cover) used.add(cover.id);
      return `<article class="svc" data-reveal style="transition-delay:${(i % 4) * 80}ms">
        <div class="svc-img">${cover ? `<img src="${esc(src(cover, 800))}"${fallbackAttr(cover)} alt="" loading="lazy">` : ""}</div>
        <div class="svc-body">
          <h3>${esc(s.title)}</h3>
          <p>${esc(s.text)}</p>
          <ul>${(s.includes || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <div class="svc-foot">
            <span class="price${s.price ? "" : " ask"}">${esc(s.price || "Enquire for pricing")}</span>
            <a href="#contact" data-type="${esc(s.title)}">Enquire →</a>
          </div>
        </div>
      </article>`;
    }).join("");
    $("#services").hidden = !(CFG.services || []).length;
    // pre-select the matching option in the contact form
    $("#svcList").addEventListener("click", (e) => {
      const a = e.target.closest("a[data-type]");
      if (!a) return;
      const sel = $("#shootType");
      const opt = [...sel.options].find((o) => o.text.toLowerCase().split(/[\s/]+/)[0] === a.dataset.type.toLowerCase().split(/[\s&/]+/)[0]);
      if (opt) sel.value = opt.value;
    });
  }

  /* =============== About photo =============== */
  function buildAbout() {
    const fig = $("#aboutPhoto");
    if (CFG.about.portrait) { fig.innerHTML = `<img src="${esc(CFG.about.portrait)}" alt="Portrait of the photographer" loading="lazy">`; return; }
    const p = photos.find((x) => x.featured && !/portrait|wedding/i.test(x.category || "")) || photos[0];
    fig.innerHTML = p ? `<img src="${esc(src(p, 1200))}"${fallbackAttr(p)} alt="${esc(p.title || "")}" loading="lazy">` : "";
  }

  /* =============== Testimonials =============== */
  function buildQuotes() {
    const list = CFG.testimonials || [];
    if (!list.length) return;
    $("#quotes").hidden = false;
    $("#quoteTrack").innerHTML = list.map((t, i) => `<figure class="quote${i === 0 ? " on" : ""}"><blockquote>“${esc(t.quote)}”</blockquote><figcaption><b>${esc(t.name)}</b>${t.detail ? " · " + esc(t.detail) : ""}</figcaption></figure>`).join("");
    if (list.length < 2) return;
    $("#quoteDots").innerHTML = list.map((_, i) => `<button aria-label="Show review ${i + 1}" aria-selected="${i === 0}" data-i="${i}"></button>`).join("");
    let qi = 0, qt;
    const go = (i) => {
      qi = (i + list.length) % list.length;
      document.querySelectorAll(".quote").forEach((q, k) => q.classList.toggle("on", k === qi));
      document.querySelectorAll("#quoteDots button").forEach((b, k) => b.setAttribute("aria-selected", k === qi));
    };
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

  /* =============== Lightbox =============== */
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
    setTimeout(() => (lb.hidden = true), 300);
    if (lastFocus) lastFocus.focus();
  }
  const lbW = () => [1200, 1600, 2048, 2600].find((x) => x >= window.innerWidth * (window.devicePixelRatio || 1)) || 2600;
  function showLb(i) {
    if (!view.length) return;
    lbIndex = (i + view.length) % view.length;
    const p = view[lbIndex];
    lbImg.classList.add("fade"); spin.classList.add("on");
    const pre = new Image();
    const show = (url) => {
      if (view[lbIndex] !== p) return;
      lbImg.src = url; lbImg.alt = p.title || "";
      spin.classList.remove("on");
      requestAnimationFrame(() => lbImg.classList.remove("fade"));
    };
    pre.onload = () => show(pre.src);
    pre.onerror = () => show(p.demo ? p.src : pre.src);
    pre.src = src(p, lbW());
    $("#lbCount").textContent = `${lbIndex + 1} / ${view.length}`;
    $("#lbTitle").textContent = p.title || "Untitled";
    $("#lbDesc").innerHTML = [p.category ? `<span class="cat">${esc(p.category)}</span>` : "", esc(p.description || "")].filter(Boolean).join(" · ");
    $("#lbExif").innerHTML = exifLine(p.exif).map((x) => `<li>${esc(x)}</li>`).join("");
    [1, -1].forEach((d) => { const n = view[(lbIndex + d + view.length) % view.length]; if (n) new Image().src = src(n, lbW()); });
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

  /* =============== Start =============== */
  (async function init() {
    try { photos = await loadPublicPhotos(); }
    catch (err) { console.error(err); photos = []; toast("Couldn't load photos. Please refresh the page.", "err"); }
    $("#demoNote").hidden = configured;
    buildHero();
    buildCollections();
    buildFilters();
    renderGrid();
    buildServices();
    buildAbout();
    buildQuotes();
    watchReveal();
  })();
})();
