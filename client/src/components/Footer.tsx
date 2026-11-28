import type { MouseEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowIcon } from "./FormField";

type FooterProps = {
  heading: string;
  lead: string;
  ctaLabel: string;
  ctaTo: string;
  ctaId?: string;
  onCtaClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  isAuthPage?: boolean;
};

export function Footer({
  heading,
  lead,
  ctaLabel,
  ctaTo,
  ctaId,
  onCtaClick,
  isAuthPage = false,
}: FooterProps) {
  return (
    <footer
      className="footer closing footer--dark ground-inverse account-footer"
      id="contact"
      aria-labelledby="close-h"
    >
      <div className="wrap">
        <div className="closing__cta close--type">
          <div className="section-head">
            <h2 id="close-h">{heading}</h2>
            <p className="t-lead">{lead}</p>
          </div>
          {onCtaClick ? (
            <a
              className="btn btn--primary btn--xl"
              href={ctaTo}
              id={ctaId}
              onClick={onCtaClick}
            >
              {ctaLabel}
              <ArrowIcon />
            </a>
          ) : (
            <Link className="btn btn--primary btn--xl" to={ctaTo} id={ctaId}>
              {ctaLabel}
              <ArrowIcon />
            </Link>
          )}
        </div>
        <div className="closing__links">
          <div className="grid">
            <div className="span-6 stack-4">
              <a className="nav__logo" href="#top">
                <img
                  className="brand-logo"
                  src="/assets/logo.png"
                  alt=""
                  width={32}
                  height={32}
                />
                <span>Chirpy</span>
              </a>
              <p className="footer__lede">
                Anonymous university reviews and structured campus ratings by
                students.
              </p>
            </div>
            <div className="span-3 start-7 footer__col">
              <h3>Platform</h3>
              <ul>
                <li>
                  <Link to="/posts">Community reviews</Link>
                </li>
                <li>
                  <Link to="/university-reviews">University ratings</Link>
                </li>
                <li>
                  <Link to="/rate-university">Rate your university</Link>
                </li>
              </ul>
            </div>
            <div className="span-3 start-10 footer__col">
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
                <li>
                  {isAuthPage ? (
                    <a href="#verification">Verification rules</a>
                  ) : (
                    <Link to="/#verification">Verification rules</Link>
                  )}
                </li>
              </ul>
            </div>
          </div>
          <div className="footer__legal">
            <span>&copy; 2026 Chirpy</span>
            <div className="socials" />
          </div>
        </div>
      </div>
    </footer>
  );
}
