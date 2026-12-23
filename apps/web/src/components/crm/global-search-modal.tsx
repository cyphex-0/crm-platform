"use client";

import { BriefcaseBusiness, Building2, ContactRound, Search, UserRoundPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGlobalSearchQuery } from "../../graphql/generated";
import { Badge } from "../ui";

interface SearchResultItem {
  id: string;
  entityType: "LEAD" | "CONTACT" | "COMPANY" | "DEAL";
  title: string;
  subtitle?: string | null;
  href: string;
}

const GROUP_META: Record<SearchResultItem["entityType"], { label: string; icon: typeof Search }> = {
  LEAD: { label: "Leads", icon: UserRoundPlus },
  CONTACT: { label: "Contacts", icon: ContactRound },
  COMPANY: { label: "Companies", icon: Building2 },
  DEAL: { label: "Deals", icon: BriefcaseBusiness },
};

export function GlobalSearchTrigger() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rawQuery, setRawQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      setRawQuery("");
      setDebouncedQuery("");
      triggerRef.current?.focus();
    }
  }, [open]);

  const { data, loading, error } = useGlobalSearchQuery({
    variables: { query: debouncedQuery, limitPerType: 5 },
    skip: !open || debouncedQuery.length === 0,
    fetchPolicy: "network-only",
  });

  const groups = useMemo(() => {
    if (!data?.globalSearch) return [];
    const list: Array<{
      entityType: SearchResultItem["entityType"];
      items: SearchResultItem[];
    }> = [
      { entityType: "LEAD", items: data.globalSearch.leads },
      { entityType: "CONTACT", items: data.globalSearch.contacts },
      { entityType: "COMPANY", items: data.globalSearch.companies },
      { entityType: "DEAL", items: data.globalSearch.deals },
    ];
    return list.filter((g) => g.items.length > 0);
  }, [data]);

  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery, flatItems.length]);

  const navigateTo = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const handleDialogKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatItems.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      }
      return;
    }

    if (event.key === "Enter") {
      const selected = flatItems[activeIndex];
      if (selected) {
        event.preventDefault();
        navigateTo(selected.href);
      }
      return;
    }

    // Focus trap inside modal
    if (event.key === "Tab" && dialogRef.current) {
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open global search (Ctrl+K)"
        className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden md:inline">Search CRM...</span>
        <kbd className="hidden rounded border border-border bg-card px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-block">
          Ctrl+K
        </kbd>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-16 sm:pt-24"
          onClick={() => setOpen(false)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Global CRM Search"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleDialogKeyDown}
            className="w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-border px-4 py-3 focus-within:ring-2 focus-within:ring-inset focus-within:ring-primary">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <label htmlFor="global-search-input" className="sr-only">
                Search leads, contacts, companies, and deals
              </label>
              <input
                ref={inputRef}
                id="global-search-input"
                type="text"
                role="combobox"
                aria-expanded={flatItems.length > 0}
                aria-controls="global-search-listbox"
                aria-activedescendant={
                  flatItems[activeIndex] ? `search-opt-${flatItems[activeIndex].id}` : undefined
                }
                value={rawQuery}
                onChange={(e) => setRawQuery(e.target.value)}
                placeholder="Search leads, contacts, companies, deals..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="button"
                aria-label="Close global search"
                onClick={() => setOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              className="max-h-96 overflow-y-auto overscroll-contain p-2"
              id="global-search-listbox"
              role="listbox"
            >
              {debouncedQuery.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                  Type to search across Leads, Contacts, Companies, and Deals.
                </p>
              ) : loading ? (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                  Searching workspace...
                </p>
              ) : error ? (
                <p className="px-3 py-8 text-center text-sm text-danger">
                  Search failed: {error.message}
                </p>
              ) : flatItems.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                  No matching records found for &ldquo;{debouncedQuery}&rdquo;.
                </p>
              ) : (
                <div className="space-y-3">
                  {groups.map((group) => {
                    const meta = GROUP_META[group.entityType];
                    const Icon = meta.icon;
                    return (
                      <div key={group.entityType}>
                        <div className="flex items-center gap-2 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </div>
                        <div className="space-y-1">
                          {group.items.map((item) => {
                            const idx = flatItems.findIndex(
                              (f) => f.id === item.id && f.entityType === item.entityType,
                            );
                            const isActive = idx === activeIndex;
                            return (
                              <button
                                key={`${item.entityType}-${item.id}`}
                                id={`search-opt-${item.id}`}
                                type="button"
                                role="option"
                                aria-selected={isActive}
                                onMouseEnter={() => setActiveIndex(idx)}
                                onClick={() => navigateTo(item.href)}
                                className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                  isActive
                                    ? "bg-primary/10 text-primary"
                                    : "text-foreground hover:bg-muted"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium">{item.title}</p>
                                  {item.subtitle ? (
                                    <p className="truncate text-xs text-muted-foreground">
                                      {item.subtitle}
                                    </p>
                                  ) : null}
                                </div>
                                <Badge variant="neutral">{meta.label}</Badge>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
              <span>Use ↑↓ to navigate, Enter to open, Esc to close</span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
