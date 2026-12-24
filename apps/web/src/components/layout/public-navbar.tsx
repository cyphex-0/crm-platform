import type { ReactNode } from "react";
import Link from "next/link";
import { BizPilotLogo } from "./bizpilot-logo";
import {
  PublicNavbarAuthActions,
  PublicNavbarMobileMenu,
  PublicNavbarPageLinks,
  PublicNavbarScrollSpyLinks,
  PublicStickyHeader,
  type PublicNavItem,
} from "./public-navbar-client";

const PUBLIC_NAV_SECTIONS = [
  { id: "why-bizpilot", label: "Why" },
  { id: "sectors", label: "Sectors" },
  { id: "roles", label: "Roles" },
  { id: "lead-management", label: "Features" },
  { id: "analytics-forecasting", label: "Analytics" },
  { id: "security", label: "Security" },
] as const;

const HOME_NAV_ITEMS: readonly PublicNavItem[] = PUBLIC_NAV_SECTIONS.map(({ id, label }) => ({
  href: `#${id}`,
  label,
}));

const PAGE_NAV_ITEMS: readonly PublicNavItem[] = PUBLIC_NAV_SECTIONS.map(({ id, label }) => ({
  href: `/#${id}`,
  label,
}));

function PublicNavbarShell({
  desktopNav,
  mobileItems,
  showProgress = false,
}: {
  desktopNav: ReactNode;
  mobileItems: readonly PublicNavItem[];
  showProgress?: boolean;
}) {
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

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {desktopNav}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <PublicNavbarAuthActions desktopBreakpoint="lg" />
            <PublicNavbarMobileMenu items={mobileItems} desktopBreakpoint="lg" />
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
      mobileItems={HOME_NAV_ITEMS}
      desktopNav={<PublicNavbarScrollSpyLinks items={HOME_NAV_ITEMS} />}
    />
  );
}

export function AuthNavbar() {
  return (
    <PublicNavbarShell
      mobileItems={PAGE_NAV_ITEMS}
      desktopNav={<PublicNavbarPageLinks items={PAGE_NAV_ITEMS} />}
    />
  );
}
