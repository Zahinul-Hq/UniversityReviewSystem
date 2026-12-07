import { Link } from "react-router-dom";

type FooterProps = {
  isAuthPage?: boolean;
};

export function Footer({ isAuthPage = false }: FooterProps) {
  return (
    <footer
      className="footer footer--dark ground-inverse uniopinion-footer"
      id="site-footer"
      aria-label="Site footer"
    >
      <div className="wrap">
        <div className="uniopinion-footer__grid [display:grid] grid-cols-2 gap-x-6 gap-y-7 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-8">
          <div className="col-span-2 flex flex-col gap-3 lg:col-span-4">
            <Link className="nav__logo w-fit" to="/posts" aria-label="UniOpinion home">
              <img
                className="brand-logo"
                src="/assets/logo.png"
                alt=""
                width={32}
                height={32}
              />
              <span>UniOpinion</span>
            </Link>
            <p className="max-w-[30ch] text-[length:var(--t-small)] leading-[1.55] text-[var(--muted)]">
              Pseudonymous student reviews and structured 1–5 campus ratings.
            </p>
          </div>

          <nav className="uniopinion-footer__col lg:col-span-2" aria-label="Platform">
            <h3>Platform</h3>
            <ul>
              <li>
                <Link to="/posts">Community reviews</Link>
              </li>
              <li>
                <Link to="/university-reviews">University ratings</Link>
              </li>
              <li>
                <Link to="/rate-university">Rate university</Link>
              </li>
            </ul>
          </nav>

          <nav className="uniopinion-footer__col lg:col-span-2" aria-label="Resources">
            <h3>Resources</h3>
            <ul>
              <li>
                <Link to="/about">About UniOpinion</Link>
              </li>
              <li>
                <Link to="/rules">Community rules</Link>
              </li>
              <li>
                <Link to="/rules#verification">Verification rules</Link>
              </li>
            </ul>
          </nav>

          <nav className="uniopinion-footer__col lg:col-span-2" aria-label="Legal">
            <h3>Legal</h3>
            <ul>
              <li>
                <Link to="/privacy">Privacy policy</Link>
              </li>
              <li>
                <Link to="/terms">Terms of service</Link>
              </li>
            </ul>
          </nav>

          <nav className="uniopinion-footer__col lg:col-span-2" aria-label="Account">
            <h3>Account</h3>
            <ul>
              <li>
                {isAuthPage ? (
                  <a href="#account-panel">Sign in</a>
                ) : (
                  <Link to="/">Sign in</Link>
                )}
              </li>
              <li>
                <Link to="/forgot-password">Reset password</Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="footer__legal uniopinion-footer__legal">
          <span>&copy; 2026 UniOpinion</span>
          <span>support@uniopinion.example</span>
        </div>
      </div>
    </footer>
  );
}
