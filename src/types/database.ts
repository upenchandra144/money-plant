export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          avatar_url?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      families: {
        Row: {
          id: string;
          name: string;
          currency: string;
          timezone: string;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          currency?: string;
          timezone?: string;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          currency?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      family_members: {
        Row: {
          id: string;
          family_id: string;
          user_id: string;
          role: "Admin" | "Member";
          joined_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          user_id: string;
          role?: "Admin" | "Member";
          joined_at?: string;
        };
        Update: {
          role?: "Admin" | "Member";
        };
        Relationships: [
          {
            foreignKeyName: "family_members_family_id_fkey";
            columns: ["family_id"];
            isOneToOne: false;
            referencedRelation: "families";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "family_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      family_invites: {
        Row: {
          id: string;
          family_id: string;
          token_hash: string;
          role: "Admin" | "Member";
          invited_email: string | null;
          created_by: string;
          expires_at: string;
          used_at: string | null;
          used_by: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          token_hash: string;
          role?: "Admin" | "Member";
          invited_email?: string | null;
          created_by: string;
          expires_at?: string;
          used_at?: string | null;
          used_by?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          revoked_at?: string | null;
          used_at?: string | null;
          used_by?: string | null;
        };
        Relationships: [];
      };
      expense_items: {
        Row: {
          id: string;
          family_id: string;
          name: string;
          normalized_name: string;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          name: string;
          created_by: string;
          created_at?: string;
        };
        Update: {
          name?: string;
        };
        Relationships: [];
      };
      expense_categories: {
        Row: {
          id: string;
          family_id: string;
          name: string;
          normalized_name: string;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          name: string;
          created_by: string;
          created_at?: string;
        };
        Update: {
          name?: string;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          family_id: string;
          expense_date: string;
          item_id: string | null;
          item_name: string;
          category_id: string | null;
          category: string | null;
          amount: string | number;
          paid_by: string;
          expense_type: "Personal" | "Family / Shared";
          note: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          expense_date: string;
          item_id?: string | null;
          item_name: string;
          category_id?: string | null;
          category?: string | null;
          amount: number | string;
          paid_by: string;
          expense_type: "Personal" | "Family / Shared";
          note?: string | null;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          expense_date?: string;
          item_id?: string | null;
          item_name?: string;
          category_id?: string | null;
          category?: string | null;
          amount?: number | string;
          paid_by?: string;
          expense_type?: "Personal" | "Family / Shared";
          note?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      income_entries: {
        Row: {
          id: string;
          user_id: string;
          income_date: string;
          amount: string | number;
          source: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          income_date: string;
          amount: number | string;
          source: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          income_date?: string;
          amount?: number | string;
          source?: string;
          note?: string | null;
        };
        Relationships: [];
      };
      cash_adjustments: {
        Row: {
          id: string;
          user_id: string;
          adjustment_date: string;
          amount: string | number;
          kind: "Opening Balance" | "Deposit" | "Withdrawal" | "Adjustment";
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          adjustment_date: string;
          amount: number | string;
          kind: "Opening Balance" | "Deposit" | "Withdrawal" | "Adjustment";
          note?: string | null;
          created_at?: string;
        };
        Update: {
          adjustment_date?: string;
          amount?: number | string;
          kind?: "Opening Balance" | "Deposit" | "Withdrawal" | "Adjustment";
          note?: string | null;
        };
        Relationships: [];
      };
      assets: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          asset_type: "NSE Stock" | "BSE Stock" | "ETF" | "Mutual Fund";
          plan_option:
            | "Direct Growth"
            | "Regular Growth"
            | "Direct IDCW"
            | "Regular IDCW"
            | "Other"
            | null;
          exchange: string | null;
          symbol: string;
          market_symbol: string | null;
          scheme_code: string | null;
          isin: string | null;
          current_price: string | number;
          price_updated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          asset_type: "NSE Stock" | "BSE Stock" | "ETF" | "Mutual Fund";
          plan_option?:
            | "Direct Growth"
            | "Regular Growth"
            | "Direct IDCW"
            | "Regular IDCW"
            | "Other"
            | null;
          exchange?: string | null;
          symbol: string;
          market_symbol?: string | null;
          scheme_code?: string | null;
          isin?: string | null;
          current_price?: number | string;
          price_updated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          asset_type?: "NSE Stock" | "BSE Stock" | "ETF" | "Mutual Fund";
          plan_option?:
            | "Direct Growth"
            | "Regular Growth"
            | "Direct IDCW"
            | "Regular IDCW"
            | "Other"
            | null;
          exchange?: string | null;
          symbol?: string;
          market_symbol?: string | null;
          scheme_code?: string | null;
          isin?: string | null;
          current_price?: number | string;
          price_updated_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      investment_transactions: {
        Row: {
          id: string;
          user_id: string;
          asset_id: string;
          tx_date: string;
          allotment_date: string | null;
          tx_type: "Buy" | "Sell";
          quantity: string | number;
          estimated_quantity: string | number | null;
          executed_price: string | number;
          gross_amount: string | number | null;
          charges: string | number;
          net_amount: string | number | null;
          is_confirmed: boolean;
          realised_pnl: string | number | null;
          idempotency_key: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          asset_id: string;
          tx_date: string;
          allotment_date?: string | null;
          tx_type: "Buy" | "Sell";
          quantity: number | string;
          estimated_quantity?: number | string | null;
          executed_price: number | string;
          gross_amount?: number | string | null;
          charges?: number | string;
          net_amount?: number | string | null;
          is_confirmed?: boolean;
          realised_pnl?: number | string | null;
          idempotency_key: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          note?: string | null;
        };
        Relationships: [];
      };
      price_history: {
        Row: {
          id: string;
          user_id: string;
          asset_id: string;
          price: string | number;
          valuation_date: string;
          source: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          asset_id: string;
          price: number | string;
          valuation_date: string;
          source?: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          note?: string | null;
        };
        Relationships: [];
      };
      portfolio_snapshots: {
        Row: {
          id: string;
          user_id: string;
          snapshot_date: string;
          cash_balance: string | number;
          investment_value: string | number;
          total_invested: string | number;
          net_worth: string | number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          snapshot_date: string;
          cash_balance: number | string;
          investment_value: number | string;
          total_invested: number | string;
          net_worth: number | string;
          created_at?: string;
        };
        Update: {
          cash_balance?: number | string;
          investment_value?: number | string;
          total_invested?: number | string;
          net_worth?: number | string;
        };
        Relationships: [];
      };
      price_update_batches: {
        Row: {
          id: string;
          user_id: string;
          source: string;
          trigger_type: "Scheduled" | "Manual";
          status: "Running" | "Pending" | "Completed" | "Partial" | "Failed";
          scheduled_key: string | null;
          total_assets: number;
          fetched_count: number;
          failed_count: number;
          error_summary: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          source?: string;
          trigger_type: "Scheduled" | "Manual";
          status?: "Running" | "Pending" | "Completed" | "Partial" | "Failed";
          scheduled_key?: string | null;
          total_assets?: number;
          fetched_count?: number;
          failed_count?: number;
          error_summary?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: {
          status?: "Running" | "Pending" | "Completed" | "Partial" | "Failed";
          total_assets?: number;
          fetched_count?: number;
          failed_count?: number;
          error_summary?: string | null;
          completed_at?: string | null;
        };
        Relationships: [];
      };
      price_update_items: {
        Row: {
          id: string;
          batch_id: string;
          user_id: string;
          asset_id: string;
          previous_price: string | number;
          proposed_price: string | number | null;
          previous_price_date: string | null;
          proposed_price_date: string | null;
          provider: "Yahoo Finance" | "MFapi.in" | "Manual" | "Unsupported";
          provider_symbol: string | null;
          freshness_status: "Fresh" | "Stale" | "Unsupported" | "Failed";
          status:
            | "Pending"
            | "Approved"
            | "Edited"
            | "Skipped"
            | "Failed"
            | "Unsupported";
          error_message: string | null;
          approved_price: string | number | null;
          approved_at: string | null;
          fetched_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          batch_id: string;
          user_id: string;
          asset_id: string;
          previous_price: number | string;
          proposed_price?: number | string | null;
          previous_price_date?: string | null;
          proposed_price_date?: string | null;
          provider: "Yahoo Finance" | "MFapi.in" | "Manual" | "Unsupported";
          provider_symbol?: string | null;
          freshness_status?: "Fresh" | "Stale" | "Unsupported" | "Failed";
          status?:
            | "Pending"
            | "Approved"
            | "Edited"
            | "Skipped"
            | "Failed"
            | "Unsupported";
          error_message?: string | null;
          approved_price?: number | string | null;
          approved_at?: string | null;
          fetched_at?: string;
          created_at?: string;
        };
        Update: {
          status?:
            | "Pending"
            | "Approved"
            | "Edited"
            | "Skipped"
            | "Failed"
            | "Unsupported";
          approved_price?: number | string | null;
          approved_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_my_family_id: {
        Args: Record<PropertyKey, never>;
        Returns: string | null;
      };
      is_family_admin: {
        Args: { p_family_id: string };
        Returns: boolean;
      };
      create_family_workspace: {
        Args: { p_name: string };
        Returns: string;
      };
      create_family_invite: {
        Args: {
          p_role?: "Admin" | "Member";
          p_invited_email?: string | null;
          p_expires_in_days?: number;
        };
        Returns: {
          invite_id: string;
          raw_token: string;
          expires_at: string;
          role: "Admin" | "Member";
          invited_email: string | null;
        }[];
      };
      get_invite_preview: {
        Args: { p_token: string };
        Returns: {
          valid: boolean;
          reason: string | null;
          family_name: string | null;
          role: string | null;
          email_restricted: boolean;
          expires_at: string | null;
        }[];
      };
      accept_family_invite: {
        Args: { p_token: string };
        Returns: string;
      };
      record_investment_transaction: {
        Args: {
          p_asset_id: string;
          p_tx_date: string;
          p_tx_type: "Buy" | "Sell";
          p_quantity: number;
          p_executed_price: number;
          p_idempotency_key: string;
          p_note?: string | null;
        };
        Returns: Database["public"]["Tables"]["investment_transactions"]["Row"];
      };
      record_mf_purchase: {
        Args: {
          p_asset_id: string;
          p_purchase_date: string;
          p_total_amount_debited: number;
          p_applicable_nav: number;
          p_charges?: number;
          p_actual_units?: number | null;
          p_allotment_date?: string | null;
          p_idempotency_key: string;
          p_note?: string | null;
        };
        Returns: Database["public"]["Tables"]["investment_transactions"]["Row"];
      };
      record_mf_redemption: {
        Args: {
          p_asset_id: string;
          p_redemption_date: string;
          p_units_redeemed: number;
          p_applicable_nav: number;
          p_exit_load_charges?: number;
          p_actual_proceeds?: number | null;
          p_idempotency_key: string;
          p_note?: string | null;
        };
        Returns: Database["public"]["Tables"]["investment_transactions"]["Row"];
      };
      confirm_mutual_fund_transaction: {
        Args: {
          p_tx_id: string;
          p_allotment_date?: string | null;
          p_applicable_nav?: number | null;
          p_actual_units?: number | null;
          p_charges?: number | null;
          p_actual_proceeds?: number | null;
          p_note?: string | null;
        };
        Returns: Database["public"]["Tables"]["investment_transactions"]["Row"];
      };
      update_asset_manual_price: {
        Args: {
          p_asset_id: string;
          p_price: number;
          p_valuation_date: string;
          p_note?: string | null;
        };
        Returns: Database["public"]["Tables"]["price_history"]["Row"];
      };
      refresh_portfolio_snapshot: {
        Args: { p_snapshot_date?: string };
        Returns: Database["public"]["Tables"]["portfolio_snapshots"]["Row"];
      };
      approve_price_update_item: {
        Args: { p_item_id: string; p_override_price?: number | null };
        Returns: Database["public"]["Tables"]["price_update_items"]["Row"];
      };
      skip_price_update_item: {
        Args: { p_item_id: string };
        Returns: Database["public"]["Tables"]["price_update_items"]["Row"];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
