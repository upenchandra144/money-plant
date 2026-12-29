import { z } from "zod";

/**
 * Income form schema:
 * Strictly limited to Date, Amount, Source, and optional Note.
 * No destination accounts.
 */
export const incomeSchema = z.object({
  date: z.string().min(1, "Please select a date"),
  amount: z
    .number({ message: "Enter a valid amount" })
    .positive("Amount must be greater than ₹0")
    .max(100_00_00_000, "Amount looks too large"),
  source: z
    .string()
    .trim()
    .min(2, "Income source is required")
    .max(80, "Keep source under 80 characters"),
  note: z.string().max(240, "Note must be under 240 characters").optional(),
});

export type IncomeFormValues = z.infer<typeof incomeSchema>;

export const cashAdjustmentSchema = z.object({
  date: z.string().min(1, "Please select a date"),
  kind: z.enum(["Opening Balance", "Deposit", "Withdrawal", "Adjustment"]),
  amount: z
    .number({ message: "Enter a valid amount" })
    .refine((v) => v !== 0, "Amount cannot be zero")
    .refine((v) => Math.abs(v) <= 100_00_00_000, "Amount looks too large"),
  note: z.string().max(240, "Note must be under 240 characters").optional(),
});

export type CashAdjustmentFormValues = z.infer<typeof cashAdjustmentSchema>;
