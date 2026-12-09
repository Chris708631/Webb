import { config, bookingHref } from "@/config";

/** Full-screen opener. With a film set in config it plays behind the copy; without one the type carries it. */
export function Hero() {
  const { src, poster } = config.heroVideo;
  return (
    <section className={`hero ${src ? "hero--film" : ""}`} aria-labelledby="hero-title">
      {src && <video className="hero__film" src={src} poster={poster || undefined} muted loop autoPlay playsInline aria-hidden="true" />}
      <div className="wrap hero__copy">
        <h1 id="hero-title" className="hero__title">
          {config.headline.map((l) => <span key={l}>{l} </span>)}
        </h1>
        <p className="lede hero__lede">{config.eyebrow}</p>
        <div className="actions">
          <a className="btn btn--green" href={bookingHref()} target="_blank" rel="noopener noreferrer">Book a shoot</a>
          <a className="btn btn--quiet" href="#work">View the work</a>
        </div>
      </div>
    </section>
  );
}
