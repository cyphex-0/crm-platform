"use client";

import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { useAuth } from "../../providers/auth-provider";

export interface PublicNavItem {
  href: string;
  label: string;
}

function isHashHref(href: string): boolean {
  return href.startsWith("#");
}

export function PublicStickyHeader({
  showProgress = false,
  children,
}: {
  showProgress?: boolean;
  children: ReactNode;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const y = window.scrollY;
      setScrolled(y > 12);

      if (showProgress) {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? Math.min(1, Math.max(0, y / max)) : 0);
      }
    };

    const onScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [showProgress]);

  return (
    <header
      className={`sticky top-0 z-40 border-b border-border transition-[background-color,box-shadow,backdrop-filter] duration-200 ${
        scrolled ? "bg-card/85 shadow-sm backdrop-blur-md" : "bg-card"
      }`}
    >
      {children}
      {showProgress ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-transparent"
        >
          <div
            className="h-full w-full origin-left bg-primary/80 transition-transform duration-100 ease-out"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      ) : null}
    </header>
  );
}

export function PublicNavbarScrollSpyLinks({ items }: { items: readonly PublicNavItem[] }) {
  const [activeHash, setActiveHash] = useState<string>("");
  const navRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pill, setPill] = useState<{ x: number; width: number; visible: boolean }>({
    x: 0,
    width: 0,
    visible: false,
  });

  const measurePill = useCallback(() => {
    const link = activeHash ? linkRefs.current[activeHash] : null;
    if (!link || link.offsetWidth === 0) {
      setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setPill((prev) => {
      if (prev.visible && prev.x === link.offsetLeft && prev.width === link.offsetWidth) {
        return prev;
      }
      return {
        x: link.offsetLeft,
        width: link.offsetWidth,
        visible: true,
      };
    });
  }, [activeHash]);

  useEffect(() => {
    const ids = items
      .map((item) => item.href)
      .filter((href) => href.startsWith("#"))
      .map((href) => href.slice(1));

    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveHash(`#${visible[0].target.id}`);
        }
      },
      {
        rootMargin: "-80px 0px -55% 0px",
        threshold: [0.1, 0.4, 0.7],
      },
    );

    for (const element of elements) {
      observer.observe(element);
    }

    return () => {
      observer.disconnect();
    };
  }, [items]);

  useEffect(() => {
    measurePill();
  }, [measurePill]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) {
      return;
    }

    if (typeof ResizeObserver !== "undefined") {
      const resizeObserver = new ResizeObserver(() => {
        measurePill();
      });
      resizeObserver.observe(navEl);
      window.addEventListener("resize", measurePill, { passive: true });
      return () => {
        resizeObserver.disconnect();
        window.removeEventListener("resize", measurePill);
      };
    }

    window.addEventListener("resize", measurePill, { passive: true });
    return () => {
      window.removeEventListener("resize", measurePill);
    };
  }, [measurePill]);

  return (
    <div ref={navRef} className="relative flex items-center gap-1">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-9 rounded-md bg-primary/10 transition-[transform,opacity] duration-200 ease-out"
        style={{
          opacity: pill.visible ? 1 : 0,
          width: `${pill.width}px`,
          transform: `translate3d(${pill.x}px, 0, 0)`,
        }}
      />
      {items.map((item) => {
        const isActive = activeHash === item.href;
        return (
          <a
            key={item.href}
            ref={(el) => {
              linkRefs.current[item.href] = el;
            }}
            href={item.href}
            aria-current={isActive ? "location" : undefined}
            className={`relative z-10 inline-flex h-9 items-center whitespace-nowrap rounded-md px-2.5 lg:px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
              isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </a>
        );
      })}
    </div>
  );
}

export function PublicNavbarPageLinks({ items }: { items: readonly PublicNavItem[] }) {
  return (
    <div className="flex items-center gap-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="relative z-10 inline-flex h-9 items-center whitespace-nowrap rounded-md px-2.5 lg:px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

export function PublicNavbarAuthActions({
  desktopBreakpoint = "lg",
}: {
  desktopBreakpoint?: "md" | "lg";
}) {
  const { user, status } = useAuth();
  const pathname = usePathname();
  const containerClass =
    desktopBreakpoint === "lg"
      ? "hidden items-center gap-2 lg:flex"
      : "hidden items-center gap-2 md:flex";

  // Render identical unauthenticated actions during SSR and initial loading to avoid hydration mismatches.
  const isAuthenticated = status === "authenticated" && user !== null;
  const onLogin = pathname === "/login";
  const onRegister = pathname === "/register";

  if (isAuthenticated) {
    return (
      <div className={containerClass}>
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-primary/35 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
        >
          <span>Open Dashboard</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <Link
        href="/login"
        aria-current={onLogin ? "page" : undefined}
        className={`inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
          onLogin
            ? "border border-primary/25 bg-primary/10 text-primary"
            : "border border-transparent text-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        Sign in
      </Link>
      <Link
        href="/register"
        aria-current={onRegister ? "page" : undefined}
        className={`inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
          onRegister
            ? "border border-primary/25 bg-primary/10 text-primary"
            : "border border-transparent bg-primary text-primary-foreground hover:bg-primary/90"
        }`}
      >
        Get started
      </Link>
    </div>
  );
}

export function PublicNavbarMobileMenu({
  items,
  desktopBreakpoint = "md",
}: {
  items: readonly PublicNavItem[];
  desktopBreakpoint?: "md" | "lg";
}) {
  const { user, status } = useAuth();
  const pathname = usePathname();
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const mobileWrapperClass = desktopBreakpoint === "lg" ? "lg:hidden" : "md:hidden";

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const shouldRestoreFocusRef = useRef(false);

  const isAuthenticated = status === "authenticated" && user !== null;
  const onLogin = pathname === "/login";
  const onRegister = pathname === "/register";

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) {
      if (shouldRestoreFocusRef.current) {
        shouldRestoreFocusRef.current = false;
        triggerRef.current?.focus();
      }
      return;
    }

    const firstLink = menuRef.current?.querySelector<HTMLAnchorElement>("a[href]");
    firstLink?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !containerRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        shouldRestoreFocusRef.current = true;
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [open]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const links = Array.from(menuRef.current?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []);
    if (links.length === 0) {
      return;
    }
    const activeIndex = links.findIndex((link) => link === document.activeElement);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      const nextIndex = activeIndex < links.length - 1 ? activeIndex + 1 : 0;
      links[nextIndex]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prevIndex = activeIndex > 0 ? activeIndex - 1 : links.length - 1;
      links[prevIndex]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      links[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      links[links.length - 1]?.focus();
    }
  };

  const closeMenu = () => {
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={mobileWrapperClass}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={() => {
          if (open) {
            shouldRestoreFocusRef.current = true;
          }
          setOpen((prev) => !prev);
        }}
        className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Menu className="h-5 w-5" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <nav
          id={menuId}
          ref={menuRef}
          aria-label="Mobile navigation"
          onKeyDown={handleMenuKeyDown}
          className="absolute inset-x-0 top-16 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-b border-border bg-card px-4 py-4 shadow-md"
        >
          <ul className="space-y-1">
            {items.map((item) => {
              const isCurrent = !isHashHref(item.href) && pathname === item.href;
              const linkClass = `flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                isCurrent ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted"
              }`;

              return (
                <li key={item.href}>
                  {isHashHref(item.href) ? (
                    <a href={item.href} onClick={closeMenu} className={linkClass}>
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? "page" : undefined}
                      onClick={closeMenu}
                      className={linkClass}
                    >
                      {item.label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                onClick={closeMenu}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-primary/35 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  aria-current={onLogin ? "page" : undefined}
                  onClick={closeMenu}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center rounded-md border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                    onLogin
                      ? "border-primary/25 bg-primary/10 text-primary"
                      : "border-border bg-card text-foreground hover:bg-muted"
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  aria-current={onRegister ? "page" : undefined}
                  onClick={closeMenu}
                  className={`inline-flex min-h-[44px] w-full items-center justify-center rounded-md border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                    onRegister
                      ? "border-primary/25 bg-primary/10 text-primary"
                      : "border-transparent bg-primary text-primary-foreground hover:bg-primary/90"
                  }`}
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
