/* =====================================================================
   SITE SETTINGS — edit this file to personalise the website.
   Everything the visitor reads (name, about text, contact details)
   lives here, so there is no need to touch the HTML.
   ===================================================================== */
window.SITE_CONFIG = {

  /* ---- Brand ------------------------------------------------------- */
  brand: {
    name: "LENS",                       // shown in the header and hero
    tagline: "Photography",             // small word next to the name
    heroTitle: "Light, land\nand quiet places",   // \n = line break
    heroText: "Landscape, travel and portrait photography by an independent photographer working across Australia and beyond.",
    location: "Sydney, Australia",
  },

  /* ---- About section ----------------------------------------------- */
  about: {
    heading: "Patience is most of the picture.",
    paragraphs: [
      "I photograph places at the edges of the day — first light on a ridge, the last blue minutes over the water — and the people I meet getting there.",
      "Every print and commission starts with a conversation. Tell me what you have in mind and I'll tell you honestly how I'd approach it.",
    ],
    // Optional: full URL of a portrait photo. Leave "" to use a featured photo.
    portrait: "",
    services: ["Landscape & travel", "Portraits", "Events", "Fine-art prints"],
  },

  /* ---- Contact ----------------------------------------------------- */
  contact: {
    heading: "Have a project in mind?",
    email: "hello@example.com",
    phone: "",                           // e.g. "+61 400 000 000" (optional)
    instagram: "",                       // e.g. "yourhandle" without the @ (optional)
  },

  /* ---- Categories offered in the upload screen --------------------- */
  // The gallery filter only shows categories that actually have photos.
  categories: ["Landscape", "Travel", "Portrait", "Street", "Architecture", "Events"],

  /* ---- Connections (see README.md, steps 1–4) ---------------------- */
  // While these are empty the site runs in DEMO MODE with sample images.
  supabase: {
    url: "",        // e.g. "https://abcdefghijkl.supabase.co"
    anonKey: "",    // the "anon" / "publishable" key — safe to put here
  },
  cloudinary: {
    cloudName: "",  // e.g. "dxyz12345" — shown on the Cloudinary dashboard
  },
};
