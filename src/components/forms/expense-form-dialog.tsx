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
import { ItemAutocomplete } from "@/components/forms/item-autocomplete";
import { CategoryIcon } from "@/components/expenses/category-icon";
import { useAppState } from "@/context/app-state-context";
import { expenseSchema, type ExpenseFormValues } from "@/schemas/expense";
import { cn } from "@/lib/utils";
import type { Expense, ExpenseType } from "@/types/finance";

interface ExpenseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingExpense?: Expense | null;
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  editingExpense,
}: ExpenseFormDialogProps) {
  const {
    todayIST,
    members,
    userId,
    itemSuggestions,
    categorySuggestions,
    privacyMode,
    addExpense,
    updateExpense,
  } = useAppState();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isEditing = Boolean(editingExpense);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      date: todayIST,
      itemName: "",
      category: "",
      amount: undefined as unknown as number,
      paidById: userId,
      type: "Family / Shared",
      note: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      reset({
        date: editingExpense.date,
        itemName: editingExpense.itemName,
        category: editingExpense.category ?? "",
        amount: editingExpense.amount,
        paidById: editingExpense.paidById,
        type: editingExpense.type,
        note: editingExpense.note ?? "",
      });
    } else {
      reset({
        date: todayIST,
        itemName: "",
        category: "",
        amount: undefined as unknown as number,
        paidById: userId,
        type: "Family / Shared",
        note: "",
      });
    }
  }, [open, editingExpense, userId, todayIST, reset]);

  const handleOpenChange = (next: boolean) => {
    setSubmitError(null);
    onOpenChange(next);
  };

  const onSubmit = async (values: ExpenseFormValues) => {
    setSubmitError(null);
    const payload = {
      date: values.date,
      itemName: values.itemName.trim(),
      category: values.category?.trim() || undefined,
      amount: values.amount,
      paidById: values.paidById,
      type: values.type,
      note: values.note?.trim() || undefined,
    };

    const result = editingExpense
      ? await updateExpense(editingExpense.id, payload)
      : await addExpense(payload);

    if (!result.ok) {
      setSubmitError(result.error ?? "Unable to save expense.");
      return;
    }

    toast.success(
      editingExpense
        ? `Updated ${payload.itemName}`
        : privacyMode
          ? `Added ${payload.itemName}`
          : `Added ${payload.itemName} (₹${payload.amount.toLocaleString("en-IN")})`
    );
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="text-[17px] font-semibold text-[#181A18]">
            {isEditing ? "Edit Expense" : "Add Expense"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update this household expense entry."
              : "Record an everyday expense in INR. All family members can view shared and personal entries."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-1 space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="exp-date" className="text-[12.5px] font-medium">
                Date
              </Label>
              <Input
                id="exp-date"
                type="date"
                className="h-9 bg-white"
                {...register("date")}
              />
              {errors.date && (
                <p className="text-[12px] text-[#B53D3D]">{errors.date.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-amount" className="text-[12.5px] font-medium">
                Amount (₹)
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[13px] font-medium text-[#737A74]">
                  ₹
                </span>
                <Input
                  id="exp-amount"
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
            <Label htmlFor="exp-item" className="text-[12.5px] font-medium">
              Item name
            </Label>
            <Controller
              control={control}
              name="itemName"
              render={({ field }) => (
                <ItemAutocomplete
                  id="exp-item"
                  value={field.value}
                  onChange={field.onChange}
                  suggestions={itemSuggestions}
                  autoFocus={!isEditing}
                />
              )}
            />
            {errors.itemName && (
              <p className="text-[12px] text-[#B53D3D]">
                {errors.itemName.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exp-category" className="text-[12.5px] font-medium">
              Category{" "}
              <span className="font-normal text-[#737A74]">(optional)</span>
            </Label>
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <ItemAutocomplete
                  id="exp-category"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  suggestions={categorySuggestions}
                  placeholder="Select or type a category (e.g., Groceries, Bills, Travel)"
                  recentLabel="Suggested categories"
                  allowClear
                  renderIcon={(cat) => <CategoryIcon category={cat} />}
                />
              )}
            />
            {errors.category && (
              <p className="text-[12px] text-[#B53D3D]">
                {errors.category.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="exp-paidby" className="text-[12.5px] font-medium">
                Paid by
              </Label>
              <Controller
                control={control}
                name="paidById"
                render={({ field }) => {
                  const selectedMember = members.find(
                    (m) => m.id === field.value
                  );
                  return (
                    <Select
                      value={field.value}
                      onValueChange={(v) => v && field.onChange(v)}
                    >
                      <SelectTrigger
                        id="exp-paidby"
                        className="h-9 w-full bg-white"
                      >
                        <SelectValue placeholder="Select member">
                          {selectedMember?.name ?? "Select member"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {members.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  );
                }}
              />
              {errors.paidById && (
                <p className="text-[12px] text-[#B53D3D]">
                  {errors.paidById.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[12.5px] font-medium">Expense type</Label>
              <Controller
                control={control}
                name="type"
                render={({ field }) => {
                  const options: ExpenseType[] = [
                    "Family / Shared",
                    "Personal",
                  ];
                  return (
                    <div className="grid h-9 grid-cols-2 gap-1 rounded-lg border border-[#E7E5DF] bg-[#F3F2EE] p-0.5">
                      {options.map((option) => {
                        const active = field.value === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => field.onChange(option)}
                            className={cn(
                              "rounded-md text-[12px] font-medium transition-colors",
                              active
                                ? "bg-white text-[#1B4332] shadow-xs"
                                : "text-[#737A74] hover:text-[#181A18]"
                            )}
                          >
                            {option === "Family / Shared" ? "Shared" : "Personal"}
                          </button>
                        );
                      })}
                    </div>
                  );
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exp-note" className="text-[12.5px] font-medium">
              Note <span className="font-normal text-[#737A74]">(optional)</span>
            </Label>
            <Textarea
              id="exp-note"
              rows={2}
              placeholder="Short context if helpful..."
              className="resize-none bg-white"
              {...register("note")}
            />
            {errors.note && (
              <p className="text-[12px] text-[#B53D3D]">{errors.note.message}</p>
            )}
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
              {isEditing ? "Save changes" : "Add Expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
