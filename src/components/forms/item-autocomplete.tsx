"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

interface ItemAutocompleteProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  recentLabel?: string;
  allowClear?: boolean;
  autoFocus?: boolean;
  renderIcon?: (value: string) => React.ReactNode;
}

export function ItemAutocomplete({
  id,
  value,
  onChange,
  suggestions,
  placeholder = "e.g., Groceries, Petrol, Electricity Bill",
  recentLabel = "Recently used items",
  allowClear = false,
  autoFocus = false,
  renderIcon,
}: ItemAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmed = value.trim();

  const matches = useMemo(() => {
    if (!trimmed) return suggestions.slice(0, 8);
    const q = trimmed.toLowerCase();
    return suggestions
      .filter((s) => s.toLowerCase().includes(q))
      .slice(0, 8);
  }, [suggestions, trimmed]);

  const exactMatchExists = useMemo(
    () =>
      trimmed.length > 0 &&
      suggestions.some((s) => s.toLowerCase() === trimmed.toLowerCase()),
    [suggestions, trimmed]
  );

  const showCreate = trimmed.length > 0 && !exactMatchExists;

  const totalOptions = matches.length + (showCreate ? 1 : 0);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const selectOption = (selected: string) => {
    onChange(selected);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open || totalOptions === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((prev) => (prev + 1) % totalOptions);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((prev) => (prev - 1 + totalOptions) % totalOptions);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlighted < matches.length) {
        selectOption(matches[highlighted]);
      } else if (showCreate) {
        selectOption(trimmed);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Input
          id={id}
          value={value}
          autoFocus={autoFocus}
          autoComplete="off"
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setHighlighted(0);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className={cn("h-9 bg-white", allowClear && value && "pr-8")}
        />
        {allowClear && value && (
          <button
            type="button"
            aria-label="Clear value"
            onClick={() => onChange("")}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#737A74] hover:bg-[#F3F2EE] hover:text-[#181A18]"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {open && (matches.length > 0 || showCreate) && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-lg border border-[#E7E5DF] bg-white p-1 shadow-md"
        >
          {!trimmed && (
            <div className="px-2 py-1 text-[11px] font-medium text-[#737A74]">
              {recentLabel}
            </div>
          )}

          {matches.map((item, idx) => {
            const isSelected =
              item.toLowerCase() === trimmed.toLowerCase();
            return (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectOption(item);
                }}
                onMouseEnter={() => setHighlighted(idx)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors",
                  highlighted === idx
                    ? "bg-[#EBF3EE] text-[#1B4332]"
                    : "text-[#181A18] hover:bg-[#F3F2EE]"
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {renderIcon && (
                    <span className="shrink-0 text-[#2D6A4F]">
                      {renderIcon(item)}
                    </span>
                  )}
                  <span className="truncate">{item}</span>
                </span>
                {isSelected && <Check className="size-3.5 shrink-0 text-[#1B4332]" />}
              </button>
            );
          })}

          {showCreate && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                selectOption(trimmed);
              }}
              onMouseEnter={() => setHighlighted(matches.length)}
              className={cn(
                "mt-0.5 flex w-full items-center gap-1.5 rounded-md border-t border-[#F0EEE8] px-2.5 py-1.5 text-left text-[13px] font-medium text-[#1B4332]",
                highlighted === matches.length
                  ? "bg-[#EBF3EE]"
                  : "hover:bg-[#F3F2EE]"
              )}
            >
              <Plus className="size-3.5 shrink-0" />
              <span className="truncate">Create &ldquo;{trimmed}&rdquo;</span>
            </button>
          )}
        </div>
      )}

      {/* Quick recent chips for fast one-tap entry */}
      {!value && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.slice(0, 5).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onChange(item)}
              className="group inline-flex items-center gap-1.5 rounded-full border border-[#E7E5DF] bg-[#FAF9F6] px-2.5 py-1 text-[11.5px] font-medium text-[#4B524C] transition-colors hover:border-[#C7DBD0] hover:bg-[#EBF3EE] hover:text-[#1B4332]"
            >
              {renderIcon && (
                <span className="text-[#52796F] transition-colors group-hover:text-[#1B4332]">
                  {renderIcon(item)}
                </span>
              )}
              <span>{item}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
