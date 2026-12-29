import { cn } from "@/lib/utils";

interface FeaturedMetricCardProps {
  label: string;
  value: string;
  eyebrow?: string;
  hint?: string;
  trend?: {
    label: string;
    tone: "positive" | "negative" | "neutral";
  };
  icon?: React.ReactNode;
  className?: string;
}

/**
 * High-emphasis financial KPI card inspired by modern calm banking apps.
 * Uses refined chartreuse/lime (#C8F16B) with near-black typography and
 * subtle botanical arc artwork — reserved for primary focal metrics only.
 */
export function FeaturedMetricCard({
  label,
  value,
  eyebrow,
  hint,
  trend,
  icon,
  className,
}: FeaturedMetricCardProps) {
  return (
    <div
      className={cn(
        "relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#B5DF56] bg-[#C8F16B] p-5 text-[#111611] shadow-[0_1px_2px_rgba(17,22,17,0.04)] sm:p-6",
        className
      )}
    >
      {/* Subtle decorative botanical arcs */}
      <svg
        aria-hidden="true"
        viewBox="0 0 220 140"
        fill="none"
        className="pointer-events-none absolute -right-4 -bottom-4 h-36 w-52 text-[#1B4332]/[0.08]"
      >
        <circle
          cx="175"
          cy="115"
          r="72"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle
          cx="175"
          cy="115"
          r="108"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M150 96C150 66 172 44 202 42C204 72 182 96 150 96Z"
          fill="currentColor"
          fillOpacity="0.45"
        />
      </svg>

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          {eyebrow && (
            <p className="text-[10.5px] font-semibold tracking-wider text-[#1B4332]/75 uppercase">
              {eyebrow}
            </p>
          )}
          <span className="text-[13.5px] font-medium text-[#182218]/85">
            {label}
          </span>
        </div>
        {icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#111611]/[0.08] text-[#111611]">
            {icon}
          </span>
        )}
      </div>

      <div className="relative z-10 mt-3 sm:mt-4">
        <div className="tabular-nums text-[28px] leading-[1.1] font-semibold tracking-tight text-[#111611] sm:text-[34px]">
          {value}
        </div>
      </div>

      {(hint || trend) && (
        <div className="relative z-10 mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px]">
          {trend && (
            <span
              className={cn(
                "tabular-nums inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold",
                trend.tone === "positive" && "bg-[#1B4332] text-[#F2FCE2]",
                trend.tone === "negative" && "bg-[#9B2C2C] text-white",
                trend.tone === "neutral" && "bg-[#111611]/10 text-[#111611]"
              )}
            >
              {trend.label}
            </span>
          )}
          {hint && (
            <span className="text-[#182218]/75">{hint}</span>
          )}
        </div>
      )}
    </div>
  );
}
