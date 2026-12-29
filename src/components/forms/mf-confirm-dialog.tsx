"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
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
import { useAppState } from "@/context/app-state-context";
import {
  mfConfirmSchema,
  type MfConfirmFormValues,
} from "@/schemas/investment";
import type { InvestmentTransaction } from "@/types/finance";

interface MfConfirmDialogProps {
  transaction: InvestmentTransaction | null;
  schemeLabel: string;
  onOpenChange: (open: boolean) => void;
}

export function MfConfirmDialog({
  transaction,
  schemeLabel,
  onOpenChange,
}: MfConfirmDialogProps) {
  const { confirmMfTransaction } = useAppState();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isRedemption = transaction?.type === "Sell";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MfConfirmFormValues>({
    resolver: zodResolver(mfConfirmSchema),
    defaultValues: {
      allotmentDate: "",
      applicableNav: "",
      actualUnits: "",
      charges: "0",
      actualProceeds: "",
      note: "",
    },
  });

  useEffect(() => {
    if (!transaction) return;
    reset({
      allotmentDate: transaction.allotmentDate ?? transaction.date,
      applicableNav: transaction.executedPriceRaw,
      actualUnits: transaction.quantityRaw,
      charges: transaction.chargesRaw ?? "0",
      actualProceeds: transaction.netAmountRaw ?? "",
      note: transaction.note ?? "",
    });
  }, [transaction, reset]);

  const onSubmit = async (values: MfConfirmFormValues) => {
    if (!transaction) return;
    setSubmitError(null);

    const res = await confirmMfTransaction({
      txId: transaction.id,
      allotmentDate: values.allotmentDate || undefined,
      applicableNav: Number(values.applicableNav),
      actualUnits: Number(values.actualUnits),
      charges: values.charges ? Number(values.charges) : 0,
      actualProceeds:
        isRedemption && values.actualProceeds?.trim()
          ? Number(values.actualProceeds)
          : undefined,
      note: values.note?.trim() ?? "",
    });

    if (!res.ok) {
      setSubmitError(res.error ?? "Unable to update confirmation details.");
      return;
    }

    toast.success(`Updated confirmed details for ${schemeLabel}`);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={Boolean(transaction)}
      onOpenChange={(o) => {
        if (!o) setSubmitError(null);
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Confirm / Correct — {schemeLabel}</DialogTitle>
          <DialogDescription>
            Update allotment date, applicable NAV, actual units, and charges from your AMC confirmation or CAS statement. Subsequent realised P&amp;L is recomputed atomically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-1 space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mfc-date" className="text-[12.5px] font-medium">
                {isRedemption ? "Redemption date" : "Allotment date"}
              </Label>
              <Input
                id="mfc-date"
                type="date"
                className="h-9 bg-white"
                {...register("allotmentDate")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mfc-nav" className="text-[12.5px] font-medium">
                Confirmed NAV (₹)
              </Label>
              <Input
                id="mfc-nav"
                type="text"
                inputMode="decimal"
                className="tabular-nums h-9 bg-white"
                {...register("applicableNav")}
              />
              {errors.applicableNav && (
                <p className="text-[12px] text-[#B53D3D]">
                  {errors.applicableNav.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mfc-units" className="text-[12.5px] font-medium">
                Actual units {isRedemption ? "redeemed" : "allotted"}
              </Label>
              <Input
                id="mfc-units"
                type="text"
                inputMode="decimal"
                className="tabular-nums h-9 bg-white"
                {...register("actualUnits")}
              />
              {errors.actualUnits && (
                <p className="text-[12px] text-[#B53D3D]">
                  {errors.actualUnits.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mfc-charges" className="text-[12.5px] font-medium">
                {isRedemption ? "Exit load / fees (₹)" : "Charges / Duty (₹)"}
              </Label>
              <Input
                id="mfc-charges"
                type="text"
                inputMode="decimal"
                className="tabular-nums h-9 bg-white"
                {...register("charges")}
              />
            </div>
          </div>

          {isRedemption && (
            <div className="space-y-1.5">
              <Label htmlFor="mfc-proceeds" className="text-[12.5px] font-medium">
                Actual net proceeds (₹)
              </Label>
              <Input
                id="mfc-proceeds"
                type="text"
                inputMode="decimal"
                className="tabular-nums h-9 bg-white"
                {...register("actualProceeds")}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="mfc-note" className="text-[12.5px] font-medium">
              Note <span className="font-normal text-[#737A74]">(optional)</span>
            </Label>
            <Textarea
              id="mfc-note"
              rows={2}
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
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#1B4332] text-white hover:bg-[#143326]"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              Save confirmation
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
