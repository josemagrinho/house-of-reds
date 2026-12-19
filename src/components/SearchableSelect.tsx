import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { useT } from '@/i18n';
import { cn } from '@/lib/utils';

export interface SearchableOption {
  value: string;
  label: string;
  aliases?: string[];
}

function stripDiacritics(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Highlights all case/diacritic-insensitive substring occurrences of `query` inside `text`
 * using a yellow `<mark>`.
 */
function HighlightedText({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;

  // Build normalized character-to-original-index map so accents match cleanly
  const normChars: string[] = [];
  const origIdx: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = stripDiacritics(text[i]!).toLowerCase();
    for (let k = 0; k < ch.length; k++) {
      normChars.push(ch[k]!);
      origIdx.push(i);
    }
  }

  const normText = normChars.join('');
  const normQuery = stripDiacritics(trimmed).toLowerCase();
  if (!normQuery) return <>{text}</>;

  const ranges: Array<[number, number]> = [];
  let pos = 0;
  while (pos <= normText.length - normQuery.length) {
    const found = normText.indexOf(normQuery, pos);
    if (found === -1) break;
    const startOrig = origIdx[found]!;
    const endOrig = origIdx[found + normQuery.length - 1]! + 1;
    ranges.push([startOrig, endOrig]);
    pos = found + normQuery.length;
  }

  if (ranges.length === 0) return <>{text}</>;

  const parts: Array<{ text: string; match: boolean }> = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start > cursor) {
      parts.push({ text: text.slice(cursor, start), match: false });
    }
    parts.push({ text: text.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), match: false });
  }

  return (
    <>
      {parts.map((part, i) =>
        part.match ? (
          <mark
            key={i}
            className="rounded-xs bg-yellow-300/85 px-0.5 text-foreground dark:bg-yellow-500/45"
          >
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

export interface SearchableSelectProps {
  options: SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  addNewLabel?: string;
  onAddNew?: (typedQuery: string) => void;
  className?: string;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  disabled = false,
  placeholder,
  searchPlaceholder,
  addNewLabel,
  onAddNew,
  className,
}: SearchableSelectProps) {
  const t = useT();
  const resolvedPlaceholder = placeholder ?? t.common.selectPlaceholder;
  const resolvedSearchPlaceholder = searchPlaceholder ?? t.common.typeToSearch;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value],
  );

  const filtered = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return options;
    const normQuery = stripDiacritics(trimmed).toLowerCase();
    return options.filter((opt) => {
      if (stripDiacritics(opt.label).toLowerCase().includes(normQuery)) return true;
      if (opt.aliases?.some((a) => stripDiacritics(a).toLowerCase().includes(normQuery))) {
        return true;
      }
      return false;
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function handleSelect(nextValue: string) {
    onChange(nextValue);
    setOpen(false);
    setQuery('');
  }

  function handleAddNewClick() {
    const typed = query.trim();
    setOpen(false);
    setQuery('');
    onAddNew?.(typed);
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-2.5 text-left text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      >
        <span className="truncate">{selectedOption?.label ?? resolvedPlaceholder}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </button>

      {open ? (
        <div className="absolute z-50 mt-1 w-full min-w-[220px] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md">
          {/* Search input at top */}
          <div className="relative border-b border-border bg-background p-1.5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={resolvedSearchPlaceholder}
              className="h-8 w-full rounded border border-input bg-background pr-7 pl-7 text-xs text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t.common.clearSearch}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          {/* Options list */}
          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-xs text-muted-foreground">
                {t.common.noMatchesFor} &ldquo;{query.trim()}&rdquo;
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-muted',
                      isSelected && 'bg-muted/60 font-semibold',
                    )}
                  >
                    <span className="truncate">
                      <HighlightedText text={opt.label} query={query} />
                    </span>
                    {isSelected ? <Check className="h-3.5 w-3.5 shrink-0 text-primary" /> : null}
                  </button>
                );
              })
            )}
          </div>

          {/* + Add new footer */}
          {addNewLabel && onAddNew ? (
            <div className="border-t border-border bg-muted/20 p-1">
              <button
                type="button"
                onClick={handleAddNewClick}
                className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs font-medium text-primary hover:bg-muted"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {query.trim() ? `${addNewLabel} "${query.trim()}"` : addNewLabel}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
