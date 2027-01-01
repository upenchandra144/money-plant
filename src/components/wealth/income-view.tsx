"use client";

import { useMemo, useState } from "react";
import { Banknote, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { FeaturedMetricCard } from "@/components/shared/featured-metric-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { IncomeFormDialog } from "@/components/forms/income-form-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAppState } from "@/context/app-state-context";
import { getSourceWiseIncome } from "@/lib/calculations";
import { formatDate, formatMonthLabel } from "@/lib/format";
import type { IncomeEntry } from "@/types/finance";

export function IncomeView() {
  const { loading, todayIST, income, deleteIncome, preferences, formatMoney, privacyMode } =
    useAppState();
  const compact = preferences.compactNumbers;
  const currentMonth = todayIST.slice(0, 7);

  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<IncomeEntry | null>(null);

  const totalIncome = useMemo(
    () => income.reduce((s, i) => s + i.amount, 0),
    [income]
  );

  const monthlyIncome = useMemo(
    () =>
      income
        .filter((i) => i.date.startsWith(currentMonth))
        .reduce((s, i) => s + i.amount, 0),
    [income, currentMonth]
  );

  const distinctMonths = useMemo(
    () => new Set(income.map((i) => i.date.slice(0, 7))).size,
    [income]
  );

  const avgMonthly = distinctMonths > 0 ? totalIncome / distinctMonths : 0;
  const sourceBreakdown = useMemo(() => getSourceWiseIncome(income), [income]);

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    const res = await deleteIncome(deleting.id);
    if (!res.ok) {
      toast.error(res.error ?? "Unable to delete income entry.");
    } else {
      toast.success(`Removed ${deleting.source}`);
    }
    setDeleting(null);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Private Wealth Module"
        title="Income"
        description="Log salary, dividends, consulting, and other inflows in INR. No destination accounts required."
        actions={
          <Button
            onClick={() => setFormOpen(true)}
            className="bg-[#1B4332] text-white hover:bg-[#143326]"
          >
            <Plus className="size-4" />
            Add Income
          </Button>
        }
      />

      {/* Visual Hierarchy: Featured Lime Total Card + Smaller Supporting Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <FeaturedMetricCard
          eyebrow="All Recorded Inflows"
          label="Total recorded income"
          value={formatMoney(totalIncome, { compact })}
          hint={`${income.length} ${
            income.length === 1 ? "entry" : "entries"
          } across ${distinctMonths} ${
            distinctMonths === 1 ? "month" : "months"
          }`}
          icon={<Banknote className="size-4" />}
          className="lg:col-span-6"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
          <StatCard
            label={`Income this month (${formatMonthLabel(currentMonth)})`}
            value={formatMoney(monthlyIncome, { compact })}
            hint="Current month inflows"
          />
          <StatCard
            label="Average monthly income"
            value={formatMoney(avgMonthly, { compact })}
            hint={
              distinctMonths > 0
                ? `Across ${distinctMonths} active ${
                    distinctMonths === 1 ? "month" : "months"
                  }`
                : "No entries yet"
            }
          />
        </div>
      </div>

      {/* Source-wise breakdown */}
      {sourceBreakdown.length > 0 && (
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5">
          <div className="mb-3">
            <h2 className="text-[14.5px] font-semibold text-[#181A18]">
              Source-wise breakdown
            </h2>
            <p className="text-[12px] text-[#737A74]">
              Cumulative inflows grouped by income source
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sourceBreakdown.map((item) => (
              <div
                key={item.source}
                className="space-y-1.5 rounded-md border border-[#F0EEE8] bg-[#FAF9F6] p-3"
              >
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="truncate font-medium text-[#181A18]">
                    {item.source}
                  </span>
                  <span className="tabular-nums shrink-0 font-semibold text-[#1B4332]">
                    {formatMoney(item.total, { compact })}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5DF]">
                  <div
                    className="h-full rounded-full bg-[#2D6A4F]"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
                <p className="tabular-nums text-[11px] text-[#737A74]">
                  {item.pct.toFixed(1)}% · {item.count}{" "}
                  {item.count === 1 ? "entry" : "entries"}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Income History */}
      {income.length === 0 ? (
        <EmptyState
          icon={<Banknote className="size-5" />}
          title="No income recorded"
          description="Add your first income entry to start tracking personal cash inflows."
          action={
            <Button
              onClick={() => setFormOpen(true)}
              className="bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              <Plus className="size-4" />
              Add Income
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-[#E7E5DF] bg-white md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#FAF9F6] hover:bg-[#FAF9F6]">
                  <TableHead className="w-[140px] text-[12px] font-medium text-[#737A74]">
                    Date
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Source
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-[#737A74]">
                    Note
                  </TableHead>
                  <TableHead className="w-[150px] text-right text-[12px] font-medium text-[#737A74]">
                    Amount
                  </TableHead>
                  <TableHead className="w-[70px] text-right text-[12px] font-medium text-[#737A74]">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {income.map((entry) => (
                  <TableRow key={entry.id} className="hover:bg-[#FAF9F6]/70">
                    <TableCell className="tabular-nums text-[13px] text-[#4B524C]">
                      {formatDate(entry.date, "dd MMM yyyy")}
                    </TableCell>
                    <TableCell className="font-medium text-[#181A18]">
                      {entry.source}
                    </TableCell>
                    <TableCell className="text-[13px] text-[#737A74]">
                      {entry.note ?? "—"}
                    </TableCell>
                    <TableCell className="tabular-nums text-right text-[13.5px] font-semibold text-[#1E6F49]">
                      {privacyMode ? formatMoney(entry.amount) : `+${formatMoney(entry.amount)}`}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Delete ${entry.source}`}
                        onClick={() => setDeleting(entry)}
                        className="text-[#4B524C] hover:bg-[#FBEDED] hover:text-[#B53D3D]"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-2.5 md:hidden">
            {income.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-[#E7E5DF] bg-white p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-semibold text-[#181A18]">
                      {entry.source}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#737A74]">
                      {formatDate(entry.date, "dd MMM yyyy")}
                    </p>
                  </div>
                  <span className="tabular-nums text-[14.5px] font-semibold text-[#1E6F49]">
                    {privacyMode ? formatMoney(entry.amount) : `+${formatMoney(entry.amount)}`}
                  </span>
                </div>
                {entry.note && (
                  <p className="mt-2 text-[12.5px] text-[#4B524C]">
                    {entry.note}
                  </p>
                )}
                <div className="mt-2.5 flex justify-end border-t border-[#F0EEE8] pt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleting(entry)}
                    className="h-7 px-2 text-[12px] text-[#B53D3D]"
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <IncomeFormDialog open={formOpen} onOpenChange={setFormOpen} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete income entry?"
        description={
          deleting
            ? `Permanently remove "${deleting.source}" (${formatMoney(
                deleting.amount
              )})?`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
