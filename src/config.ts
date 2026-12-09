/**
 * Money Trees Media — site configuration.
 *
 * Every piece of copy, every link and every unknown lives here.
 * Fill in the `TODO` placeholders; nothing else in the codebase hard-codes brand details.
 *
 * Media references (`media`) are file names (without extension) of photos in `source/work/`,
 * processed with `npm run build:work`.
 */

export type Service = {
  id: string;
  name: string;
  description: string;
  /** e.g. "$350". Leave blank ("") to hide the "Starting at" line. */
  startingAt: string;
  /** Defaults to `bookingUrl` when blank. */
  bookingUrl: string;
};

export type WorkCategory = "grad" | "events" | "proposals";

export type WorkItem = {
  /** Photo file name; also used as the id. */
  media: string;
  title: string;
  category: WorkCategory;
};

export type Testimonial = { quote: string; name: string; role: string };

export const config = {
  brandName: "Money Trees Media",
  wordmark: "MONEY TREES",
  domain: "moneytrees.media",
  bookingUrl: "https://moneytreesmedia.setmore.com",

  instagram: "https://www.instagram.com/moneytreesmedia",
  instagramHandle: "@moneytreesmedia",
  email: "hello@moneytrees.media", // TODO: confirm inbox
  phone: "+1 (919) 907-9087",

  serviceArea: "Greensboro, Durham and the Triangle",
  headline: "Make it look like money.",
  intro: "Photo and video for graduates, events and local businesses in Greensboro, Durham and the Triangle.",
  metaDescription:
    "Money Trees Media is a photo and video studio in Greensboro, Durham and the Triangle. Grad sessions, personal brand, social content, campaign video, real estate and events.",

  nav: [
    { label: "Work", href: "#work" },
    { label: "Prices", href: "#services" },
    { label: "About", href: "#about" },
    { label: "FAQ", href: "#faq" },
  ],

  services: [
    {
      id: "grad",
      name: "Grad Season",
      description: "Cap, gown and campus portraits that look like the milestone they are.",
      startingAt: "$150",
      bookingUrl: "",
    },
    {
      id: "brand",
      name: "Personal Brand",
      description: "Portraits and lifestyle frames that make people trust you before you speak.",
      startingAt: "",
      bookingUrl: "",
    },
    {
      id: "social",
      name: "Social Content Day",
      description: "One focused shoot day, a month of photos and vertical clips ready to post.",
      startingAt: "$450",
      bookingUrl: "",
    },
    {
      id: "campaign",
      name: "Campaign Videos",
      description: "Concept to final cut: short films that sell the product and the feeling.",
      startingAt: "$235",
      bookingUrl: "",
    },
    {
      id: "property",
      name: "Real Estate & Property",
      description: "Clean, true-to-life interiors, exteriors and walkthroughs that move listings.",
      startingAt: "",
      bookingUrl: "",
    },
    {
      id: "events",
      name: "Event Coverage",
      description: "Launches, parties and conferences, covered quietly and delivered fast.",
      startingAt: "$150",
      bookingUrl: "",
    },
  ] satisfies Service[],

  workFilters: [
    { id: "all", label: "All" },
    { id: "grad", label: "Grad" },
    { id: "events", label: "Events" },
    { id: "proposals", label: "Proposals" },
  ] as const,

  // Captions only describe what is in the frame. Order here is the order on the page.
  work: [
    { media: "grad-archway", title: "Grad session at golden hour", category: "grad" },
    { media: "event-masquerade", title: "Masquerade night", category: "events" },
    { media: "proposal-question", title: "The question, by candlelight", category: "proposals" },
    { media: "event-friends", title: "Day party", category: "events" },
    { media: "grad-mcnair", title: "McNair Hall grad portrait", category: "grad" },
    { media: "proposal-picnic", title: "Garden picnic proposal", category: "proposals" },
    { media: "event-cake", title: "Birthday portrait", category: "events" },
    { media: "grad-night", title: "Night grad session", category: "grad" },
    { media: "proposal-ring", title: "The ring", category: "proposals" },
    { media: "event-tailgate", title: "Tailgate", category: "events" },
    { media: "grad-statue", title: "N.C. A&T grad portrait", category: "grad" },
    { media: "proposal-yes", title: "After the yes", category: "proposals" },
    { media: "event-duo", title: "Event portraits", category: "events" },
    { media: "proposal-garden", title: "Walking in", category: "proposals" },
    { media: "event-panel", title: "Panel discussion", category: "events" },
  ] satisfies WorkItem[],

  /** Photos on the 3D wall at the top of the page, left to right. */
  wall: [
    "event-cake", "grad-night", "proposal-question", "grad-archway", "event-masquerade",
    "grad-mcnair", "proposal-ring", "event-friends", "grad-statue", "event-duo", "proposal-garden", "event-tailgate",
  ],

  process: [
    { title: "Book", body: "Pick a package and a date online. We confirm details, locations and looks within a day." },
    { title: "Shoot", body: "We direct, light and shoot. You show up; we make the frames happen." },
    { title: "Deliver", body: "Edited, color-graded work in a private gallery, sized for every platform you post on." },
  ],

  // Add real names only. The section is hidden while this and testimonials are empty.
  clients: [] as string[],

  // Add real, permitted quotes only.
  testimonials: [] as Testimonial[],

  about: {
    title: "We grow the brand. The camera is how.",
    body: "Money Trees Media started in October 2023. We shoot photo and video for graduates, students and local businesses across Greensboro, Durham and the Triangle.",
  },

  // Answers follow the published booking policies. Keep them in step.
  faq: [
    { q: "How do I confirm a booking?", a: "A non-refundable deposit of 50% (or another agreed amount) is due before the shoot, and the rest on the day. A booking is not confirmed until the deposit is received." },
    { q: "Can I reschedule?", a: "Yes, free with written notice at least 96 hours before your start time. Later requests may be declined or charged a fee. No-shows forfeit all payments." },
    { q: "How fast do I get my files?", a: "Photos usually take 2 to 3 business days and video 6 to 7 business days. These are estimates." },
    { q: "Do you charge for travel?", a: "Travel within 20 miles of our base is free. Beyond that it is $0.70 per mile, round trip." },
    { q: "Can I use the work commercially?", a: "Standard bookings include a personal-use license. Commercial use needs written authorization and an added licensing fee. Money Trees Media keeps the copyright and may use the work professionally." },
    { q: "Can I bring guests?", a: "Up to 3 guests per shoot, unless more are approved in writing." },
  ],

  ctaHeadline: "Let's make it look like money.",
  legal: "All rights reserved.",

} as const;

export function bookingHref(url?: string) {
  return url && url.length ? url : config.bookingUrl;
}
