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

  instagram: "https://instagram.com/TODO_handle", // TODO: real Instagram URL
  instagramHandle: "@TODO_handle", // TODO
  email: "hello@moneytrees.media", // TODO: confirm inbox
  phone: "+1 (336) 000-0000", // TODO

  serviceArea: "Greensboro · Durham · The Triangle",
  eyebrow: "PHOTO & VIDEO STUDIO · GREENSBORO · DURHAM",
  headline: ["MAKE IT", "LOOK LIKE", "MONEY"],
  /** Small caption that fades in beside the finished camera. */
  heroCaption: "Shot on intention.",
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
   * HERO — written automatically by `npm run build:hero` (strict JSON between the markers).
   * The script preserves `mode`, `puddle` and `lens`, so you can edit those by hand.
   * @hero-start
   */
  hero: {
    "mode": "scrub",
    "background": "#E9E8E5",
    "desktop": {
      "frames": 180,
      "width": 1600,
      "height": 900,
      "path": "/hero/desktop",
      "ext": "webp",
      "avif": false,
      "puddle": {
        "x": 0.5,
        "y": 0.74,
        "w": 0.11
      },
      "lens": {
        "x": 0.5,
        "y": 0.615
      }
    },
    "mobile": {
      "frames": 120,
      "width": 900,
      "height": 1600,
      "path": "/hero/mobile",
      "ext": "webp",
      "avif": false,
      "puddle": {
        "x": 0.5,
        "y": 0.78,
        "w": 0.2
      },
      "lens": {
        "x": 0.5,
        "y": 0.71
      }
    },
    "idle": {
      "frames": 24,
      "fps": 24
    },
    "poster": {
      "desktop": "/hero/desktop-poster.webp",
      "mobile": "/hero/mobile-poster.webp"
    },
    "end": {
      "desktop": "/hero/desktop-end.webp",
      "mobile": "/hero/mobile-end.webp"
    },
    "video": {
      "desktop": {
        "mp4": "/hero/hero.mp4",
        "webm": "/hero/hero.webm"
      },
      "mobile": {
        "mp4": "/hero/hero-mobile.mp4",
        "webm": "/hero/hero-mobile.webm"
      }
    },
    "version": "mx6ydst7"
  },
  /** @hero-end */
} as const;

export type HeroFrameSet = {
  frames: number;
  width: number;
  height: number;
  path: string;
  ext: string;
  avif: boolean;
  /** Puddle centre in the first frame, 0..1 of frame size (loader hand-off lands here); w = puddle width as a fraction of frame width. Adjust by hand for real footage. */
  puddle: { x: number; y: number; w: number };
  /** Lens centre in the last frame, 0..1 of frame size (the shutter closes onto this point). Adjust by hand for real footage. */
  lens: { x: number; y: number };
};

export type HeroConfig = {
  mode: "scrub" | "autoplay";
  background: string;
  desktop: HeroFrameSet;
  mobile: HeroFrameSet;
  idle: { frames: number; fps: number };
  poster: { desktop: string; mobile: string };
  end: { desktop: string; mobile: string };
  video: { desktop: { mp4: string; webm: string }; mobile: { mp4: string; webm: string } };
  version: string;
};

export const hero = config.hero as HeroConfig;

export function bookingHref(url?: string) {
  return url && url.length ? url : config.bookingUrl;
}
