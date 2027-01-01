"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  Pencil,
  Plus,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { exportPortfolioTransactionsToCSV } from "@/lib/export";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { AssetFormDialog } from "@/components/forms/asset-form-dialog";
import { TradeFormDialog } from "@/components/forms/trade-form-dialog";
import { MfPurchaseDialog } from "@/components/forms/mf-purchase-dialog";
import { MfRedemptionDialog } from "@/components/forms/mf-redemption-dialog";
import { MfConfirmDialog } from "@/components/forms/mf-confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAppState } from "@/context/app-state-context";
import {
  formatDate,
  formatPercent,
  formatQuantity,
  formatUnits,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  Asset,
  AssetType,
  InvestmentTransaction,
  TradeType,
} from "@/types/finance";

const TYPE_FILTERS: ("All" | AssetType)[] = [
  "All",
  "NSE Stock",
  "BSE Stock",
  "ETF",
  "Mutual Fund",
];

export function InvestmentsView() {
  const {
    loading,
    assets,
    transactions,
    portfolio,
    preferences,
    formatMoney: formatINR,
    formatNavValue: formatNav,
  } = useAppState();
  const compact = preferences.compactNumbers;
  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets]
  );

  const hasMutualFunds = useMemo(
    () => assets.some((a) => a.type === "Mutual Fund"),
    [assets]
  );
  const hasNonMfAssets = useMemo(
    () => assets.some((a) => a.type !== "Mutual Fund"),
    [assets]
  );

  const [typeFilter, setTypeFilter] = useState<"All" | AssetType>("All");
  const [assetDialogOpen, setAssetDialogOpen] = useState(false);

  // Equity / ETF dialog
  const [tradeDialogOpen, setTradeDialogOpen] = useState(false);
  const [tradeDefaultType, setTradeDefaultType] = useState<TradeType>("Buy");
  const [tradeAssetId, setTradeAssetId] = useState<string | undefined>(
    undefined
  );

  // Dedicated Mutual Fund dialogs
  const [mfPurchaseOpen, setMfPurchaseOpen] = useState(false);
  const [mfRedeemOpen, setMfRedeemOpen] = useState(false);
  const [mfAssetId, setMfAssetId] = useState<string | undefined>(undefined);
  const [confirmingTx, setConfirmingTx] =
    useState<InvestmentTransaction | null>(null);

  const filteredHoldings = useMemo(() => {
    if (typeFilter === "All") return portfolio.holdings;
    return portfolio.holdings.filter((h) => h.asset.type === typeFilter);
  }, [portfolio.holdings, typeFilter]);

  const sortedTransactions = useMemo(
    () =>
      [...transactions].sort((a, b) => {
        const dateA = a.allotmentDate ?? a.date;
        const dateB = b.allotmentDate ?? b.date;
        return dateB.localeCompare(dateA);
      }),
    [transactions]
  );

  const openBuyForAsset = (asset?: Asset) => {
    if (asset?.type === "Mutual Fund") {
      setMfAssetId(asset.id);
      setMfPurchaseOpen(true);
      return;
    }
    setTradeDefaultType("Buy");
    setTradeAssetId(asset?.id);
    setTradeDialogOpen(true);
  };

  const openSellForAsset = (asset?: Asset) => {
    if (asset?.type === "Mutual Fund") {
      setMfAssetId(asset.id);
      setMfRedeemOpen(true);
      return;
    }
    setTradeDefaultType("Sell");
    setTradeAssetId(asset?.id);
    setTradeDialogOpen(true);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-56" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Private Wealth Module"
        title="Investments"
        description="NSE stocks, BSE stocks, ETFs, and Indian mutual funds tracked with exact decimal moving weighted-average cost. Mutual funds use dedicated purchase/redemption forms and exact scheme codes. For portfolio tracking only — not tax reporting."
        actions={
          <>
            {transactions.length > 0 && (
              <Button
                variant="outline"
                onClick={() => {
                  exportPortfolioTransactionsToCSV(
                    sortedTransactions.map((t) => {
                      const a = assetMap.get(t.assetId);
                      return {
                        date: t.date,
                        allotmentDate: t.allotmentDate,
                        symbol: a?.symbol ?? "Asset",
                        assetType: a?.type ?? "",
                        schemeCode: a?.schemeCode ?? null,
                        type: t.type,
                        quantityRaw: t.quantityRaw,
                        executedPriceRaw: t.executedPriceRaw,
                        chargesRaw: t.chargesRaw,
                        grossAmountRaw: t.grossAmountRaw,
                        netAmountRaw: t.netAmountRaw,
                        realisedPnl: t.realisedPnl,
                        isConfirmed: t.isConfirmed,
                        note: t.note,
                      };
                    })
                  );
                  toast.success("Exported portfolio transactions to CSV");
                }}
              >
                <Download className="size-4" />
                Export CSV
              </Button>
            )}
            <Button variant="outline" onClick={() => setAssetDialogOpen(true)}>
              <Plus className="size-4" />
              Add Asset
            </Button>
            {hasMutualFunds && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setMfAssetId(undefined);
                    setMfRedeemOpen(true);
                  }}
                  className="border-[#E6C7C7] text-[#B53D3D] hover:bg-[#FBEDED]"
                >
                  <ArrowUpRight className="size-4" />
                  MF Redeem
                </Button>
                <Button
                  onClick={() => {
                    setMfAssetId(undefined);
                    setMfPurchaseOpen(true);
                  }}
                  className="bg-[#1B4332] text-white hover:bg-[#143326]"
                >
                  <ArrowDownLeft className="size-4" />
                  MF Purchase
                </Button>
              </>
            )}
            {hasNonMfAssets && (
              <>
                <Button
                  variant="outline"
                  onClick={() => openSellForAsset()}
                  className="border-[#E6C7C7] text-[#B53D3D] hover:bg-[#FBEDED]"
                >
                  <ArrowUpRight className="size-4" />
                  Sell
                </Button>
                <Button
                  onClick={() => openBuyForAsset()}
                  className={
                    hasMutualFunds
                      ? "bg-[#2D6A4F] text-white hover:bg-[#1B4332]"
                      : "bg-[#1B4332] text-white hover:bg-[#143326]"
                  }
                >
                  <ArrowDownLeft className="size-4" />
                  Buy
                </Button>
              </>
            )}
          </>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Current value"
          value={formatINR(portfolio.investmentValue, { compact })}
          tone="accent"
          hint={`${portfolio.holdings.length} active holdings`}
        />
        <StatCard
          label="Invested amount"
          value={formatINR(portfolio.totalInvested, { compact })}
          hint="Moving weighted avg cost"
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
        <StatCard
          label="Realised gain / loss"
          value={formatINR(portfolio.realisedGain, { compact, showSign: true })}
          tone={portfolio.realisedGain >= 0 ? "positive" : "negative"}
          hint="Portfolio tracking estimate"
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="holdings" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="bg-[#ECEAE3]">
            <TabsTrigger value="holdings">
              Holdings ({portfolio.holdings.length})
            </TabsTrigger>
            <TabsTrigger value="history">
              Transaction History ({transactions.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap gap-1.5">
            {TYPE_FILTERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                  typeFilter === t
                    ? "border-[#1B4332] bg-[#1B4332] text-white"
                    : "border-[#E7E5DF] bg-white text-[#4B524C] hover:bg-[#F3F2EE]"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* HOLDINGS TAB */}
        <TabsContent value="holdings" className="space-y-3">
          {filteredHoldings.length === 0 ? (
            <EmptyState
              icon={<TrendingUp className="size-5" />}
              title={
                assets.length === 0
                  ? "No assets added yet"
                  : "No active holdings match this filter"
              }
              description={
                assets.length === 0
                  ? "Add your first NSE stock, BSE stock, ETF, or mutual fund scheme to start tracking."
                  : "Record a purchase or select another asset type filter."
              }
              action={
                assets.length === 0 ? (
                  <Button
                    onClick={() => setAssetDialogOpen(true)}
                    className="bg-[#1B4332] text-white hover:bg-[#143326]"
                  >
                    <Plus className="size-4" />
                    Add Asset
                  </Button>
                ) : (
                  <Button
                    onClick={() =>
                      hasMutualFunds
                        ? setMfPurchaseOpen(true)
                        : openBuyForAsset()
                    }
                    className="bg-[#1B4332] text-white hover:bg-[#143326]"
                  >
                    <ArrowDownLeft className="size-4" />
                    Record Purchase
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border border-[#E7E5DF] bg-white xl:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6]">
                      <TableHead className="text-[12px] font-medium text-[#737A74]">
                        Asset / Scheme
                      </TableHead>
                      <TableHead className="text-[12px] font-medium text-[#737A74]">
                        Type
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Qty / Units
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Avg Cost
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Latest Price / NAV
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Cost Basis
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Current Value
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Unrealised P&amp;L
                      </TableHead>
                      <TableHead className="w-[140px] text-right text-[12px] font-medium text-[#737A74]">
                        Action
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredHoldings.map((h) => {
                      const isMF = h.asset.type === "Mutual Fund";
                      return (
                        <TableRow
                          key={h.asset.id}
                          className="hover:bg-[#FAF9F6]/70"
                        >
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-[#181A18]">
                                {h.asset.symbol}
                              </span>
                              {isMF && h.asset.schemeCode && (
                                <span className="rounded bg-[#F3F2EE] px-1.5 py-0.5 text-[10.5px] font-medium text-[#4B524C]">
                                  #{h.asset.schemeCode}
                                </span>
                              )}
                            </div>
                            <div className="max-w-[230px] truncate text-[12px] text-[#737A74]">
                              {h.asset.name}
                              {isMF && h.asset.planOption
                                ? ` · ${h.asset.planOption}`
                                : ""}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="secondary"
                              className="bg-[#F3F2EE] text-[11px] font-medium text-[#4B524C]"
                            >
                              {h.asset.type}
                            </Badge>
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-[13px] text-[#181A18]">
                            {isMF
                              ? formatUnits(h.quantity, 4)
                              : formatQuantity(h.quantity)}
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-[13px] text-[#4B524C]">
                            {isMF
                              ? formatNav(h.avgBuyPrice)
                              : formatINR(h.avgBuyPrice, { decimals: true })}
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-[13px] text-[#181A18]">
                            {isMF
                              ? formatNav(h.asset.currentPrice)
                              : formatINR(h.asset.currentPrice, {
                                  decimals: true,
                                })}
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-[13px] text-[#4B524C]">
                            {formatINR(h.investedAmount, { decimals: isMF })}
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-[13px] font-semibold text-[#181A18]">
                            {formatINR(h.currentValue, { decimals: isMF })}
                          </TableCell>
                          <TableCell className="text-right">
                            <div
                              className={cn(
                                "tabular-nums text-[13px] font-semibold",
                                h.unrealisedGain >= 0
                                  ? "text-[#1E6F49]"
                                  : "text-[#B53D3D]"
                              )}
                            >
                              {formatINR(h.unrealisedGain, { showSign: true })}
                            </div>
                            <div
                              className={cn(
                                "tabular-nums text-[11px]",
                                h.unrealisedGain >= 0
                                  ? "text-[#1E6F49]"
                                  : "text-[#B53D3D]"
                              )}
                            >
                              {formatPercent(h.unrealisedGainPct)}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => openBuyForAsset(h.asset)}
                                className="text-[#1B4332] hover:bg-[#EBF3EE]"
                              >
                                Buy
                              </Button>
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => openSellForAsset(h.asset)}
                                className="text-[#B53D3D] hover:bg-[#FBEDED]"
                              >
                                {isMF ? "Redeem" : "Sell"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:hidden">
                {filteredHoldings.map((h) => {
                  const isMF = h.asset.type === "Mutual Fund";
                  return (
                    <div
                      key={h.asset.id}
                      className="rounded-lg border border-[#E7E5DF] bg-white p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[14px] font-semibold text-[#181A18]">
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
                            {isMF && h.asset.schemeCode
                              ? ` · #${h.asset.schemeCode}`
                              : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="tabular-nums text-[14px] font-semibold text-[#181A18]">
                            {formatINR(h.currentValue, { decimals: isMF })}
                          </p>
                          <p
                            className={cn(
                              "tabular-nums text-[11.5px] font-medium",
                              h.unrealisedGain >= 0
                                ? "text-[#1E6F49]"
                                : "text-[#B53D3D]"
                            )}
                          >
                            {formatPercent(h.unrealisedGainPct)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-md bg-[#FAF9F6] p-2.5 text-[11.5px]">
                        <div>
                          <span className="text-[#737A74]">
                            {isMF ? "Units" : "Qty"}
                          </span>
                          <p className="tabular-nums font-medium text-[#181A18]">
                            {isMF
                              ? formatUnits(h.quantity, 4)
                              : formatQuantity(h.quantity)}
                          </p>
                        </div>
                        <div>
                          <span className="text-[#737A74]">Avg Cost</span>
                          <p className="tabular-nums font-medium text-[#181A18]">
                            {isMF
                              ? formatNav(h.avgBuyPrice)
                              : formatINR(h.avgBuyPrice, { decimals: true })}
                          </p>
                        </div>
                        <div>
                          <span className="text-[#737A74]">
                            {isMF ? "NAV" : "Current"}
                          </span>
                          <p className="tabular-nums font-medium text-[#181A18]">
                            {isMF
                              ? formatNav(h.asset.currentPrice)
                              : formatINR(h.asset.currentPrice, {
                                  decimals: true,
                                })}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <span
                          className={cn(
                            "tabular-nums text-[12px] font-medium",
                            h.unrealisedGain >= 0
                              ? "text-[#1E6F49]"
                              : "text-[#B53D3D]"
                          )}
                        >
                          P&amp;L:{" "}
                          {formatINR(h.unrealisedGain, { showSign: true })}
                        </span>
                        <div className="flex gap-1.5">
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => openBuyForAsset(h.asset)}
                            className="text-[#1B4332]"
                          >
                            Buy
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => openSellForAsset(h.asset)}
                            className="text-[#B53D3D]"
                          >
                            {isMF ? "Redeem" : "Sell"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </TabsContent>

        {/* TRANSACTION HISTORY TAB */}
        <TabsContent value="history">
          {sortedTransactions.length === 0 ? (
            <EmptyState
              title="No transactions recorded"
              description="Every purchase and redemption is maintained independently as an immutable ledger entry."
            />
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border border-[#E7E5DF] bg-white md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6]">
                      <TableHead className="w-[125px] text-[12px] font-medium text-[#737A74]">
                        Date
                      </TableHead>
                      <TableHead className="text-[12px] font-medium text-[#737A74]">
                        Asset
                      </TableHead>
                      <TableHead className="w-[95px] text-[12px] font-medium text-[#737A74]">
                        Type
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Units / Qty
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        NAV / Price
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Net Cash Value
                      </TableHead>
                      <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                        Realised P&amp;L
                      </TableHead>
                      <TableHead className="w-[120px] text-right text-[12px] font-medium text-[#737A74]">
                        Status
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedTransactions.map((tx) => {
                      const asset = assetMap.get(tx.assetId);
                      const isMF = asset?.type === "Mutual Fund";
                      const cashVal =
                        tx.type === "Buy"
                          ? tx.grossAmount ??
                            tx.quantity * tx.executedPrice + tx.charges
                          : tx.netAmount ??
                            tx.quantity * tx.executedPrice - tx.charges;
                      return (
                        <TableRow
                          key={tx.id}
                          className="hover:bg-[#FAF9F6]/70"
                        >
                          <TableCell className="tabular-nums text-[12.5px] text-[#4B524C]">
                            <div>
                              {formatDate(
                                tx.allotmentDate ?? tx.date,
                                "dd MMM yyyy"
                              )}
                            </div>
                            {tx.allotmentDate && tx.allotmentDate !== tx.date && (
                              <div className="text-[11px] text-[#737A74]">
                                Order: {formatDate(tx.date, "dd MMM")}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-[#181A18]">
                              {asset?.symbol ?? "Asset"}
                            </div>
                            <div className="text-[11.5px] text-[#737A74]">
                              {asset?.type}
                              {isMF && asset?.schemeCode
                                ? ` · #${asset.schemeCode}`
                                : ""}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="secondary"
                              className={
                                tx.type === "Buy"
                                  ? "bg-[#ECF6F0] text-[11px] font-medium text-[#1E6F49]"
                                  : "bg-[#FBEDED] text-[11px] font-medium text-[#B53D3D]"
                              }
                            >
                              {isMF
                                ? tx.type === "Buy"
                                  ? "Purchase"
                                  : "Redeem"
                                : tx.type}
                            </Badge>
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-[13px]">
                            {isMF
                              ? formatUnits(tx.quantity, 4)
                              : formatQuantity(tx.quantity)}
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-[13px]">
                            {isMF
                              ? formatNav(tx.executedPrice)
                              : formatINR(tx.executedPrice, { decimals: true })}
                          </TableCell>
                          <TableCell className="tabular-nums text-right text-[13px] font-semibold text-[#181A18]">
                            <div>{formatINR(cashVal, { decimals: isMF })}</div>
                            {tx.charges > 0 && (
                              <div className="text-[11px] font-normal text-[#737A74]">
                                Charges: {formatINR(tx.charges, { decimals: true })}
                              </div>
                            )}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "tabular-nums text-right text-[13px] font-medium",
                              tx.realisedPnl === null && "text-[#737A74]",
                              tx.realisedPnl !== null &&
                                tx.realisedPnl >= 0 &&
                                "text-[#1E6F49]",
                              tx.realisedPnl !== null &&
                                tx.realisedPnl < 0 &&
                                "text-[#B53D3D]"
                            )}
                          >
                            {tx.realisedPnl !== null
                              ? formatINR(tx.realisedPnl, {
                                  showSign: true,
                                  decimals: isMF,
                                })
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {isMF ? (
                              <div className="inline-flex items-center gap-1">
                                {tx.isConfirmed ? (
                                  <span
                                    title="Confirmed with AMC / CAS"
                                    className="inline-flex items-center gap-1 text-[11px] text-[#1E6F49]"
                                  >
                                    <CheckCircle2 className="size-3.5" />
                                    CAS
                                  </span>
                                ) : (
                                  <span
                                    title="Preliminary estimate — click pencil to confirm"
                                    className="inline-flex items-center gap-1 text-[11px] text-[#7C5C12]"
                                  >
                                    <Clock className="size-3.5" />
                                    Est.
                                  </span>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={`Confirm or edit ${asset?.symbol}`}
                                  onClick={() => setConfirmingTx(tx)}
                                  className="text-[#4B524C] hover:bg-[#EBF3EE] hover:text-[#1B4332]"
                                >
                                  <Pencil className="size-3.5" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#737A74]">
                                Recorded
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="space-y-2.5 md:hidden">
                {sortedTransactions.map((tx) => {
                  const asset = assetMap.get(tx.assetId);
                  const isMF = asset?.type === "Mutual Fund";
                  const cashVal =
                    tx.type === "Buy"
                      ? tx.grossAmount ??
                        tx.quantity * tx.executedPrice + tx.charges
                      : tx.netAmount ??
                        tx.quantity * tx.executedPrice - tx.charges;
                  return (
                    <div
                      key={tx.id}
                      className="rounded-lg border border-[#E7E5DF] bg-white p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="secondary"
                            className={
                              tx.type === "Buy"
                                ? "bg-[#ECF6F0] text-[11px] text-[#1E6F49]"
                                : "bg-[#FBEDED] text-[11px] text-[#B53D3D]"
                            }
                          >
                            {isMF
                              ? tx.type === "Buy"
                                ? "Purchase"
                                : "Redeem"
                              : tx.type}
                          </Badge>
                          <span className="font-semibold text-[#181A18]">
                            {asset?.symbol ?? "Asset"}
                          </span>
                        </div>
                        <span className="tabular-nums text-[13.5px] font-semibold text-[#181A18]">
                          {formatINR(cashVal, { decimals: isMF })}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[12px] text-[#737A74]">
                        {formatDate(tx.allotmentDate ?? tx.date, "dd MMM yyyy")}{" "}
                        ·{" "}
                        {isMF
                          ? `${formatUnits(tx.quantity, 4)} units @ ${formatNav(
                              tx.executedPrice
                            )}`
                          : `${formatQuantity(tx.quantity)} @ ${formatINR(
                              tx.executedPrice,
                              { decimals: true }
                            )}`}
                      </p>
                      {tx.realisedPnl !== null && (
                        <p
                          className={cn(
                            "tabular-nums mt-1 text-[12px] font-medium",
                            tx.realisedPnl >= 0
                              ? "text-[#1E6F49]"
                              : "text-[#B53D3D]"
                          )}
                        >
                          Realised P&amp;L:{" "}
                          {formatINR(tx.realisedPnl, {
                            showSign: true,
                            decimals: isMF,
                          })}
                        </p>
                      )}
                      {isMF && (
                        <div className="mt-2 flex items-center justify-between border-t border-[#F0EEE8] pt-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-[11.5px]",
                              tx.isConfirmed
                                ? "text-[#1E6F49]"
                                : "text-[#7C5C12]"
                            )}
                          >
                            {tx.isConfirmed ? (
                              <>
                                <CheckCircle2 className="size-3.5" /> Confirmed
                              </>
                            ) : (
                              <>
                                <Clock className="size-3.5" /> Estimated units
                              </>
                            )}
                          </span>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setConfirmingTx(tx)}
                            className="text-[#1B4332]"
                          >
                            <Pencil className="size-3.5" />
                            Confirm / Edit
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </TabsContent>
      </Tabs>

      <AssetFormDialog
        open={assetDialogOpen}
        onOpenChange={setAssetDialogOpen}
      />

      <TradeFormDialog
        open={tradeDialogOpen}
        onOpenChange={setTradeDialogOpen}
        defaultType={tradeDefaultType}
        defaultAssetId={tradeAssetId}
      />

      <MfPurchaseDialog
        open={mfPurchaseOpen}
        onOpenChange={setMfPurchaseOpen}
        defaultAssetId={mfAssetId}
      />

      <MfRedemptionDialog
        open={mfRedeemOpen}
        onOpenChange={setMfRedeemOpen}
        defaultAssetId={mfAssetId}
      />

      <MfConfirmDialog
        transaction={confirmingTx}
        schemeLabel={
          confirmingTx
            ? assetMap.get(confirmingTx.assetId)?.symbol ?? "Scheme"
            : "Scheme"
        }
        onOpenChange={(o) => !o && setConfirmingTx(null)}
      />
    </div>
  );
}
