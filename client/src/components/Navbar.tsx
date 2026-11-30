import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutUser, type SessionUser } from "../lib/api";

type NavbarProps = {
  skipHref?: string;
  active?: "posts" | "my-posts" | "ratings" | "admin";
  user?: SessionUser | null;
  showSessionActions?: boolean;
  onLogout?: () => Promise<void> | void;
  variant?: "default" | "step";
  stepLabel?: string;
  stepAction?: ReactNode;
};

export function Navbar({
  skipHref = "#top",
  active,
  user = null,
  showSessionActions = false,
  onLogout,
  variant = "default",
  stepLabel,
  stepAction,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    document.body.classList.toggle("nav-locked", menuOpen);
    if (!menuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.classList.remove("nav-locked");
    };
  }, [menuOpen]);

  async function handleLogoutClick(): Promise<void> {
    setLoggingOut(true);
    try {
      if (onLogout) {
        await onLogout();
        return;
      }
      await logoutUser();
      navigate("/");
    } catch {
      window.location.reload();
    } finally {
      setLoggingOut(false);
    }
  }

  if (variant === "step") {
    return (
      <header className="nav nav--step">
        <div className="wrap nav__bar">
          <a className="skip-link" href={skipHref}>
            Skip to content
          </a>
          <Link className="nav__logo" to="/posts" aria-label="Chirpy home">
            <img
              className="brand-logo"
              src="/assets/logo.png"
              alt=""
              width={32}
              height={32}
            />
            <span>Chirpy</span>
          </Link>
          <div className="nav__actions">
            {stepLabel ? (
              <span className="account-nav-step mono text-[13px] text-muted">
                {stepLabel}
              </span>
            ) : null}
            {stepAction}
          </div>
        </div>
      </header>
    );
  }

  const showMyPosts = Boolean(user) || active === "my-posts";
  const showAdmin = Boolean(user && user.role === "admin") || active === "admin";

  return (
    <header className={menuOpen ? "nav is-open" : "nav"}>
      <div className="wrap nav__bar">
        <a className="skip-link" href={skipHref}>
          Skip to content
        </a>
        <Link className="nav__logo" to="/posts" aria-label="Chirpy home">
          <img
            className="brand-logo"
            src="/assets/logo.png"
            alt=""
            width={32}
            height={32}
          />
          <span>Chirpy</span>
        </Link>
        <nav className="nav__links" aria-label="Main">
          <div className="nav__item">
            <Link
              className="nav__link"
              to="/posts"
              aria-current={active === "posts" ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              Reviews
            </Link>
          </div>
          {showMyPosts ? (
            <div className="nav__item">
              <Link
                className="nav__link"
                to="/my-posts"
                aria-current={active === "my-posts" ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
              >
                My posts
              </Link>
            </div>
          ) : null}
          <div className="nav__item">
            <Link
              className="nav__link"
              to="/university-reviews"
              aria-current={active === "ratings" ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              Ratings
            </Link>
          </div>
          <div className="nav__item" hidden={!showAdmin}>
            <Link
              className="nav__link"
              to="/admin"
              aria-current={active === "admin" ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              Admin
            </Link>
          </div>
        </nav>

        {showSessionActions ? (
          <div className="nav__actions" id="nav-actions">
            {user && user.username ? (
              <>
                {!user.isVerified ? (
                  <Link
                    className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-full border border-[color-mix(in_oklab,#1c6b43_32%,var(--line))] bg-[color-mix(in_oklab,var(--p-accent)_32%,var(--p-bg))] px-3 text-[14px] font-semibold text-mint-ink no-underline transition-colors hover:border-[color-mix(in_oklab,#1c6b43_52%,var(--line))] hover:bg-[color-mix(in_oklab,var(--p-accent)_55%,var(--p-bg))]"
                    to="/verify-edu"
                    onClick={() => setMenuOpen(false)}
                  >
                    Verify student
                  </Link>
                ) : null}
                <span
                  className="nav__link nav__user"
                  title={user.isVerified ? "Verified student" : "Profile coming soon"}
                >
                  @{user.username}
                  {user.isVerified ? (
                    <span
                      className="inline-flex h-[18px] w-[18px] flex-none items-center justify-center rounded-full bg-accent text-mint-ink"
                      aria-label="Verified student"
                      title="Verified student"
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      </svg>
                    </span>
                  ) : null}
                </span>
                <button
                  className="btn btn--secondary"
                  type="button"
                  disabled={loggingOut}
                  onClick={() => {
                    void handleLogoutClick();
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  className="nav__link"
                  to="/"
                  onClick={() => setMenuOpen(false)}
                >
                  Log in
                </Link>
                <Link
                  className="btn btn--primary"
                  to="/#signup"
                  onClick={() => setMenuOpen(false)}
                >
                  Create account
                </Link>
              </>
            )}
          </div>
        ) : null}

        <button
          className="nav__toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-label="Menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? (
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path
                d="M4 4l10 10M14 4L4 14"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path
                d="M2 5h14M2 13h14"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>
      </div>
    </header>
  );
}
