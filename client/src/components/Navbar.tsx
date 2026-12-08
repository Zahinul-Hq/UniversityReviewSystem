import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { logoutUser, type SessionUser } from "../lib/api";

type NavbarProps = {
  skipHref?: string;
  active?: "posts" | "profile" | "ratings" | "admin";
  user?: SessionUser | null;
  showSessionActions?: boolean;
  onLogout?: () => Promise<void> | void;
  variant?: "default" | "step";
  stepLabel?: string;
  stepAction?: ReactNode;
};

function ReviewsIcon({ active, size = 17 }: { active: boolean; size?: number }) {
  if (active) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="flex-none"
      >
        <path d="M4 10.2 12 3.8l8 6.4V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-9.8Z" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
    >
      <path d="M4.5 10.5 12 4.5l7.5 6V19.5a1 1 0 0 1-1 1h-4v-5.5h-5v5.5h-4a1 1 0 0 1-1-1v-9Z" />
    </svg>
  );
}

function RatingsIcon({ active, size = 18 }: { active: boolean; size?: number }) {
  if (active) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className="flex-none"
      >
        <path d="M12 3.8 1.8 9.2 12 14.6l8.2-4.35V16.8h1.8V9.2L12 3.8Z" />
        <path d="M5.8 12.9v4.5L12 20.8l6.2-3.4v-4.5L12 16.2l-6.2-3.3Z" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
    >
      <path d="M12 4.5 2.5 9.5 12 14.5l9.5-5L12 4.5Z" />
      <path d="M6.5 11.7V16.6L12 19.6l5.5-3V11.7" />
      <path d="M21 9.8v6.2" />
    </svg>
  );
}

function AdminIcon({ active, size = 16 }: { active: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={active ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
    >
      <path d="M12 3 5 6v6c0 4.6 3 7.8 7 9 4-1.2 7-4.4 7-9V6l-7-3Z" />
      <path
        d="m9.2 12 2 2 3.8-4"
        stroke={active ? "var(--p-bg)" : "currentColor"}
        strokeWidth="1.8"
      />
    </svg>
  );
}

function RateUniversityIcon({
  active,
  size = 17,
}: {
  active: boolean;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? "2.15" : "1.9"}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
    >
      <path d="M12.5 4.5H6a1.8 1.8 0 0 0-1.8 1.8v11.4A1.8 1.8 0 0 0 6 19.5h11.4a1.8 1.8 0 0 0 1.8-1.8v-6.2" />
      <path d="M8.2 11h6.6M8.2 13.8h6.6M8.2 16.6h6.6" />
      <path d="M18 3.5v5.5M15.25 6.25h5.5" />
    </svg>
  );
}

function VerifiedBadge() {
  return (
    <span
      className="inline-flex h-[18px] w-[18px] flex-none items-center justify-center rounded-full bg-accent text-mint-ink"
      aria-label="Verified student"
      title="Verified student"
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
      </svg>
    </span>
  );
}

function LogoutIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

