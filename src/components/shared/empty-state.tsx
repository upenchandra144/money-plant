import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-[#DCD9D0] bg-white px-6 py-12 text-center",
        className
      )}
    >
      {icon && (
        <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-[#F3F2EE] text-[#4B524C]">
          {icon}
        </div>
      )}
      <h3 className="text-[14.5px] font-medium text-[#181A18]">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-[#737A74]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
