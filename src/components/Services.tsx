import { config, bookingHref } from "@/config";
import { Media } from "./Media";

export function Services() {
  return (
    <section id="services" className="section" aria-labelledby="services-title">
      <div className="wrap">
        <h2 id="services-title" className="h2">Services</h2>
        <ul className="cards">
          {config.services.map((s) => (
            <li key={s.id} className="card">
              <div className="card__media"><Media name={s.media} alt="" sizes="(max-width: 699px) 100vw, 33vw" /></div>
              <div className="card__body">
                <h3 className="card__name">{s.name}</h3>
                <p className="muted">{s.description}</p>
                <div className="card__row">
                  <p className="card__price">{s.startingAt ? `From ${s.startingAt}` : "Ask for a quote"}</p>
                  <a className="textlink" href={bookingHref(s.bookingUrl)} target="_blank" rel="noopener noreferrer">
                    Book<span className="sr-only"> {s.name}</span>
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
