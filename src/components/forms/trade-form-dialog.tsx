"use client";

import { useEffect, useState } from "react";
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
import { tradeSchema, type TradeFormValues } from "@/schemas/investment";
import { getHeldQuantity } from "@/lib/calculations";
import { formatINR, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TradeType } from "@/types/finance";

interface TradeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: TradeType;
  defaultAssetId?: string;
}

function makeKey(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `tx-${crypto.randomUUID()}`;
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function TradeFormDialog({
  open,
  onOpenChange,
  defaultType = "Buy",
  defaultAssetId,
}: TradeFormDialogProps) {
  const { todayIST, assets, transactions, recordTrade } = useAppState();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>("");

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TradeFormValues>({
    resolver: zodResolver(tradeSchema),
    defaultValues: {
      date: todayIST,
      assetId: defaultAssetId ?? assets[0]?.id ?? "",
      type: defaultType,
      quantity: undefined as unknown as number,
      executedPrice: undefined as unknown as number,
      note: "",
    },
  });

  const watchedType = useWatch({ control, name: "type" });
  const watchedAssetId = useWatch({ control, name: "assetId" });
  const watchedQty = useWatch({ control, name: "quantity" });
  const watchedPrice = useWatch({ control, name: "executedPrice" });

  useEffect(() => {
    if (!open) return;
    const assetId = defaultAssetId ?? assets[0]?.id ?? "";
    const selectedAsset = assets.find((a) => a.id === assetId);
    reset({
      date: todayIST,
      assetId,
      type: defaultType,
      quantity: undefined as unknown as number,
      executedPrice:
        selectedAsset && selectedAsset.currentPrice > 0
          ? selectedAsset.currentPrice
          : (undefined as unknown as number),
      note: "",
    });
  }, [open, defaultType, defaultAssetId, assets, todayIST, reset]);

  const handleDialogOpenChange = (nextOpen: boolean) => {
    setSubmitError(null);
    if (nextOpen) {
      setIdempotencyKey(makeKey());
    }
    onOpenChange(nextOpen);
  };

  const heldQty = watchedAssetId
    ? getHeldQuantity(transactions, watchedAssetId)
    : 0;
  const totalValue =
    Number.isFinite(watchedQty) &&
    Number.isFinite(watchedPrice) &&
    watchedQty > 0 &&
    watchedPrice > 0
      ? watchedQty * watchedPrice
      : 0;

  const onSubmit = async (values: TradeFormValues) => {
    setSubmitError(null);
    const result = await recordTrade({
      date: values.date,
      assetId: values.assetId,
      type: values.type,
      quantity: values.quantity,
      executedPrice: values.executedPrice,
      note: values.note?.trim() || undefined,
      idempotencyKey: idempotencyKey || makeKey(),
    });

    if (!result.ok) {
      setSubmitError(result.error ?? "Unable to record transaction.");
      return;
    }

    const asset = assets.find((a) => a.id === values.assetId);
    toast.success(
      `${values.type} recorded: ${formatQuantity(values.quantity)} ${
        asset?.symbol ?? "units"
      }`
    );
    handleDialogOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="text-[17px] font-semibold text-[#181A18]">
            Record {watchedType} Transaction
          </DialogTitle>
          <DialogDescription>
            Recorded atomically using moving weighted-average cost. Duplicate submissions are prevented automatically.
          </DialogDescription>
        </DialogHeader>

        {assets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] p-5 text-center text-[13px] text-[#4B524C]">
            Add an asset first before recording Buy or Sell transactions.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-1 space-y-4">
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#E7E5DF] bg-[#F3F2EE] p-1">
                  {(["Buy", "Sell"] as TradeType[]).map((t) => {
                    const active = field.value === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          field.onChange(t);
                          setSubmitError(null);
                        }}
                        className={cn(
                          "h-8 rounded-md text-[13px] font-medium transition-colors",
                          active && t === "Buy" && "bg-[#1B4332] text-white shadow-xs",
                          active && t === "Sell" && "bg-[#B53D3D] text-white shadow-xs",
                          !active && "text-[#4B524C] hover:text-[#181A18]"
                        )}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              )}
            />

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="trade-date" className="text-[12.5px] font-medium">
                  Date
                </Label>
                <Input
                  id="trade-date"
                  type="date"
                  className="h-9 bg-white"
                  {...register("date")}
                />
                {errors.date && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.date.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="trade-asset" className="text-[12.5px] font-medium">
                  Asset
                </Label>
                <Controller
                  control={control}
                  name="assetId"
                  render={({ field }) => {
                    const selected = assets.find((a) => a.id === field.value);
                    return (
                      <Select
                        value={field.value}
                        onValueChange={(v) => {
                          if (!v) return;
                          field.onChange(v);
                          setSubmitError(null);
                          const asset = assets.find((a) => a.id === v);
                          if (asset && asset.currentPrice > 0) {
                            setValue("executedPrice", asset.currentPrice);
                          }
                        }}
                      >
                        <SelectTrigger
                          id="trade-asset"
                          className="h-9 w-full bg-white"
                        >
                          <SelectValue placeholder="Select asset">
                            {selected ? selected.symbol : "Select asset"}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {assets.map((a) => (
                            <SelectItem key={a.id} value={a.id}>
                              <span className="font-medium">{a.symbol}</span>
                              <span className="text-xs text-[#737A74]">
                                {a.type}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    );
                  }}
                />
              </div>
            </div>

            {watchedAssetId && (
              <div className="flex items-center justify-between rounded-md border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-1.5 text-[12px] text-[#4B524C]">
                <span>Currently held</span>
                <span className="tabular-nums font-medium text-[#181A18]">
                  {formatQuantity(heldQty)} units
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="trade-qty" className="text-[12.5px] font-medium">
                  Quantity / Units
                </Label>
                <Input
                  id="trade-qty"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  className="tabular-nums h-9 bg-white"
                  {...register("quantity", { valueAsNumber: true })}
                />
                {errors.quantity && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.quantity.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="trade-price" className="text-[12.5px] font-medium">
                  Executed price (₹)
                </Label>
                <Input
                  id="trade-price"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.00"
                  className="tabular-nums h-9 bg-white"
                  {...register("executedPrice", { valueAsNumber: true })}
                />
                {errors.executedPrice && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.executedPrice.message}
                  </p>
                )}
              </div>
            </div>

            {totalValue > 0 && (
              <div className="flex items-center justify-between rounded-lg bg-[#EBF3EE] px-3.5 py-2 text-[13px]">
                <span className="font-medium text-[#2D6A4F]">
                  Estimated {watchedType === "Buy" ? "purchase" : "sale"} value
                </span>
                <span className="tabular-nums font-semibold text-[#1B4332]">
                  {formatINR(totalValue, { decimals: true })}
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="trade-note" className="text-[12.5px] font-medium">
                Note <span className="font-normal text-[#737A74]">(optional)</span>
              </Label>
              <Textarea
                id="trade-note"
                rows={2}
                placeholder="Optional order reference..."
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
                onClick={() => handleDialogOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className={cn(
                  "text-white",
                  watchedType === "Buy"
                    ? "bg-[#1B4332] hover:bg-[#143326]"
                    : "bg-[#B53D3D] hover:bg-[#9B3333]"
                )}
              >
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Record {watchedType}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
