/**
 * Single tab option for the WORKSIM Tabs component.
 */
export interface TabItem<T extends string = string> {
  readonly id: T;
  readonly label: string;
  readonly count?: number;
}

/**
 * Props accepted by the reusable Tabs component.
 */
export interface TabsProps<T extends string = string> {
  readonly items: readonly TabItem<T>[];
  readonly activeId: T;
  readonly onChange: (id: T) => void;
  readonly ariaLabel: string;
}

/**
 * Segmented tab switcher using accessible tablist semantics and tabular counters.
 */
export function Tabs<T extends string = string>({
  items,
  activeId,
  onChange,
  ariaLabel,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
    >
      {items.map((item) => {
        const selected = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              selected
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
