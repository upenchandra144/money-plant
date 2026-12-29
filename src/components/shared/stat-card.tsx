import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  trend?: {
    label: string;
    tone: "positive" | "negative" | "neutral";
  };
  tone?: "default" | "positive" | "negative" | "accent";
  icon?: React.ReactNode;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  trend,
  tone = "default",
  icon,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-lg border border-[#E7E5DF] bg-white p-4 transition-colors",
        tone === "accent" && "border-[#C7DBD0] bg-[#F6FAF7]",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-[#737A74]">{label}</span>
        {icon && (
          <span className="flex size-7 items-center justify-center rounded-md bg-[#F3F2EE] text-[#4B524C]">
            {icon}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <span
          className={cn(
            "tabular-nums text-[22px] font-semibold tracking-tight sm:text-[23px]",
            tone === "positive" && "text-[#1E6F49]",
            tone === "negative" && "text-[#B53D3D]",
            (tone === "default" || tone === "accent") && "text-[#181A18]"
          )}
        >
          {value}
        </span>
      </div>

      {(hint || trend) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
          {trend && (
            <span
              className={cn(
                "tabular-nums inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-medium",
                trend.tone === "positive" && "bg-[#ECF6F0] text-[#1E6F49]",
                trend.tone === "negative" && "bg-[#FBEDED] text-[#B53D3D]",
                trend.tone === "neutral" && "bg-[#F3F2EE] text-[#4B524C]"
              )}
            >
              {trend.label}
            </span>
          )}
          {hint && <span className="text-[#737A74]">{hint}</span>}
        </div>
      )}
    </div>
  );
}
