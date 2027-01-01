"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  History,
  Info,
  Loader2,
  Pencil,
  RefreshCw,
  SkipForward,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { FeaturedMetricCard } from "@/components/shared/featured-metric-card";
import { EmptyState } from "@/components/shared/empty-state";
import { TradeFormDialog } from "@/components/forms/trade-form-dialog";
import { MfRedemptionDialog } from "@/components/forms/mf-redemption-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  manualPriceSchema,
  type ManualPriceFormValues,
} from "@/schemas/investment";
import { formatDate, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Asset, PriceUpdateItem } from "@/types/finance";

export function PriceReviewView() {
  const {
    loading,
    todayIST,
    assets,
    priceHistory,
    priceBatches,
    priceProposals,
    updateManualPrice,
    triggerManualPriceRefresh,
    approvePriceProposal,
    skipPriceProposal,
    formatMoney: formatINR,
    formatNavValue: formatNav,
  } = useAppState();

  const assetMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a])),
    [assets]
  );

  const [refreshing, setRefreshing] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [editingProposal, setEditingProposal] =
    useState<PriceUpdateItem | null>(null);
  const [overridePriceInput, setOverridePriceInput] = useState("");
  const [submittingProposal, setSubmittingProposal] = useState<string | null>(
    null
  );
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Sale dialogs (independent from valuation approval)
  const [sellStockId, setSellStockId] = useState<string | undefined>(undefined);
  const [sellStockOpen, setSellStockOpen] = useState(false);
  const [redeemMfId, setRedeemMfId] = useState<string | undefined>(undefined);
  const [redeemMfOpen, setRedeemMfOpen] = useState(false);

  const pendingProposals = useMemo(
    () => priceProposals.filter((p) => p.status === "Pending"),
    [priceProposals]
  );
  const attentionItems = useMemo(
    () =>
      priceProposals
        .filter((p) => p.status === "Failed" || p.status === "Unsupported")
        .slice(0, 12),
    [priceProposals]
  );
  const latestBatch = priceBatches[0] ?? null;
  const lastCompletedWeekly = priceBatches.find(
    (b) => b.triggerType === "Scheduled" && b.status === "Completed"
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ManualPriceFormValues>({
    resolver: zodResolver(manualPriceSchema),
    defaultValues: {
      valuationDate: todayIST,
      price: undefined as unknown as number,
      note: "",
    },
  });

  useEffect(() => {
    if (!selectedAsset) return;
    reset({
      valuationDate: todayIST,
      price:
        selectedAsset.currentPrice > 0
          ? Number(selectedAsset.currentPrice.toFixed(4))
          : (undefined as unknown as number),
      note: "",
    });
  }, [selectedAsset, todayIST, reset]);

  const handleRefreshPrices = async () => {
    setRefreshing(true);
    const res = await triggerManualPriceRefresh();
    setRefreshing(false);

    if (!res.ok || !res.data) {
      toast.error(res.error ?? "Unable to refresh market prices.");
      return;
    }

    const s = res.data;
    if (s.totalAssets === 0) {
      toast.info(s.message ?? "No assets with positive holdings to refresh.");
      return;
    }

    if (s.failedCount > 0) {
      toast.warning(
        `Fetched ${s.fetchedCount}/${s.totalAssets} prices (${s.failedCount} need manual valuation).`
      );
    } else {
      toast.success(
        `Created ${s.fetchedCount} pending price ${
          s.fetchedCount === 1 ? "proposal" : "proposals"
        } for your review.`
      );
    }
  };

  const handleApprove = async (item: PriceUpdateItem, override?: number) => {
    setSubmittingProposal(item.id);
    const res = await approvePriceProposal(item.id, override);
    setSubmittingProposal(null);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to approve proposal.");
      return;
    }
    const asset = assetMap.get(item.assetId);
    toast.success(
      `${override ? "Edited & approved" : "Approved"} ${asset?.symbol ?? "asset"}`
    );
    setEditingProposal(null);
  };

  const handleSkip = async (item: PriceUpdateItem) => {
    setSubmittingProposal(item.id);
    const res = await skipPriceProposal(item.id);
    setSubmittingProposal(null);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to skip proposal.");
      return;
    }
    const asset = assetMap.get(item.assetId);
    toast.info(`Skipped ${asset?.symbol ?? "asset"} proposal`);
  };

  const handleRecordSale = (asset?: Asset) => {
    if (!asset) return;
    if (asset.type === "Mutual Fund") {
      setRedeemMfId(asset.id);
      setRedeemMfOpen(true);
    } else {
      setSellStockId(asset.id);
      setSellStockOpen(true);
    }
  };

  const onSaveManualPrice = async (values: ManualPriceFormValues) => {
    if (!selectedAsset) return;
    setSubmitError(null);
    const res = await updateManualPrice({
      assetId: selectedAsset.id,
      price: values.price,
      valuationDate: values.valuationDate,
      note: values.note?.trim() || undefined,
    });

    if (!res.ok) {
      setSubmitError(res.error ?? "Unable to save manual price.");
      return;
    }

    toast.success(
      `Updated ${selectedAsset.symbol} price to ${formatINR(values.price, {
        decimals: true,
      })}`
    );
    setSelectedAsset(null);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Weekly & Manual Valuation Review"
        title="Price Review"
        description="Pending market prices never overwrite your approved portfolio automatically. Review, edit, record a sale, or skip every proposed update."
        actions={
          <Button
            onClick={() => void handleRefreshPrices()}
            disabled={refreshing}
            className="bg-[#1B4332] text-white hover:bg-[#143326]"
          >
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
            {refreshing ? "Fetching prices..." : "Refresh Prices"}
          </Button>
        }
      />

      {/* Provider honesty banner */}
      <div className="flex items-start gap-3 rounded-lg border border-[#D4E2D9] bg-[#F4F8F5] px-4 py-3 text-[13px] text-[#1B4332]">
        <Info className="mt-0.5 size-4 shrink-0 text-[#2D6A4F]" />
        <div className="leading-relaxed">
          Stocks &amp; ETFs use <strong>Yahoo Finance</strong> daily closing candles (unofficial third-party feed); Mutual Funds use <strong>MFapi.in</strong> (third-party NAV feed, not a direct official AMFI API). Neither feed is broker-confirmed or real-time. Historical Buy/Sell prices are never modified.
        </div>
      </div>

      {/* Featured summary + supporting stats */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <FeaturedMetricCard
          eyebrow="Awaiting Approval"
          label="Pending proposals"
          value={String(pendingProposals.length)}
          hint={
            latestBatch
              ? `Last run: ${formatDate(latestBatch.createdAt.slice(0, 10))} (${latestBatch.triggerType})`
              : "Click Refresh Prices to fetch latest values"
          }
          icon={<History className="size-4" />}
          className="lg:col-span-4"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-8">
          <StatCard
            label="Last batch fetched"
            value={latestBatch ? String(latestBatch.fetchedCount) : "0"}
            hint={
              latestBatch
                ? `of ${latestBatch.totalAssets} held assets`
                : "No batch yet"
            }
          />
          <StatCard
            label="Failed / unsupported"
            value={latestBatch ? String(latestBatch.failedCount) : "0"}
            tone={
              latestBatch && latestBatch.failedCount > 0
                ? "negative"
                : "default"
            }
            hint="Use manual valuation"
          />
          <StatCard
            label="Last weekly review"
            value={
              lastCompletedWeekly?.completedAt
                ? formatDate(
                    lastCompletedWeekly.completedAt.slice(0, 10),
                    "dd MMM"
                  )
                : "None yet"
            }
            hint="Scheduled Sun 4:00 PM IST"
          />
        </div>
      </div>

      {/* Pending Proposals */}
      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold text-[#181A18]">
          Pending approval ({pendingProposals.length})
        </h2>

        {pendingProposals.length === 0 ? (
          <EmptyState
            icon={<Check className="size-5" />}
            title="No pending price proposals"
            description="Your approved portfolio prices are up to date. Click Refresh Prices to fetch the latest completed daily close or mutual fund NAV."
          />
        ) : (
          <div className="space-y-3">
            {pendingProposals.map((item) => {
              const asset = assetMap.get(item.assetId);
              const isMF = asset?.type === "Mutual Fund";
              const prev = item.previousPrice;
              const next = item.proposedPrice ?? 0;
              const delta = next - prev;
              const deltaPct = prev > 0 ? (delta / prev) * 100 : 0;
              const busy = submittingProposal === item.id;

              return (
                <div
                  key={item.id}
                  className="rounded-lg border border-[#E7E5DF] bg-white p-4"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-semibold text-[#181A18]">
                          {asset?.symbol ?? "Asset"}
                        </span>
                        <Badge
                          variant="secondary"
                          className="bg-[#F3F2EE] text-[10.5px] font-medium text-[#4B524C]"
                        >
                          {asset?.type ?? "Asset"}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className={cn(
                            "text-[10.5px] font-medium",
                            item.freshnessStatus === "Fresh"
                              ? "bg-[#ECF6F0] text-[#1E6F49]"
                              : "bg-[#F9F3E3] text-[#7C5C12]"
                          )}
                        >
                          {item.freshnessStatus}
                        </Badge>
                      </div>
                      <p className="truncate text-[13px] text-[#4B524C]">
                        {asset?.name}
                        {isMF && asset?.schemeCode
                          ? ` · #${asset.schemeCode}`
                          : ""}
                      </p>
                      <p className="text-[11.5px] text-[#737A74]">
                        {item.provider}
                        {item.providerSymbol ? ` (${item.providerSymbol})` : ""}{" "}
                        · Market date:{" "}
                        {item.proposedPriceDate
                          ? formatDate(item.proposedPriceDate, "dd MMM yyyy")
                          : "—"}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-4 rounded-md border border-[#F0EEE8] bg-[#FAF9F6] px-3.5 py-2.5 sm:min-w-[330px]">
                      <div>
                        <span className="text-[11px] text-[#737A74]">
                          Previous
                        </span>
                        <p className="tabular-nums text-[13.5px] font-medium text-[#4B524C]">
                          {isMF
                            ? formatNav(prev)
                            : formatINR(prev, { decimals: true })}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#737A74]">
                          Proposed
                        </span>
                        <p className="tabular-nums text-[13.5px] font-semibold text-[#181A18]">
                          {isMF
                            ? formatNav(next)
                            : formatINR(next, { decimals: true })}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#737A74]">
                          Change
                        </span>
                        <p
                          className={cn(
                            "tabular-nums text-[13px] font-semibold",
                            delta > 0 && "text-[#1E6F49]",
                            delta < 0 && "text-[#B53D3D]",
                            delta === 0 && "text-[#737A74]"
                          )}
                        >
                          {prev > 0 ? formatPercent(deltaPct) : "New"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => void handleApprove(item)}
                        className="bg-[#1B4332] text-white hover:bg-[#143326]"
                      >
                        <Check className="size-3.5" />
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => {
                          setEditingProposal(item);
                          setOverridePriceInput(
                            item.proposedPriceRaw ??
                              String(item.proposedPrice ?? "")
                          );
                        }}
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRecordSale(asset)}
                      >
                        <ArrowUpRight className="size-3.5" />
                        Record Sale
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => void handleSkip(item)}
                        className="text-[#737A74] hover:text-[#181A18]"
                      >
                        <SkipForward className="size-3.5" />
                        Skip
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Failed / Unsupported items */}
      {attentionItems.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#7C5C12]">
            <AlertTriangle className="size-4" />
            Needs manual valuation ({attentionItems.length})
          </h2>
          <div className="space-y-2">
            {attentionItems.map((item) => {
              const asset = assetMap.get(item.assetId);
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-lg border border-[#E5DEC9] bg-[#FBF8EF] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#181A18]">
                        {asset?.symbol ?? "Asset"}
                      </span>
                      <Badge
                        variant="secondary"
                        className="bg-white/70 text-[10.5px] text-[#7C5C12]"
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#5F4B18]">
                      {item.errorMessage ?? "Unable to fetch automatically."}
                    </p>
                  </div>
                  {asset && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSubmitError(null);
                        setSelectedAsset(asset);
                      }}
                      className="shrink-0 bg-white"
                    >
                      <Pencil className="size-3.5" />
                      Update manually
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tracked Assets (Manual Price Update) */}
      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold text-[#181A18]">
          Approved asset prices ({assets.length})
        </h2>

        {assets.length === 0 ? (
          <EmptyState
            icon={<History className="size-5" />}
            title="No assets tracked yet"
            description="Add an asset on the Investments page to enable automated weekly fetches or manual valuation."
          />
        ) : (
          <div className="space-y-2">
            {assets.map((asset) => {
              const isMF = asset.type === "Mutual Fund";
              return (
                <div
                  key={asset.id}
                  className="flex flex-col gap-3 rounded-lg border border-[#E7E5DF] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-semibold text-[#181A18]">
                        {asset.symbol}
                      </span>
                      <Badge
                        variant="secondary"
                        className="bg-[#F3F2EE] text-[10.5px] font-medium text-[#4B524C]"
                      >
                        {asset.type}
                      </Badge>
                      {asset.marketSymbol && (
                        <span className="text-[11px] text-[#737A74]">
                          {asset.marketSymbol}
                        </span>
                      )}
                      {isMF && asset.schemeCode && (
                        <span className="text-[11px] text-[#737A74]">
                          #{asset.schemeCode}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[12.5px] text-[#4B524C]">
                      {asset.name}
                    </p>
                    <p className="text-[11.5px] text-[#737A74]">
                      {asset.priceUpdatedAt
                        ? `Approved date: ${formatDate(
                            asset.priceUpdatedAt,
                            "dd MMM yyyy"
                          )}`
                        : "No valuation date yet"}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <p className="tabular-nums text-[15.5px] font-semibold text-[#181A18]">
                      {isMF
                        ? formatNav(asset.currentPrice)
                        : formatINR(asset.currentPrice, { decimals: true })}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSubmitError(null);
                        setSelectedAsset(asset);
                      }}
                    >
                      <Pencil className="size-3.5" />
                      Manual
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Previous Review Batches */}
      {priceBatches.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold text-[#181A18]">
            Previous review batches
          </h2>
          <div className="overflow-x-auto rounded-lg border border-[#E7E5DF] bg-white">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6]">
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Date
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Trigger
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Status
                  </TableHead>
                  <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                    Fetched
                  </TableHead>
                  <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                    Failed
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {priceBatches.slice(0, 8).map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="tabular-nums text-[12.5px]">
                      {formatDate(b.createdAt.slice(0, 10), "dd MMM yyyy")}
                    </TableCell>
                    <TableCell className="text-[12.5px]">
                      {b.triggerType}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={cn(
                          "text-[10.5px] font-medium",
                          b.status === "Completed" &&
                            "bg-[#ECF6F0] text-[#1E6F49]",
                          b.status === "Pending" &&
                            "bg-[#EBF3EE] text-[#1B4332]",
                          b.status === "Partial" &&
                            "bg-[#F9F3E3] text-[#7C5C12]",
                          b.status === "Failed" && "bg-[#FBEDED] text-[#B53D3D]"
                        )}
                      >
                        {b.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums text-right text-[12.5px]">
                      {b.fetchedCount}/{b.totalAssets}
                    </TableCell>
                    <TableCell className="tabular-nums text-right text-[12.5px]">
                      {b.failedCount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      {/* Price History Audit Log */}
      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold text-[#181A18]">
          Approved price history ({priceHistory.length})
        </h2>
        {priceHistory.length === 0 ? (
          <EmptyState
            title="No price history entries yet"
            description="Every approved market price and manual valuation is permanently preserved here."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#E7E5DF] bg-white">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6]">
                  <TableHead className="w-[130px] text-[12px] font-medium text-[#737A74]">
                    Valuation Date
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Asset
                  </TableHead>
                  <TableHead className="text-right text-[12px] font-medium text-[#737A74]">
                    Price / NAV (₹)
                  </TableHead>
                  <TableHead className="w-[135px] text-[12px] font-medium text-[#737A74]">
                    Source
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Note
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {priceHistory.slice(0, 30).map((entry) => {
                  const asset = assetMap.get(entry.assetId);
                  const isMF = asset?.type === "Mutual Fund";
                  return (
                    <TableRow key={entry.id}>
                      <TableCell className="tabular-nums text-[12.5px] text-[#4B524C]">
                        {formatDate(entry.valuationDate, "dd MMM yyyy")}
                      </TableCell>
                      <TableCell className="text-[13px] font-medium text-[#181A18]">
                        {asset?.symbol ?? "Asset"}
                      </TableCell>
                      <TableCell className="tabular-nums text-right text-[13px] font-semibold">
                        {isMF
                          ? formatNav(entry.price)
                          : formatINR(entry.price, { decimals: true })}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className="bg-[#EBF3EE] text-[11px] font-medium text-[#1B4332]"
                        >
                          {entry.source}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[12.5px] text-[#737A74]">
                        {entry.note ?? "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* Edit & Approve Proposal Dialog */}
      <Dialog
        open={Boolean(editingProposal)}
        onOpenChange={(o) => !o && setEditingProposal(null)}
      >
        <DialogContent className="sm:max-w-[390px]">
          <DialogHeader>
            <DialogTitle>Edit &amp; approve price</DialogTitle>
            <DialogDescription>
              Adjust the proposed value for{" "}
              {editingProposal
                ? assetMap.get(editingProposal.assetId)?.symbol
                : "asset"}{" "}
              before updating your approved portfolio.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 py-2">
            <Label htmlFor="ep-price" className="text-[12.5px] font-medium">
              Approved price / NAV (₹)
            </Label>
            <Input
              id="ep-price"
              type="text"
              inputMode="decimal"
              value={overridePriceInput}
              onChange={(e) => setOverridePriceInput(e.target.value)}
              className="tabular-nums h-9 bg-white"
            />
          </div>
          <DialogFooter className="mt-2 -mx-4 -mb-4">
            <Button variant="outline" onClick={() => setEditingProposal(null)}>
              Cancel
            </Button>
            <Button
              disabled={Boolean(submittingProposal)}
              onClick={() => {
                if (!editingProposal) return;
                const val = Number(overridePriceInput);
                if (!Number.isFinite(val) || val <= 0) {
                  toast.error("Enter a valid positive price in INR.");
                  return;
                }
                void handleApprove(editingProposal, val);
              }}
              className="bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              Save &amp; Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual Price Update Dialog */}
      <Dialog
        open={Boolean(selectedAsset)}
        onOpenChange={(o) => {
          if (!o) {
            setSelectedAsset(null);
            setSubmitError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Manual price — {selectedAsset?.symbol}</DialogTitle>
            <DialogDescription>
              Saved with source <strong>Manual</strong>. Recalculates holdings value and refreshes your daily snapshot.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSaveManualPrice)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mp-date" className="text-[12.5px] font-medium">
                  Valuation date
                </Label>
                <Input
                  id="mp-date"
                  type="date"
                  className="h-9 bg-white"
                  {...register("valuationDate")}
                />
                {errors.valuationDate && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.valuationDate.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mp-price" className="text-[12.5px] font-medium">
                  Price / NAV (₹)
                </Label>
                <Input
                  id="mp-price"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.00"
                  className="tabular-nums h-9 bg-white"
                  {...register("price", { valueAsNumber: true })}
                />
                {errors.price && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.price.message}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mp-note" className="text-[12.5px] font-medium">
                Note <span className="font-normal text-[#737A74]">(optional)</span>
              </Label>
              <Textarea
                id="mp-note"
                rows={2}
                placeholder="e.g., Broker statement close"
                className="resize-none bg-white"
                {...register("note")}
              />
            </div>
            {submitError && (
              <div className="rounded-md border border-[#F0C8C8] bg-[#FBEDED] px-3 py-2 text-[12.5px] text-[#B53D3D]">
                {submitError}
              </div>
            )}
            <DialogFooter className="mt-2 -mx-4 -mb-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedAsset(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#1B4332] text-white hover:bg-[#143326]"
              >
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Save Manual Price
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Independent Sale / Redemption Dialogs */}
      <TradeFormDialog
        open={sellStockOpen}
        onOpenChange={setSellStockOpen}
        defaultType="Sell"
        defaultAssetId={sellStockId}
      />
      <MfRedemptionDialog
        open={redeemMfOpen}
        onOpenChange={setRedeemMfOpen}
        defaultAssetId={redeemMfId}
      />
    </div>
  );
}
