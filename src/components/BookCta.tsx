import { config, bookingHref } from "@/config";

/** The booking block, in pale banknote green. */
export function BookCta() {
  return (
    <section id="book" className="cta" aria-labelledby="cta-title">
      <div className="wrap">
        <h2 id="cta-title" className="cta__title">{config.ctaHeadline}</h2>
        <p className="cta__note">{config.serviceArea}</p>
        <a className="btn btn--ink" href={bookingHref()} target="_blank" rel="noopener noreferrer">Book a shoot</a>
      </div>
    </section>
  );
}
