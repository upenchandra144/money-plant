import { z } from "zod";

export const PLAN_OPTIONS = [
  "Direct Growth",
  "Regular Growth",
  "Direct IDCW",
  "Regular IDCW",
  "Other",
] as const;

export const addAssetSchema = z
  .object({
    symbol: z
      .string()
      .trim()
      .min(1, "Symbol / code is required")
      .max(32, "Keep symbol under 32 characters"),
    name: z
      .string()
      .trim()
      .min(2, "Asset name is required")
      .max(100, "Keep name under 100 characters"),
    type: z.enum(["NSE Stock", "BSE Stock", "ETF", "Mutual Fund"]),
    planOption: z.enum(PLAN_OPTIONS).optional(),
    exchange: z.string().trim().max(40, "Keep under 40 characters").optional(),
    marketSymbol: z
      .string()
      .trim()
      .max(40, "Keep market symbol under 40 characters")
      .optional(),
    schemeCode: z
      .string()
      .trim()
      .max(32, "Keep under 32 characters")
      .optional(),
    isin: z.string().trim().max(20, "Keep under 20 characters").optional(),
    currentPrice: z
      .number({ message: "Enter a valid price" })
      .min(0, "Price cannot be negative"),
  })
  .superRefine((data, ctx) => {
    if (data.type === "Mutual Fund") {
      if (!data.schemeCode || data.schemeCode.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["schemeCode"],
          message:
            "Exact AMFI scheme code is required for mutual funds so plans/options never collide.",
        });
      }
    }
  });

export type AddAssetFormValues = z.infer<typeof addAssetSchema>;

export const tradeSchema = z.object({
  date: z.string().min(1, "Please select a date"),
  assetId: z.string().min(1, "Please select an asset"),
  type: z.enum(["Buy", "Sell"]),
  quantity: z
    .number({ message: "Enter a valid quantity" })
    .positive("Quantity / units must be greater than 0"),
  executedPrice: z
    .number({ message: "Enter a valid price" })
    .positive("Executed price must be greater than ₹0"),
  note: z.string().max(240, "Note must be under 240 characters").optional(),
});

export type TradeFormValues = z.infer<typeof tradeSchema>;

export const mfPurchaseSchema = z.object({
  assetId: z.string().min(1, "Select a mutual fund scheme"),
  purchaseDate: z.string().min(1, "Select purchase date"),
  allotmentDate: z.string().optional(),
  totalAmountDebited: z
    .number({ message: "Enter total amount debited" })
    .positive("Amount debited must be greater than ₹0"),
  applicableNav: z
    .number({ message: "Enter applicable purchase NAV" })
    .positive("Applicable NAV must be greater than ₹0"),
  charges: z
    .number({ message: "Enter a valid charge" })
    .min(0, "Charges cannot be negative")
    .optional(),
  actualUnits: z.string().trim().optional(),
  note: z.string().max(240, "Note must be under 240 characters").optional(),
});

export type MfPurchaseFormValues = z.infer<typeof mfPurchaseSchema>;

export const mfRedemptionSchema = z.object({
  assetId: z.string().min(1, "Select a mutual fund scheme"),
  redemptionDate: z.string().min(1, "Select redemption date"),
  unitsRedeemed: z
    .string()
    .trim()
    .refine(
      (v) => v !== "" && !Number.isNaN(Number(v)) && Number(v) > 0,
      "Units to redeem must be greater than 0"
    ),
  applicableNav: z
    .number({ message: "Enter applicable redemption NAV" })
    .positive("Applicable NAV must be greater than ₹0"),
  exitLoadCharges: z
    .number({ message: "Enter a valid charge" })
    .min(0, "Exit load / charges cannot be negative")
    .optional(),
  actualProceeds: z.string().trim().optional(),
  note: z.string().max(240, "Note must be under 240 characters").optional(),
});

export type MfRedemptionFormValues = z.infer<typeof mfRedemptionSchema>;

export const mfConfirmSchema = z.object({
  allotmentDate: z.string().optional(),
  applicableNav: z
    .string()
    .trim()
    .refine(
      (v) => v !== "" && !Number.isNaN(Number(v)) && Number(v) > 0,
      "Applicable NAV must be greater than ₹0"
    ),
  actualUnits: z
    .string()
    .trim()
    .refine(
      (v) => v !== "" && !Number.isNaN(Number(v)) && Number(v) > 0,
      "Actual units must be greater than 0"
    ),
  charges: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      "Charges cannot be negative"
    )
    .optional(),
  actualProceeds: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      "Proceeds cannot be negative"
    )
    .optional(),
  note: z.string().max(240, "Note must be under 240 characters").optional(),
});

export type MfConfirmFormValues = z.infer<typeof mfConfirmSchema>;

export const manualPriceSchema = z.object({
  valuationDate: z.string().min(1, "Select a valuation date"),
  price: z
    .number({ message: "Enter a valid price" })
    .positive("Price must be greater than ₹0"),
  note: z.string().max(240, "Note must be under 240 characters").optional(),
});

export type ManualPriceFormValues = z.infer<typeof manualPriceSchema>;
