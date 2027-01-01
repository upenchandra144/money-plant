"use client";

import Link from "next/link";
import { ArrowRight, ReceiptText, Wallet } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { FeaturedMetricCard } from "@/components/shared/featured-metric-card";
import { SpendingTrendCard } from "@/components/charts/spending-trend-card";
import { ExpenseSplitChart } from "@/components/charts/expense-split-chart";
import { MemberSpendingChart } from "@/components/charts/member-spending-chart";
import { NetWorthChart } from "@/components/charts/net-worth-chart";
import { CategoryIcon } from "@/components/expenses/category-icon";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppState } from "@/context/app-state-context";
import {
  getExpenseTypeSplit,
  getExpensesForMonth,
  getMemberWiseSpending,
  getMonthOverMonthChange,
  getTotalExpenses,
} from "@/lib/calculations";
import {
  formatDate,
  formatMonthLabel,
  formatPercent,
} from "@/lib/format";

export function MainDashboardView() {
  const {
    loading,
    error,
    todayIST,
    expenses,
    members,
    portfolio,
    snapshots,
    preferences,
    formatMoney: formatINR,
  } = useAppState();

  const compact = preferences.compactNumbers;
  const currentMonth = todayIST.slice(0, 7);
  const memberMap = new Map(members.map((m) => [m.id, m]));

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-72" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-36 lg:col-span-5 rounded-xl" />
          <Skeleton className="h-36 lg:col-span-7 rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-[#F0C8C8] bg-[#FBEDED] p-5 text-[13.5px] text-[#B53D3D]">
        Failed to load dashboard data: {error}
      </div>
    );
  }

  // --- Independent Expense Metrics ---
  const monthExpenses = getExpensesForMonth(expenses, currentMonth);
  const monthTotal = getTotalExpenses(monthExpenses);
  const mom = getMonthOverMonthChange(expenses, currentMonth);
  const memberSpend = getMemberWiseSpending(monthExpenses, members);
  const expenseSplit = getExpenseTypeSplit(monthExpenses);
  const recentExpenses = expenses.slice(0, 5);

  // --- Independent Wealth Metrics ---
  const firstSnap = snapshots[0];
  const lastSnap = snapshots[snapshots.length - 1];
  const nwChange =
    firstSnap && lastSnap ? lastSnap.netWorth - firstSnap.netWorth : 0;
  const nwChangePct =
    firstSnap && firstSnap.netWorth > 0
      ? (nwChange / firstSnap.netWorth) * 100
      : 0;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`Overview · ${formatMonthLabel(currentMonth)}`}
        title="Financial Overview"
        description="Two independent views: shared family expenses and your private wealth portfolio. Totals are never combined."
      />

      {/* ================================================================
          SECTION A: EXPENSE OVERVIEW (Strictly Independent)
          ================================================================ */}
      <section aria-labelledby="expense-overview-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5DF] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-md bg-[#EBF3EE] text-[#1B4332]">
              <ReceiptText className="size-4" />
            </span>
            <div>
              <h2
                id="expense-overview-heading"
                className="text-[16px] font-semibold tracking-tight text-[#181A18]"
              >
                Expense Overview
              </h2>
              <p className="text-[12px] text-[#737A74]">
                Shared family ledger · All members
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="bg-[#F3F2EE] text-[11px] font-medium text-[#4B524C]"
            >
              Independent Module
            </Badge>
            <Link
              href="/expenses"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#1B4332] hover:underline"
            >
              View all
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* Featured Expense KPI + Supporting Stats */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <FeaturedMetricCard
            eyebrow={formatMonthLabel(currentMonth)}
            label="Total family expenses"
            value={formatINR(monthTotal, { compact })}
            trend={
              mom.previousTotal > 0
                ? {
                    label: formatPercent(mom.deltaPct),
                    tone: mom.delta <= 0 ? "positive" : "negative",
                  }
                : undefined
            }
            hint={
              mom.previousTotal > 0
                ? "vs previous month"
                : `${monthExpenses.length} recorded this month`
            }
            icon={<ReceiptText className="size-4" />}
            className="lg:col-span-5"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <StatCard
              label="Transactions this month"
              value={String(monthExpenses.length)}
              hint={`${expenseSplit[0].count} shared · ${expenseSplit[1].count} personal`}
            />
            <StatCard
              label="Top spender this month"
              value={
                memberSpend[0]
                  ? formatINR(memberSpend[0].total, { compact })
                  : formatINR(0, { compact })
              }
              hint={memberSpend[0] ? memberSpend[0].name : "No entries yet"}
            />
            <StatCard
              label="Family / Shared spend"
              value={formatINR(expenseSplit[0].value, { compact })}
              hint={`${expenseSplit[0].pct.toFixed(0)}% of monthly total`}
            />
            <StatCard
              label="Personal spend"
              value={formatINR(expenseSplit[1].value, { compact })}
              hint={`${expenseSplit[1].pct.toFixed(0)}% of monthly total`}
            />
          </div>
        </div>

        {/* Expense Charts Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <SpendingTrendCard
            expenses={expenses}
            referenceDate={todayIST}
            height={220}
            showReportLink
            className="lg:col-span-7"
          />

          <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-5">
            <div className="mb-3">
              <h3 className="text-[14px] font-semibold text-[#181A18]">
                Personal vs Family / Shared
              </h3>
              <p className="text-[12px] text-[#737A74]">
                Classification split for {formatMonthLabel(currentMonth)}
              </p>
            </div>
            <ExpenseSplitChart data={expenseSplit} height={175} />
          </div>
        </div>

        {/* Member spending + Recent expenses */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-5">
            <div className="mb-3">
              <h3 className="text-[14px] font-semibold text-[#181A18]">
                Member-wise spending
              </h3>
              <p className="text-[12px] text-[#737A74]">
                Shared and personal entries paid by each member
              </p>
            </div>
            <MemberSpendingChart data={memberSpend} height={210} />
          </div>

          <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[#181A18]">
                  Recent expenses
                </h3>
                <p className="text-[12px] text-[#737A74]">
                  Latest entries across the family
                </p>
              </div>
              <Link
                href="/expenses"
                className="text-[12px] font-medium text-[#2D6A4F] hover:underline"
              >
                Manage
              </Link>
            </div>

            {recentExpenses.length === 0 ? (
              <div className="flex h-[180px] items-center justify-center rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] text-[13px] text-[#737A74]">
                No family expenses recorded yet. Click Add Expense to begin.
              </div>
            ) : (
              <div className="divide-y divide-[#F0EEE8]">
                {recentExpenses.map((exp) => {
                  const member = memberMap.get(exp.paidById);
                  return (
                    <div
                      key={exp.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                          style={{
                            backgroundColor: member?.avatarColor ?? "#52796F",
                          }}
                        >
                          {member?.initials ?? "??"}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-[13.5px] font-medium text-[#181A18]">
                              {exp.itemName}
                            </p>
                            {exp.category && (
                              <span className="inline-flex items-center gap-1 rounded bg-[#F3F2EE] px-1.5 py-0.5 text-[10.5px] font-medium text-[#4B524C]">
                                <CategoryIcon
                                  category={exp.category}
                                  className="size-3 text-[#2D6A4F]"
                                />
                                {exp.category}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[12px] text-[#737A74]">
                            {formatDate(exp.date, "dd MMM")} ·{" "}
                            {member?.name.split(" ")[0] ?? "Member"}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                        <span className="tabular-nums text-[13.5px] font-semibold text-[#181A18]">
                          {formatINR(exp.amount)}
                        </span>
                        <span
                          className={
                            exp.type === "Family / Shared"
                              ? "text-[11px] text-[#2D6A4F]"
                              : "text-[11px] text-[#737A74]"
                          }
                        >
                          {exp.type === "Family / Shared" ? "Shared" : "Personal"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="flex items-center gap-3 py-1">
        <div className="h-px flex-1 bg-[#E7E5DF]" />
        <span className="text-[11px] font-medium tracking-wider text-[#8E958F] uppercase">
          Separate Private Module
        </span>
        <div className="h-px flex-1 bg-[#E7E5DF]" />
      </div>

      {/* ================================================================
          SECTION B: WEALTH OVERVIEW (Strictly Independent & Private)
          ================================================================ */}
      <section aria-labelledby="wealth-overview-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5DF] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-7 items-center justify-center rounded-md bg-[#F3F2EE] text-[#1B4332]">
              <Wallet className="size-4" />
            </span>
            <div>
              <h2
                id="wealth-overview-heading"
                className="text-[16px] font-semibold tracking-tight text-[#181A18]"
              >
                Wealth Overview
              </h2>
              <p className="text-[12px] text-[#737A74]">
                Private to your account · Cash balance + investment value
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="bg-[#F3F2EE] text-[11px] font-medium text-[#4B524C]"
            >
              Private
            </Badge>
            <Link
              href="/wealth"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#1B4332] hover:underline"
            >
              Open Wealth
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* Featured Net Worth + Supporting Wealth Stats */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <FeaturedMetricCard
            eyebrow="Personal Portfolio"
            label="Estimated net worth"
            value={formatINR(portfolio.netWorth, { compact })}
            trend={
              snapshots.length >= 2
                ? {
                    label: formatPercent(nwChangePct),
                    tone: nwChange >= 0 ? "positive" : "negative",
                  }
                : undefined
            }
            hint={
              snapshots.length >= 2
                ? "Since first snapshot"
                : "Cash + current investment value"
            }
            icon={<Wallet className="size-4" />}
            className="lg:col-span-5"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <StatCard
              label="Cash balance"
              value={formatINR(portfolio.cashBalance, { compact })}
              hint="Income + adjustments + sells − buys"
            />
            <StatCard
              label="Investment value"
              value={formatINR(portfolio.investmentValue, { compact })}
              hint={`${portfolio.holdings.length} active holdings`}
            />
            <StatCard
              label="Total invested"
              value={formatINR(portfolio.totalInvested, { compact })}
              hint="Weighted avg cost basis"
            />
            <StatCard
              label="Unrealised gain / loss"
              value={formatINR(portfolio.unrealisedGain, {
                compact,
                showSign: true,
              })}
              tone={portfolio.unrealisedGain >= 0 ? "positive" : "negative"}
              trend={
                portfolio.totalInvested > 0
                  ? {
                      label: formatPercent(portfolio.unrealisedGainPct),
                      tone:
                        portfolio.unrealisedGain >= 0 ? "positive" : "negative",
                    }
                  : undefined
              }
            />
          </div>
        </div>

        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-semibold text-[#181A18]">
                Net-worth growth
              </h3>
              <p className="text-[12px] text-[#737A74]">
                Powered by your stored portfolio snapshots
              </p>
            </div>
          </div>
          <NetWorthChart data={snapshots} height={240} showBreakdown />
        </div>
      </section>
    </div>
  );
}
