export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      answers: {
        Row: {
          body: string;
          created_at: string;
          featured: boolean;
          graded_at: string | null;
          graded_by: string | null;
          graded_points: number | null;
          id: number;
          member_id: string;
          question_id: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          featured?: boolean;
          graded_at?: string | null;
          graded_by?: string | null;
          graded_points?: number | null;
          id?: never;
          member_id: string;
          question_id: number;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          featured?: boolean;
          graded_at?: string | null;
          graded_by?: string | null;
          graded_points?: number | null;
          id?: never;
          member_id?: string;
          question_id?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "answers_graded_by_fkey";
            columns: ["graded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "answers_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
      badge_awards: {
        Row: {
          badge_code: string;
          created_at: string;
          id: number;
          member_id: string;
          value: number;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          badge_code: string;
          created_at?: string;
          id?: never;
          member_id: string;
          value: number;
          week_start: string;
        };
        Update: {
          badge_code?: string;
          created_at?: string;
          id?: never;
          member_id?: string;
          value?: number;
          week_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: "badge_awards_badge_code_fkey";
            columns: ["badge_code"];
            isOneToOne: false;
            referencedRelation: "badges";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "badge_awards_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      badge_runs: {
        Row: {
          ran_at: string;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          ran_at?: string;
          week_start: string;
        };
        Update: {
          ran_at?: string;
          week_start?: string;
        };
        Relationships: [];
      };
      badges: {
        Row: {
          code: string;
          description: string;
          emoji: string;
          name_ar: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          description: string;
          emoji: string;
          name_ar: string;
          sort: number;
        };
        Update: {
          code?: string;
          description?: string;
          emoji?: string;
          name_ar?: string;
          sort?: number;
        };
        Relationships: [];
      };
      challenge_entries: {
        Row: {
          body: string;
          challenge_id: number;
          created_at: string;
          member_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          challenge_id: number;
          created_at?: string;
          member_id: string;
        };
        Update: {
          body?: string;
          challenge_id?: number;
          created_at?: string;
          member_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "challenge_entries_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "challenge_entries_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      challenge_votes: {
        Row: {
          challenge_id: number;
          created_at: string;
          pick_id: string;
          voter_id: string;
        };
        ComputedFields: never;
        Insert: {
          challenge_id: number;
          created_at?: string;
          pick_id: string;
          voter_id: string;
        };
        Update: {
          challenge_id?: number;
          created_at?: string;
          pick_id?: string;
          voter_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "challenge_votes_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "challenge_votes_pick_id_fkey";
            columns: ["pick_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "challenge_votes_voter_id_fkey";
            columns: ["voter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      challenges: {
        Row: {
          answer_deadline: string | null;
          challenger_id: string;
          closed_at: string | null;
          created_at: string;
          id: number;
          opponent_id: string;
          prompt: string;
          respond_by: string;
          stake: number;
          status: Database["public"]["Enums"]["challenge_status"];
          voting_deadline: string | null;
          winner_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          answer_deadline?: string | null;
          challenger_id: string;
          closed_at?: string | null;
          created_at?: string;
          id?: never;
          opponent_id: string;
          prompt: string;
          respond_by?: string;
          stake: number;
          status?: Database["public"]["Enums"]["challenge_status"];
          voting_deadline?: string | null;
          winner_id?: string | null;
        };
        Update: {
          answer_deadline?: string | null;
          challenger_id?: string;
          closed_at?: string | null;
          created_at?: string;
          id?: never;
          opponent_id?: string;
          prompt?: string;
          respond_by?: string;
          stake?: number;
          status?: Database["public"]["Enums"]["challenge_status"];
          voting_deadline?: string | null;
          winner_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "challenges_challenger_id_fkey";
            columns: ["challenger_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "challenges_opponent_id_fkey";
            columns: ["opponent_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "challenges_winner_id_fkey";
            columns: ["winner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      hall_votes: {
        Row: {
          answer_id: number;
          created_at: string;
          hall: Database["public"]["Enums"]["hall_kind"];
          voter_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer_id: number;
          created_at?: string;
          hall: Database["public"]["Enums"]["hall_kind"];
          voter_id: string;
        };
        Update: {
          answer_id?: number;
          created_at?: string;
          hall?: Database["public"]["Enums"]["hall_kind"];
          voter_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "hall_votes_answer_id_fkey";
            columns: ["answer_id"];
            isOneToOne: false;
            referencedRelation: "answers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "hall_votes_voter_id_fkey";
            columns: ["voter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      interview_attempts: {
        Row: {
          answer: string;
          created_at: string;
          feedback: string | null;
          id: number;
          member_id: string;
          question_id: number;
          rated_at: string | null;
          rated_by: string | null;
          rating: number | null;
        };
        ComputedFields: never;
        Insert: {
          answer: string;
          created_at?: string;
          feedback?: string | null;
          id?: never;
          member_id: string;
          question_id: number;
          rated_at?: string | null;
          rated_by?: string | null;
          rating?: number | null;
        };
        Update: {
          answer?: string;
          created_at?: string;
          feedback?: string | null;
          id?: never;
          member_id?: string;
          question_id?: number;
          rated_at?: string | null;
          rated_by?: string | null;
          rating?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "interview_attempts_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interview_attempts_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "interview_questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "interview_attempts_rated_by_fkey";
            columns: ["rated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      interview_questions: {
        Row: {
          category: string;
          created_at: string;
          created_by: string | null;
          difficulty: Database["public"]["Enums"]["difficulty"];
          id: number;
          prompt: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          created_by?: string | null;
          difficulty: Database["public"]["Enums"]["difficulty"];
          id?: never;
          prompt: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          created_by?: string | null;
          difficulty?: Database["public"]["Enums"]["difficulty"];
          id?: never;
          prompt?: string;
        };
        Relationships: [
          {
            foreignKeyName: "interview_questions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      points_log: {
        Row: {
          amount: number;
          challenge_id: number | null;
          created_at: string;
          created_by: string | null;
          id: number;
          member_id: string;
          question_id: number | null;
          reason: string;
          source: Database["public"]["Enums"]["point_source"];
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          challenge_id?: number | null;
          created_at?: string;
          created_by?: string | null;
          id?: never;
          member_id: string;
          question_id?: number | null;
          reason: string;
          source: Database["public"]["Enums"]["point_source"];
        };
        Update: {
          amount?: number;
          challenge_id?: number | null;
          created_at?: string;
          created_by?: string | null;
          id?: never;
          member_id?: string;
          question_id?: number | null;
          reason?: string;
          source?: Database["public"]["Enums"]["point_source"];
        };
        Relationships: [
          {
            foreignKeyName: "points_log_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_log_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_log_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "points_log_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
      predictions: {
        Row: {
          correct: boolean | null;
          created_at: string;
          predicted_member_id: string;
          predictor_id: string;
          question_id: number;
        };
        ComputedFields: never;
        Insert: {
          correct?: boolean | null;
          created_at?: string;
          predicted_member_id: string;
          predictor_id: string;
          question_id: number;
        };
        Update: {
          correct?: boolean | null;
          created_at?: string;
          predicted_member_id?: string;
          predictor_id?: string;
          question_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: "predictions_predicted_member_id_fkey";
            columns: ["predicted_member_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "predictions_predictor_id_fkey";
            columns: ["predictor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "predictions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          best_run: number;
          created_at: string;
          id: string;
          must_change_password: boolean;
          nickname: string | null;
          prediction_bonuses: number;
          role: Database["public"]["Enums"]["app_role"];
          username: string;
        };
        ComputedFields: never;
        Insert: {
          best_run?: number;
          created_at?: string;
          id: string;
          must_change_password?: boolean;
          nickname?: string | null;
          prediction_bonuses?: number;
          role?: Database["public"]["Enums"]["app_role"];
          username: string;
        };
        Update: {
          best_run?: number;
          created_at?: string;
          id?: string;
          must_change_password?: boolean;
          nickname?: string | null;
          prediction_bonuses?: number;
          role?: Database["public"]["Enums"]["app_role"];
          username?: string;
        };
        Relationships: [];
      };
      questions: {
        Row: {
          answer_deadline: string;
          best_answer_id: number | null;
          created_at: string;
          created_by: string | null;
          finalized_at: string | null;
          id: number;
          needs_tiebreak: boolean;
          prompt: string;
          question_date: string;
          voting_deadline: string;
        };
        ComputedFields: never;
        Insert: {
          answer_deadline: string;
          best_answer_id?: number | null;
          created_at?: string;
          created_by?: string | null;
          finalized_at?: string | null;
          id?: never;
          needs_tiebreak?: boolean;
          prompt: string;
          question_date: string;
          voting_deadline: string;
        };
        Update: {
          answer_deadline?: string;
          best_answer_id?: number | null;
          created_at?: string;
          created_by?: string | null;
          finalized_at?: string | null;
          id?: never;
          needs_tiebreak?: boolean;
          prompt?: string;
          question_date?: string;
          voting_deadline?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_best_answer_fk";
            columns: ["best_answer_id"];
            isOneToOne: false;
            referencedRelation: "answers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "questions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      quotes: {
        Row: {
          answer_id: number;
          created_at: string;
          picked_by: string | null;
          quote_date: string;
          quote_text: string;
        };
        ComputedFields: never;
        Insert: {
          answer_id: number;
          created_at?: string;
          picked_by?: string | null;
          quote_date: string;
          quote_text: string;
        };
        Update: {
          answer_id?: number;
          created_at?: string;
          picked_by?: string | null;
          quote_date?: string;
          quote_text?: string;
        };
        Relationships: [
          {
            foreignKeyName: "quotes_answer_id_fkey";
            columns: ["answer_id"];
            isOneToOne: false;
            referencedRelation: "answers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quotes_picked_by_fkey";
            columns: ["picked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      scores: {
        Row: {
          member_id: string;
          total: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          member_id: string;
          total?: number;
          updated_at?: string;
        };
        Update: {
          member_id?: string;
          total?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scores_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      seasons: {
        Row: {
          created_at: string;
          created_by: string | null;
          ends_on: string;
          id: number;
          name: string;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          ends_on: string;
          id?: never;
          name: string;
          starts_on: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          ends_on?: string;
          id?: never;
          name?: string;
          starts_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "seasons_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      votes: {
        Row: {
          answer_id: number;
          created_at: string;
          question_id: number;
          voter_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer_id: number;
          created_at?: string;
          question_id: number;
          voter_id: string;
        };
        Update: {
          answer_id?: number;
          created_at?: string;
          question_id?: number;
          voter_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "votes_answer_id_fkey";
            columns: ["answer_id"];
            isOneToOne: false;
            referencedRelation: "answers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "votes_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "votes_voter_id_fkey";
            columns: ["voter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      _finalize_question: { Args: { p_question: number }; Returns: undefined };
      _log_points: {
        Args: {
          p_amount: number;
          p_by?: string;
          p_challenge?: number;
          p_member: string;
          p_question?: number;
          p_reason: string;
          p_source: Database["public"]["Enums"]["point_source"];
        };
        Returns: undefined;
      };
      _require_staff: { Args: Record<PropertyKey, never>; Returns: undefined };
      _settle_challenge: {
        Args: { p_challenge: number; p_note: string; p_winner: string };
        Returns: undefined;
      };
      add_points: {
        Args: { p_amount: number; p_member: string; p_reason: string };
        Returns: undefined;
      };
      best_answer_wins: { Args: { p_member: string }; Returns: number };
      best_answers: {
        Args: { p_limit?: number; p_member?: string };
        Returns: {
          answer_id: number;
          author_id: string;
          author_name: string;
          author_username: string;
          body: string;
          prompt: string;
          question_date: string;
          question_id: number;
          votes: number;
        }[];
      };
      break_tie: { Args: { p_answer: number; p_question: number }; Returns: undefined };
      cairo_midnight: { Args: { d: string }; Returns: string };
      cairo_today: { Args: Record<PropertyKey, never>; Returns: string };
      cast_vote: { Args: { p_answer: number }; Returns: undefined };
      compute_badges: { Args: { p_week: string }; Returns: undefined };
      create_challenge: {
        Args: { p_opponent: string; p_prompt: string; p_stake: number };
        Returns: number;
      };
      current_streaks: {
        Args: Record<PropertyKey, never>;
        Returns: {
          member_id: string;
          nickname: string;
          streak: number;
          username: string;
        }[];
      };
      feature_answer: { Args: { p_answer: number; p_featured: boolean }; Returns: undefined };
      featured_answers: {
        Args: { p_member: string };
        Returns: {
          answer_id: number;
          body: string;
          prompt: string;
          question_date: string;
        }[];
      };
      finalize_due_questions: { Args: Record<PropertyKey, never>; Returns: undefined };
      grade_answer: {
        Args: { p_answer: number; p_note?: string; p_points: number };
        Returns: undefined;
      };
      hall_rankings: {
        Args: { p_hall: Database["public"]["Enums"]["hall_kind"]; p_limit?: number };
        Returns: {
          answer_id: number;
          author_id: string;
          author_name: string;
          author_username: string;
          body: string;
          my_hall: Database["public"]["Enums"]["hall_kind"];
          prompt: string;
          question_date: string;
          votes: number;
        }[];
      };
      hall_vote: {
        Args: { p_answer: number; p_hall: Database["public"]["Enums"]["hall_kind"] };
        Returns: undefined;
      };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      leaderboard: {
        Args: { p_from?: string; p_to?: string };
        Returns: {
          member_id: string;
          nickname: string;
          points: number;
          rank: number;
          role: Database["public"]["Enums"]["app_role"];
          username: string;
        }[];
      };
      make_prediction: { Args: { p_member: string; p_question: number }; Returns: undefined };
      mark_password_changed: { Args: Record<PropertyKey, never>; Returns: undefined };
      pick_quote: {
        Args: { p_answer: number; p_date?: string; p_text: string };
        Returns: undefined;
      };
      question_answers: {
        Args: { p_question: number };
        Returns: {
          author_id: string;
          author_name: string;
          author_username: string;
          body: string;
          featured: boolean;
          graded_points: number;
          id: number;
          is_best: boolean;
          is_mine: boolean;
          my_hall: Database["public"]["Enums"]["hall_kind"];
          votes: number;
        }[];
      };
      rate_interview: {
        Args: { p_attempt: number; p_feedback: string; p_rating: number };
        Returns: undefined;
      };
      recompute_voting_deadlines: { Args: Record<PropertyKey, never>; Returns: undefined };
      respond_challenge: { Args: { p_accept: boolean; p_challenge: number }; Returns: undefined };
      set_role: {
        Args: { p_member: string; p_role: Database["public"]["Enums"]["app_role"] };
        Returns: undefined;
      };
      submit_challenge_entry: { Args: { p_body: string; p_challenge: number }; Returns: undefined };
      tick: { Args: Record<PropertyKey, never>; Returns: undefined };
      tick_challenges: { Args: Record<PropertyKey, never>; Returns: undefined };
      vote_challenge: { Args: { p_challenge: number; p_pick: string }; Returns: undefined };
      week_start: { Args: { d: string }; Returns: string };
    };
    Enums: {
      app_role: "admin" | "hr" | "member";
      challenge_status: "pending" | "declined" | "expired" | "answering" | "voting" | "closed";
      difficulty: "easy" | "medium" | "hard";
      hall_kind: "fame" | "shame";
      point_source: "manual" | "streak_bonus" | "prediction" | "challenge";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "hr", "member"],
      challenge_status: ["pending", "declined", "expired", "answering", "voting", "closed"],
      difficulty: ["easy", "medium", "hard"],
      hall_kind: ["fame", "shame"],
      point_source: ["manual", "streak_bonus", "prediction", "challenge"],
    },
  },
} as const;
