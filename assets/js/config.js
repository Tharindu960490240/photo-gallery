/* =====================================================================
   SITE SETTINGS: edit this file to personalise the website.
   All the text a visitor reads lives here, so there's no need to touch
   the HTML. Anything marked  ✎ EDIT  is example wording to replace
   with the photographer's real details.
   Tip: wrap words in *asterisks* to show them in the elegant italic font.
   ===================================================================== */
window.SITE_CONFIG = {

  /* ---- Brand ------------------------------------------------------- */
  brand: {
    name: "LENS",                              // ✎ EDIT: studio or photographer name
    tagline: "Photography",
    location: "Sydney, Australia",             // ✎ EDIT
    availability: "Now booking 2027",          // ✎ EDIT: small line in the header area ("" to hide)
    heroTitle: "Light, land\n*and the people in it*",   // \n = new line
    heroText: "Landscape, portrait and wedding photography with a quiet, cinematic feel, made for walls, albums and the stories you want to keep.",
  },

  /* ---- Intro statement under the header ---------------------------- */
  intro: {
    statement: "I photograph places at the edges of the day and people at their *most unguarded*: honest images, carefully made, built to last longer than a scroll.",
    // ✎ EDIT: replace with real numbers, or set stats: [] to hide this row
    stats: [
      { value: "10+", label: "Years behind the camera" },
      { value: "150+", label: "Weddings & sessions" },
      { value: "20", label: "Countries photographed" },
    ],
  },

  /* ---- Services ---------------------------------------------------- */
  // "category" picks a cover photo from that gallery category.
  // ✎ EDIT prices ("" shows "Enquire for pricing")
  services: [
    {
      title: "Weddings & elopements",
      category: "Weddings",
      text: "Relaxed, documentary coverage of the whole day, from the quiet moments before the ceremony to the last song.",
      includes: ["Full-day or half-day coverage", "Online gallery to share & download", "Heirloom album options"],
      price: "From $3,200",
    },
    {
      title: "Portraits",
      category: "Portrait",
      text: "Personal, family and professional portraits on location or in natural-light studio settings.",
      includes: ["60–90 minute session", "20+ edited images", "Help choosing locations & outfits"],
      price: "From $450",
    },
    {
      title: "Fine-art prints",
      category: "Landscape",
      text: "Limited-edition landscape prints on archival paper, signed and numbered, made to order.",
      includes: ["Museum-grade archival paper", "Framing options available", "Delivered Australia-wide"],
      price: "From $180",
    },
    {
      title: "Commercial & events",
      category: "Architecture",
      text: "Architecture, interiors, brand and event photography for businesses that care how they look.",
      includes: ["Usage licence included", "Fast turnaround on request", "Quotes tailored to each brief"],
      price: "",
    },
  ],

  /* ---- How it works ------------------------------------------------ */
  process: [
    { title: "Say hello", text: "Send a message with your date, idea or brief. I reply within two working days." },
    { title: "Plan together", text: "We talk through locations, timing and the feel you want, then lock in the booking." },
    { title: "The shoot", text: "Relaxed and unhurried. I guide where it helps and stay out of the way where it doesn't." },
    { title: "Your gallery", text: "Hand-edited images delivered in a private online gallery, ready to download, share and print." },
  ],

  /* ---- About ------------------------------------------------------- */
  about: {
    heading: "Patience is most of the picture.",
    paragraphs: [
      "I'm a photographer based in Sydney, drawn to soft light, wide spaces and the small, real moments people forget they're having.",
      "Whether it's a wedding, a portrait or a print for your wall, every job starts with a conversation. Tell me what you have in mind and I'll tell you honestly how I'd approach it.",
    ],
    portrait: "",          // optional: full URL of a photo of the photographer
    signature: "Your Name", // ✎ EDIT: shown under the about text
  },

  /* ---- Kind words -------------------------------------------------- */
  // Only REAL client reviews, please. The section stays hidden while this list is empty.
  // Example: { quote: "…", name: "Sarah & James", detail: "Wedding, Blue Mountains" }
  testimonials: [],

  /* ---- Questions --------------------------------------------------- */
  // ✎ EDIT answers to match how the photographer actually works
  faq: [
    { q: "How far ahead should I book?", a: "Weddings are usually booked 6–12 months ahead; portraits a few weeks ahead. Get in touch even if your date is soon. Gaps do come up." },
    { q: "Do you travel?", a: "Yes. Travel within the Sydney region is included, and I'm happy to quote for anywhere in Australia or overseas." },
    { q: "When will I get my photos?", a: "Portrait galleries are typically delivered within two weeks and weddings within six to eight weeks, with a few sneak peeks sooner." },
    { q: "Can I buy prints?", a: "Yes. Every gallery includes a print shop, and fine-art landscape prints can be ordered directly through the contact form." },
    { q: "How do I secure my date?", a: "A signed agreement and a deposit secure the booking. The balance is due shortly before the shoot." },
  ],

  /* ---- Contact ----------------------------------------------------- */
  contact: {
    heading: "Let's make something *worth keeping*.",
    email: "hello@example.com",                 // ✎ EDIT
    phone: "",                                  // e.g. "+61 400 000 000"
    instagram: "",                              // handle without the @
    facebook: "",                               // full page URL (optional)
    shootTypes: ["Wedding / elopement", "Portrait", "Fine-art print", "Commercial / event", "Something else"],
    // Free form service: create a key at https://web3forms.com (just enter the email address).
    // While empty, the form opens the visitor's email app with the message filled in.
    formAccessKey: "",
  },

  /* ---- Categories offered in the upload screen --------------------- */
  categories: ["Landscape", "Portrait", "Weddings", "Travel", "Architecture", "City"],

  /* ---- Connections (README steps 1–5) ------------------------------ */
  // While these are empty the site runs in DEMO MODE with sample photos.
  supabase: {
    url: "",        // e.g. "https://abcdefghijkl.supabase.co"
    anonKey: "",    // the "anon" / "publishable" key: safe to put here
  },
  cloudinary: {
    cloudName: "",  // e.g. "dxyz12345"
  },
};
