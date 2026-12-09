import { config } from "@/config";

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer__cols">
        <p className="footer__mark">{config.brandName}</p>
        <ul>
          <li><a href={`mailto:${config.email}`}>{config.email}</a></li>
          <li><a href={`tel:${config.phone.replace(/[^+\d]/g, "")}`}>{config.phone}</a></li>
          <li><a href={config.instagram} target="_blank" rel="noopener noreferrer">Instagram {config.instagramHandle}</a></li>
        </ul>
      </div>
      <p className="wrap muted footer__legal">© {new Date().getFullYear()} {config.brandName}. {config.legal}</p>
    </footer>
  );
}
