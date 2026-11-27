/* Shared helpers for the public site and the studio (admin) page. */
(function () {
  const CFG = window.SITE_CONFIG;

  const configured = Boolean(
    CFG.supabase.url && CFG.supabase.anonKey && CFG.cloudinary.cloudName
  );

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Image URLs ---------- */
  const WIDTHS = [480, 800, 1200, 1600, 2048, 2600];

  function cld(publicId, t) {
    const path = String(publicId).split("/").map(encodeURIComponent).join("/");
    return `https://res.cloudinary.com/${encodeURIComponent(CFG.cloudinary.cloudName)}/image/upload/${t}/${path}`;
  }

  function src(p, w) {
    if (p.demo) {
      if (!p.remote) return p.src;
      const h = Math.round((w * p.height) / p.width);
      return `${p.remote}?auto=format&fit=crop&w=${w}&h=${h}&q=78`;
    }
    return cld(p.public_id, `f_auto,q_auto,c_limit,w_${w}`);
  }

  function srcset(p) {
    if (p.demo && !p.remote) return "";
    const max = p.width || 2600;
    const list = WIDTHS.filter((w) => w <= max * 1.05);
    if (!list.length) list.push(WIDTHS[0]);
    return list.map((w) => `${src(p, w)} ${w}w`).join(", ");
  }

  function placeholder(p) {
    if (p.demo) return "";
    return cld(p.public_id, "f_auto,q_1,w_40,e_blur:400");
  }

  /* <img> attributes incl. a local fallback for demo photos */
  function fallbackAttr(p) {
    return p.demo && p.remote ? ` data-fallback="${esc(p.src)}"` : "";
  }

  /* "*word*" → italic serif accent; everything else escaped */
  function rich(text) {
    return esc(text).replace(/\*([^*]+)\*/g, "<em>$1</em>").replace(/\n/g, "<br>");
  }

  const ratio = (p) => (p.width && p.height ? p.width / p.height : 1.5);

  /* ---------- Camera details ---------- */
  function exifLine(exif) {
    if (!exif) return [];
    const out = [];
    const cam = [exif.Make, exif.Model].filter(Boolean).join(" ").replace(/^(\w+)\s+\1\s/i, "$1 ");
    if (cam) out.push(cam.trim());
    if (exif.LensModel) out.push(exif.LensModel);
    if (exif.FocalLength) out.push(`${Math.round(exif.FocalLength)}mm`);
    if (exif.FNumber) out.push(`f/${+(+exif.FNumber).toFixed(1)}`);
    if (exif.ExposureTime) {
      const t = +exif.ExposureTime;
      out.push(t >= 1 ? `${t}s` : `1/${Math.round(1 / t)}s`);
    }
    if (exif.ISO) out.push(`ISO ${exif.ISO}`);
    return out;
  }

  /* ---------- Demo content (used until the site is connected) ---------- */
  // Free-to-use photos from Unsplash (unsplash.com/license), shown only until the site is connected.
  // If one can't load, a local illustration from /demo is shown instead.
  const U = "https://images.unsplash.com/photo-";
  const LOCAL = ["alpine-dawn", "still-lake", "misty-pines", "ember-coast", "winter-range", "fjord-night", "dune-lines", "desert-dusk", "skyline", "night-city", "blue-hour-woods", "noon-sand"];
  const DEMO = [
    ["1506905925346-21bda4d32df4", 2400, 1600, "Above the clouds", "Landscape", "Sunrise from the summit after a cold, clear night.", true],
    ["1438761681033-6461ffad8d80", 1600, 2000, "Portrait study I", "Portrait", "Natural light, late afternoon.", false],
    ["1501785888041-af3ef285b470", 2400, 1600, "Mirror lake", "Landscape", "Not a breath of wind for twenty minutes.", true],
    ["1519741497674-611481863552", 2400, 1600, "The vows", "Weddings", "", true],
    ["1477959858617-67f85cf4f1df", 2400, 1350, "City at dusk", "City", "", false],
    ["1470071459604-3b5ec3a7fe05", 2400, 1600, "Morning mist", "Landscape", "", false],
    ["1500648767791-00dcc994a43e", 1600, 2000, "Portrait study II", "Portrait", "", false],
    ["1507525428034-b723cf961d3e", 2400, 1600, "Turquoise shore", "Travel", "", true],
    ["1486325212027-8081e485255e", 1600, 2133, "Glass & steel", "Architecture", "", false],
    ["1511285560929-80b456fea0bc", 2400, 1600, "Together", "Weddings", "", false],
    ["1519681393784-d120267933ba", 2400, 1600, "Night sky", "Landscape", "A forty-minute exposure stack under a new moon.", true],
    ["1441974231531-c6227db76b6e", 2400, 1600, "Forest light", "Travel", "", false],
    ["1494790108377-be9c29b29330", 1600, 2000, "Portrait study III", "Portrait", "", false],
    ["1449824913935-59a10b8d2000", 2400, 1600, "City from above", "City", "", false],
    ["1464822759023-fed622ff2c3b", 2400, 1600, "Summit", "Landscape", "", false],
    ["1469474968028-56623f02e42e", 2400, 1600, "Valley light", "Travel", "", false],
  ].map(([id, w, h, title, category, description, featured], i) => ({
    id: "demo-" + i,
    demo: true,
    remote: U + id,
    src: `demo/${LOCAL[i % LOCAL.length]}.jpg`,
    public_id: id,
    width: w,
    height: h,
    title,
    category,
    description,
    featured,
    published: true,
    position: i,
    created_at: new Date(Date.now() - i * 864e5 * 9).toISOString(),
    exif: i % 3 === 0 ? { Make: "Sony", Model: "ILCE-7RM5", LensModel: "FE 24-70mm F2.8 GM II", FocalLength: 35, FNumber: 8, ExposureTime: 1 / 125, ISO: 100 } : null,
  }));

  // Swap in the local fallback if a remote demo photo fails to load
  document.addEventListener("error", (e) => {
    const t = e.target;
    if (t && t.tagName === "IMG" && t.dataset.fallback) {
      const f = t.dataset.fallback;
      delete t.dataset.fallback;
      t.removeAttribute("srcset");
      t.src = f;
    }
  }, true);

  /* ---------- Supabase client ---------- */
  let client = null;
  function db() {
    if (!configured) return null;
    if (!client) {
      if (!window.supabase) throw new Error("Supabase library failed to load");
      client = window.supabase.createClient(CFG.supabase.url, CFG.supabase.anonKey);
    }
    return client;
  }

  async function loadPublicPhotos() {
    if (!configured) return DEMO.map((p) => ({ ...p }));
    const { data, error } = await db()
      .from("photos")
      .select("*")
      .eq("published", true)
      .order("position", { ascending: true })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  }

  function categoriesOf(list) {
    const seen = new Map();
    list.forEach((p) => p.category && seen.set(p.category.toLowerCase(), p.category));
    const order = CFG.categories.map((c) => c.toLowerCase());
    return [...seen.values()].sort((a, b) => {
      const ia = order.indexOf(a.toLowerCase()), ib = order.indexOf(b.toLowerCase());
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
    });
  }

  function toast(msg, kind = "") {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = "toast show " + kind;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => (el.className = "toast " + kind), 3200);
  }

  window.Lens = { CFG, configured, esc, rich, fallbackAttr, src, srcset, placeholder, ratio, exifLine, DEMO, db, loadPublicPhotos, categoriesOf, toast };
})();
