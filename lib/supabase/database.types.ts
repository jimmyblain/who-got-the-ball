/**
 * Database types for the new tables, from Supabase's type generator run against
 * the dev database (Jan 1 2027). The archived v1 tables (profiles, sessions,
 * check_ins, ...) are left out on purpose so nothing new builds on them.
 *
 * Regenerate after a migration with the Supabase MCP `generate_typescript_types`
 * or `npx supabase gen types typescript --project-id oaqbghxdopbfsmbzltxi`,
 * then drop the v1 tables again.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.1";
  };
  public: {
    Tables: {
      teams: {
        Row: { created_at: string; email_reminders: boolean; id: string; timezone: string };
        Insert: { created_at?: string; email_reminders?: boolean; id?: string; timezone?: string };
        Update: { created_at?: string; email_reminders?: boolean; id?: string; timezone?: string };
        Relationships: [];
      };
      team_users: {
        Row: { created_at: string; team_id: string; user_id: string };
        Insert: { created_at?: string; team_id: string; user_id: string };
        Update: { created_at?: string; team_id?: string; user_id?: string };
        Relationships: [
          {
            foreignKeyName: "team_users_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      partners: {
        Row: { name: string; slot: number; team_id: string; user_id: string | null };
        Insert: { name: string; slot: number; team_id: string; user_id?: string | null };
        Update: { name?: string; slot?: number; team_id?: string; user_id?: string | null };
        Relationships: [
          {
            foreignKeyName: "partners_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      custom_categories: {
        Row: { created_at: string; id: string; name: string; team_id: string };
        Insert: { created_at?: string; id?: string; name: string; team_id: string };
        Update: { created_at?: string; id?: string; name?: string; team_id?: string };
        Relationships: [
          {
            foreignKeyName: "custom_categories_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      custom_scenarios: {
        Row: {
          category_slug: string | null;
          created_at: string;
          custom_category_id: string | null;
          id: string;
          team_id: string;
          text: string;
        };
        Insert: {
          category_slug?: string | null;
          created_at?: string;
          custom_category_id?: string | null;
          id?: string;
          team_id: string;
          text: string;
        };
        Update: {
          category_slug?: string | null;
          created_at?: string;
          custom_category_id?: string | null;
          id?: string;
          team_id?: string;
          text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "custom_scenarios_custom_category_id_team_id_fkey";
            columns: ["custom_category_id", "team_id"];
            isOneToOne: false;
            referencedRelation: "custom_categories";
            referencedColumns: ["id", "team_id"];
          },
          {
            foreignKeyName: "custom_scenarios_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      conversations: {
        Row: {
          category_slug: string | null;
          completed_at: string | null;
          created_at: string;
          custom_category_id: string | null;
          custom_scenario_id: string | null;
          id: string;
          scenario_id: string | null;
          team_id: string;
          topic_text: string;
        };
        Insert: {
          category_slug?: string | null;
          completed_at?: string | null;
          created_at?: string;
          custom_category_id?: string | null;
          custom_scenario_id?: string | null;
          id?: string;
          scenario_id?: string | null;
          team_id: string;
          topic_text: string;
        };
        Update: {
          category_slug?: string | null;
          completed_at?: string | null;
          created_at?: string;
          custom_category_id?: string | null;
          custom_scenario_id?: string | null;
          id?: string;
          scenario_id?: string | null;
          team_id?: string;
          topic_text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "conversations_custom_category_id_team_id_fkey";
            columns: ["custom_category_id", "team_id"];
            isOneToOne: false;
            referencedRelation: "custom_categories";
            referencedColumns: ["id", "team_id"];
          },
          {
            foreignKeyName: "conversations_custom_scenario_id_team_id_fkey";
            columns: ["custom_scenario_id", "team_id"];
            isOneToOne: false;
            referencedRelation: "custom_scenarios";
            referencedColumns: ["id", "team_id"];
          },
          {
            foreignKeyName: "conversations_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_answers: {
        Row: {
          conversation_id: string;
          created_at: string;
          help: string[];
          slot: number;
          team_id: string;
          who: string;
          why: string[];
        };
        Insert: {
          conversation_id: string;
          created_at?: string;
          help?: string[];
          slot: number;
          team_id: string;
          who: string;
          why?: string[];
        };
        Update: {
          conversation_id?: string;
          created_at?: string;
          help?: string[];
          slot?: number;
          team_id?: string;
          who?: string;
          why?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "conversation_answers_conversation_id_team_id_fkey";
            columns: ["conversation_id", "team_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id", "team_id"];
          },
        ];
      };
      balls: {
        Row: {
          checkin_frequency: string | null;
          checkin_time: string | null;
          checkin_weekday: number | null;
          closed_at: string | null;
          conversation_id: string | null;
          created_at: string;
          id: string;
          team_id: string;
          timezone: string | null;
          topic_text: string;
        };
        Insert: {
          checkin_frequency?: string | null;
          checkin_time?: string | null;
          checkin_weekday?: number | null;
          closed_at?: string | null;
          conversation_id?: string | null;
          created_at?: string;
          id?: string;
          team_id: string;
          timezone?: string | null;
          topic_text: string;
        };
        Update: {
          checkin_frequency?: string | null;
          checkin_time?: string | null;
          checkin_weekday?: number | null;
          closed_at?: string | null;
          conversation_id?: string | null;
          created_at?: string;
          id?: string;
          team_id?: string;
          timezone?: string | null;
          topic_text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "balls_conversation_id_team_id_fkey";
            columns: ["conversation_id", "team_id"];
            isOneToOne: false;
            referencedRelation: "conversations";
            referencedColumns: ["id", "team_id"];
          },
          {
            foreignKeyName: "balls_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      ball_holders: {
        Row: {
          ball_id: string;
          ended_at: string | null;
          id: string;
          slot: number;
          started_at: string;
          team_id: string;
        };
        Insert: {
          ball_id: string;
          ended_at?: string | null;
          id?: string;
          slot: number;
          started_at?: string;
          team_id: string;
        };
        Update: {
          ball_id?: string;
          ended_at?: string | null;
          id?: string;
          slot?: number;
          started_at?: string;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ball_holders_ball_id_team_id_fkey";
            columns: ["ball_id", "team_id"];
            isOneToOne: false;
            referencedRelation: "balls";
            referencedColumns: ["id", "team_id"];
          },
        ];
      };
      ball_check_ins: {
        Row: { ball_id: string; checked_in_at: string; id: string; owner_changed: boolean; team_id: string };
        Insert: {
          ball_id: string;
          checked_in_at?: string;
          id?: string;
          owner_changed: boolean;
          team_id: string;
        };
        Update: {
          ball_id?: string;
          checked_in_at?: string;
          id?: string;
          owner_changed?: boolean;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ball_check_ins_ball_id_team_id_fkey";
            columns: ["ball_id", "team_id"];
            isOneToOne: false;
            referencedRelation: "balls";
            referencedColumns: ["id", "team_id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_team: {
        Args: { name_a: string; name_b: string; tz?: string };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];

/** Row type for a table, e.g. `Tables<"balls">`. */
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];
