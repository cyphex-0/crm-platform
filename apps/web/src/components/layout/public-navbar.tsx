import Link from "next/link";
import type { ReactNode } from "react";
import { BizPilotLogo } from "./bizpilot-logo";
import {
  PublicNavbarAuthActions,
  PublicNavbarMobileMenu,
  PublicNavbarScrollSpyLinks,
  PublicStickyHeader,
  type PublicNavItem,
} from "./public-navbar-client";

const HOME_NAV_ITEMS: readonly PublicNavItem[] = [
  { href: "#why-bizpilot", label: "Why" },
  { href: "#sectors", label: "Sectors" },
  { href: "#roles", label: "Roles" },
  { href: "#lead-management", label: "Features" },
  { href: "#analytics-forecasting", label: "Analytics" },
  { href: "#security", label: "Security" },
];

const AUTH_NAV_ITEMS: readonly PublicNavItem[] = [{ href: "/", label: "Home" }];

const DESKTOP_NAV_LINK_CLASS =
  "inline-flex h-9 items-center whitespace-nowrap rounded-md px-2.5 lg:px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1";

function PublicNavbarShell({
  desktopNav,
  mobileItems,
  showProgress = false,
  desktopBreakpoint = "md",
}: {
  desktopNav: ReactNode;
  mobileItems: readonly PublicNavItem[];
  showProgress?: boolean;
  desktopBreakpoint?: "md" | "lg";
}) {
  const desktopNavClass =
    desktopBreakpoint === "lg"
      ? "hidden items-center gap-1 lg:flex"
      : "hidden items-center gap-1 md:flex";

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
      >
        Skip to main content
      </a>

      <PublicStickyHeader showProgress={showProgress}>
        <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            aria-label="BizPilot home"
            className="shrink-0 rounded-md py-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <BizPilotLogo />
          </Link>

          <nav aria-label="Primary navigation" className={desktopNavClass}>
            {desktopNav}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <PublicNavbarAuthActions desktopBreakpoint={desktopBreakpoint} />
            <PublicNavbarMobileMenu items={mobileItems} desktopBreakpoint={desktopBreakpoint} />
          </div>
        </div>
      </PublicStickyHeader>
    </>
  );
}

export function HomeNavbar() {
  return (
    <PublicNavbarShell
      showProgress
      desktopBreakpoint="lg"
      mobileItems={HOME_NAV_ITEMS}
      desktopNav={<PublicNavbarScrollSpyLinks items={HOME_NAV_ITEMS} />}
    />
  );
}

export function AuthNavbar() {
  return (
    <PublicNavbarShell
      mobileItems={AUTH_NAV_ITEMS}
      desktopNav={
        <Link href="/" className={DESKTOP_NAV_LINK_CLASS}>
          Home
        </Link>
      }
    />
  );
}