function MenuIcon({ size = 19 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="flex-none"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

/* Display utilities (inline-flex vs hidden sm:inline-flex) are applied per call site so they never collide in Tailwind v4 CSS order */
const OUTLINE_PILL_BASE =
  "items-center justify-center gap-1.5 rounded-full border text-[13px] font-semibold whitespace-nowrap no-underline transition-colors duration-[var(--dur)]";

const OUTLINE_PILL_IDLE =
  "border-[var(--line-strong)] bg-bg text-ink hover:border-ink hover:bg-surface";

const OUTLINE_PILL_ACTIVE = "border-ink bg-surface text-ink";

const PRIMARY_PILL_CLASS =
  "items-center justify-center gap-1.5 rounded-full border border-[var(--p-action)] bg-[var(--p-action)] text-[13px] font-semibold text-[var(--p-action-ink)] whitespace-nowrap no-underline transition-colors duration-[var(--dur)] hover:bg-[color-mix(in_oklab,var(--p-action)_86%,var(--p-bg))]";

const GHOST_PILL_CLASS =
  "items-center justify-center gap-1.5 rounded-full border border-transparent bg-transparent text-[13px] font-semibold text-muted whitespace-nowrap no-underline cursor-pointer transition-colors duration-[var(--dur)] hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-55";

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
  const { pathname } = useLocation();
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  // Close drawer on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Body scroll lock, Escape dismissal, focus management, and desktop resize cleanup
  useEffect(() => {
    document.body.classList.toggle("nav-locked", menuOpen);

    if (menuOpen) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          setMenuOpen(false);
        }
      };

      const desktopQuery =
        typeof window.matchMedia === "function"
          ? window.matchMedia("(min-width: 1024px)")
          : null;
      const handleViewportChange = (event: MediaQueryListEvent) => {
        if (event.matches) {
          setMenuOpen(false);
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      desktopQuery?.addEventListener?.("change", handleViewportChange);
      return () => {
        window.removeEventListener("keydown", handleKeyDown);
        desktopQuery?.removeEventListener?.("change", handleViewportChange);
        document.body.classList.remove("nav-locked");
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      lastTriggerRef.current?.focus();
    }
    return undefined;
  }, [menuOpen]);

  function handleMenuToggle(event: MouseEvent<HTMLButtonElement>): void {
    lastTriggerRef.current = event.currentTarget;
    setMenuOpen((prev) => !prev);
  }

  async function handleLogoutClick(): Promise<void> {
    setLoggingOut(true);
    try {
      setMenuOpen(false);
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
          <Link className="nav__logo" to="/posts" aria-label="UniOpinion home">
            <img
              className="brand-logo"
              src="/assets/logo.png"
              alt=""
              width={32}
              height={32}
            />
            <span>UniOpinion</span>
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

  const showAdmin =
    Boolean(user && user.role === "admin") || active === "admin";
  const isLoggedIn = Boolean(user && user.username);
  const isUnverified = isLoggedIn && !user?.isVerified;
  const isVerified = isLoggedIn && Boolean(user?.isVerified);
  const isOnVerifyEdu = pathname === "/verify-edu";
  const isOnRateUniversity = pathname === "/rate-university";
  const showVerifyCta = isUnverified && !isOnVerifyEdu;
  const showTabletMenuButton = showSessionActions || showAdmin;

  const ratePillStateClass = isOnRateUniversity
    ? OUTLINE_PILL_ACTIVE
    : OUTLINE_PILL_IDLE;
  const profilePillStateClass =
    active === "profile" ? OUTLINE_PILL_ACTIVE : OUTLINE_PILL_IDLE;

  const desktopNavLinkClass = (isCurrent: boolean) =>
    `h-full items-center gap-1.5 border-b-2 text-[14px] font-semibold whitespace-nowrap no-underline transition-colors duration-[var(--dur)] ${
      isCurrent
        ? "border-ink text-ink"
        : "border-transparent text-muted hover:text-ink"
    }`;

  const mobileTabClass = (isCurrent: boolean) =>
    `flex flex-1 h-[44px] -mb-px items-center justify-center border-b-2 transition-colors duration-[var(--dur)] ${
      isCurrent
        ? "border-ink text-ink"
        : "border-transparent text-muted hover:bg-surface/60 hover:text-ink"
    }`;

  const mobileMenuTabActive = menuOpen || active === "admin";

  return (
    <>
      <header className="nav max-sm:border-b-0">
        {/* Row 1: Identity, Inline Nav (Tablet/Desktop), Right Actions (all viewports) */}
        <div className="h-[52px] border-b border-[var(--line)] sm:h-full sm:border-b-0">
          <div className="wrap flex h-full items-center justify-between gap-2 sm:gap-4 lg:gap-6">
            <a className="skip-link" href={skipHref}>
              Skip to content
            </a>

            {/* Brand & Inline Primary Nav (Tablet >=640px & Desktop >=1024px) */}
            <div className="flex h-full min-w-0 items-center gap-3.5 md:gap-5 lg:gap-8">
              <Link
                className="nav__logo"
                to="/posts"
                aria-label="UniOpinion home"
              >
                <img
                  className="brand-logo"
                  src="/assets/logo.png"
                  alt=""
                  width={32}
                  height={32}
                />
                <span>UniOpinion</span>
              </Link>

              <nav
                aria-label="Main"
                className="hidden h-full items-center gap-3.5 sm:flex md:gap-5 lg:gap-6"
              >
                <Link
                  className={`inline-flex ${desktopNavLinkClass(active === "posts")}`}
                  to="/posts"
                  aria-current={active === "posts" ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  <ReviewsIcon active={active === "posts"} />
                  <span>Reviews</span>
                </Link>
                <Link
                  className={`inline-flex ${desktopNavLinkClass(active === "ratings")}`}
                  to="/university-reviews"
                  aria-current={active === "ratings" ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  <RatingsIcon active={active === "ratings"} />
                  <span>Ratings</span>
                </Link>
                {showAdmin ? (
                  <Link
                    className={`hidden lg:inline-flex ${desktopNavLinkClass(active === "admin")}`}
                    to="/admin"
                    aria-current={active === "admin" ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    <AdminIcon active={active === "admin"} />
                    <span>Admin</span>
                  </Link>
                ) : null}
              </nav>
            </div>

            {/* Right Actions + Tablet Menu Trigger */}
            <div
              className="flex flex-none items-center gap-1.5 sm:gap-2"
              id="nav-actions"
            >
              {showSessionActions ? (
                isLoggedIn && user?.username ? (
                  <>
                    {/* Rate university: hidden on mobile Row 1 (lives in Row 2 Tab 3); icon-only 640-767px; icon+Rate 768-1023px; full label >=1024px */}
                    <Link
                      to="/rate-university"
                      aria-current={isOnRateUniversity ? "page" : undefined}
                      aria-label="Rate university"
                      title="Rate university"
                      onClick={() => setMenuOpen(false)}
                      className={`hidden sm:inline-flex ${OUTLINE_PILL_BASE} ${ratePillStateClass} uo-nav-tap sm:h-10 sm:w-10 sm:p-0 md:w-auto md:px-3 lg:h-9 lg:px-3.5`}
                    >
                      <RateUniversityIcon active={isOnRateUniversity} size={16} />
                      <span className="hidden md:inline">
                        Rate
                        <span className="hidden lg:inline"> university</span>
                      </span>
                    </Link>

                    {/* Unverified primary CTA (all viewports, hidden on /verify-edu) */}
                    {showVerifyCta ? (
                      <Link
                        to="/verify-edu"
                        onClick={() => setMenuOpen(false)}
                        className={`inline-flex ${PRIMARY_PILL_CLASS} uo-nav-tap h-9 px-3.5 max-[359px]:px-2.5 max-[359px]:text-[12px] sm:h-10 sm:px-3.5 lg:h-9 lg:px-4`}
                      >
                        Get verified
                      </Link>
                    ) : null}

                    {/* Profile chip: always visible on Desktop; replaces Get verified on Tablet & Mobile when verified (or on /verify-edu) */}
                    <Link
                      to="/profile"
                      aria-current={active === "profile" ? "page" : undefined}
                      title="View your profile"
                      onClick={() => setMenuOpen(false)}
                      className={`${
                        showVerifyCta ? "hidden lg:inline-flex" : "inline-flex"
                      } ${OUTLINE_PILL_BASE} ${profilePillStateClass} uo-nav-tap h-9 max-w-[172px] px-3.5 max-[359px]:max-w-[144px] max-[359px]:px-2.5 max-[359px]:text-[12px] sm:h-10 sm:max-w-[152px] sm:px-3 lg:h-9 lg:max-w-[168px] lg:px-3.5`}
                    >
                      <span className="truncate">@{user.username}</span>
                      {isVerified ? <VerifiedBadge /> : null}
                    </Link>

                    {/* Desktop-only Log out button (lives in drawer below 1024px) */}
                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={() => {
                        void handleLogoutClick();
                      }}
                      className={`hidden lg:inline-flex ${GHOST_PILL_CLASS} h-9 px-3`}
                    >
                      <LogoutIcon />
                      <span>Log out</span>
                    </button>
                  </>
                ) : (
                  <>
                    {/* Guest Rate button (Tablet & Desktop; Mobile has Row 2 Tab 3) */}
                    <Link
                      to="/rate-university"
                      aria-current={isOnRateUniversity ? "page" : undefined}
                      aria-label="Rate university"
                      title="Rate university"
                      onClick={() => setMenuOpen(false)}
                      className={`hidden sm:inline-flex ${OUTLINE_PILL_BASE} ${ratePillStateClass} uo-nav-tap sm:h-10 sm:w-10 sm:p-0 md:w-auto md:px-3 lg:h-9 lg:px-3.5`}
                    >
                      <RateUniversityIcon active={isOnRateUniversity} size={16} />
                      <span className="hidden md:inline">
                        Rate
                        <span className="hidden lg:inline"> university</span>
                      </span>
                    </Link>

                    {/* Guest desktop-only Log in */}
                    <Link
                      to="/"
                      onClick={() => setMenuOpen(false)}
                      className={`hidden lg:inline-flex ${GHOST_PILL_CLASS} h-9 px-3.5`}
                    >
                      Log in
                    </Link>

                    {/* Guest Create account (all viewports) */}
                    <Link
                      to="/#signup"
                      onClick={() => setMenuOpen(false)}
                      className={`inline-flex ${PRIMARY_PILL_CLASS} uo-nav-tap h-9 px-3.5 max-[359px]:px-2.5 max-[359px]:text-[12px] sm:h-10 sm:px-3.5 lg:h-9 lg:px-4`}
                    >
                      Create account
                    </Link>
                  </>
                )
              ) : null}

              {/* Tablet Menu Button (640-1023px only; Mobile uses Row 2 Tab 4) */}
              {showTabletMenuButton ? (
                <button
                  type="button"
                  aria-expanded={menuOpen}
                  aria-controls="mobile-nav-drawer"
                  aria-label="Open navigation menu"
                  onClick={handleMenuToggle}
                  className={`hidden sm:inline-flex lg:hidden ${OUTLINE_PILL_BASE} ${OUTLINE_PILL_IDLE} uo-nav-tap h-10 w-10 cursor-pointer p-0`}
                >
                  {menuOpen ? <CloseIcon /> : <MenuIcon size={18} />}
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Row 2 (Mobile <640px only): Equal-Width Icon Tab Bar (uses flex instead of .grid to avoid system.css .grid > * rules) */}
        <nav
          aria-label="Mobile quick navigation"
          className="flex h-[44px] w-full border-b border-[var(--line)] bg-bg sm:hidden"
        >
          <Link
            to="/posts"
            aria-label="Reviews"
            title="Reviews"
            aria-current={active === "posts" ? "page" : undefined}
            onClick={() => setMenuOpen(false)}
            className={mobileTabClass(active === "posts")}
          >
            <ReviewsIcon active={active === "posts"} size={20} />
          </Link>

          <Link
            to="/university-reviews"
            aria-label="Ratings"
            title="Ratings"
            aria-current={active === "ratings" ? "page" : undefined}
            onClick={() => setMenuOpen(false)}
            className={mobileTabClass(active === "ratings")}
          >
            <RatingsIcon active={active === "ratings"} size={21} />
          </Link>

          {showSessionActions ? (
            <Link
              to="/rate-university"
              aria-label="Rate university"
              title="Rate university"
              aria-current={isOnRateUniversity ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
              className={mobileTabClass(isOnRateUniversity)}
            >
              <RateUniversityIcon active={isOnRateUniversity} size={20} />
            </Link>
          ) : null}

          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label="Menu"
            title="Menu"
            onClick={handleMenuToggle}
            className={`${mobileTabClass(mobileMenuTabActive)} cursor-pointer border-x-0 border-t-0 bg-transparent p-0`}
          >
            <MenuIcon size={20} />
          </button>
        </nav>
      </header>

      {/* Responsive Navigation Drawer: Full-screen on Mobile (<640px), 320px Right Slide-over on Tablet (640-1023px) */}
      {menuOpen ? (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-[60] lg:hidden"
        >
          {/* Tablet backdrop */}
          <div
            aria-hidden="true"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 hidden bg-black/25 sm:block"
          />

          {/* Drawer panel */}
          <div className="uo-drawer-enter fixed inset-0 flex flex-col justify-between bg-bg sm:left-auto sm:w-[320px] sm:max-w-[85vw] sm:border-l sm:border-[var(--line)] sm:shadow-xl">
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Drawer Header */}
              <div className="flex h-[52px] flex-none items-center justify-between border-b border-[var(--line)] px-[var(--gut)] sm:h-[var(--nav)] sm:px-5">
                <Link
                  className="nav__logo sm:hidden"
                  to="/posts"
                  aria-label="UniOpinion home"
                  onClick={() => setMenuOpen(false)}
                >
                  <img
                    className="brand-logo"
                    src="/assets/logo.png"
                    alt=""
                    width={32}
                    height={32}
                  />
                  <span>UniOpinion</span>
                </Link>
                <span className="hidden text-[15px] font-semibold text-ink sm:inline">
                  {showSessionActions ? "Navigation & account" : "Navigation"}
                </span>

                <button
                  ref={closeButtonRef}
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMenuOpen(false)}
                  className={`inline-flex ${OUTLINE_PILL_BASE} ${OUTLINE_PILL_IDLE} uo-nav-tap h-9 w-9 cursor-pointer p-0 sm:h-10 sm:w-10`}
                >
                  <CloseIcon />
                </button>
              </div>

              {/* Drawer Links & Rate Action */}
              <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-[var(--gut)] py-3 sm:px-5">
                <nav
                  aria-label="Mobile navigation"
                  className="flex flex-col divide-y divide-[var(--line)]"
                >
                  <Link
                    to="/posts"
                    aria-current={active === "posts" ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`flex min-h-[52px] items-center justify-between py-3 text-[16px] no-underline transition-colors ${
                      active === "posts"
                        ? "font-semibold text-ink"
                        : "font-medium text-muted hover:text-ink"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <ReviewsIcon active={active === "posts"} size={18} />
                      <span
                        className={
                          active === "posts"
                            ? "border-b-2 border-ink pb-0.5"
                            : undefined
                        }
                      >
                        Reviews
                      </span>
                    </span>
                    <span
                      className={active === "posts" ? "text-ink" : "text-muted"}
                    >
                      <ChevronRightIcon />
                    </span>
                  </Link>

                  <Link
                    to="/university-reviews"
                    aria-current={active === "ratings" ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`flex min-h-[52px] items-center justify-between py-3 text-[16px] no-underline transition-colors ${
                      active === "ratings"
                        ? "font-semibold text-ink"
                        : "font-medium text-muted hover:text-ink"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <RatingsIcon active={active === "ratings"} size={19} />
                      <span
                        className={
                          active === "ratings"
                            ? "border-b-2 border-ink pb-0.5"
                            : undefined
                        }
                      >
                        Ratings
                      </span>
                    </span>
                    <span
                      className={
                        active === "ratings" ? "text-ink" : "text-muted"
                      }
                    >
                      <ChevronRightIcon />
                    </span>
                  </Link>

                  {showAdmin ? (
                    <Link
                      to="/admin"
                      aria-current={active === "admin" ? "page" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={`flex min-h-[52px] items-center justify-between py-3 text-[16px] no-underline transition-colors ${
                        active === "admin"
                          ? "font-semibold text-ink"
                          : "font-medium text-muted hover:text-ink"
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <AdminIcon active={active === "admin"} size={18} />
                        <span
                          className={
                            active === "admin"
                              ? "border-b-2 border-ink pb-0.5"
                              : undefined
                          }
                        >
                          Admin
                        </span>
                      </span>
                      <span
                        className={
                          active === "admin" ? "text-ink" : "text-muted"
                        }
                      >
                        <ChevronRightIcon />
                      </span>
                    </Link>
                  ) : null}
                </nav>

                {showSessionActions ? (
                  <Link
                    to="/rate-university"
                    aria-current={isOnRateUniversity ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`inline-flex ${OUTLINE_PILL_BASE} ${ratePillStateClass} min-h-[44px] w-full px-4 text-[14px]`}
                  >
                    <RateUniversityIcon active={isOnRateUniversity} size={17} />
                    <span>Rate university</span>
                  </Link>
                ) : null}
              </div>
            </div>

            {/* Drawer Account Footer */}
            {showSessionActions ? (
              <div className="flex flex-none flex-col gap-2.5 border-t border-[var(--line)] bg-bg px-[var(--gut)] py-4 pb-[calc(16px+env(safe-area-inset-bottom))] sm:px-5">
                {isLoggedIn && user?.username ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to="/profile"
                        aria-current={active === "profile" ? "page" : undefined}
                        title="View your profile"
                        onClick={() => setMenuOpen(false)}
                        className={`inline-flex ${OUTLINE_PILL_BASE} ${profilePillStateClass} min-h-[44px] min-w-0 max-w-[65%] px-4 text-[14px]`}
                      >
                        <span className="truncate">@{user.username}</span>
                        {isVerified ? <VerifiedBadge /> : null}
                      </Link>

                      <button
                        type="button"
                        disabled={loggingOut}
                        onClick={() => {
                          void handleLogoutClick();
                        }}
                        className={`inline-flex ${GHOST_PILL_CLASS} min-h-[44px] px-3.5 text-[14px]`}
                      >
                        <LogoutIcon />
                        <span>Log out</span>
                      </button>
                    </div>

                    {showVerifyCta ? (
                      <Link
                        to="/verify-edu"
                        onClick={() => setMenuOpen(false)}
                        className={`inline-flex ${PRIMARY_PILL_CLASS} min-h-[44px] w-full px-4 text-[14px]`}
                      >
                        Get verified
                      </Link>
                    ) : null}
                  </>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Link
                      to="/#signup"
                      onClick={() => setMenuOpen(false)}
                      className={`inline-flex ${PRIMARY_PILL_CLASS} min-h-[44px] w-full px-4 text-[14px]`}
                    >
                      Create account
                    </Link>
                    <Link
                      to="/"
                      onClick={() => setMenuOpen(false)}
                      className={`inline-flex ${GHOST_PILL_CLASS} min-h-[44px] w-full px-4 text-[14px]`}
                    >
                      Log in
                    </Link>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
