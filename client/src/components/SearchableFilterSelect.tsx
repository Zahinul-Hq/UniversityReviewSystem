import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";

export type SearchableSelectOption = {
  value: string;
  label: string;
  secondary?: string;
};

type SearchableFilterSelectProps = {
  id: string;
  label: string;
  icon?: ReactNode;
  options: ReadonlyArray<SearchableSelectOption>;
  value: string;
  allLabel: string;
  searchPlaceholder: string;
  emptyText: string;
  onChange: (nextValue: string) => void;
};

export function SearchableFilterSelect({
  id,
  label,
  icon,
  options,
  value,
  allLabel,
  searchPlaceholder,
  emptyText,
  onChange,
}: SearchableFilterSelectProps): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedOption = useMemo(
    () => options.find((item) => item.value === value) ?? null,
    [options, value],
  );

  const filteredEntries = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const allEntry: SearchableSelectOption = { value: "", label: allLabel };

    if (!trimmed) {
      return [allEntry, ...options];
    }

    const matches = options.filter((item) => {
      const labelMatch = item.label.toLowerCase().includes(trimmed);
      const secondaryMatch = item.secondary
        ? item.secondary.toLowerCase().includes(trimmed)
        : false;
      return labelMatch || secondaryMatch;
    });

    if (allLabel.toLowerCase().includes(trimmed)) {
      return [allEntry, ...matches];
    }

    return matches;
  }, [allLabel, options, query]);

  useEffect(() => {
    if (!open) return;

    function handleOutsidePointer(event: MouseEvent): void {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setQuery("");
      }
    }

    document.addEventListener("mousedown", handleOutsidePointer);
    return () => {
      document.removeEventListener("mousedown", handleOutsidePointer);
    };
  }, [open]);

  function openDropdown(): void {
    setOpen(true);
    setQuery("");
    const currentIdx = filteredEntries.findIndex(
      (entry) => entry.value === value,
    );
    setActiveIndex(currentIdx >= 0 ? currentIdx : 0);
  }

  function closeDropdown(): void {
    setOpen(false);
    setQuery("");
  }

  function selectValue(nextValue: string): void {
    onChange(nextValue);
    closeDropdown();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openDropdown();
        return;
      }
      setActiveIndex((prev) =>
        filteredEntries.length === 0 ? 0 : (prev + 1) % filteredEntries.length,
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openDropdown();
        return;
      }
      setActiveIndex((prev) =>
        filteredEntries.length === 0
          ? 0
          : (prev - 1 + filteredEntries.length) % filteredEntries.length,
      );
      return;
    }

    if (event.key === "Enter" && open) {
      event.preventDefault();
      const target = filteredEntries[activeIndex];
      if (target) {
        selectValue(target.value);
      }
      return;
    }

    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeDropdown();
    }
  }

  const listboxId = `${id}-listbox`;
  const activeOption = open ? filteredEntries[activeIndex] : undefined;
  const activeDescendantId = activeOption
    ? `${id}-option-${activeOption.value || "all"}`
    : undefined;

  return (
    <div ref={containerRef} className="relative flex min-w-0 flex-col gap-[var(--s-1)]">
      <label
        htmlFor={id}
        className="inline-flex items-center gap-[var(--s-2)] text-[length:var(--t-label)] font-medium text-ink"
      >
        {icon ? (
          <span className="flex-none text-support" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <span>{label}</span>
      </label>

      <div className="relative flex items-center">
        <span
          className="pointer-events-none absolute left-[var(--s-3)] flex items-center text-support"
          aria-hidden="true"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5 14 14" />
          </svg>
        </span>

        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeDescendantId}
          value={open ? query : (selectedOption?.label ?? "")}
          placeholder={
            open
              ? selectedOption
                ? selectedOption.label
                : searchPlaceholder
              : allLabel
          }
          onFocus={openDropdown}
          onClick={() => {
            if (!open) openDropdown();
          }}
          onChange={(event) => {
            if (!open) setOpen(true);
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className={`h-[34px] w-full min-w-0 rounded-[var(--r-sm)] border border-[var(--line)] bg-bg pl-[32px] text-[length:var(--t-label)] font-normal leading-[1.2] text-ink transition-colors duration-150 placeholder:text-support hover:border-[var(--line-strong)] focus:border-ink max-lg:h-[44px] max-sm:text-[length:var(--t-body)] ${
            value ? "pr-[60px]" : "pr-[34px]"
          }`}
        />

        <div className="absolute right-1 flex items-center">
          {value ? (
            <button
              type="button"
              aria-label={`Clear ${label.toLowerCase()}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onChange("");
                setQuery("");
                inputRef.current?.focus();
              }}
              className="inline-flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-[var(--r-sm)] border-0 bg-transparent text-support transition-colors duration-150 hover:bg-surface hover:text-ink max-lg:h-[44px] max-lg:w-[34px]"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          ) : null}

          <button
            type="button"
            tabIndex={-1}
            aria-label={`Toggle ${label.toLowerCase()} options`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (open) {
                closeDropdown();
              } else {
                inputRef.current?.focus();
                openDropdown();
              }
            }}
            className="inline-flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-[var(--r-sm)] border-0 bg-transparent text-support transition-colors duration-150 hover:text-ink max-lg:h-[44px] max-lg:w-[34px]"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`transition-transform duration-150 motion-reduce:transition-none ${
                open ? "rotate-180" : ""
              }`}
            >
              <path d="M4 6l4 4 4-4" />
            </svg>
          </button>
        </div>
      </div>

      {open ? (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`${label} options`}
          className="absolute top-[calc(100%+4px)] right-0 left-0 z-30 m-0 max-h-[208px] list-none overflow-y-auto rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-1)] shadow-[0_8px_24px_rgba(0,0,0,0.08)]"
        >
          {filteredEntries.length === 0 ? (
            <li className="px-[var(--s-3)] py-[var(--s-2)] text-[length:var(--t-label)] text-support">
              {emptyText}
            </li>
          ) : (
            filteredEntries.map((entry, idx) => {
              const isSelected = entry.value === value;
              const isHighlighted = idx === activeIndex;
              return (
                <li
                  key={entry.value || "__all__"}
                  id={`${id}-option-${entry.value || "all"}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectValue(entry.value)}
                  className={`flex min-h-[34px] cursor-pointer items-center justify-between gap-[var(--s-2)] rounded-[var(--r-sm)] px-[var(--s-3)] py-[var(--s-1)] text-[length:var(--t-label)] leading-[1.3] transition-colors duration-100 max-lg:min-h-[44px] ${
                    isSelected
                      ? "bg-surface font-medium text-ink"
                      : isHighlighted
                        ? "bg-surface/70 text-ink"
                        : "text-support hover:bg-surface/70 hover:text-ink"
                  }`}
                >
                  <span className="min-w-0 truncate">{entry.label}</span>
                  <span className="flex flex-none items-center gap-[var(--s-2)]">
                    {entry.secondary ? (
                      <span className="mono text-[length:var(--t-label)] font-normal text-support">
                        {entry.secondary}
                      </span>
                    ) : null}
                    {isSelected ? (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="text-mint-ink"
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      </svg>
                    ) : null}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
