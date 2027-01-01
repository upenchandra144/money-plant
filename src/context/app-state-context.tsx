"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { computePortfolioSummary } from "@/lib/calculations";
import { getTodayIST } from "@/lib/date";
import {
  formatDate,
  formatINR,
  formatNav,
  getInitials,
  MASKED_AMOUNT,
  type FormatINROptions,
} from "@/lib/format";
import {
  DEFAULT_EXPENSE_CATEGORIES,
  type AppPreferences,
  type Asset,
  type AssetType,
  type CashAdjustment,
  type CashAdjustmentKind,
  type Expense,
  type ExpenseCategory,
  type ExpenseItem,
  type ExpenseType,
  type Family,
  type FamilyInvite,
  type FamilyMember,
  type IncomeEntry,
  type InvestmentTransaction,
  type MemberRole,
  type MutualFundPlanOption,
  type NetWorthSnapshot,
  type PriceHistoryEntry,
  type PriceUpdateBatch,
  type PriceUpdateItem,
  type TradeType,
} from "@/types/finance";

const AVATAR_PALETTE = [
  "#1B4332",
  "#2D6A4F",
  "#40916C",
  "#52796F",
  "#6B705C",
  "#4A5D4E",
];

function avatarColorFor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function normalizeItemName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

export interface AddExpenseInput {
  date: string;
  itemName: string;
  category?: string;
  amount: number;
  paidById: string;
  type: ExpenseType;
  note?: string;
}

export interface AddIncomeInput {
  date: string;
  amount: number;
  source: string;
  note?: string;
}

export interface AddCashAdjustmentInput {
  date: string;
  kind: CashAdjustmentKind;
  amount: number;
  note?: string;
}

export interface AddAssetInput {
  symbol: string;
  marketSymbol?: string;
  name: string;
  type: AssetType;
  planOption?: MutualFundPlanOption;
  exchange?: string;
  schemeCode?: string;
  isin?: string;
  currentPrice: number;
}

export interface AddTradeInput {
  date: string;
  assetId: string;
  type: TradeType;
  quantity: number;
  executedPrice: number;
  note?: string;
  idempotencyKey?: string;
}

export interface MfPurchaseInput {
  assetId: string;
  purchaseDate: string;
  allotmentDate?: string;
  totalAmountDebited: number;
  applicableNav: number;
  charges?: number;
  actualUnits?: number;
  note?: string;
  idempotencyKey?: string;
}

export interface MfRedemptionInput {
  assetId: string;
  redemptionDate: string;
  unitsRedeemed: number;
  applicableNav: number;
  exitLoadCharges?: number;
  actualProceeds?: number;
  note?: string;
  idempotencyKey?: string;
}

export interface MfConfirmInput {
  txId: string;
  allotmentDate?: string;
  applicableNav: number;
  actualUnits: number;
  charges?: number;
  actualProceeds?: number;
  note?: string;
}

export interface ManualPriceUpdateInput {
  assetId: string;
  price: number;
  valuationDate: string;
  note?: string;
}

interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface AppStateContextValue {
  // Lifecycle
  loading: boolean;
  error: string | null;
  todayIST: string;
  refreshAll: () => Promise<void>;

  // Auth & Family
  userId: string;
  userEmail: string;
  family: Family | null;
  workspaceName: string;
  isAdmin: boolean;
  members: FamilyMember[];
  activeMember: FamilyMember;
  invites: FamilyInvite[];
  updateWorkspaceName: (name: string) => Promise<ActionResult>;
  updateProfile: (displayName: string) => Promise<ActionResult>;
  createInvite: (input: {
    role: MemberRole;
    invitedEmail?: string;
    expiresInDays?: number;
  }) => Promise<ActionResult<{ url: string; expiresAt: string }>>;
  revokeInvite: (inviteId: string) => Promise<ActionResult>;
  signOut: () => Promise<void>;

  // Expenses (strictly family-scoped)
  expenses: Expense[];
  expenseItems: ExpenseItem[];
  itemSuggestions: string[];
  expenseCategories: ExpenseCategory[];
  categorySuggestions: string[];
  addExpense: (input: AddExpenseInput) => Promise<ActionResult>;
  updateExpense: (id: string, input: AddExpenseInput) => Promise<ActionResult>;
  deleteExpense: (id: string) => Promise<ActionResult>;
  canModifyExpense: (expense: Expense) => boolean;

  // Wealth (strictly owner-scoped)
  income: IncomeEntry[];
  cashAdjustments: CashAdjustment[];
  assets: Asset[];
  transactions: InvestmentTransaction[];
  priceHistory: PriceHistoryEntry[];
  priceBatches: PriceUpdateBatch[];
  priceProposals: PriceUpdateItem[];
  snapshots: NetWorthSnapshot[];
  portfolio: ReturnType<typeof computePortfolioSummary>;
  addIncome: (input: AddIncomeInput) => Promise<ActionResult>;
  deleteIncome: (id: string) => Promise<ActionResult>;
  addCashAdjustment: (input: AddCashAdjustmentInput) => Promise<ActionResult>;
  deleteCashAdjustment: (id: string) => Promise<ActionResult>;
  addAsset: (input: AddAssetInput) => Promise<ActionResult<Asset>>;
  recordTrade: (input: AddTradeInput) => Promise<ActionResult>;
  recordMfPurchase: (input: MfPurchaseInput) => Promise<ActionResult>;
  recordMfRedemption: (input: MfRedemptionInput) => Promise<ActionResult>;
  confirmMfTransaction: (input: MfConfirmInput) => Promise<ActionResult>;
  updateManualPrice: (input: ManualPriceUpdateInput) => Promise<ActionResult>;
  triggerManualPriceRefresh: () => Promise<
    ActionResult<{
      totalAssets: number;
      fetchedCount: number;
      failedCount: number;
      unsupportedCount: number;
      message?: string;
    }>
  >;
  approvePriceProposal: (
    itemId: string,
    overridePrice?: number
  ) => Promise<ActionResult>;
  skipPriceProposal: (itemId: string) => Promise<ActionResult>;

  // UI Preferences & Privacy Mode
  preferences: AppPreferences;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  privacyMode: boolean;
  togglePrivacyMode: () => void;
  formatMoney: (amount: number, options?: FormatINROptions) => string;
  formatNavValue: (amount: number) => string;
  quickExpenseOpen: boolean;
  setQuickExpenseOpen: (open: boolean) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

interface AppStateProviderProps {
  initialUserId: string;
  initialUserEmail: string;
  initialFamilyId: string;
  initialRole: MemberRole;
  initialTodayIST: string;
  children: React.ReactNode;
}

const DEFAULT_PREFERENCES: AppPreferences = {
  currency: "INR",
  timezone: "Asia/Kolkata",
  theme: "light",
  compactNumbers: false,
};

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `tx-${crypto.randomUUID()}`;
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function AppStateProvider({
  initialUserId,
  initialUserEmail,
  initialFamilyId,
  initialRole,
  initialTodayIST,
  children,
}: AppStateProviderProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [family, setFamily] = useState<Family | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [invites, setInvites] = useState<FamilyInvite[]>([]);

  const [expenseItems, setExpenseItems] = useState<ExpenseItem[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>(
    []
  );
  const [expenses, setExpenses] = useState<Expense[]>([]);

  const [income, setIncome] = useState<IncomeEntry[]>([]);
  const [cashAdjustments, setCashAdjustments] = useState<CashAdjustment[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [transactions, setTransactions] = useState<InvestmentTransaction[]>([]);
  const [priceHistory, setPriceHistory] = useState<PriceHistoryEntry[]>([]);
  const [priceBatches, setPriceBatches] = useState<PriceUpdateBatch[]>([]);
  const [priceProposals, setPriceProposals] = useState<PriceUpdateItem[]>([]);
  const [snapshots, setSnapshots] = useState<NetWorthSnapshot[]>([]);

  const [preferences, setPreferences] =
    useState<AppPreferences>(DEFAULT_PREFERENCES);
  // Privacy mode defaults to ON (amounts hidden) on login / fresh session
  const [privacyMode, setPrivacyMode] = useState(true);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);

  const currentMemberFromList = useMemo(
    () => members.find((m) => m.id === initialUserId),
    [members, initialUserId]
  );

  const isAdmin = (currentMemberFromList?.role ?? initialRole) === "Admin";

  const activeMember = useMemo<FamilyMember>(
    () =>
      currentMemberFromList ?? {
        id: initialUserId,
        membershipId: "",
        familyId: initialFamilyId,
        name: initialUserEmail.split("@")[0] || "Member",
        avatarUrl: null,
        role: initialRole,
        initials: getInitials(initialUserEmail.split("@")[0] || "M"),
        avatarColor: avatarColorFor(initialUserId),
        joinedAt: initialTodayIST,
      },
    [
      currentMemberFromList,
      initialUserId,
      initialFamilyId,
      initialUserEmail,
      initialRole,
      initialTodayIST,
    ]
  );

  const refreshInvites = useCallback(
    async (adminFlag: boolean) => {
      if (!adminFlag) {
        setInvites([]);
        return;
      }
      const { data } = await supabase
        .from("family_invites")
        .select(
          "id, family_id, role, invited_email, expires_at, used_at, revoked_at, created_at"
        )
        .eq("family_id", initialFamilyId)
        .order("created_at", { ascending: false });

      if (data) {
        setInvites(
          data.map((r) => ({
            id: r.id,
            familyId: r.family_id,
            role: r.role,
            invitedEmail: r.invited_email,
            expiresAt: r.expires_at,
            usedAt: r.used_at,
            revokedAt: r.revoked_at,
            createdAt: r.created_at,
          }))
        );
      }
    },
    [supabase, initialFamilyId]
  );

  const refreshExpenses = useCallback(async () => {
    const [itemsRes, catRes, expRes] = await Promise.all([
      supabase
        .from("expense_items")
        .select("id, family_id, name, normalized_name, created_by")
        .eq("family_id", initialFamilyId)
        .order("name", { ascending: true }),
      supabase
        .from("expense_categories")
        .select("id, family_id, name, normalized_name, created_by")
        .eq("family_id", initialFamilyId)
        .order("name", { ascending: true }),
      supabase
        .from("expenses")
        .select(
          "id, family_id, expense_date, item_id, item_name, category_id, category, amount, paid_by, expense_type, note, created_by, created_at, updated_at"
        )
        .eq("family_id", initialFamilyId)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    if (itemsRes.data) {
      setExpenseItems(
        itemsRes.data.map((i) => ({
          id: i.id,
          familyId: i.family_id,
          name: i.name,
          normalizedName: i.normalized_name,
          createdBy: i.created_by,
        }))
      );
    }

    if (catRes.data) {
      setExpenseCategories(
        catRes.data.map((c) => ({
          id: c.id,
          familyId: c.family_id,
          name: c.name,
          normalizedName: c.normalized_name,
          createdBy: c.created_by,
        }))
      );
    }

    if (expRes.data) {
      setExpenses(
        expRes.data.map((e) => ({
          id: e.id,
          familyId: e.family_id,
          date: e.expense_date,
          itemId: e.item_id,
          itemName: e.item_name,
          categoryId: e.category_id,
          category: e.category ?? undefined,
          amount: Number(e.amount),
          paidById: e.paid_by,
          type: e.expense_type,
          note: e.note ?? undefined,
          createdBy: e.created_by,
          createdAt: e.created_at,
          updatedAt: e.updated_at,
        }))
      );
    } else if (expRes.error) {
      // Graceful fallback if Migration 005 hasn't been applied to the remote DB yet
      const fallbackRes = await supabase
        .from("expenses")
        .select(
          "id, family_id, expense_date, item_id, item_name, amount, paid_by, expense_type, note, created_by, created_at, updated_at"
        )
        .eq("family_id", initialFamilyId)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false });

      if (fallbackRes.data) {
        setExpenses(
          fallbackRes.data.map((e) => ({
            id: e.id,
            familyId: e.family_id,
            date: e.expense_date,
            itemId: e.item_id,
            itemName: e.item_name,
            amount: Number(e.amount),
            paidById: e.paid_by,
            type: e.expense_type,
            note: e.note ?? undefined,
            createdBy: e.created_by,
            createdAt: e.created_at,
            updatedAt: e.updated_at,
          }))
        );
      }
    }
  }, [supabase, initialFamilyId]);

  const refreshWealth = useCallback(async () => {
    const [incRes, adjRes, assetRes, txRes, phRes, snapRes, batchRes, propRes] =
      await Promise.all([
        supabase
          .from("income_entries")
          .select("id, user_id, income_date, amount, source, note, created_at")
          .eq("user_id", initialUserId)
          .order("income_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("cash_adjustments")
          .select(
            "id, user_id, adjustment_date, amount, kind, note, created_at"
          )
          .eq("user_id", initialUserId)
          .order("adjustment_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("assets")
          .select(
            "id, user_id, name, asset_type, plan_option, exchange, symbol, market_symbol, scheme_code, isin, current_price, price_updated_at"
          )
          .eq("user_id", initialUserId)
          .order("symbol", { ascending: true }),
        supabase
          .from("investment_transactions")
          .select(
            "id, user_id, asset_id, tx_date, allotment_date, tx_type, quantity, estimated_quantity, executed_price, gross_amount, charges, net_amount, is_confirmed, realised_pnl, idempotency_key, note, created_at"
          )
          .eq("user_id", initialUserId)
          .order("tx_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("price_history")
          .select(
            "id, user_id, asset_id, price, valuation_date, source, note, created_at"
          )
          .eq("user_id", initialUserId)
          .order("valuation_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("portfolio_snapshots")
          .select(
            "snapshot_date, cash_balance, investment_value, total_invested, net_worth"
          )
          .eq("user_id", initialUserId)
          .order("snapshot_date", { ascending: true }),
        supabase
          .from("price_update_batches")
          .select(
            "id, user_id, source, trigger_type, status, scheduled_key, total_assets, fetched_count, failed_count, error_summary, created_at, completed_at"
          )
          .eq("user_id", initialUserId)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("price_update_items")
          .select(
            "id, batch_id, user_id, asset_id, previous_price, proposed_price, previous_price_date, proposed_price_date, provider, provider_symbol, freshness_status, status, error_message, approved_price, approved_at, fetched_at, created_at"
          )
          .eq("user_id", initialUserId)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

    if (incRes.data) {
      setIncome(
        incRes.data.map((r) => ({
          id: r.id,
          userId: r.user_id,
          date: r.income_date,
          amount: Number(r.amount),
          source: r.source,
          note: r.note ?? undefined,
          createdAt: r.created_at,
        }))
      );
    }

    if (adjRes.data) {
      setCashAdjustments(
        adjRes.data.map((r) => ({
          id: r.id,
          userId: r.user_id,
          date: r.adjustment_date,
          amount: Number(r.amount),
          kind: r.kind,
          note: r.note ?? undefined,
          createdAt: r.created_at,
        }))
      );
    }

    if (assetRes.data) {
      setAssets(
        assetRes.data.map((a) => ({
          id: a.id,
          userId: a.user_id,
          symbol: a.symbol,
          marketSymbol: a.market_symbol,
          name: a.name,
          type: a.asset_type,
          planOption: a.plan_option,
          exchange: a.exchange,
          schemeCode: a.scheme_code,
          isin: a.isin,
          currentPrice: Number(a.current_price),
          currentPriceRaw: String(a.current_price),
          priceUpdatedAt: a.price_updated_at,
        }))
      );
    }

    if (txRes.data) {
      setTransactions(
        txRes.data.map((t) => ({
          id: t.id,
          userId: t.user_id,
          assetId: t.asset_id,
          date: t.tx_date,
          allotmentDate: t.allotment_date,
          type: t.tx_type,
          quantity: Number(t.quantity),
          quantityRaw: String(t.quantity),
          estimatedQuantity:
            t.estimated_quantity !== null ? Number(t.estimated_quantity) : null,
          executedPrice: Number(t.executed_price),
          executedPriceRaw: String(t.executed_price),
          grossAmount: t.gross_amount !== null ? Number(t.gross_amount) : null,
          grossAmountRaw:
            t.gross_amount !== null ? String(t.gross_amount) : null,
          charges: Number(t.charges ?? 0),
          chargesRaw: String(t.charges ?? 0),
          netAmount: t.net_amount !== null ? Number(t.net_amount) : null,
          netAmountRaw: t.net_amount !== null ? String(t.net_amount) : null,
          isConfirmed: Boolean(t.is_confirmed),
          realisedPnl: t.realised_pnl !== null ? Number(t.realised_pnl) : null,
          idempotencyKey: t.idempotency_key,
          note: t.note ?? undefined,
          createdAt: t.created_at,
        }))
      );
    }

    if (phRes.data) {
      setPriceHistory(
        phRes.data.map((p) => ({
          id: p.id,
          userId: p.user_id,
          assetId: p.asset_id,
          price: Number(p.price),
          valuationDate: p.valuation_date,
          source: p.source,
          note: p.note ?? undefined,
          createdAt: p.created_at,
        }))
      );
    }

    if (snapRes.data) {
      setSnapshots(
        snapRes.data.map((s) => ({
          date: s.snapshot_date,
          label: formatDate(s.snapshot_date, "dd MMM"),
          cashBalance: Number(s.cash_balance),
          investmentValue: Number(s.investment_value),
          totalInvested: Number(s.total_invested),
          netWorth: Number(s.net_worth),
        }))
      );
    }

    if (batchRes.data) {
      setPriceBatches(
        batchRes.data.map((b) => ({
          id: b.id,
          userId: b.user_id,
          source: b.source,
          triggerType: b.trigger_type,
          status: b.status,
          scheduledKey: b.scheduled_key,
          totalAssets: b.total_assets,
          fetchedCount: b.fetched_count,
          failedCount: b.failed_count,
          errorSummary: b.error_summary,
          createdAt: b.created_at,
          completedAt: b.completed_at,
        }))
      );
    }

    if (propRes.data) {
      setPriceProposals(
        propRes.data.map((p) => ({
          id: p.id,
          batchId: p.batch_id,
          userId: p.user_id,
          assetId: p.asset_id,
          previousPrice: Number(p.previous_price),
          previousPriceRaw: String(p.previous_price),
          proposedPrice:
            p.proposed_price !== null ? Number(p.proposed_price) : null,
          proposedPriceRaw:
            p.proposed_price !== null ? String(p.proposed_price) : null,
          previousPriceDate: p.previous_price_date,
          proposedPriceDate: p.proposed_price_date,
          provider: p.provider,
          providerSymbol: p.provider_symbol,
          freshnessStatus: p.freshness_status,
          status: p.status,
          errorMessage: p.error_message,
          approvedPrice:
            p.approved_price !== null ? Number(p.approved_price) : null,
          approvedPriceRaw:
            p.approved_price !== null ? String(p.approved_price) : null,
          approvedAt: p.approved_at,
          fetchedAt: p.fetched_at,
          createdAt: p.created_at,
        }))
      );
    }
  }, [supabase, initialUserId]);

  const refreshAll = useCallback(async () => {
    setError(null);
    try {
      const [famRes, memRes, profRes] = await Promise.all([
        supabase
          .from("families")
          .select("id, name, currency, timezone, created_by, created_at")
          .eq("id", initialFamilyId)
          .single(),
        supabase
          .from("family_members")
          .select("id, family_id, user_id, role, joined_at")
          .eq("family_id", initialFamilyId)
          .order("joined_at", { ascending: true }),
        supabase.from("profiles").select("id, display_name, avatar_url"),
      ]);

      if (famRes.error) throw famRes.error;
      if (memRes.error) throw memRes.error;

      setFamily({
        id: famRes.data.id,
        name: famRes.data.name,
        currency: famRes.data.currency,
        timezone: famRes.data.timezone,
        createdBy: famRes.data.created_by,
        createdAt: famRes.data.created_at,
      });

      const profMap = new Map(
        (profRes.data ?? []).map((p) => [p.id, p])
      );

      const mappedMembers: FamilyMember[] = (memRes.data ?? []).map((m) => {
        const prof = profMap.get(m.user_id);
        const displayName = prof?.display_name ?? "Member";
        return {
          id: m.user_id,
          membershipId: m.id,
          familyId: m.family_id,
          name: displayName,
          avatarUrl: prof?.avatar_url ?? null,
          role: m.role,
          initials: getInitials(displayName),
          avatarColor: avatarColorFor(m.user_id),
          joinedAt: m.joined_at.slice(0, 10),
        };
      });
      setMembers(mappedMembers);

      const myRole =
        mappedMembers.find((m) => m.id === initialUserId)?.role ?? initialRole;

      await Promise.all([
        refreshInvites(myRole === "Admin"),
        refreshExpenses(),
        refreshWealth(),
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load workspace data from Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, [
    supabase,
    initialFamilyId,
    initialUserId,
    initialRole,
    refreshInvites,
    refreshExpenses,
    refreshWealth,
  ]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void refreshAll();
    }, 0);
    return () => window.clearTimeout(id);
  }, [refreshAll]);

  // --- Shared Item Helper (normalized, duplicate-free per family) ---
  const ensureExpenseItem = useCallback(
    async (rawName: string): Promise<{ id: string | null; name: string }> => {
      const cleaned = rawName.trim().replace(/\s+/g, " ");
      const normalized = normalizeItemName(cleaned);
      const existing = expenseItems.find(
        (i) => i.normalizedName === normalized
      );
      if (existing) return { id: existing.id, name: existing.name };

      const { data: inserted, error: insertErr } = await supabase
        .from("expense_items")
        .insert({
          family_id: initialFamilyId,
          name: cleaned,
          created_by: initialUserId,
        })
        .select("id, name")
        .single();

      if (!insertErr && inserted) {
        return { id: inserted.id, name: inserted.name };
      }

      // On unique collision, re-select the existing row
      const { data: found } = await supabase
        .from("expense_items")
        .select("id, name")
        .eq("family_id", initialFamilyId)
        .eq("normalized_name", normalized)
        .maybeSingle();

      return { id: found?.id ?? null, name: found?.name ?? cleaned };
    },
    [expenseItems, supabase, initialFamilyId, initialUserId]
  );

  // --- Shared Category Helper (normalized, duplicate-free per family) ---
  const ensureExpenseCategory = useCallback(
    async (
      rawName?: string
    ): Promise<{ id: string | null; name: string | null }> => {
      const cleaned = rawName?.trim().replace(/\s+/g, " ") ?? "";
      if (!cleaned) return { id: null, name: null };

      const normalized = normalizeItemName(cleaned);
      const existing = expenseCategories.find(
        (c) => c.normalizedName === normalized
      );
      if (existing) return { id: existing.id, name: existing.name };

      const { data: inserted, error: insertErr } = await supabase
        .from("expense_categories")
        .insert({
          family_id: initialFamilyId,
          name: cleaned,
          created_by: initialUserId,
        })
        .select("id, name")
        .single();

      if (!insertErr && inserted) {
        return { id: inserted.id, name: inserted.name };
      }

      const { data: found } = await supabase
        .from("expense_categories")
        .select("id, name")
        .eq("family_id", initialFamilyId)
        .eq("normalized_name", normalized)
        .maybeSingle();

      return { id: found?.id ?? null, name: found?.name ?? cleaned };
    },
    [expenseCategories, supabase, initialFamilyId, initialUserId]
  );

  // --- Expense Actions ---
  const addExpense = useCallback(
    async (input: AddExpenseInput): Promise<ActionResult> => {
      const [item, cat] = await Promise.all([
        ensureExpenseItem(input.itemName),
        ensureExpenseCategory(input.category),
      ]);
      const { error: err } = await supabase.from("expenses").insert({
        family_id: initialFamilyId,
        expense_date: input.date,
        item_id: item.id,
        item_name: item.name,
        category_id: cat.id,
        category: cat.name,
        amount: Number(input.amount.toFixed(2)),
        paid_by: input.paidById,
        expense_type: input.type,
        note: input.note?.trim() || null,
        created_by: initialUserId,
      });

      if (err) return { ok: false, error: err.message };
      await refreshExpenses();
      return { ok: true };
    },
    [
      ensureExpenseItem,
      ensureExpenseCategory,
      supabase,
      initialFamilyId,
      initialUserId,
      refreshExpenses,
    ]
  );

  const updateExpense = useCallback(
    async (id: string, input: AddExpenseInput): Promise<ActionResult> => {
      const [item, cat] = await Promise.all([
        ensureExpenseItem(input.itemName),
        ensureExpenseCategory(input.category),
      ]);
      const { error: err } = await supabase
        .from("expenses")
        .update({
          expense_date: input.date,
          item_id: item.id,
          item_name: item.name,
          category_id: cat.id,
          category: cat.name,
          amount: Number(input.amount.toFixed(2)),
          paid_by: input.paidById,
          expense_type: input.type,
          note: input.note?.trim() || null,
        })
        .eq("id", id);

      if (err) return { ok: false, error: err.message };
      await refreshExpenses();
      return { ok: true };
    },
    [ensureExpenseItem, ensureExpenseCategory, supabase, refreshExpenses]
  );

  const deleteExpense = useCallback(
    async (id: string): Promise<ActionResult> => {
      const { error: err } = await supabase
        .from("expenses")
        .delete()
        .eq("id", id);
      if (err) return { ok: false, error: err.message };
      await refreshExpenses();
      return { ok: true };
    },
    [supabase, refreshExpenses]
  );

  const canModifyExpense = useCallback(
    (expense: Expense) => isAdmin || expense.createdBy === initialUserId,
    [isAdmin, initialUserId]
  );

  // --- Wealth Actions ---
  const triggerSnapshot = useCallback(async () => {
    await supabase.rpc("refresh_portfolio_snapshot", {
      p_snapshot_date: getTodayIST(),
    });
  }, [supabase]);

  const addIncome = useCallback(
    async (input: AddIncomeInput): Promise<ActionResult> => {
      const { error: err } = await supabase.from("income_entries").insert({
        user_id: initialUserId,
        income_date: input.date,
        amount: Number(input.amount.toFixed(2)),
        source: input.source.trim(),
        note: input.note?.trim() || null,
      });
      if (err) return { ok: false, error: err.message };
      await triggerSnapshot();
      await refreshWealth();
      return { ok: true };
    },
    [supabase, initialUserId, triggerSnapshot, refreshWealth]
  );

  const deleteIncome = useCallback(
    async (id: string): Promise<ActionResult> => {
      const { error: err } = await supabase
        .from("income_entries")
        .delete()
        .eq("id", id);
      if (err) return { ok: false, error: err.message };
      await triggerSnapshot();
      await refreshWealth();
      return { ok: true };
    },
    [supabase, triggerSnapshot, refreshWealth]
  );

  const addCashAdjustment = useCallback(
    async (input: AddCashAdjustmentInput): Promise<ActionResult> => {
      const signedAmount =
        input.kind === "Withdrawal"
          ? -Math.abs(input.amount)
          : input.kind === "Deposit" || input.kind === "Opening Balance"
          ? Math.abs(input.amount)
          : input.amount;

      const { error: err } = await supabase.from("cash_adjustments").insert({
        user_id: initialUserId,
        adjustment_date: input.date,
        kind: input.kind,
        amount: Number(signedAmount.toFixed(2)),
        note: input.note?.trim() || null,
      });
      if (err) return { ok: false, error: err.message };
      await triggerSnapshot();
      await refreshWealth();
      return { ok: true };
    },
    [supabase, initialUserId, triggerSnapshot, refreshWealth]
  );

  const deleteCashAdjustment = useCallback(
    async (id: string): Promise<ActionResult> => {
      const { error: err } = await supabase
        .from("cash_adjustments")
        .delete()
        .eq("id", id);
      if (err) return { ok: false, error: err.message };
      await triggerSnapshot();
      await refreshWealth();
      return { ok: true };
    },
    [supabase, triggerSnapshot, refreshWealth]
  );

  const addAsset = useCallback(
    async (input: AddAssetInput): Promise<ActionResult<Asset>> => {
      const { data, error: err } = await supabase
        .from("assets")
        .insert({
          user_id: initialUserId,
          symbol: input.symbol.trim().toUpperCase(),
          market_symbol: input.marketSymbol?.trim().toUpperCase() || null,
          name: input.name.trim(),
          asset_type: input.type,
          plan_option: input.type === "Mutual Fund" ? input.planOption ?? "Direct Growth" : null,
          exchange: input.exchange?.trim() || null,
          scheme_code: input.schemeCode?.trim() || null,
          isin: input.isin?.trim().toUpperCase() || null,
          current_price: input.currentPrice,
          price_updated_at: input.currentPrice > 0 ? getTodayIST() : null,
        })
        .select(
          "id, user_id, name, asset_type, plan_option, exchange, symbol, market_symbol, scheme_code, isin, current_price, price_updated_at"
        )
        .single();

      if (err || !data) {
        return { ok: false, error: err?.message ?? "Failed to create asset." };
      }

      if (input.currentPrice > 0) {
        await supabase.from("price_history").insert({
          user_id: initialUserId,
          asset_id: data.id,
          price: input.currentPrice,
          valuation_date: getTodayIST(),
          source: "Manual",
          note: "Initial reference price",
        });
      }

      await refreshWealth();
      return {
        ok: true,
        data: {
          id: data.id,
          userId: data.user_id,
          symbol: data.symbol,
          marketSymbol: data.market_symbol,
          name: data.name,
          type: data.asset_type,
          planOption: data.plan_option,
          exchange: data.exchange,
          schemeCode: data.scheme_code,
          isin: data.isin,
          currentPrice: Number(data.current_price),
          currentPriceRaw: String(data.current_price),
          priceUpdatedAt: data.price_updated_at,
        },
      };
    },
    [supabase, initialUserId, refreshWealth]
  );

  const recordTrade = useCallback(
    async (input: AddTradeInput): Promise<ActionResult> => {
      const { error: err } = await supabase.rpc(
        "record_investment_transaction",
        {
          p_asset_id: input.assetId,
          p_tx_date: input.date,
          p_tx_type: input.type,
          p_quantity: input.quantity,
          p_executed_price: input.executedPrice,
          p_idempotency_key: input.idempotencyKey ?? makeIdempotencyKey(),
          p_note: input.note?.trim() || null,
        }
      );

      if (err) return { ok: false, error: err.message };
      await refreshWealth();
      return { ok: true };
    },
    [supabase, refreshWealth]
  );

  const recordMfPurchase = useCallback(
    async (input: MfPurchaseInput): Promise<ActionResult> => {
      const { error: err } = await supabase.rpc("record_mf_purchase", {
        p_asset_id: input.assetId,
        p_purchase_date: input.purchaseDate,
        p_total_amount_debited: input.totalAmountDebited,
        p_applicable_nav: input.applicableNav,
        p_charges: input.charges ?? 0,
        p_actual_units: input.actualUnits ?? null,
        p_allotment_date: input.allotmentDate || null,
        p_idempotency_key: input.idempotencyKey ?? makeIdempotencyKey(),
        p_note: input.note?.trim() || null,
      });

      if (err) return { ok: false, error: err.message };
      await refreshWealth();
      return { ok: true };
    },
    [supabase, refreshWealth]
  );

  const recordMfRedemption = useCallback(
    async (input: MfRedemptionInput): Promise<ActionResult> => {
      const { error: err } = await supabase.rpc("record_mf_redemption", {
        p_asset_id: input.assetId,
        p_redemption_date: input.redemptionDate,
        p_units_redeemed: input.unitsRedeemed,
        p_applicable_nav: input.applicableNav,
        p_exit_load_charges: input.exitLoadCharges ?? 0,
        p_actual_proceeds: input.actualProceeds ?? null,
        p_idempotency_key: input.idempotencyKey ?? makeIdempotencyKey(),
        p_note: input.note?.trim() || null,
      });

      if (err) return { ok: false, error: err.message };
      await refreshWealth();
      return { ok: true };
    },
    [supabase, refreshWealth]
  );

  const confirmMfTransaction = useCallback(
    async (input: MfConfirmInput): Promise<ActionResult> => {
      const { error: err } = await supabase.rpc(
        "confirm_mutual_fund_transaction",
        {
          p_tx_id: input.txId,
          p_allotment_date: input.allotmentDate || null,
          p_applicable_nav: input.applicableNav,
          p_actual_units: input.actualUnits,
          p_charges: input.charges ?? 0,
          p_actual_proceeds: input.actualProceeds ?? null,
          p_note: input.note?.trim() ?? null,
        }
      );

      if (err) return { ok: false, error: err.message };
      await refreshWealth();
      return { ok: true };
    },
    [supabase, refreshWealth]
  );

  const updateManualPrice = useCallback(
    async (input: ManualPriceUpdateInput): Promise<ActionResult> => {
      const { error: err } = await supabase.rpc("update_asset_manual_price", {
        p_asset_id: input.assetId,
        p_price: input.price,
        p_valuation_date: input.valuationDate,
        p_note: input.note?.trim() || null,
      });

      if (err) return { ok: false, error: err.message };
      await refreshWealth();
      return { ok: true };
    },
    [supabase, refreshWealth]
  );

  const triggerManualPriceRefresh = useCallback(async (): Promise<
    ActionResult<{
      totalAssets: number;
      fetchedCount: number;
      failedCount: number;
      unsupportedCount: number;
      message?: string;
    }>
  > => {
    try {
      const response = await fetch("/api/prices/refresh", { method: "POST" });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        summary?: {
          totalAssets: number;
          fetchedCount: number;
          failedCount: number;
          unsupportedCount: number;
          message?: string;
        };
      };
      if (!response.ok || !body.ok || !body.summary) {
        return {
          ok: false,
          error: body.error ?? "Market price refresh failed.",
        };
      }
      await refreshWealth();
      return { ok: true, data: body.summary };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Network error while refreshing market prices.",
      };
    }
  }, [refreshWealth]);

  const approvePriceProposal = useCallback(
    async (itemId: string, overridePrice?: number): Promise<ActionResult> => {
      const { error: err } = await supabase.rpc("approve_price_update_item", {
        p_item_id: itemId,
        p_override_price: overridePrice ?? null,
      });
      if (err) return { ok: false, error: err.message };
      await refreshWealth();
      return { ok: true };
    },
    [supabase, refreshWealth]
  );

  const skipPriceProposal = useCallback(
    async (itemId: string): Promise<ActionResult> => {
      const { error: err } = await supabase.rpc("skip_price_update_item", {
        p_item_id: itemId,
      });
      if (err) return { ok: false, error: err.message };
      await refreshWealth();
      return { ok: true };
    },
    [supabase, refreshWealth]
  );

  // --- Family & Profile Actions ---
  const updateWorkspaceName = useCallback(
    async (name: string): Promise<ActionResult> => {
      const { error: err } = await supabase
        .from("families")
        .update({ name: name.trim() })
        .eq("id", initialFamilyId);
      if (err) return { ok: false, error: err.message };
      setFamily((prev) => (prev ? { ...prev, name: name.trim() } : prev));
      return { ok: true };
    },
    [supabase, initialFamilyId]
  );

  const updateProfile = useCallback(
    async (displayName: string): Promise<ActionResult> => {
      const trimmed = displayName.trim();
      const { error: err } = await supabase
        .from("profiles")
        .update({ display_name: trimmed })
        .eq("id", initialUserId);
      if (err) return { ok: false, error: err.message };
      setMembers((prev) =>
        prev.map((m) =>
          m.id === initialUserId
            ? { ...m, name: trimmed, initials: getInitials(trimmed) }
            : m
        )
      );
      return { ok: true };
    },
    [supabase, initialUserId]
  );

  const createInvite = useCallback(
    async (input: {
      role: MemberRole;
      invitedEmail?: string;
      expiresInDays?: number;
    }): Promise<ActionResult<{ url: string; expiresAt: string }>> => {
      const { data, error: err } = await supabase.rpc("create_family_invite", {
        p_role: input.role,
        p_invited_email: input.invitedEmail?.trim() || null,
        p_expires_in_days: input.expiresInDays ?? 7,
      });

      if (err || !data) {
        return { ok: false, error: err?.message ?? "Failed to create invite." };
      }

      const row = Array.isArray(data) ? data[0] : data;
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      await refreshInvites(true);
      return {
        ok: true,
        data: {
          url: `${origin}/invite/${row.raw_token}`,
          expiresAt: row.expires_at,
        },
      };
    },
    [supabase, refreshInvites]
  );

  const revokeInvite = useCallback(
    async (inviteId: string): Promise<ActionResult> => {
      const { error: err } = await supabase
        .from("family_invites")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", inviteId);
      if (err) return { ok: false, error: err.message };
      await refreshInvites(true);
      return { ok: true };
    },
    [supabase, refreshInvites]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }, [supabase, router]);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((prev) => !prev);
  }, []);

  const formatMoney = useCallback(
    (amount: number, options?: FormatINROptions) =>
      privacyMode ? MASKED_AMOUNT : formatINR(amount, options),
    [privacyMode]
  );

  const formatNavValue = useCallback(
    (amount: number) => (privacyMode ? MASKED_AMOUNT : formatNav(amount)),
    [privacyMode]
  );

  const itemSuggestions = useMemo(
    () => expenseItems.map((i) => i.name),
    [expenseItems]
  );

  const categorySuggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const def of DEFAULT_EXPENSE_CATEGORIES) {
      const norm = normalizeItemName(def);
      if (!seen.has(norm)) {
        seen.add(norm);
        list.push(def);
      }
    }
    for (const cat of expenseCategories) {
      if (!seen.has(cat.normalizedName)) {
        seen.add(cat.normalizedName);
        list.push(cat.name);
      }
    }
    return list;
  }, [expenseCategories]);

  const portfolio = useMemo(
    () =>
      computePortfolioSummary(assets, transactions, income, cashAdjustments),
    [assets, transactions, income, cashAdjustments]
  );

  const value = useMemo<AppStateContextValue>(
    () => ({
      loading,
      error,
      todayIST: initialTodayIST,
      refreshAll,
      userId: initialUserId,
      userEmail: initialUserEmail,
      family,
      workspaceName: family?.name ?? "Family Workspace",
      isAdmin,
      members,
      activeMember,
      invites,
      updateWorkspaceName,
      updateProfile,
      createInvite,
      revokeInvite,
      signOut,
      expenses,
      expenseItems,
      itemSuggestions,
      expenseCategories,
      categorySuggestions,
      addExpense,
      updateExpense,
      deleteExpense,
      canModifyExpense,
      income,
      cashAdjustments,
      assets,
      transactions,
      priceHistory,
      priceBatches,
      priceProposals,
      snapshots,
      portfolio,
      addIncome,
      deleteIncome,
      addCashAdjustment,
      deleteCashAdjustment,
      addAsset,
      recordTrade,
      recordMfPurchase,
      recordMfRedemption,
      confirmMfTransaction,
      updateManualPrice,
      triggerManualPriceRefresh,
      approvePriceProposal,
      skipPriceProposal,
      preferences,
      updatePreferences,
      privacyMode,
      togglePrivacyMode,
      formatMoney,
      formatNavValue,
      quickExpenseOpen,
      setQuickExpenseOpen,
    }),
    [
      loading,
      error,
      initialTodayIST,
      refreshAll,
      initialUserId,
      initialUserEmail,
      family,
      isAdmin,
      members,
      activeMember,
      invites,
      updateWorkspaceName,
      updateProfile,
      createInvite,
      revokeInvite,
      signOut,
      expenses,
      expenseItems,
      itemSuggestions,
      expenseCategories,
      categorySuggestions,
      addExpense,
      updateExpense,
      deleteExpense,
      canModifyExpense,
      income,
      cashAdjustments,
      assets,
      transactions,
      priceHistory,
      priceBatches,
      priceProposals,
      snapshots,
      portfolio,
      addIncome,
      deleteIncome,
      addCashAdjustment,
      deleteCashAdjustment,
      addAsset,
      recordTrade,
      recordMfPurchase,
      recordMfRedemption,
      confirmMfTransaction,
      updateManualPrice,
      triggerManualPriceRefresh,
      approvePriceProposal,
      skipPriceProposal,
      preferences,
      updatePreferences,
      privacyMode,
      togglePrivacyMode,
      formatMoney,
      formatNavValue,
      quickExpenseOpen,
    ]
  );

  return (
    <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used within AppStateProvider");
  }
  return ctx;
}
