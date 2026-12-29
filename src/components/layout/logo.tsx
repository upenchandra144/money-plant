import { cn } from "@/lib/utils";

interface MoneyPlantIconProps {
  size?: number;
  surface?: "light" | "dark";
  className?: string;
}

/**
 * Standalone square geometric Money Plant emblem.
 * Matches public/brand/money-plant-icon.svg 1:1.
 */
export function MoneyPlantIcon({
  size = 32,
  surface = "light",
  className,
}: MoneyPlantIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {surface === "dark" ? (
        <rect
          x="0.75"
          y="0.75"
          width="46.5"
          height="46.5"
          rx="10.5"
          fill="#1B4332"
          stroke="#2D6A4F"
          strokeWidth="1.5"
        />
      ) : (
        <rect width="48" height="48" rx="11" fill="#1B4332" />
      )}
      <path
        d="M16 36.8H32M24 36.8V22.8"
        stroke="#FAF9F6"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M23.2 29.2A9.305 9.305 0 0 1 10.8 19.0A9.305 9.305 0 0 1 23.2 29.2Z"
        fill="#FAF9F6"
      />
      <path
        d="M26.2 26.4A11.163 11.163 0 0 1 37.8 11.2A11.163 11.163 0 0 1 26.2 26.4Z"
        fill="#C8F16B"
      />
      <path
        d="M26.2 26.4L34.0 16.2"
        stroke="#1B4332"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface LogoProps {
  collapsed?: boolean;
  surface?: "light" | "dark";
  className?: string;
}

export function MoneyPlantLogo({
  collapsed = false,
  surface = "light",
  className,
}: LogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      <MoneyPlantIcon
        size={32}
        surface={surface}
        className={surface === "light" ? "shadow-xs rounded-[7px]" : undefined}
      />
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              "text-[15px] font-semibold tracking-tight",
              surface === "dark" ? "text-[#FAF9F6]" : "text-[#181A18]"
            )}
          >
            Money Plant
          </span>
          <span
            className={cn(
              "mt-0.5 text-[10.5px] font-medium tracking-wide",
              surface === "dark" ? "text-[#B7C4BC]" : "text-[#737A74]"
            )}
          >
            FAMILY FINANCE
          </span>
        </div>
      )}
    </div>
  );
}
