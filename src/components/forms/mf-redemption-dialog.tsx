"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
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
  mfRedemptionSchema,
  type MfRedemptionFormValues,
} from "@/schemas/investment";
import { estimateMfRedemptionProceeds } from "@/lib/mf-accounting";
import { formatINR } from "@/lib/format";

interface MfRedemptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultAssetId?: string;
}

function makeKey(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `mfr-${crypto.randomUUID()}`;
  }
  return `mfr-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function MfRedemptionDialog({
  open,
  onOpenChange,
  defaultAssetId,
}: MfRedemptionDialogProps) {
  const { todayIST, assets, portfolio, recordMfRedemption } = useAppState();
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
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<MfRedemptionFormValues>({
    resolver: zodResolver(mfRedemptionSchema),
    defaultValues: {
      assetId: defaultAssetId ?? mfAssets[0]?.id ?? "",
      redemptionDate: todayIST,
      unitsRedeemed: "",
      applicableNav: undefined as unknown as number,
      exitLoadCharges: 0,
      actualProceeds: "",
      note: "",
    },
  });

  const watchedAssetId = useWatch({ control, name: "assetId" });
  const watchedUnits = useWatch({ control, name: "unitsRedeemed" });
  const watchedNav = useWatch({ control, name: "applicableNav" });
  const watchedExitLoad = useWatch({ control, name: "exitLoadCharges" });

  useEffect(() => {
    if (!open) return;
    const assetId = defaultAssetId ?? mfAssets[0]?.id ?? "";
    const selected = mfAssets.find((a) => a.id === assetId);
    reset({
      assetId,
      redemptionDate: todayIST,
      unitsRedeemed: "",
      applicableNav:
        selected && selected.currentPrice > 0
          ? Number(selected.currentPrice.toFixed(4))
          : (undefined as unknown as number),
      exitLoadCharges: 0,
      actualProceeds: "",
      note: "",
    });
  }, [open, defaultAssetId, mfAssets, todayIST, reset]);

  const currentHolding = useMemo(
    () => portfolio.holdings.find((h) => h.asset.id === watchedAssetId),
    [portfolio.holdings, watchedAssetId]
  );

  const estimatedProceeds = useMemo(() => {
    try {
      const unitsNum = Number(watchedUnits);
      if (
        watchedUnits &&
        Number.isFinite(unitsNum) &&
        unitsNum > 0 &&
        Number.isFinite(watchedNav) &&
        watchedNav > 0
      ) {
        return estimateMfRedemptionProceeds(
          watchedUnits,
          watchedNav,
          Number.isFinite(watchedExitLoad) ? watchedExitLoad ?? 0 : 0
        );
      }
      return null;
    } catch {
      return null;
    }
  }, [watchedUnits, watchedNav, watchedExitLoad]);

  const handleOpenChange = (next: boolean) => {
    setSubmitError(null);
    if (next) setIdempotencyKey(makeKey());
    onOpenChange(next);
  };

  const onSubmit = async (values: MfRedemptionFormValues) => {
    setSubmitError(null);
    const trimmedProceeds = values.actualProceeds?.trim();
    const parsedProceeds = trimmedProceeds ? Number(trimmedProceeds) : undefined;
    if (
      trimmedProceeds &&
      (!Number.isFinite(parsedProceeds) || (parsedProceeds ?? -1) < 0)
    ) {
      setSubmitError("Actual redemption proceeds must be zero or positive.");
      return;
    }

    const res = await recordMfRedemption({
      assetId: values.assetId,
      redemptionDate: values.redemptionDate,
      unitsRedeemed: Number(values.unitsRedeemed),
      applicableNav: values.applicableNav,
      exitLoadCharges: values.exitLoadCharges ?? 0,
      actualProceeds: parsedProceeds,
      note: values.note?.trim() || undefined,
      idempotencyKey: idempotencyKey || makeKey(),
    });

    if (!res.ok) {
      setSubmitError(res.error ?? "Unable to record redemption.");
      return;
    }

    const asset = mfAssets.find((a) => a.id === values.assetId);
    toast.success(`Recorded redemption for ${asset?.symbol ?? "scheme"}`);
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-[17px] font-semibold text-[#181A18]">
            Mutual Fund Redemption
          </DialogTitle>
          <DialogDescription>
            Realised gain/loss is calculated from the moving weighted-average cost basis immediately before redemption (for tracking only, not a tax statement).
          </DialogDescription>
        </DialogHeader>

        {mfAssets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] p-5 text-center text-[13px] text-[#4B524C]">
            No mutual fund schemes available to redeem.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-1 space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mfr-asset" className="text-[12.5px] font-medium">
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
                        <SelectTrigger
                          id="mfr-asset"
                          className="h-9 w-full bg-white"
                        >
                          <SelectValue placeholder="Select scheme">
                            {selected ? selected.symbol : "Select scheme"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {mfAssets.map((a) => (
                            <SelectItem key={a.id} value={a.id}>
                              <span className="font-medium">{a.symbol}</span>
                              <span className="text-xs text-[#737A74]">
                                {a.schemeCode}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    );
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mfr-date" className="text-[12.5px] font-medium">
                  Redemption date
                </Label>
                <Input
                  id="mfr-date"
                  type="date"
                  className="h-9 bg-white"
                  {...register("redemptionDate")}
                />
              </div>
            </div>

            {currentHolding && (
              <div className="flex items-center justify-between rounded-md border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-[12px]">
                <span className="text-[#4B524C]">
                  Held:{" "}
                  <strong className="tabular-nums text-[#181A18]">
                    {currentHolding.quantityRaw} units
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setValue("unitsRedeemed", currentHolding.quantityRaw, {
                      shouldValidate: true,
                    })
                  }
                  className="font-medium text-[#1B4332] hover:underline"
                >
                  Redeem all
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="mfr-units" className="text-[12.5px] font-medium">
                  Units to redeem
                </Label>
                <Input
                  id="mfr-units"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.0000"
                  className="tabular-nums h-9 bg-white"
                  {...register("unitsRedeemed")}
                />
                {errors.unitsRedeemed && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.unitsRedeemed.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mfr-nav" className="text-[12.5px] font-medium">
                  Redemption NAV (₹)
                </Label>
                <Input
                  id="mfr-nav"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.0000"
                  className="tabular-nums h-9 bg-white"
                  {...register("applicableNav", { valueAsNumber: true })}
                />
                {errors.applicableNav && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.applicableNav.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mfr-load" className="text-[12.5px] font-medium">
                  Exit load / fees (₹)
                </Label>
                <Input
                  id="mfr-load"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.00"
                  className="tabular-nums h-9 bg-white"
                  {...register("exitLoadCharges", { valueAsNumber: true })}
                />
              </div>
            </div>

            {estimatedProceeds && (
              <div className="flex items-center justify-between rounded-lg bg-[#FBEDED] px-3.5 py-2 text-[12.5px]">
                <span className="font-medium text-[#7B2828]">
                  Estimated net proceeds
                </span>
                <span className="tabular-nums font-semibold text-[#B53D3D]">
                  {formatINR(estimatedProceeds.toNumber(), { decimals: true })}
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="mfr-actual" className="text-[12.5px] font-medium">
                Actual net proceeds (₹){" "}
                <span className="font-normal text-[#737A74]">
                  (optional — editable after confirmation)
                </span>
              </Label>
              <Input
                id="mfr-actual"
                type="text"
                inputMode="decimal"
                placeholder={
                  estimatedProceeds
                    ? estimatedProceeds.toDecimalPlaces(2).toString()
                    : "Leave blank to use estimate"
                }
                className="tabular-nums h-9 bg-white"
                {...register("actualProceeds")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mfr-note" className="text-[12.5px] font-medium">
                Note <span className="font-normal text-[#737A74]">(optional)</span>
              </Label>
              <Textarea
                id="mfr-note"
                rows={2}
                placeholder="Optional redemption ref..."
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
                className="bg-[#B53D3D] text-white hover:bg-[#9B3333]"
              >
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Record Redemption
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
