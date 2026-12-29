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
import { incomeSchema, type IncomeFormValues } from "@/schemas/income";

interface IncomeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SOURCE_SUGGESTIONS = [
  "Monthly Salary",
  "Consulting / Freelance",
  "Rental Income",
  "Equity Dividends",
  "Interest Income",
];

export function IncomeFormDialog({ open, onOpenChange }: IncomeFormDialogProps) {
  const { todayIST, addIncome } = useAppState();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<IncomeFormValues>({
    resolver: zodResolver(incomeSchema),
    defaultValues: {
      date: todayIST,
      amount: undefined as unknown as number,
      source: "",
      note: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        date: todayIST,
        amount: undefined as unknown as number,
        source: "",
        note: "",
      });
    }
  }, [open, todayIST, reset]);

  const handleOpenChange = (next: boolean) => {
    setSubmitError(null);
    onOpenChange(next);
  };

  const onSubmit = async (values: IncomeFormValues) => {
    setSubmitError(null);
    const result = await addIncome({
      date: values.date,
      amount: values.amount,
      source: values.source.trim(),
      note: values.note?.trim() || undefined,
    });

    if (!result.ok) {
      setSubmitError(result.error ?? "Unable to save income.");
      return;
    }

    toast.success(
      `Recorded income: ${values.source} (₹${values.amount.toLocaleString("en-IN")})`
    );
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="text-[17px] font-semibold text-[#181A18]">
            Add Income
          </DialogTitle>
          <DialogDescription>
            Record income inflows for your private wealth tracker. Independent from household expenses.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-1 space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="inc-date" className="text-[12.5px] font-medium">
                Date
              </Label>
              <Input
                id="inc-date"
                type="date"
                className="h-9 bg-white"
                {...register("date")}
              />
              {errors.date && (
                <p className="text-[12px] text-[#B53D3D]">{errors.date.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inc-amount" className="text-[12.5px] font-medium">
                Amount (₹)
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[13px] font-medium text-[#737A74]">
                  ₹
                </span>
                <Input
                  id="inc-amount"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  className="tabular-nums h-9 bg-white pl-6"
                  {...register("amount", { valueAsNumber: true })}
                />
              </div>
              {errors.amount && (
                <p className="text-[12px] text-[#B53D3D]">
                  {errors.amount.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inc-source" className="text-[12.5px] font-medium">
              Source
            </Label>
            <Input
              id="inc-source"
              placeholder="e.g., Monthly Salary, Rental Income"
              className="h-9 bg-white"
              {...register("source")}
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {SOURCE_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setValue("source", s, { shouldValidate: true })}
                  className="rounded-full border border-[#E7E5DF] bg-[#FAF9F6] px-2.5 py-0.5 text-[11.5px] text-[#4B524C] transition-colors hover:border-[#C7DBD0] hover:bg-[#EBF3EE] hover:text-[#1B4332]"
                >
                  {s}
                </button>
              ))}
            </div>
            {errors.source && (
              <p className="text-[12px] text-[#B53D3D]">{errors.source.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inc-note" className="text-[12.5px] font-medium">
              Note <span className="font-normal text-[#737A74]">(optional)</span>
            </Label>
            <Textarea
              id="inc-note"
              rows={2}
              placeholder="Optional reference..."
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
              Save Income
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
