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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppState } from "@/context/app-state-context";
import {
  addAssetSchema,
  PLAN_OPTIONS,
  type AddAssetFormValues,
} from "@/schemas/investment";
import type { AssetType, MutualFundPlanOption } from "@/types/finance";

interface AssetFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ASSET_TYPES: AssetType[] = [
  "NSE Stock",
  "BSE Stock",
  "ETF",
  "Mutual Fund",
];

export function AssetFormDialog({ open, onOpenChange }: AssetFormDialogProps) {
  const { addAsset } = useAppState();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<AddAssetFormValues>({
    resolver: zodResolver(addAssetSchema),
    defaultValues: {
      symbol: "",
      name: "",
      type: "NSE Stock",
      planOption: "Direct Growth",
      exchange: "NSE",
      marketSymbol: "",
      schemeCode: "",
      isin: "",
      currentPrice: 0,
    },
  });

  const watchedType = useWatch({ control, name: "type" });
  const isMF = watchedType === "Mutual Fund";

  useEffect(() => {
    if (open) {
      reset({
        symbol: "",
        name: "",
        type: "NSE Stock",
        planOption: "Direct Growth",
        exchange: "NSE",
        schemeCode: "",
        isin: "",
        currentPrice: 0,
      });
    }
  }, [open, reset]);

  const handleOpenChange = (next: boolean) => {
    setSubmitError(null);
    onOpenChange(next);
  };

  const onSubmit = async (values: AddAssetFormValues) => {
    setSubmitError(null);
    const result = await addAsset({
      symbol: values.symbol.trim().toUpperCase(),
      name: values.name.trim(),
      type: values.type,
      planOption: values.type === "Mutual Fund" ? values.planOption : undefined,
      exchange: values.exchange?.trim() || undefined,
      marketSymbol:
        values.type !== "Mutual Fund"
          ? values.marketSymbol?.trim().toUpperCase() || undefined
          : undefined,
      schemeCode: values.schemeCode?.trim() || undefined,
      isin: values.isin?.trim().toUpperCase() || undefined,
      currentPrice: values.currentPrice,
    });

    if (!result.ok || !result.data) {
      setSubmitError(result.error ?? "Unable to add asset.");
      return;
    }

    toast.success(`Added ${result.data.symbol} to your portfolio`);
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-[17px] font-semibold text-[#181A18]">
            Add Asset
          </DialogTitle>
          <DialogDescription>
            Register an NSE stock, BSE stock, ETF, or Indian mutual fund scheme. Mutual funds are uniquely identified by exact scheme code so plans/options never merge.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-1 space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="asset-type" className="text-[12.5px] font-medium">
                Asset type
              </Label>
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      if (!v) return;
                      const next = v as AssetType;
                      field.onChange(next);
                      const curEx = getValues("exchange")?.trim() ?? "";
                      if (next === "Mutual Fund" && (curEx === "NSE" || curEx === "BSE")) {
                        setValue("exchange", "");
                      } else if (next === "BSE Stock" && (curEx === "" || curEx === "NSE")) {
                        setValue("exchange", "BSE");
                      } else if ((next === "NSE Stock" || next === "ETF") && (curEx === "" || curEx === "BSE")) {
                        setValue("exchange", "NSE");
                      }
                    }}
                  >
                    <SelectTrigger id="asset-type" className="h-9 w-full bg-white">
                      <SelectValue>{field.value}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {ASSET_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-symbol" className="text-[12.5px] font-medium">
                {isMF ? "Short code / Label" : "Ticker / Symbol"}
              </Label>
              <Input
                id="asset-symbol"
                placeholder={isMF ? "e.g., PPFAS-DG" : "e.g., HDFCBANK"}
                className="h-9 bg-white uppercase"
                {...register("symbol")}
              />
              {errors.symbol && (
                <p className="text-[12px] text-[#B53D3D]">
                  {errors.symbol.message}
                </p>
              )}
            </div>
          </div>

          {isMF && (
            <div className="grid grid-cols-1 gap-3.5 rounded-lg border border-[#D4E2D9] bg-[#F4F8F5] p-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="asset-scheme"
                  className="text-[12.5px] font-medium text-[#1B4332]"
                >
                  Exact Scheme Code *
                </Label>
                <Input
                  id="asset-scheme"
                  placeholder="e.g., 122639"
                  className="h-9 bg-white"
                  {...register("schemeCode")}
                />
                {errors.schemeCode && (
                  <p className="text-[12px] text-[#B53D3D]">
                    {errors.schemeCode.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="asset-plan"
                  className="text-[12.5px] font-medium text-[#1B4332]"
                >
                  Plan / Option
                </Label>
                <Controller
                  control={control}
                  name="planOption"
                  render={({ field }) => (
                    <Select
                      value={field.value ?? "Direct Growth"}
                      onValueChange={(v) =>
                        v && field.onChange(v as MutualFundPlanOption)
                      }
                    >
                      <SelectTrigger
                        id="asset-plan"
                        className="h-9 w-full bg-white"
                      >
                        <SelectValue>{field.value ?? "Direct Growth"}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {PLAN_OPTIONS.map((opt) => (
                          <SelectItem key={opt} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="asset-name" className="text-[12.5px] font-medium">
              {isMF ? "Mutual fund scheme name" : "Asset name"}
            </Label>
            <Input
              id="asset-name"
              placeholder={
                isMF
                  ? "e.g., Parag Parikh Flexi Cap Fund"
                  : "e.g., HDFC Bank Ltd."
              }
              className="h-9 bg-white"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-[12px] text-[#B53D3D]">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="asset-exch" className="text-[12.5px] font-medium">
                {isMF ? "AMC" : "Exchange"}{" "}
                <span className="font-normal text-[#737A74]">(optional)</span>
              </Label>
              <Input
                id="asset-exch"
                placeholder={isMF ? "e.g., PPFAS MF" : "e.g., NSE / BSE"}
                className="h-9 bg-white"
                {...register("exchange")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-price" className="text-[12.5px] font-medium">
                {isMF ? "Current approved NAV (₹)" : "Initial manual price (₹)"}
              </Label>
              <Input
                id="asset-price"
                type="number"
                step="any"
                min="0"
                placeholder="0.0000"
                className="tabular-nums h-9 bg-white"
                {...register("currentPrice", { valueAsNumber: true })}
              />
              {errors.currentPrice && (
                <p className="text-[12px] text-[#B53D3D]">
                  {errors.currentPrice.message}
                </p>
              )}
            </div>
          </div>

          {!isMF && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="asset-mkt-sym" className="text-[12.5px] font-medium">
                  Market-data symbol{" "}
                  <span className="font-normal text-[#737A74]">(optional)</span>
                </Label>
                <Input
                  id="asset-mkt-sym"
                  placeholder={
                    watchedType === "BSE Stock"
                      ? "e.g., 500325.BO"
                      : "e.g., RELIANCE.NS"
                  }
                  className="h-9 bg-white uppercase"
                  {...register("marketSymbol")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="asset-isin" className="text-[12.5px] font-medium">
                  ISIN <span className="font-normal text-[#737A74]">(optional)</span>
                </Label>
                <Input
                  id="asset-isin"
                  placeholder="e.g., INE040A01034"
                  className="h-9 bg-white uppercase"
                  {...register("isin")}
                />
              </div>
            </div>
          )}

          {isMF && (
            <div className="space-y-1.5">
              <Label htmlFor="asset-isin-mf" className="text-[12.5px] font-medium">
                ISIN <span className="font-normal text-[#737A74]">(optional)</span>
              </Label>
              <Input
                id="asset-isin-mf"
                placeholder="e.g., INF879O01027"
                className="h-9 bg-white uppercase"
                {...register("isin")}
              />
            </div>
          )}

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
              Add Asset
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
