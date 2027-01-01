"use client";

import Link from "next/link";
import {
  ChevronDown,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import { MoneyPlantLogo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAppState } from "@/context/app-state-context";

export function TopHeader() {
  const {
    workspaceName,
    activeMember,
    userEmail,
    signOut,
    setQuickExpenseOpen,
    privacyMode,
    togglePrivacyMode,
  } = useAppState();

  return (
    <header className="sticky top-0 z-30 flex h-15 items-center justify-between gap-3 border-b border-[#E7E5DF] bg-[#FAF9F6]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/" className="md:hidden">
          <MoneyPlantLogo collapsed />
        </Link>
        <div className="hidden min-w-0 items-center gap-2 sm:flex">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDE7E0] bg-[#EBF3EE] px-2.5 py-1 text-[12px] font-medium text-[#1B4332]">
            <span className="size-1.5 rounded-full bg-[#2D6A4F]" />
            {workspaceName}
          </span>
          <span className="hidden text-[12.5px] text-[#737A74] lg:inline">
            INR (₹) · Asia/Kolkata
          </span>
        </div>
        <span className="truncate text-[14px] font-semibold text-[#181A18] sm:hidden">
          {workspaceName}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={togglePrivacyMode}
                aria-label={
                  privacyMode
                    ? "Show monetary amounts"
                    : "Hide monetary amounts"
                }
                aria-pressed={privacyMode}
                className={
                  privacyMode
                    ? "flex h-8 w-8 items-center justify-center rounded-lg border border-[#C7DBD0] bg-[#EBF3EE] text-[#1B4332] transition-colors hover:bg-[#DCEBE2]"
                    : "flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E5DF] bg-white text-[#4B524C] transition-colors hover:bg-[#F3F2EE] hover:text-[#181A18]"
                }
              />
            }
          >
            {privacyMode ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {privacyMode
              ? "Privacy mode on — click to show amounts"
              : "Click to hide amounts"}
          </TooltipContent>
        </Tooltip>

        <Button
          size="sm"
          onClick={() => setQuickExpenseOpen(true)}
          className="hidden h-8 gap-1.5 bg-[#1B4332] px-3 text-[12.5px] font-medium text-white hover:bg-[#143326] sm:inline-flex"
        >
          <Plus className="size-3.5" />
          Add Expense
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label="Account menu"
                className="flex h-8 items-center gap-2 rounded-lg border border-[#E7E5DF] bg-white px-2 pr-2.5 text-[12.5px] font-medium text-[#181A18] transition-colors hover:bg-[#F3F2EE]"
              />
            }
          >
            <span
              className="flex size-5 items-center justify-center rounded-full text-[10px] font-semibold text-white"
              style={{ backgroundColor: activeMember.avatarColor }}
            >
              {activeMember.initials}
            </span>
            <span className="hidden max-w-[130px] truncate sm:inline">
              {activeMember.name}
            </span>
            <ChevronDown className="size-3.5 text-[#737A74]" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="space-y-0.5">
                <div className="truncate text-[13px] font-semibold text-[#181A18]">
                  {activeMember.name}
                </div>
                <div className="truncate text-[11.5px] font-normal text-[#737A74]">
                  {userEmail}
                </div>
                <div className="text-[10.5px] font-medium text-[#2D6A4F]">
                  {activeMember.role} · {workspaceName}
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              render={<Link href="/family" className="w-full" />}
            >
              <Users className="size-4" />
              Family workspace
            </DropdownMenuItem>
            <DropdownMenuItem
              render={<Link href="/settings" className="w-full" />}
            >
              <Settings className="size-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => void signOut()}
            >
              <LogOut className="size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
