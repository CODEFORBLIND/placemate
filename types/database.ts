export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.17";
  };
  public: {
    Tables: {
      users: {
        Row: {
          id: number;
          email: string;
          password_hash: string;
          is_active: boolean;
          email_verified_at: string | null;
          last_login_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          email: string;
          password_hash: string;
          is_active?: boolean;
          email_verified_at?: string | null;
          last_login_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          email?: string;
          password_hash?: string;
          is_active?: boolean;
          email_verified_at?: string | null;
          last_login_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      email_otps: {
        Row: {
          id: number;
          user_id: number;
          email: string;
          purpose: Database["public"]["Enums"]["otp_purpose"];
          code_hash: string;
          attempts: number;
          max_attempts: number;
          expires_at: string;
          consumed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: never;
          user_id: number;
          email: string;
          purpose: Database["public"]["Enums"]["otp_purpose"];
          code_hash: string;
          attempts?: number;
          max_attempts?: number;
          expires_at: string;
          consumed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: never;
          user_id?: number;
          email?: string;
          purpose?: Database["public"]["Enums"]["otp_purpose"];
          code_hash?: string;
          attempts?: number;
          max_attempts?: number;
          expires_at?: string;
          consumed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "email_otps_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      students: {
        Row: {
          id: number;
          user_id: number;
          full_name: string;
          roll_no: string;
          contact_no: string | null;
          course_name: Database["public"]["Enums"]["course"];
          enrollment_year: number;
          graduation_year: number;
          cgpa: number | null;
          backlogs: number;
          active_backlogs: number;
          preferred_roles: string[] | null;
          resume_storage_path: string | null;
          profile_status: Database["public"]["Enums"]["profile_status"];
          profile_remark: string | null;
          pc_role: Database["public"]["Enums"]["pc_role"] | null;
          profile_embedding: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          user_id: number;
          full_name: string;
          roll_no: string;
          contact_no?: string | null;
          course_name: Database["public"]["Enums"]["course"];
          enrollment_year: number;
          graduation_year: number;
          cgpa?: number | null;
          backlogs?: number;
          active_backlogs?: number;
          preferred_roles?: string[] | null;
          resume_storage_path?: string | null;
          profile_status?: Database["public"]["Enums"]["profile_status"];
          profile_remark?: string | null;
          pc_role?: Database["public"]["Enums"]["pc_role"] | null;
          profile_embedding?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          user_id?: number;
          full_name?: string;
          roll_no?: string;
          contact_no?: string | null;
          course_name?: Database["public"]["Enums"]["course"];
          enrollment_year?: number;
          graduation_year?: number;
          cgpa?: number | null;
          backlogs?: number;
          active_backlogs?: number;
          preferred_roles?: string[] | null;
          resume_storage_path?: string | null;
          profile_status?: Database["public"]["Enums"]["profile_status"];
          profile_remark?: string | null;
          pc_role?: Database["public"]["Enums"]["pc_role"] | null;
          profile_embedding?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "students_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      companies: {
        Row: {
          id: number;
          name: string;
          location: string | null;
          contact_email: string | null;
          contact_no: string | null;
          website: string | null;
          is_hiring: boolean;
          industry: string | null;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          name: string;
          location?: string | null;
          contact_email?: string | null;
          contact_no?: string | null;
          website?: string | null;
          is_hiring?: boolean;
          industry?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          name?: string;
          location?: string | null;
          contact_email?: string | null;
          contact_no?: string | null;
          website?: string | null;
          is_hiring?: boolean;
          industry?: string | null;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      jobs: {
        Row: {
          id: number;
          company_id: number;
          title: string;
          description: string;
          preferred_courses: Database["public"]["Enums"]["course"][] | null;
          is_active: boolean;
          job_type: Database["public"]["Enums"]["job_type"];
          employment_type: Database["public"]["Enums"]["employment_type"];
          ctc: string | null;
          location: string | null;
          min_cgpa: number | null;
          max_backlogs: number | null;
          application_deadline: string | null;
          job_embedding: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          company_id: number;
          title: string;
          description: string;
          preferred_courses?: Database["public"]["Enums"]["course"][] | null;
          is_active?: boolean;
          job_type: Database["public"]["Enums"]["job_type"];
          employment_type?: Database["public"]["Enums"]["employment_type"];
          ctc?: string | null;
          location?: string | null;
          min_cgpa?: number | null;
          max_backlogs?: number | null;
          application_deadline?: string | null;
          job_embedding?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          company_id?: number;
          title?: string;
          description?: string;
          preferred_courses?: Database["public"]["Enums"]["course"][] | null;
          is_active?: boolean;
          job_type?: Database["public"]["Enums"]["job_type"];
          employment_type?: Database["public"]["Enums"]["employment_type"];
          ctc?: string | null;
          location?: string | null;
          min_cgpa?: number | null;
          max_backlogs?: number | null;
          application_deadline?: string | null;
          job_embedding?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      assessments: {
        Row: {
          id: number;
          student_id: number;
          title: string;
          summary: string | null;
          score: number;
          max_score: number;
          completed_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          student_id: number;
          title: string;
          summary?: string | null;
          score: number;
          max_score: number;
          completed_at: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          student_id?: number;
          title?: string;
          summary?: string | null;
          score?: number;
          max_score?: number;
          completed_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessments_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      assessment_questions: {
        Row: {
          id: number;
          assessment_id: number;
          question_type: string;
          question_text: string;
          options: Json;
          correct_answer: string;
          explanation: string;
          user_answer: string | null;
          created_at: string;
        };
        Insert: {
          id?: never;
          assessment_id: number;
          question_type: string;
          question_text: string;
          options: Json;
          correct_answer: string;
          explanation: string;
          user_answer?: string | null;
          created_at?: string;
        };
        Update: {
          id?: never;
          assessment_id?: number;
          question_type?: string;
          question_text?: string;
          options?: Json;
          correct_answer?: string;
          explanation?: string;
          user_answer?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_questions_assessment_id_fkey";
            columns: ["assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
      applications: {
        Row: {
          id: number;
          student_id: number;
          job_id: number;
          applied_on: string;
          status: Database["public"]["Enums"]["application_status"];
          remark: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          student_id: number;
          job_id: number;
          applied_on?: string;
          status?: Database["public"]["Enums"]["application_status"];
          remark?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          student_id?: number;
          job_id?: number;
          applied_on?: string;
          status?: Database["public"]["Enums"]["application_status"];
          remark?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      offers: {
        Row: {
          id: number;
          application_id: number;
          role_offered: string;
          stipend: number | null;
          is_ppo: boolean;
          internship_duration: number | null;
          joining_date: string | null;
          offered_on: string;
          status: Database["public"]["Enums"]["offer_status"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          application_id: number;
          role_offered: string;
          stipend?: number | null;
          is_ppo?: boolean;
          internship_duration?: number | null;
          joining_date?: string | null;
          offered_on?: string;
          status?: Database["public"]["Enums"]["offer_status"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          application_id?: number;
          role_offered?: string;
          stipend?: number | null;
          is_ppo?: boolean;
          internship_duration?: number | null;
          joining_date?: string | null;
          offered_on?: string;
          status?: Database["public"]["Enums"]["offer_status"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "offers_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: true;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ];
      };
      resume_analyses: {
        Row: {
          id: number;
          student_id: number;
          resume_sha256: string;
          domain_key: string;
          rubric_version: string;
          resume_storage_path: string;
          domain_override: string | null;
          preferred_roles: string[] | null;
          status: string;
          attempts: number;
          run_after: string;
          locked_at: string | null;
          started_at: string | null;
          completed_at: string | null;
          ats_score: number | null;
          role_fit_score: number | null;
          domain_id: string | null;
          domain_source: string | null;
          domain_confidence: string | null;
          result: Json | null;
          model: string | null;
          total_tokens: number | null;
          error_code: string | null;
          error_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          student_id: number;
          resume_sha256: string;
          domain_key: string;
          rubric_version: string;
          resume_storage_path: string;
          domain_override?: string | null;
          preferred_roles?: string[] | null;
          status?: string;
          attempts?: number;
          run_after?: string;
          locked_at?: string | null;
          started_at?: string | null;
          completed_at?: string | null;
          ats_score?: number | null;
          role_fit_score?: number | null;
          domain_id?: string | null;
          domain_source?: string | null;
          domain_confidence?: string | null;
          result?: Json | null;
          model?: string | null;
          total_tokens?: number | null;
          error_code?: string | null;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: never;
          student_id?: number;
          resume_sha256?: string;
          domain_key?: string;
          rubric_version?: string;
          resume_storage_path?: string;
          domain_override?: string | null;
          preferred_roles?: string[] | null;
          status?: string;
          attempts?: number;
          run_after?: string;
          locked_at?: string | null;
          started_at?: string | null;
          completed_at?: string | null;
          ats_score?: number | null;
          role_fit_score?: number | null;
          domain_id?: string | null;
          domain_source?: string | null;
          domain_confidence?: string | null;
          result?: Json | null;
          model?: string | null;
          total_tokens?: number | null;
          error_code?: string | null;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resume_analyses_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      improvisor_reports: {
        Row: {
          id: number;
          student_id: number;
          resume_analysis_id: number | null;
          latest_assessment_id: number | null;
          report: string;
          model: string | null;
          created_at: string;
        };
        Insert: {
          id?: never;
          student_id: number;
          resume_analysis_id?: number | null;
          latest_assessment_id?: number | null;
          report: string;
          model?: string | null;
          created_at?: string;
        };
        Update: {
          id?: never;
          student_id?: number;
          resume_analysis_id?: number | null;
          latest_assessment_id?: number | null;
          report?: string;
          model?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "improvisor_reports_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "improvisor_reports_resume_analysis_id_fkey";
            columns: ["resume_analysis_id"];
            isOneToOne: false;
            referencedRelation: "resume_analyses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "improvisor_reports_latest_assessment_id_fkey";
            columns: ["latest_assessment_id"];
            isOneToOne: false;
            referencedRelation: "assessments";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      match_jobs_for_student: {
        Args: {
          p_student_id: number;
          p_limit?: number;
        };
        Returns: {
          job_id: number;
          similarity: number;
        }[];
      };
      match_students_for_job: {
        Args: {
          p_job_id: number;
          p_limit?: number;
        };
        Returns: {
          student_id: number;
          similarity: number;
        }[];
      };
    };
    Enums: {
      application_status:
        | "APPLIED"
        | "SHORTLISTED"
        | "INTERVIEWING"
        | "OFFERED"
        | "REJECTED";
      course: "MCA" | "MSC";
      employment_type: "FULL_TIME" | "INTERNSHIP";
      job_type: "REMOTE" | "ONSITE" | "HYBRID";
      offer_status: "PENDING" | "ACCEPTED" | "REJECTED";
      otp_purpose: "VERIFY_EMAIL" | "RESET_PASSWORD";
      pc_role: "MEMBER" | "COORDINATOR";
      profile_status: "DRAFT" | "PENDING_APPROVAL" | "APPROVED";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];

export type Enums<T extends keyof Database["public"]["Enums"]> =
  Database["public"]["Enums"][T];
