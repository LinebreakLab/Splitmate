/**
 * Database types for SplitMate.
 *
 * These are hand-authored to match supabase/migrations. Once the CLI is set up
 * you can regenerate them with:
 *   supabase gen types typescript --local > lib/supabase/types.ts
 */

export type AccessRole = 'owner' | 'editor' | 'viewer';
export type SplitMethod = 'equal' | 'weighted' | 'exact' | 'percentage';
export type TransactionType = 'expense' | 'refund';
export type SettlementStatus = 'pending' | 'paid';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string | null; email: string | null; created_at: string };
        Insert: { id: string; display_name?: string | null; email?: string | null; created_at?: string };
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>;
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          currency: string;
          start_date: string | null;
          end_date: string | null;
          owner_id: string;
          invitation_code: string;
          guest_access_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          currency?: string;
          start_date?: string | null;
          end_date?: string | null;
          owner_id: string;
          invitation_code?: string;
          guest_access_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['events']['Insert']>;
        Relationships: [];
      };
      participants: {
        Row: {
          id: string;
          event_id: string;
          profile_id: string | null;
          display_name: string;
          email: string | null;
          access_role: AccessRole;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          profile_id?: string | null;
          display_name: string;
          email?: string | null;
          access_role?: AccessRole;
          is_active?: boolean;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['participants']['Insert']>;
        Relationships: [];
      };
      categories: {
        Row: { id: string; event_id: string; name: string; sort_order: number };
        Insert: { id?: string; event_id: string; name: string; sort_order?: number };
        Update: Partial<Database['public']['Tables']['categories']['Insert']>;
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          event_id: string;
          category_id: string | null;
          description: string;
          amount_cents: number;
          transaction_type: TransactionType;
          paid_by_participant_id: string;
          split_method: SplitMethod;
          expense_date: string | null;
          notes: string | null;
          receipt_url: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          category_id?: string | null;
          description: string;
          amount_cents: number;
          transaction_type?: TransactionType;
          paid_by_participant_id: string;
          split_method: SplitMethod;
          expense_date?: string | null;
          notes?: string | null;
          receipt_url?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['expenses']['Insert']>;
        Relationships: [];
      };
      expense_splits: {
        Row: {
          id: string;
          expense_id: string;
          participant_id: string;
          is_included: boolean;
          weight: number | null;
          exact_cents: number | null;
          percentage: number | null;
          allocated_cents: number;
        };
        Insert: {
          id?: string;
          expense_id: string;
          participant_id: string;
          is_included?: boolean;
          weight?: number | null;
          exact_cents?: number | null;
          percentage?: number | null;
          allocated_cents: number;
        };
        Update: Partial<Database['public']['Tables']['expense_splits']['Insert']>;
        Relationships: [];
      };
      settlements: {
        Row: {
          id: string;
          event_id: string;
          from_participant_id: string;
          to_participant_id: string;
          amount_cents: number;
          status: SettlementStatus;
          marked_paid_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          from_participant_id: string;
          to_participant_id: string;
          amount_cents: number;
          status?: SettlementStatus;
          marked_paid_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['settlements']['Insert']>;
        Relationships: [];
      };
      participant_groups: {
        Row: { id: string; event_id: string; name: string; created_at: string };
        Insert: { id?: string; event_id: string; name: string; created_at?: string };
        Update: Partial<Database['public']['Tables']['participant_groups']['Insert']>;
        Relationships: [];
      };
      participant_group_members: {
        Row: { group_id: string; participant_id: string };
        Insert: { group_id: string; participant_id: string };
        Update: Partial<Database['public']['Tables']['participant_group_members']['Insert']>;
        Relationships: [];
      };
      shopping_categories: {
        Row: { id: string; event_id: string; name: string; sort_order: number };
        Insert: { id?: string; event_id: string; name: string; sort_order?: number };
        Update: Partial<Database['public']['Tables']['shopping_categories']['Insert']>;
        Relationships: [];
      };
      shopping_items: {
        Row: {
          id: string;
          event_id: string;
          shopping_category_id: string | null;
          name: string;
          is_purchased: boolean;
          responsible_participant_id: string | null;
          estimated_cents: number | null;
          actual_cents: number | null;
          converted_expense_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          shopping_category_id?: string | null;
          name: string;
          is_purchased?: boolean;
          responsible_participant_id?: string | null;
          estimated_cents?: number | null;
          actual_cents?: number | null;
          converted_expense_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['shopping_items']['Insert']>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_event_member: { Args: { p_event_id: string }; Returns: boolean };
      can_edit_event: { Args: { p_event_id: string }; Returns: boolean };
      event_role: { Args: { p_event_id: string }; Returns: string };
      resolve_invitation_code: { Args: { p_code: string }; Returns: Json };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];
