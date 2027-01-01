"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { FeaturedMetricCard } from "@/components/shared/featured-metric-card";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CashAdjustmentDialog } from "@/components/forms/cash-adjustment-dialog";
import { NetWorthChart } from "@/components/charts/net-worth-chart";
import { AllocationChart } from "@/components/charts/allocation-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppState } from "@/context/app-state-context";
import { formatDate, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CashAdjustment } from "@/types/finance";

type TimeRange = "3M" | "6M" | "1Y" | "ALL";

export function WealthDashboardView() {
  const {
    loading,
    portfolio,
    cashAdjustments,
    snapshots,
    preferences,
    formatMoney,
    deleteCashAdjustment,
  } = useAppState();
  const compact = preferences.compactNumbers;
  const [range, setRange] = useState<TimeRange>("ALL");
  const [adjOpen, setAdjOpen] = useState(false);
  const [deletingAdj, setDeletingAdj] = useState<CashAdjustment | null>(null);

  const chartData = useMemo(() => {
    if (range === "3M") return snapshots.slice(-90);
    if (range === "6M") return snapshots.slice(-180);
    if (range === "1Y") return snapshots.slice(-365);
    return snapshots;
  }, [snapshots, range]);

  const startVal = chartData[0]?.netWorth ?? 0;
  const endVal = chartData[chartData.length - 1]?.netWorth ?? 0;
  const rangeChange = endVal - startVal;
  const rangeChangePct = startVal > 0 ? (rangeChange / startVal) * 100 : 0;

  const topHoldings = portfolio.holdings.slice(0, 5);

  const handleConfirmDeleteAdj = async () => {
    if (!deletingAdj) return;
    const res = await deleteCashAdjustment(deletingAdj.id);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to delete adjustment.");
    } else {
      toast.success(`Removed ${deletingAdj.kind}`);
    }
    setDeletingAdj(null);
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-14 w-64" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Private Wealth Module"
        title="Wealth Overview"
        description="Track personal net worth, uninvested cash balance, holdings, and realised & unrealised gains. Strictly private to your account and independent from family expenses."
        actions={
          <>
            <Button variant="outline" onClick={() => setAdjOpen(true)}>
              <Plus className="size-4" />
              Cash Adjustment
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/wealth/income" />}
            >
              <Banknote className="size-4" />
              Income
            </Button>
            <Button
              nativeButton={false}
              render={<Link href="/wealth/investments" />}
              className="bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              <TrendingUp className="size-4" />
              Investments
            </Button>
          </>
        }
      />

      {/* Featured Net Worth + 5 Supporting Metrics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <FeaturedMetricCard
          eyebrow="Total Net Worth"
          label="Estimated net worth"
          value={formatMoney(portfolio.netWorth, { compact })}
          trend={
            chartData.length >= 2
              ? {
                  label: formatPercent(rangeChangePct),
                  tone: rangeChange >= 0 ? "positive" : "negative",
                }
              : undefined
          }
          hint="Uninvested cash + investment value"
          icon={<Wallet className="size-4" />}
          className="lg:col-span-5"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7 xl:grid-cols-3">
          <StatCard
            label="Investment value"
            value={formatMoney(portfolio.investmentValue, { compact })}
            hint={`${portfolio.holdings.length} active holdings`}
          />
          <StatCard
            label="Cash balance"
            value={formatMoney(portfolio.cashBalance, { compact })}
            hint="Derived from inflows & trades"
          />
          <StatCard
            label="Total invested"
            value={formatMoney(portfolio.totalInvested, { compact })}
            hint="Weighted avg cost basis"
          />
          <StatCard
            label="Realised gains"
            value={formatMoney(portfolio.realisedGain, { compact, showSign: true })}
            tone={portfolio.realisedGain >= 0 ? "positive" : "negative"}
            hint="Completed sell trades"
          />
          <StatCard
            label="Unrealised gains"
            value={formatMoney(portfolio.unrealisedGain, {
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
            hint="Based on stored prices"
            className="sm:col-span-2 xl:col-span-2"
          />
        </div>
      </div>

      {/* Net worth chart + Allocation */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#181A18]">
                Net-worth growth
              </h2>
              <p className="text-[12px] text-[#737A74]">
                Historical snapshots stored in your private portfolio ledger
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] p-0.5">
              {(["3M", "6M", "1Y", "ALL"] as TimeRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                    range === r
                      ? "bg-white text-[#1B4332] shadow-xs"
                      : "text-[#737A74] hover:text-[#181A18]"
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <NetWorthChart data={chartData} height={265} showBreakdown />
        </div>

        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-5">
          <div className="mb-3">
            <h2 className="text-[14.5px] font-semibold text-[#181A18]">
              Investment allocation
            </h2>
            <p className="text-[12px] text-[#737A74]">
              Distribution across NSE, BSE, ETFs, and Mutual Funds
            </p>
          </div>
          {portfolio.allocation.length === 0 ? (
            <div className="flex h-[220px] items-center justify-center rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] px-6 text-center text-[13px] text-[#737A74]">
              Add assets and record Buy transactions to see your allocation chart.
            </div>
          ) : (
            <AllocationChart data={portfolio.allocation} height={195} />
          )}
        </div>
      </div>

      {/* Portfolio Performance & Recent Cash Adjustments */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#181A18]">
                Portfolio performance
              </h2>
              <p className="text-[12px] text-[#737A74]">
                Largest holdings by current stored valuation
              </p>
            </div>
            <Link
              href="/wealth/investments"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#1B4332] hover:underline"
            >
              View all holdings
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          {topHoldings.length === 0 ? (
            <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] text-[13px] text-[#737A74]">
              No holdings yet. Add an asset on the Investments page to begin.
            </div>
          ) : (
            <div className="divide-y divide-[#F0EEE8]">
              {topHoldings.map((h) => (
                <div
                  key={h.asset.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-[#181A18]">
                        {h.asset.symbol}
                      </span>
                      <Badge
                        variant="secondary"
                        className="bg-[#F3F2EE] text-[10.5px] font-medium text-[#4B524C]"
                      >
                        {h.asset.type}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-[#737A74]">
                      {h.asset.name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums text-[13.5px] font-semibold text-[#181A18]">
                      {formatMoney(h.currentValue)}
                    </p>
                    <p
                      className={cn(
                        "tabular-nums text-[12px] font-medium",
                        h.unrealisedGain >= 0
                          ? "text-[#1E6F49]"
                          : "text-[#B53D3D]"
                      )}
                    >
                      {formatMoney(h.unrealisedGain, { showSign: true })} (
                      {formatPercent(h.unrealisedGainPct)})
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#181A18]">
                Cash adjustments
              </h2>
              <p className="text-[12px] text-[#737A74]">
                Opening balances, deposits &amp; withdrawals
              </p>
            </div>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setAdjOpen(true)}
              className="text-[#1B4332] hover:bg-[#EBF3EE]"
            >
              <Plus className="size-3.5" />
              Add
            </Button>
          </div>

          {cashAdjustments.length === 0 ? (
            <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] px-4 text-center text-[12.5px] text-[#737A74]">
              No cash adjustments recorded yet. Add an Opening Balance to initialize your uninvested cash.
            </div>
          ) : (
            <div className="divide-y divide-[#F0EEE8]">
              {cashAdjustments.slice(0, 6).map((adj) => (
                <div
                  key={adj.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#181A18]">
                      {adj.kind}
                    </p>
                    <p className="truncate text-[11.5px] text-[#737A74]">
                      {formatDate(adj.date, "dd MMM yyyy")}
                      {adj.note ? ` · ${adj.note}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={cn(
                        "tabular-nums text-[13px] font-semibold",
                        adj.amount >= 0 ? "text-[#1E6F49]" : "text-[#B53D3D]"
                      )}
                    >
                      {formatMoney(adj.amount, { showSign: true })}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Delete ${adj.kind}`}
                      onClick={() => setDeletingAdj(adj)}
                      className="text-[#737A74] hover:bg-[#FBEDED] hover:text-[#B53D3D]"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <CashAdjustmentDialog open={adjOpen} onOpenChange={setAdjOpen} />

      <ConfirmDialog
        open={Boolean(deletingAdj)}
        onOpenChange={(o) => !o && setDeletingAdj(null)}
        title="Delete cash adjustment?"
        description={
          deletingAdj
            ? `Remove ${deletingAdj.kind} (${formatMoney(deletingAdj.amount, {
                showSign: true,
              })})? Your derived cash balance and net worth will recalculate.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleConfirmDeleteAdj()}
      />
    </div>
  );
}
