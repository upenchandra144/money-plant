"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  History,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Settings,
  TrendingUp,
  Users,
  Wallet,
  Banknote,
} from "lucide-react";
import { MoneyPlantLogo } from "@/components/layout/logo";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAppState } from "@/context/app-state-context";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname();
  const { workspaceName } = useAppState();

  const groups: NavGroup[] = [
    {
      title: "Overview",
      items: [{ label: "Dashboard", href: "/", icon: Home }],
    },
    {
      title: "Expenses",
      items: [
        { label: "Expenses", href: "/expenses", icon: ReceiptText },
        { label: "Expense Reports", href: "/expenses/reports", icon: BarChart3 },
      ],
    },
    {
      title: "Wealth",
      items: [
        { label: "Wealth Overview", href: "/wealth", icon: Wallet },
        { label: "Income", href: "/wealth/income", icon: Banknote },
        { label: "Investments", href: "/wealth/investments", icon: TrendingUp },
        {
          label: "Price Review",
          href: "/wealth/price-review",
          icon: History,
        },
      ],
    },
    {
      title: "Workspace",
      items: [
        { label: "Family", href: "/family", icon: Users },
        { label: "Settings", href: "/settings", icon: Settings },
      ],
    },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/expenses") return pathname === "/expenses";
    if (href === "/wealth") return pathname === "/wealth";
    return pathname.startsWith(href);
  };

  return (
    <aside
      className={cn(
        "hidden h-screen shrink-0 flex-col border-r border-[#E7E5DF] bg-[#F6F5F1] transition-[width] duration-200 md:sticky md:top-0 md:flex",
        collapsed ? "w-[68px]" : "w-[238px]"
      )}
    >
      <div
        className={cn(
          "flex h-15 items-center border-b border-[#E7E5DF] px-4",
          collapsed && "justify-center px-2"
        )}
      >
        <Link href="/" className="focus:outline-none">
          <MoneyPlantLogo collapsed={collapsed} />
        </Link>
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
      >
        {groups.map((group) => (
          <div key={group.title} className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-[10.5px] font-semibold tracking-wider text-[#737A74] uppercase">
                {group.title}
              </div>
            )}

            {group.items.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;
              const linkEl = (
                <Link
                  href={item.href}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors",
                    collapsed && "justify-center px-0",
                    active
                      ? "bg-[#EBF3EE] text-[#1B4332]"
                      : "text-[#4B524C] hover:bg-[#ECEAE3] hover:text-[#181A18]"
                  )}
                >
                  {active && !collapsed && (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#1B4332]" />
                  )}
                  <Icon
                    className={cn(
                      "size-[17px] shrink-0",
                      active
                        ? "text-[#1B4332]"
                        : "text-[#6B726C] group-hover:text-[#181A18]"
                    )}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );

              if (collapsed) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger render={linkEl} />
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                );
              }

              return <div key={item.href}>{linkEl}</div>;
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-[#E7E5DF] p-2.5">
        {!collapsed && (
          <div className="mb-2 rounded-md border border-[#E7E5DF] bg-white px-2.5 py-2 text-[11px] leading-snug text-[#737A74]">
            <span className="block truncate font-medium text-[#1B4332]">
              {workspaceName}
            </span>
            <span>INR (₹) · Asia/Kolkata</span>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-[#4B524C] transition-colors hover:bg-[#ECEAE3] hover:text-[#181A18]",
            collapsed && "justify-center px-0"
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4" />
          ) : (
            <>
              <PanelLeftClose className="size-4" />
              <span>Collapse sidebar</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
