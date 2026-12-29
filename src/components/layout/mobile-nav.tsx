"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  BarChart3,
  History,
  Home,
  Menu,
  Plus,
  ReceiptText,
  Settings,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useAppState } from "@/context/app-state-context";
import { cn } from "@/lib/utils";

export function MobileNav() {
  const pathname = usePathname();
  const { setQuickExpenseOpen } = useAppState();
  const [moreOpen, setMoreOpen] = useState(false);

  const isHome = pathname === "/";
  const isExpenses = pathname === "/expenses";
  const isWealth = pathname === "/wealth";

  const moreLinks = [
    { label: "Expense Reports", href: "/expenses/reports", icon: BarChart3 },
    { label: "Income", href: "/wealth/income", icon: Banknote },
    { label: "Investments", href: "/wealth/investments", icon: TrendingUp },
    { label: "Price Review", href: "/wealth/price-review", icon: History },
    { label: "Family", href: "/family", icon: Users },
    { label: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 flex h-16 items-center justify-around border-t border-[#E7E5DF] bg-white/95 px-2 backdrop-blur-sm md:hidden"
      >
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center gap-0.5 px-2 py-1 text-[10.5px] font-medium",
            isHome ? "text-[#1B4332]" : "text-[#737A74]"
          )}
        >
          <Home className="size-5" />
          <span>Home</span>
        </Link>

        <Link
          href="/expenses"
          className={cn(
            "flex flex-col items-center gap-0.5 px-2 py-1 text-[10.5px] font-medium",
            isExpenses ? "text-[#1B4332]" : "text-[#737A74]"
          )}
        >
          <ReceiptText className="size-5" />
          <span>Expenses</span>
        </Link>

        <button
          type="button"
          onClick={() => setQuickExpenseOpen(true)}
          aria-label="Add Expense"
          className="flex size-11 -translate-y-2 items-center justify-center rounded-full bg-[#1B4332] text-white shadow-md transition-transform active:scale-95"
        >
          <Plus className="size-5" />
        </button>

        <Link
          href="/wealth"
          className={cn(
            "flex flex-col items-center gap-0.5 px-2 py-1 text-[10.5px] font-medium",
            isWealth ? "text-[#1B4332]" : "text-[#737A74]"
          )}
        >
          <Wallet className="size-5" />
          <span>Wealth</span>
        </Link>

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center gap-0.5 px-2 py-1 text-[10.5px] font-medium text-[#737A74]"
        >
          <Menu className="size-5" />
          <span>More</span>
        </button>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-6">
          <SheetHeader className="pb-2">
            <SheetTitle>All sections</SheetTitle>
            <SheetDescription>
              Navigate between Expense Reports, Wealth modules, Family, and Settings.
            </SheetDescription>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-2 px-4">
            {moreLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg border px-3 py-3 text-[13px] font-medium transition-colors",
                    active
                      ? "border-[#C7DBD0] bg-[#EBF3EE] text-[#1B4332]"
                      : "border-[#E7E5DF] bg-white text-[#181A18] hover:bg-[#FAF9F6]"
                  )}
                >
                  <Icon className="size-4 shrink-0 text-[#2D6A4F]" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
