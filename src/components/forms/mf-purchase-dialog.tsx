"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppState } from "@/context/app-state-context";
import {
  mfPurchaseSchema,
  type MfPurchaseFormValues,
} from "@/schemas/investment";
import { estimateMfPurchaseUnits } from "@/lib/mf-accounting";
import { formatNav } from "@/lib/format";

interface MfPurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultAssetId?: string;
}

function makeKey(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `mfp-${crypto.randomUUID()}`;
  }
  return `mfp-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function MfPurchaseDialog({
  open,
  onOpenChange,
  defaultAssetId,
}: MfPurchaseDialogProps) {
  const { todayIST, assets, recordMfPurchase } = useAppState();
  const mfAssets = useMemo(
    () => assets.filter((a) => a.type === "Mutual Fund"),
    [assets]
  );

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>("");

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MfPurchaseFormValues>({
    resolver: zodResolver(mfPurchaseSchema),
    defaultValues: {
      assetId: defaultAssetId ?? mfAssets[0]?.id ?? "",
      purchaseDate: todayIST,
      allotmentDate: "",
      totalAmountDebited: undefined as unknown as number,
      applicableNav: undefined as unknown as number,
      charges: 0,
      actualUnits: "",
      note: "",
    },
  });

  const watchedAmount = useWatch({ control, name: "totalAmountDebited" });
  const watchedNav = useWatch({ control, name: "applicableNav" });
  const watchedCharges = useWatch({ control, name: "charges" });
  const watchedActualUnits = useWatch({ control, name: "actualUnits" });

  useEffect(() => {
    if (!open) return;
    const assetId = defaultAssetId ?? mfAssets[0]?.id ?? "";
    const selected = mfAssets.find((a) => a.id === assetId);
    reset({
      assetId,
      purchaseDate: todayIST,
      allotmentDate: "",
      totalAmountDebited: undefined as unknown as number,
      applicableNav:
        selected && selected.currentPrice > 0
          ? Number(selected.currentPrice.toFixed(4))
          : (undefined as unknown as number),
      charges: 0,
      actualUnits: "",
      note: "",
    });
  }, [open, defaultAssetId, mfAssets, todayIST, reset]);

  const estimatedUnits = useMemo(() => {
    try {
      if (
        Number.isFinite(watchedAmount) &&
        watchedAmount > 0 &&
        Number.isFinite(watchedNav) &&
        watchedNav > 0
      ) {
        return estimateMfPurchaseUnits(
          watchedAmount,
          watchedNav,
          Number.isFinite(watchedCharges) ? watchedCharges ?? 0 : 0
        );
      }
      return null;
    } catch {
      return null;
    }
  }, [watchedAmount, watchedNav, watchedCharges]);

  const handleOpenChange = (next: boolean) => {
    setSubmitError(null);
    if (next) setIdempotencyKey(makeKey());
    onOpenChange(next);
  };

  const onSubmit = async (values: MfPurchaseFormValues) => {
    setSubmitError(null);
    const trimmedActual = values.actualUnits?.trim();
    const parsedActual = trimmedActual ? Number(trimmedActual) : undefined;
    if (trimmedActual && (!Number.isFinite(parsedActual) || (parsedActual ?? 0) <= 0)) {
      setSubmitError("Actual allotted units must be a positive number.");
      return;
    }

    const res = await recordMfPurchase({
      assetId: values.assetId,
      purchaseDate: values.purchaseDate,
      allotmentDate: values.allotmentDate || undefined,
      totalAmountDebited: values.totalAmountDebited,
      applicableNav: values.applicableNav,
      charges: values.charges ?? 0,
      actualUnits: parsedActual,
      note: values.note?.trim() || undefined,
      idempotencyKey: idempotencyKey || makeKey(),
    });

    if (!res.ok) {
      setSubmitError(res.error ?? "Unable to record mutual fund purchase.");
      return;
    }

    const asset = mfAssets.find((a) => a.id === values.assetId);
    toast.success(
      `Recorded MF purchase for ${asset?.symbol ?? "scheme"} (${
        parsedActual ? "confirmed units" : "estimated units"
      })`
    );
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-[17px] font-semibold text-[#181A18]">
            Mutual Fund Purchase
          </DialogTitle>
          <DialogDescription>
            Each purchase is stored as an immutable transaction with full decimal NAV &amp; unit precision. Actual AMC/CAS units always take precedence over estimates.
          </DialogDescription>
        </DialogHeader>

        {mfAssets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] p-5 text-center text-[13px] text-[#4B524C]">
            Add a Mutual Fund scheme (with exact scheme code) before recording a purchase.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-1 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="mfp-asset" className="text-[12.5px] font-medium">
                Mutual fund scheme
              </Label>
              <Controller
                control={control}
                name="assetId"
                render={({ field }) => {
                  const selected = mfAssets.find((a) => a.id === field.value);
                  return (
                    <Select
                      value={field.value}
                      onValueChange={(v) => v && field.onChange(v)}
                    >
                      <SelectTrigger id="mfp-asset" className="h-9 w-full bg-white">
                        <SelectValue placeholder="Select scheme">
                          {selected
                            ? `${selected.symbol} (${selected.schemeCode ?? ""})`
                            : "Select scheme"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {mfAssets.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            <span className="font-medium">{a.symbol}</span>
                            <span className="text-xs text-[#737A74]">
                              {a.planOption ?? "MF"} · {a.schemeCode}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  );
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mfp-date" className="text-[12.5px] font-medium">
                  Purchase date
                </Label>
                <Input
                  id="mfp-date"
                  type="date"
                  className="h-9 bg-white"
                  {...register("purchaseDate")}
                />
                {errors.purchaseDate && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.purchaseDate.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mfp-allot" className="text-[12.5px] font-medium">
                  Allotment date{" "}
                  <span className="font-normal text-[#737A74]">(optional)</span>
                </Label>
                <Input
                  id="mfp-allot"
                  type="date"
                  className="h-9 bg-white"
                  {...register("allotmentDate")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="mfp-amt" className="text-[12.5px] font-medium">
                  Amount debited (₹)
                </Label>
                <Input
                  id="mfp-amt"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="5000"
                  className="tabular-nums h-9 bg-white"
                  {...register("totalAmountDebited", { valueAsNumber: true })}
                />
                {errors.totalAmountDebited && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.totalAmountDebited.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="mfp-nav" className="text-[12.5px] font-medium">
                  Applicable NAV (₹)
                </Label>
                <Input
                  id="mfp-nav"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="50.0000"
                  className="tabular-nums h-9 bg-white"
                  {...register("applicableNav", { valueAsNumber: true })}
                />
                {errors.applicableNav && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.applicableNav.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="mfp-charges" className="text-[12.5px] font-medium">
                  Charges / Duty (₹)
                </Label>
                <Input
                  id="mfp-charges"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.00"
                  className="tabular-nums h-9 bg-white"
                  {...register("charges", { valueAsNumber: true })}
                />
              </div>
            </div>

            {estimatedUnits && (
              <div className="flex items-center justify-between rounded-lg bg-[#EBF3EE] px-3.5 py-2 text-[12.5px]">
                <span className="font-medium text-[#2D6A4F]">
                  Preliminary unit estimate
                </span>
                <span className="tabular-nums font-semibold text-[#1B4332]">
                  {estimatedUnits.toDecimalPlaces(4).toString()} units
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="mfp-actual" className="text-[12.5px] font-medium">
                Actual units allotted{" "}
                <span className="font-normal text-[#737A74]">
                  (optional — from AMC / CAS)
                </span>
              </Label>
              <Input
                id="mfp-actual"
                type="text"
                inputMode="decimal"
                placeholder={
                  estimatedUnits
                    ? estimatedUnits.toDecimalPlaces(4).toString()
                    : "Leave blank to use estimate"
                }
                className="tabular-nums h-9 bg-white"
                {...register("actualUnits")}
              />
              <p className="flex items-start gap-1.5 text-[11.5px] text-[#737A74]">
                <Info className="mt-0.5 size-3.5 shrink-0 text-[#2D6A4F]" />
                <span>
                  {watchedActualUnits?.trim()
                    ? "Actual allotted units will be stored as confirmed and override the estimate."
                    : "You can edit the NAV, allotment date, and actual units later once CAS arrives."}
                  {Number.isFinite(watchedNav) && watchedNav > 0
                    ? ` (Entered NAV: ${formatNav(watchedNav)})`
                    : ""}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mfp-note" className="text-[12.5px] font-medium">
                Note <span className="font-normal text-[#737A74]">(optional)</span>
              </Label>
              <Textarea
                id="mfp-note"
                rows={2}
                placeholder="e.g., Monthly SIP / lump sum order ref"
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
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#1B4332] text-white hover:bg-[#143326]"
              >
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Record MF Purchase
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
