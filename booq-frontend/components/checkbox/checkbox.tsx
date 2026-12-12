import { cn } from "@/lib/cn";

/** Square 18px box with a blue fill and white tick, same as the design file's .cb. */
export function Checkbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "grid size-[18px] shrink-0 place-items-center rounded-[5px] border-[1.5px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue2 focus-visible:ring-offset-2 focus-visible:ring-offset-s1",
        checked ? "border-blue bg-blue" : "border-s4 hover:border-t3",
        className,
      )}
    >
      {checked && (
        <span className="mb-[1px] h-[5px] w-[9px] -rotate-45 border-b-2 border-l-2 border-white" />
      )}
    </button>
  );
}
