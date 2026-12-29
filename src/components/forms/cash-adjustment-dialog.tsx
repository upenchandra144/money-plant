"use client";

import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
  cashAdjustmentSchema,
  type CashAdjustmentFormValues,
} from "@/schemas/income";
import type { CashAdjustmentKind } from "@/types/finance";

interface CashAdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const KINDS: CashAdjustmentKind[] = [
  "Opening Balance",
  "Deposit",
  "Withdrawal",
  "Adjustment",
];

export function CashAdjustmentDialog({
  open,
  onOpenChange,
}: CashAdjustmentDialogProps) {
  const { todayIST, addCashAdjustment } = useAppState();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CashAdjustmentFormValues>({
    resolver: zodResolver(cashAdjustmentSchema),
    defaultValues: {
      date: todayIST,
      kind: "Opening Balance",
      amount: undefined as unknown as number,
      note: "",
    },
  });

  // eslint-disable-next-line react-hooks/incompatible-library
  const selectedKind = watch("kind");

  useEffect(() => {
    if (open) {
      reset({
        date: todayIST,
        kind: "Opening Balance",
        amount: undefined as unknown as number,
        note: "",
      });
    }
  }, [open, todayIST, reset]);

  const handleOpenChange = (next: boolean) => {
    setSubmitError(null);
    onOpenChange(next);
  };

  const onSubmit = async (values: CashAdjustmentFormValues) => {
    setSubmitError(null);
    const result = await addCashAdjustment({
      date: values.date,
      kind: values.kind,
      amount: values.amount,
      note: values.note?.trim() || undefined,
    });

    if (!result.ok) {
      setSubmitError(result.error ?? "Unable to save cash adjustment.");
      return;
    }

    toast.success(`Recorded ${values.kind}`);
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="text-[17px] font-semibold text-[#181A18]">
            Add Cash Adjustment
          </DialogTitle>
          <DialogDescription>
            Record opening balances, cash deposits, withdrawals, or corrections. Uninvested cash is derived strictly from these records, income, and trades.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-1 space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="adj-date" className="text-[12.5px] font-medium">
                Date
              </Label>
              <Input
                id="adj-date"
                type="date"
                className="h-9 bg-white"
                {...register("date")}
              />
              {errors.date && (
                <p className="text-[12px] text-[#B53D3D]">{errors.date.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-kind" className="text-[12.5px] font-medium">
                Adjustment type
              </Label>
              <Controller
                control={control}
                name="kind"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) =>
                      v && field.onChange(v as CashAdjustmentKind)
                    }
                  >
                    <SelectTrigger id="adj-kind" className="h-9 w-full bg-white">
                      <SelectValue>{field.value}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {KINDS.map((k) => (
                        <SelectItem key={k} value={k}>
                          {k}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-amount" className="text-[12.5px] font-medium">
              Amount (₹)
            </Label>
            <Input
              id="adj-amount"
              type="number"
              step="any"
              placeholder={selectedKind === "Adjustment" ? "e.g., 500 or -500" : "0"}
              className="tabular-nums h-9 bg-white"
              {...register("amount", { valueAsNumber: true })}
            />
            <p className="text-[11.5px] text-[#737A74]">
              {selectedKind === "Withdrawal"
                ? "Withdrawals automatically deduct from uninvested cash."
                : selectedKind === "Adjustment"
                ? "Use a positive number to add or negative number to deduct."
                : "Adds to your derived uninvested cash balance."}
            </p>
            {errors.amount && (
              <p className="text-[12px] text-[#B53D3D]">{errors.amount.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-note" className="text-[12.5px] font-medium">
              Note <span className="font-normal text-[#737A74]">(optional)</span>
            </Label>
            <Textarea
              id="adj-note"
              rows={2}
              placeholder="e.g., Initial investment corpus"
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
              Save adjustment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
