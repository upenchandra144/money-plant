import { z } from "zod";

/**
 * Expense form schema:
 * Strictly limited to the exact 6 fields defined in the product spec:
 * date, itemName, amount, paidById, type, note.
 * No categories, budgets, or payment methods.
 */
export const expenseSchema = z.object({
  date: z.string().min(1, "Please select a date"),
  itemName: z
    .string()
    .trim()
    .min(1, "Item name is required")
    .max(80, "Keep item name under 80 characters"),
  amount: z
    .number({ message: "Enter a valid amount" })
    .positive("Amount must be greater than ₹0")
    .max(10_00_00_000, "Amount looks too large"),
  paidById: z.string().min(1, "Select who paid"),
  type: z.enum(["Personal", "Family / Shared"]),
  note: z.string().max(240, "Note must be under 240 characters").optional(),
});

export type ExpenseFormValues = z.infer<typeof expenseSchema>;
