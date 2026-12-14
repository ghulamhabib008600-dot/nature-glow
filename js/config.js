/* ==========================================================================
   Nature Glow - site configuration
   Edit the values below. After changing siteUrl or contact details, run
   `node tools/build.js` once to refresh the static HTML pages (optional;
   see README.md).
   ========================================================================== */
(typeof window !== 'undefined' ? window : globalThis).NG_CONFIG = {
  brandName: 'Nature Glow',

  // Replace with your real domain after deployment (used for SEO canonical
  // links, sitemap.xml and Open Graph tags).
  siteUrl: 'https://natureglow-qaidabad1.ghulamhabib008600.workers.dev',

  currency: 'PKR',

  // Business WhatsApp number: international format, digits only.
  // Example: '923001234567'. Leave '' until you have the real number.
  // While empty, WhatsApp opens without a recipient and the customer is
  // shown a notice that the number is not configured yet.
  whatsappNumber: '923714518198',

  // ASSUMPTION - confirm with the business owner.
  shipping: {
    flatRate: 150,     // PKR charged per order
    freeAbove: 3000    // orders with subtotal >= this ship free
  },

  // Maximum units of one product per order (also capped by product stock).
  maxPerItem: 10,

  // Business contact details. Empty values are shown on the site as clearly
  // marked placeholders such as "[Phone number to be added]".
  contact: {
    phone: '0371 4518198',
    email: '',
    addressLine: '',
    city: 'Qaidabad, Pakistan',
    hours: ''
  },

  // Optional: URL of a form-handling service (for example a Formspree
  // endpoint). When set, the contact form and newsletter form POST JSON to it.
  // When empty, the contact form opens WhatsApp with the message prepared,
  // and the newsletter form runs in demo mode (nothing is collected).
  formEndpoint: '',

  // ---- Supabase (optional backend; see README "Backend setup") ----
  // Project URL and the PUBLIC anon key (Project Settings -> API). The anon key is
  // designed to be public: Row Level Security protects the data. NEVER put the
  // service_role key here or anywhere in this website.
  // Leave both empty to run in static mode (orders via WhatsApp only).
  supabaseUrl: '',
  supabaseAnonKey: '',

  // Hide the labelled sample reviews once you have real approved reviews.
  showSampleReviews: true,

  // Text used by the embedded Google Map on the Contact page.
  mapQuery: 'Qaidabad, Pakistan'
};
