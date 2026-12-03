/**
 * Money Trees Media — site configuration.
 *
 * Every piece of copy, every link and every unknown lives here.
 * Fill in the `TODO` placeholders; nothing else in the codebase hard-codes brand details.
 *
 * Media references (`media`) are file names (without extension) of files you drop in
 * `source/work/` and process with `npm run build:work`. Until then the generated
 * placeholders (`npm run placeholders`) are used.
 */

export type Aspect = "4:5" | "3:2" | "9:16" | "16:9" | "1:1";

export type Service = {
  id: string;
  name: string;
  description: string;
  /** e.g. "$350". Leave blank ("") to hide the "Starting at" line. */
  startingAt: string;
  media: string;
  /** Defaults to `bookingUrl` when blank. */
  bookingUrl: string;
};

export type WorkCategory = "grad" | "brand" | "events" | "campaigns" | "property";

export type WorkItem = {
  id: string;
  title: string;
  client: string;
  category: WorkCategory;
  media: string;
  aspect: Aspect;
};

export type Testimonial = { quote: string; name: string; role: string };

export const config = {
  brandName: "Money Trees Media",
  wordmark: "MONEY TREES",
  domain: "moneytrees.media",
  bookingUrl: "https://moneytreesmedia.setmore.com",

  /** Site palette. `bone` is the page background (layout.tsx sets --bone from it); it never comes from the hero. */
  colors: {
    bone: "#ECEAE6",
    ink: "#0B0B0A",
    green: "#1F4D3A",
  },

  instagram: "https://instagram.com/TODO_handle", // TODO: real Instagram URL
  instagramHandle: "@TODO_handle", // TODO
  email: "hello@moneytrees.media", // TODO: confirm inbox
  phone: "+1 (336) 000-0000", // TODO

  serviceArea: "Greensboro · Durham · The Triangle",
  eyebrow: "PHOTO & VIDEO STUDIO · GREENSBORO · DURHAM",
  headline: ["MAKE IT", "LOOK LIKE", "MONEY"],
  /** Small caption that fades in beside the lens as you scroll. */
  heroCaption: "Shot on intention.",
  /** Small text button in the hero that jumps past the intro to the portfolio. */
  heroSkip: "Skip intro",
  metaDescription:
    "Money Trees Media is a photo and video studio in Greensboro, Durham and the Triangle. Grad sessions, personal brand, social content, campaign video, real estate and events.",

  nav: [
    { label: "Work", href: "#work" },
    { label: "Services", href: "#services" },
    { label: "About", href: "#about" },
    { label: "FAQ", href: "#faq" },
  ],

  services: [
    {
      id: "grad",
      name: "Grad Season",
      description: "Cap, gown and campus portraits that look like the milestone they are.",
      startingAt: "",
      media: "service-grad",
      bookingUrl: "",
    },
    {
      id: "brand",
      name: "Personal Brand",
      description: "Portraits and lifestyle frames that make people trust you before you speak.",
      startingAt: "",
      media: "service-brand",
      bookingUrl: "",
    },
    {
      id: "social",
      name: "Social Content Day",
      description: "One focused shoot day, a month of photos and vertical clips ready to post.",
      startingAt: "",
      media: "service-social",
      bookingUrl: "",
    },
    {
      id: "campaign",
      name: "Campaign Videos",
      description: "Concept to final cut: short films that sell the product and the feeling.",
      startingAt: "",
      media: "service-campaign",
      bookingUrl: "",
    },
    {
      id: "property",
      name: "Real Estate & Property",
      description: "Clean, true-to-life interiors, exteriors and walkthroughs that move listings.",
      startingAt: "",
      media: "service-property",
      bookingUrl: "",
    },
    {
      id: "events",
      name: "Event Coverage",
      description: "Launches, parties and conferences, covered quietly and delivered fast.",
      startingAt: "",
      media: "service-events",
      bookingUrl: "",
    },
  ] satisfies Service[],

  workFilters: [
    { id: "all", label: "All" },
    { id: "grad", label: "Grad" },
    { id: "brand", label: "Brand" },
    { id: "events", label: "Events" },
    { id: "campaigns", label: "Campaigns" },
    { id: "property", label: "Property" },
  ] as const,

  // TODO: replace with real projects (titles, clients, media file names)
  work: [
    { id: "w1", title: "Class of '26", client: "TODO Client", category: "grad", media: "grad-01", aspect: "4:5" },
    { id: "w2", title: "Founder Series", client: "TODO Client", category: "brand", media: "brand-01", aspect: "3:2" },
    { id: "w3", title: "Launch Night", client: "TODO Client", category: "events", media: "events-01", aspect: "9:16" },
    { id: "w4", title: "Summer Drop", client: "TODO Client", category: "campaigns", media: "campaign-01", aspect: "3:2" },
    { id: "w5", title: "Downtown Loft", client: "TODO Client", category: "property", media: "property-01", aspect: "3:2" },
    { id: "w6", title: "On the Yard", client: "TODO Client", category: "grad", media: "grad-02", aspect: "4:5" },
    { id: "w7", title: "Studio Portraits", client: "TODO Client", category: "brand", media: "brand-02", aspect: "4:5" },
    { id: "w8", title: "Behind the Bar", client: "TODO Client", category: "campaigns", media: "campaign-02", aspect: "9:16" },
    { id: "w9", title: "Gala Evening", client: "TODO Client", category: "events", media: "events-02", aspect: "3:2" },
    { id: "w10", title: "Lake House", client: "TODO Client", category: "property", media: "property-02", aspect: "4:5" },
    { id: "w11", title: "Campaign Reel", client: "TODO Client", category: "campaigns", media: "campaign-reel", aspect: "16:9" },
  ] satisfies WorkItem[],

  process: [
    { title: "Book", body: "Pick a package and a date online. We confirm details, locations and looks within a day." },
    { title: "Shoot", body: "We direct, light and shoot. You show up; we make the frames happen." },
    { title: "Deliver", body: "Edited, color-graded work in a private gallery, sized for every platform you post on." },
  ],

  // TODO: real client and partner names
  clients: ["TODO Client", "Partner Name", "Brand Co.", "Studio Name", "Local Co.", "Agency Name", "Venue Name", "Realty Group"],

  // TODO: real testimonials
  testimonials: [
    { quote: "Placeholder testimonial. The photos made our launch look like a national brand.", name: "Client Name", role: "Founder, Company" },
    { quote: "Placeholder testimonial. Fast, calm on set, and the edits came back better than the brief.", name: "Client Name", role: "Marketing Lead, Company" },
    { quote: "Placeholder testimonial. Every frame looked expensive. We booked again the same week.", name: "Client Name", role: "Graduate, Class of '26" },
  ] satisfies Testimonial[],

  about: {
    // TODO: real studio bio
    title: ["WE GROW", "THE BRAND."],
    accent: "the camera is how",
    body: "Placeholder bio. Money Trees Media is a photo and video studio working across Greensboro, Durham and the Triangle. We shoot people, products and places for brands that want to look like they already made it.",
  },

  // TODO: real FAQ
  faq: [
    { q: "How far ahead should I book?", a: "Placeholder answer. Two to three weeks for most shoots; grad season fills up early, so book in March or April." },
    { q: "Do you travel outside the Triangle?", a: "Placeholder answer. Yes. Greensboro, Durham and the Triangle are home base; travel beyond is quoted per shoot." },
    { q: "How fast do I get my photos?", a: "Placeholder answer. Sneak peeks within 48 hours, the full gallery within 7 to 10 days." },
    { q: "Can I use the images commercially?", a: "Placeholder answer. Brand and campaign packages include commercial usage. Personal sessions include personal use." },
  ],

  ctaHeadline: { lead: "LET'S MAKE IT", accent: "look like money" },
  legal: "All rights reserved.",

  /**
   * HERO: written automatically by `npm run build:hero` (strict JSON between the markers).
   * `background` is sampled from the still's corners and colours the hero section only.
   * The script keeps `lens` (where the iris closes, as 0..1 of each still) so you can edit it by hand.
   * @hero-start
   */
  hero: {
    "version": "mx7t10ia",
    "background": "#0C0C0B",
    "desktop": {
      "width": 2560,
      "height": 1440,
      "widths": [
        1280,
        1920,
        2560
      ],
      "path": "/hero/mx7t10ia/desktop",
      "blur": "data:image/webp;base64,UklGRjwAAABXRUJQVlA4IDAAAAAwAwCdASoYAA4APu1kqU2ppaQiMAgBMB2JaQAAetHPamAAAP7woaC+dx1uEM6hAAA=",
      "lens": {
        "x": 0.64,
        "y": 0.5
      }
    },
    "mobile": {
      "width": 1080,
      "height": 1920,
      "widths": [
        720,
        1080
      ],
      "path": "/hero/mx7t10ia/mobile",
      "blur": "data:image/webp;base64,UklGRlAAAABXRUJQVlA4IEQAAACQAwCdASoYACsAPu1sqk8ppiOiMBVYATAdiWkAACnAH++EonXYAP7wnjw5bUra2YgaHkGCwJ5TNduWPbg6EJn+OQAAAA==",
      "lens": {
        "x": 0.5,
        "y": 0.6
      }
    },
    "video": null
  },
  /** @hero-end */
} as const;

export type HeroStill = {
  /** largest exported width/height (the intrinsic size of the still) */
  width: number;
  height: number;
  /** exported widths; files are `${path}-${w}.avif` / `.webp` */
  widths: number[];
  path: string;
  /** tiny blurred placeholder (data URI) */
  blur: string;
  /** Lens centre in the still, 0..1 of its width/height: the shutter iris closes onto this point. Check by hand after changing the still. */
  lens: { x: number; y: number };
};

export type HeroConfig = {
  version: string;
  /** hero section background only (never the site palette) */
  background: string;
  desktop: HeroStill;
  mobile: HeroStill;
  /** optional emerge clip, played once on load (poster = the still) */
  video: null | { desktop: { mp4: string; webm: string }; mobile: { mp4: string; webm: string } };
};

export const hero = config.hero as unknown as HeroConfig;

/** srcset for one format of a hero still */
export function heroSrcSet(s: HeroStill, ext: "avif" | "webp") {
  return s.widths.map((w) => `${s.path}-${w}.${ext} ${w}w`).join(", ");
}

export function bookingHref(url?: string) {
  return url && url.length ? url : config.bookingUrl;
}
