"use client";

import {
  BarChart3,
  Building2,
  BriefcaseBusiness,
  CheckSquare,
  ContactRound,
  GitBranch,
  History,
  Kanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Route,
  Settings,
  SlidersHorizontal,
  Target,
  Trash2,
  UserRoundPlus,
  Users,
  Webhook,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useWorkspaceSummaryQuery } from "../../graphql/generated";
import { Permission, hasPermission, type PermissionType } from "../../lib/permissions";
import { useAuth } from "../../providers/auth-provider";
import { useSocket } from "../../providers/socket-provider";
import { Badge, Button, SkeletonTable } from "../ui";
import { GlobalSearchTrigger } from "../crm/global-search-modal";
import { NotificationBell } from "./notification-bell";
import { OrgLogoImage } from "./org-logo-image";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  requiredPermission?: PermissionType;
  exact?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Workspace", icon: LayoutDashboard, exact: true },
  {
    href: "/leads",
    label: "Leads",
    icon: UserRoundPlus,
    requiredPermission: Permission.LEADS_READ,
  },
  {
    href: "/contacts",
    label: "Contacts",
    icon: ContactRound,
    requiredPermission: Permission.CONTACTS_READ,
  },
  {
    href: "/companies",
    label: "Companies",
    icon: Building2,
    requiredPermission: Permission.COMPANIES_READ,
  },
  {
    href: "/pipeline",
    label: "Pipeline",
    icon: Kanban,
    requiredPermission: Permission.DEALS_READ,
  },
  {
    href: "/deals",
    label: "Deals",
    icon: BriefcaseBusiness,
    requiredPermission: Permission.DEALS_READ,
  },
  {
    href: "/tasks",
    label: "Tasks",
    icon: CheckSquare,
    requiredPermission: Permission.TASKS_READ,
  },
  {
    href: "/catalog",
    label: "Catalog",
    icon: Package,
    requiredPermission: Permission.CATALOG_READ,
  },
  {
    href: "/email-templates",
    label: "Email Templates",
    icon: Mail,
    requiredPermission: Permission.EMAIL_TEMPLATES_READ,
  },
  {
    href: "/quotas",
    label: "Quotas",
    icon: Target,
    requiredPermission: Permission.QUOTAS_READ,
  },
  {
    href: "/analytics",
    label: "Analytics",
    icon: BarChart3,
    requiredPermission: Permission.ANALYTICS_READ,
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    requiredPermission: Permission.ORG_SETTINGS_READ,
    exact: true,
  },
  {
    href: "/settings/users",
    label: "Team & Users",
    icon: Users,
    requiredPermission: Permission.USERS_READ,
  },
  {
    href: "/settings/pipeline",
    label: "Pipeline & Reasons",
    icon: GitBranch,
    requiredPermission: Permission.ORG_SETTINGS_READ,
  },
  {
    href: "/settings/routing",
    label: "Lead Routing",
    icon: Route,
    requiredPermission: Permission.ROUTING_READ,
  },
  {
    href: "/settings/scoring",
    label: "Lead Scoring",
    icon: SlidersHorizontal,
    requiredPermission: Permission.SCORING_READ,
  },
  {
    href: "/settings/web-forms",
    label: "Web Forms",
    icon: Webhook,
    requiredPermission: Permission.WEBFORMS_READ,
  },
  {
    href: "/audit-log",
    label: "Audit Log",
    icon: History,
    requiredPermission: Permission.AUDIT_LOG_READ,
  },
  {
    href: "/recycle-bin",
    label: "Recycle Bin",
    icon: Trash2,
    requiredPermission: Permission.RECYCLE_BIN_READ,
  },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, status, logout } = useAuth();
  const { connected } = useSocket();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const { data } = useWorkspaceSummaryQuery({
    skip: status !== "authenticated",
    fetchPolicy: "cache-and-network",
  });

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || "/dashboard")}`);
    }
  }, [status, router, pathname]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-background p-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-12 w-64 animate-pulse rounded-md bg-muted" />
          <SkeletonTable rows={4} columns={3} />
        </div>
      </div>
    );
  }

  if (status === "unauthenticated" || !user) {
    return null;
  }

  const activeUser = data?.me ?? user;
  const org = data?.organizationProfile;
  const orgName = org?.name ?? "Workspace";

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.requiredPermission || hasPermission(activeUser.role, item.requiredPermission),
  );

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside
          aria-label="Workspace navigation"
          className="hidden w-64 shrink-0 border-r border-border bg-card lg:flex lg:flex-col"
        >
          <div className="flex h-16 items-center gap-3 border-b border-border px-5">
            <OrgLogoImage
              organizationName={orgName}
              hasLogo={Boolean(org?.hasLogo)}
              cacheKey={org?.logoStorageKey ?? org?.updatedAt ?? null}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{orgName}</p>
              <p className="truncate text-xs text-muted-foreground" translate="no">
                {org?.slug ?? "bizpilot"}
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-border p-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">BizPilot CRM</span>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer Navigation */}
        {mobileNavOpen ? (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <aside
              aria-label="Mobile workspace navigation"
              className="relative z-50 flex w-64 max-w-[80vw] flex-col border-r border-border bg-card"
            >
              <div className="flex h-16 items-center justify-between border-b border-border px-4">
                <span className="truncate text-sm font-semibold">{orgName}</span>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto p-3">
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        isActive
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              <div className="space-y-3 border-t border-border p-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {activeUser.fullName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{activeUser.email}</p>
                  </div>
                  <Badge
                    variant={activeUser.role === "ADMIN" ? "primary" : "neutral"}
                    className="shrink-0"
                  >
                    {activeUser.role}
                  </Badge>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setMobileNavOpen(false);
                    void handleLogout();
                  }}
                  aria-label="Log out"
                  className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Log out</span>
                </Button>
              </div>
            </aside>
          </div>
        ) : null}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border bg-card px-3 sm:gap-4 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileNavOpen(true)}
                className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-2 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="flex min-w-0 items-center gap-2 lg:hidden">
                <OrgLogoImage
                  organizationName={orgName}
                  hasLogo={Boolean(org?.hasLogo)}
                  cacheKey={org?.logoStorageKey ?? org?.updatedAt ?? null}
                />
                <span className="truncate text-sm font-semibold">{orgName}</span>
              </div>
              <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${connected ? "bg-success" : "bg-warning"}`}
                />
                <span>{connected ? "Realtime connected" : "Realtime standby"}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              <GlobalSearchTrigger />
              <NotificationBell />
              <div className="hidden min-w-0 text-right sm:block">
                <p className="truncate text-sm font-medium text-foreground">
                  {activeUser.fullName}
                </p>
                <p className="truncate text-xs text-muted-foreground">{activeUser.email}</p>
              </div>
              <Badge
                variant={activeUser.role === "ADMIN" ? "primary" : "neutral"}
                className="hidden sm:inline-flex"
              >
                {activeUser.role}
              </Badge>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleLogout()}
                aria-label="Log out"
                title="Log out"
                className="shrink-0 whitespace-nowrap px-2 text-destructive hover:bg-destructive/10 hover:text-destructive sm:px-3"
              >
                <LogOut className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </div>
          </header>

          <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
