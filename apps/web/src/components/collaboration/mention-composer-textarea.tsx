"use client";

import { useMemo, useRef, useState } from "react";
import { cn } from "../ui";

export interface MentionUserOption {
  id: string;
  fullName: string;
  role: string;
}

export interface MentionComposerTextareaProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  users: MentionUserOption[];
  placeholder?: string;
  rows?: number;
  ariaLabel?: string;
  disabled?: boolean;
}

interface ActiveTrigger {
  start: number;
  end: number;
  query: string;
}

function findMentionTrigger(text: string, caretPos: number): ActiveTrigger | null {
  const beforeCaret = text.slice(0, caretPos);
  const atIndex = beforeCaret.lastIndexOf("@");
  if (atIndex === -1) return null;

  const charBefore = atIndex > 0 ? beforeCaret[atIndex - 1] : " ";
  if (charBefore && !/[\s([{-]/.test(charBefore)) {
    return null;
  }

  const fragment = beforeCaret.slice(atIndex + 1);
  if (/[\n\r\]]/.test(fragment) || fragment.length > 40) {
    return null;
  }

  return {
    start: atIndex,
    end: caretPos,
    query: fragment,
  };
}

/**
 * Controlled textarea with keyboard-navigable `@mention` autocomplete inserting
 * `@[Full Name](uuid)` tokens validated strictly server-side against active org members.
 */
export function MentionComposerTextarea({
  id,
  value,
  onChange,
  users,
  placeholder,
  rows = 3,
  ariaLabel,
  disabled,
}: MentionComposerTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [trigger, setTrigger] = useState<ActiveTrigger | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const filteredUsers = useMemo(() => {
    if (!trigger) return [];
    const q = trigger.query.trim().toLowerCase();
    const matches = q ? users.filter((u) => u.fullName.toLowerCase().includes(q)) : users;
    return matches.slice(0, 6);
  }, [trigger, users]);

  const isOpen = Boolean(trigger && filteredUsers.length > 0);
  const safeIndex = Math.min(activeIndex, Math.max(0, filteredUsers.length - 1));
  const listboxId = id ? `${id}-mention-listbox` : "mention-autocomplete-listbox";

  const updateTriggerFromElement = (nextValue: string, caretPos: number | null) => {
    if (caretPos === null) {
      setTrigger(null);
      return;
    }
    const nextTrigger = findMentionTrigger(nextValue, caretPos);
    setTrigger(nextTrigger);
    setActiveIndex(0);
  };

  const insertMention = (option: MentionUserOption) => {
    if (!trigger) return;
    const token = `@[${option.fullName}](${option.id}) `;
    const nextValue = value.slice(0, trigger.start) + token + value.slice(trigger.end);
    onChange(nextValue);
    setTrigger(null);
    setActiveIndex(0);

    const nextCaret = trigger.start + token.length;
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredUsers.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filteredUsers.length) % filteredUsers.length);
    } else if (e.key === "Enter" || e.key === "Tab") {
      const selected = filteredUsers[safeIndex];
      if (selected) {
        e.preventDefault();
        insertMention(selected);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setTrigger(null);
    }
  };

  return (
    <div className="relative">
      <textarea
        ref={textareaRef}
        id={id}
        value={value}
        disabled={disabled}
        rows={rows}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-activedescendant={
          isOpen && filteredUsers[safeIndex]
            ? `${listboxId}-opt-${filteredUsers[safeIndex]!.id}`
            : undefined
        }
        className={cn(
          "w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70",
        )}
        onChange={(e) => {
          const nextValue = e.target.value;
          onChange(nextValue);
          updateTriggerFromElement(nextValue, e.target.selectionStart);
        }}
        onClick={(e) => {
          updateTriggerFromElement(value, e.currentTarget.selectionStart);
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          // Delay close slightly so option click events fire cleanly
          window.setTimeout(() => setTrigger(null), 150);
        }}
      />

      {isOpen ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Mention teammate"
          className="absolute z-30 mt-1 max-h-56 w-full max-w-sm overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-lg"
        >
          {filteredUsers.map((option, idx) => {
            const isActive = idx === safeIndex;
            return (
              <li
                key={option.id}
                id={`${listboxId}-opt-${option.id}`}
                role="option"
                aria-selected={isActive}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertMention(option);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors ${
                  isActive ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted"
                }`}
              >
                <span className="truncate font-medium">{option.fullName}</span>
                <span className="ml-2 shrink-0 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {option.role}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
