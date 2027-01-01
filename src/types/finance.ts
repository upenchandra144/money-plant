export type MemberRole = "Admin" | "Member";

export interface Family {
  id: string;
  name: string;
  currency: string;
  timezone: string;
  createdBy: string;
  createdAt: string;
}

export interface Profile {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface FamilyMember {
  id: string; // user_id
  membershipId: string;
  familyId: string;
  name: string; // display_name from profiles (no private emails leaked)
  avatarUrl: string | null;
  role: MemberRole;
  initials: string;
  avatarColor: string;
  joinedAt: string;
}

export interface FamilyInvite {
  id: string;
  familyId: string;
  role: MemberRole;
  invitedEmail: string | null;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export type ExpenseType = "Personal" | "Family / Shared";

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Groceries",
  "Bills",
  "Travel",
  "Food",
  "Entertainment",
] as const;

export interface ExpenseCategory {
  id: string;
  familyId: string;
  name: string;
  normalizedName: string;
  createdBy: string;
}

export interface ExpenseItem {
  id: string;
  familyId: string;
  name: string;
  normalizedName: string;
  createdBy: string;
}

export interface Expense {
  id: string;
  familyId: string;
  date: string; // YYYY-MM-DD
  itemId: string | null;
  itemName: string;
  categoryId?: string | null;
  category?: string;
  amount: number; // INR
  paidById: string;
  type: ExpenseType;
  note?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AssetType = "NSE Stock" | "BSE Stock" | "ETF" | "Mutual Fund";

export type MutualFundPlanOption =
  | "Direct Growth"
  | "Regular Growth"
  | "Direct IDCW"
  | "Regular IDCW"
  | "Other";

export interface Asset {
  id: string;
  userId: string;
  symbol: string;
  marketSymbol: string | null; // explicit Yahoo Finance symbol override (e.g., RELIANCE.NS)
  name: string;
  type: AssetType;
  planOption: MutualFundPlanOption | null;
  exchange: string | null;
  schemeCode: string | null;
  isin: string | null;
  currentPrice: number; // INR
  currentPriceRaw: string; // exact decimal string from PostgreSQL NUMERIC
  priceUpdatedAt: string | null; // YYYY-MM-DD
}

export interface IncomeEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  amount: number; // INR
  source: string;
  note?: string;
  createdAt: string;
}

export type CashAdjustmentKind =
  | "Opening Balance"
  | "Deposit"
  | "Withdrawal"
  | "Adjustment";

export interface CashAdjustment {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  amount: number; // signed INR (withdrawals negative)
  kind: CashAdjustmentKind;
  note?: string;
  createdAt: string;
}

export type TradeType = "Buy" | "Sell";

export interface InvestmentTransaction {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD (order/tx date)
  allotmentDate: string | null; // YYYY-MM-DD (MF NAV allotment date)
  assetId: string;
  type: TradeType;
  quantity: number;
  quantityRaw: string; // exact decimal string
  estimatedQuantity: number | null;
  executedPrice: number; // INR (applicable NAV for MF)
  executedPriceRaw: string; // exact decimal string
  grossAmount: number | null; // total amount debited on MF purchase
  grossAmountRaw: string | null;
  charges: number; // stamp duty / exit load / deductions
  chargesRaw: string;
  netAmount: number | null; // actual net redemption proceeds
  netAmountRaw: string | null;
  isConfirmed: boolean;
  realisedPnl: number | null;
  idempotencyKey: string;
  note?: string;
  createdAt: string;
}

export interface Holding {
  asset: Asset;
  quantity: number;
  quantityRaw: string;
  avgBuyPrice: number;
  avgBuyPriceRaw: string;
  investedAmount: number;
  currentValue: number;
  unrealisedGain: number;
  unrealisedGainPct: number;
}

export type PriceBatchTrigger = "Scheduled" | "Manual";
export type PriceBatchStatus =
  | "Running"
  | "Pending"
  | "Completed"
  | "Partial"
  | "Failed";

export interface PriceUpdateBatch {
  id: string;
  userId: string;
  source: string;
  triggerType: PriceBatchTrigger;
  status: PriceBatchStatus;
  scheduledKey: string | null;
  totalAssets: number;
  fetchedCount: number;
  failedCount: number;
  errorSummary: string | null;
  createdAt: string;
  completedAt: string | null;
}

export type PriceFreshnessStatus =
  | "Fresh"
  | "Stale"
  | "Unsupported"
  | "Failed";

export type PriceItemStatus =
  | "Pending"
  | "Approved"
  | "Edited"
  | "Skipped"
  | "Failed"
  | "Unsupported";

export interface PriceUpdateItem {
  id: string;
  batchId: string;
  userId: string;
  assetId: string;
  previousPrice: number;
  previousPriceRaw: string;
  proposedPrice: number | null;
  proposedPriceRaw: string | null;
  previousPriceDate: string | null;
  proposedPriceDate: string | null;
  provider: "Yahoo Finance" | "MFapi.in" | "Manual" | "Unsupported";
  providerSymbol: string | null;
  freshnessStatus: PriceFreshnessStatus;
  status: PriceItemStatus;
  errorMessage: string | null;
  approvedPrice: number | null;
  approvedPriceRaw: string | null;
  approvedAt: string | null;
  fetchedAt: string;
  createdAt: string;
}

export interface PriceHistoryEntry {
  id: string;
  userId: string;
  assetId: string;
  price: number;
  valuationDate: string; // YYYY-MM-DD
  source: string;
  note?: string;
  createdAt: string;
}

export interface NetWorthSnapshot {
  date: string; // YYYY-MM-DD
  label: string; // e.g., "29 Dec"
  cashBalance: number;
  investmentValue: number;
  totalInvested: number;
  netWorth: number;
}

export interface AppPreferences {
  currency: "INR";
  timezone: "Asia/Kolkata";
  theme: "light" | "system";
  compactNumbers: boolean;
}
