import { config, bookingHref } from "@/config";

/** A price list, not a card grid: names, what you get, the starting price, a way to book. */
export function Services() {
  return (
    <section id="services" className="section paper" aria-labelledby="services-title">
      <div className="wrap">
        <h2 id="services-title" className="h2">Services and prices</h2>
        <ul className="rates">
          {config.services.map((s) => (
            <li key={s.id} className="rate">
              <h3 className="rate__name">{s.name}</h3>
              <p className="rate__about">{s.description}</p>
              <p className="rate__price">{s.startingAt ? `From ${s.startingAt}` : "Ask for a quote"}</p>
              <a className="btn btn--ink rate__book" href={bookingHref(s.bookingUrl)} target="_blank" rel="noopener noreferrer">
                Book<span className="sr-only"> {s.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
