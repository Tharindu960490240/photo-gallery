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
    if (p.demo) return p.src;
    return cld(p.public_id, `f_auto,q_auto,c_limit,w_${w}`);
  }

  function srcset(p) {
    if (p.demo) return "";
    const max = p.width || 2600;
    const list = WIDTHS.filter((w) => w <= max * 1.05);
    if (!list.length) list.push(WIDTHS[0]);
    return list.map((w) => `${src(p, w)} ${w}w`).join(", ");
  }

  function placeholder(p) {
    if (p.demo) return "";
    return cld(p.public_id, "f_auto,q_1,w_40,e_blur:400");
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
  const DEMO = [
    ["alpine-dawn", 1800, 1200, "Alpine dawn", "Landscape", "First light on the range after a cold night at the hut.", true],
    ["still-lake", 2000, 1000, "Still lake", "Landscape", "Not a breath of wind for twenty minutes.", true],
    ["dune-lines", 1200, 1600, "Dune lines", "Travel", "", false],
    ["misty-pines", 1800, 1200, "Misty pines", "Landscape", "Fog lifting through the plantation.", false],
    ["night-city", 1200, 1600, "Night city", "Street", "", false],
    ["ember-coast", 1400, 1400, "Ember coast", "Travel", "Sunset from the headland.", true],
    ["desert-dusk", 1800, 1200, "Desert dusk", "Travel", "", false],
    ["blue-hour-woods", 1200, 1600, "Blue hour woods", "Landscape", "", false],
    ["winter-range", 2000, 1000, "Winter range", "Landscape", "", false],
    ["skyline", 1800, 1200, "Skyline", "Architecture", "", false],
    ["fjord-night", 1200, 1600, "Fjord night", "Travel", "", false],
    ["noon-sand", 1400, 1400, "Noon sand", "Travel", "", false],
  ].map(([id, w, h, title, category, description, featured], i) => ({
    id: "demo-" + id,
    demo: true,
    src: `demo/${id}.jpg`,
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

  window.Lens = { CFG, configured, esc, src, srcset, placeholder, ratio, exifLine, DEMO, db, loadPublicPhotos, categoriesOf, toast };
})();
