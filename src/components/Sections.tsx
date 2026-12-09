import { config } from "@/config";
import { Media } from "./Media";

export function About() {
  return (
    <section id="about" className="section" aria-labelledby="about-title">
      <div className="wrap about">
        <div>
          <h2 id="about-title" className="statement">{config.about.title}</h2>
          <p className="lede">{config.about.body}</p>
        </div>
        <div className="about__photo">
          <Media name="grad-statue" alt="Graduate in front of the A&T Four statue" sizes="(max-width: 899px) 100vw, 40vw" />
        </div>
      </div>
    </section>
  );
}

export function Process() {
  return (
    <section className="section" aria-labelledby="process-title">
      <div className="wrap">
        <h2 id="process-title" className="h2">How it works</h2>
        <ol className="steps">
          {config.process.map((s, i) => (
            <li key={s.title}>
              <span className="steps__num" aria-hidden="true">{i + 1}</span>
              <h3 className="steps__name">{s.title}</h3>
              <p className="muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Real names and quotes only: the section is absent while both lists in config are empty. */
export function Proof() {
  const { testimonials: quotes, clients } = config;
  if (!quotes.length && !clients.length) return null;
  return (
    <section className="section" aria-labelledby="proof-title">
      <div className="wrap">
        <h2 id="proof-title" className="h2">Clients</h2>
        {clients.length > 0 && <p className="lede">{clients.join(", ")}</p>}
        {quotes.map((q) => (
          <figure key={q.quote} className="quote">
            <blockquote className="statement">“{q.quote}”</blockquote>
            <figcaption className="muted">{q.name}, {q.role}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section id="faq" className="section" aria-labelledby="faq-title">
      <div className="wrap faq">
        <h2 id="faq-title" className="h2">Questions</h2>
        <div>
          {config.faq.map((f) => (
            <details key={f.q} className="faq__item">
              <summary>
                {f.q}
                <svg className="faq__icon" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
                  <path d="M3 10h14" />
                  <path className="faq__v" d="M10 3v14" />
                </svg>
              </summary>
              <p className="muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
