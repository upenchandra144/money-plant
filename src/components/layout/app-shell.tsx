"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { TopHeader } from "@/components/layout/top-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ExpenseFormDialog } from "@/components/forms/expense-form-dialog";
import { useAppState } from "@/context/app-state-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const { quickExpenseOpen, setQuickExpenseOpen } = useAppState();

  return (
    <div className="flex min-h-screen w-full bg-[#FAF9F6] text-[#181A18]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader />
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pt-6 md:pb-12 lg:px-8">
          {children}
        </main>
      </div>

      <MobileNav />

      <ExpenseFormDialog
        open={quickExpenseOpen}
        onOpenChange={setQuickExpenseOpen}
      />
    </div>
  );
}
