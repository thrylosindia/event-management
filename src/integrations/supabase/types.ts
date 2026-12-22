export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      admin_activity_log: {
        Row: {
          actor_email: string | null
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          operation: string
          row_key: string | null
          table_name: string
        }
        Insert: {
          actor_email?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          operation: string
          row_key?: string | null
          table_name: string
        }
        Update: {
          actor_email?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          operation?: string
          row_key?: string | null
          table_name?: string
        }
        Relationships: []
      }
      admin_decisions: {
        Row: {
          action: string
          actor: string | null
          created_at: string
          id: string
          meta: Json
          reason: string
          target: string | null
        }
        Insert: {
          action: string
          actor?: string | null
          created_at?: string
          id?: string
          meta?: Json
          reason: string
          target?: string | null
        }
        Update: {
          action?: string
          actor?: string | null
          created_at?: string
          id?: string
          meta?: Json
          reason?: string
          target?: string | null
        }
        Relationships: []
      }
      announcements: {
        Row: {
          archived: boolean
          created_at: string | null
          date: string | null
          description: string
          display_order: number | null
          highlight: boolean | null
          id: string
          link_label: string | null
          link_url: string | null
          title: string
          updated_at: string | null
        }
        Insert: {
          archived?: boolean
          created_at?: string | null
          date?: string | null
          description: string
          display_order?: number | null
          highlight?: boolean | null
          id?: string
          link_label?: string | null
          link_url?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          archived?: boolean
          created_at?: string | null
          date?: string | null
          description?: string
          display_order?: number | null
          highlight?: boolean | null
          id?: string
          link_label?: string | null
          link_url?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      attendance_records: {
        Row: {
          created_at: string
          id: string
          is_present: boolean
          marked_at: string
          member_id: string | null
          member_name: string
          room: string | null
          scanned_by: string | null
          session_id: string
          team_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_present?: boolean
          marked_at?: string
          member_id?: string | null
          member_name: string
          room?: string | null
          scanned_by?: string | null
          session_id: string
          team_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_present?: boolean
          marked_at?: string
          member_id?: string | null
          member_name?: string
          room?: string | null
          scanned_by?: string | null
          session_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "attendance_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "public_teams"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "attendance_records_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["team_id"]
          },
        ]
      }
      attendance_rooms: {
        Row: {
          active: boolean
          capacity: number
          created_at: string
          display_order: number
          id: string
          name: string
          slot_label: string | null
        }
        Insert: {
          active?: boolean
          capacity?: number
          created_at?: string
          display_order?: number
          id?: string
          name: string
          slot_label?: string | null
        }
        Update: {
          active?: boolean
          capacity?: number
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          slot_label?: string | null
        }
        Relationships: []
      }
      attendance_scan_slots: {
        Row: {
          active: boolean
          created_at: string
          display_order: number
          ends_at: string
          id: string
          label: string
          starts_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_order?: number
          ends_at: string
          id?: string
          label: string
          starts_at: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_order?: number
          ends_at?: string
          id?: string
          label?: string
          starts_at?: string
        }
        Relationships: []
      }
      attendance_sessions: {
        Row: {
          created_at: string
          id: string
          last_scanned_at: string | null
          scan_count: number
          team_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_scanned_at?: string | null
          scan_count?: number
          team_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_scanned_at?: string | null
          scan_count?: number
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_sessions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "public_teams"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "attendance_sessions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["team_id"]
          },
        ]
      }
      attendance_slot_scans: {
        Row: {
          id: string
          member_id: string
          member_name: string
          room: string | null
          scanned_at: string
          scanned_by: string | null
          slot_id: string
          team_id: string
        }
        Insert: {
          id?: string
          member_id: string
          member_name: string
          room?: string | null
          scanned_at?: string
          scanned_by?: string | null
          slot_id: string
          team_id: string
        }
        Update: {
          id?: string
          member_id?: string
          member_name?: string
          room?: string | null
          scanned_at?: string
          scanned_by?: string | null
          slot_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_slot_scans_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "attendance_scan_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_staff: {
        Row: {
          created_at: string
          email: string
          id: string
          label: string | null
          portal: string
          room: string | null
          sections: string[]
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          label?: string | null
          portal?: string
          room?: string | null
          sections?: string[]
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          label?: string | null
          portal?: string
          room?: string | null
          sections?: string[]
        }
        Relationships: []
      }
      broadcast_assets: {
        Row: {
          created_at: string
          created_by: string | null
          favorite: boolean
          id: string
          kind: string
          metadata: Json
          mime_type: string | null
          size_bytes: number | null
          title: string
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          favorite?: boolean
          id?: string
          kind?: string
          metadata?: Json
          mime_type?: string | null
          size_bytes?: number | null
          title: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          favorite?: boolean
          id?: string
          kind?: string
          metadata?: Json
          mime_type?: string | null
          size_bytes?: number | null
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      broadcast_audit: {
        Row: {
          action: string
          actor: string | null
          created_at: string
          detail: string | null
          id: string
          meta: Json
        }
        Insert: {
          action: string
          actor?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          meta?: Json
        }
        Update: {
          action?: string
          actor?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          meta?: Json
        }
        Relationships: []
      }
      broadcast_camera_access: {
        Row: {
          access_code: string
          camera_id: string
          claim_expires_at: string | null
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          access_code: string
          camera_id: string
          claim_expires_at?: string | null
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          access_code?: string
          camera_id?: string
          claim_expires_at?: string | null
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_camera_access_camera_id_fkey"
            columns: ["camera_id"]
            isOneToOne: true
            referencedRelation: "broadcast_cameras"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_cameras: {
        Row: {
          assigned_operator_email: string | null
          assigned_operator_name: string | null
          battery: number | null
          created_at: string
          device_name: string | null
          enabled: boolean
          facing: string | null
          fps: number | null
          id: string
          is_live: boolean
          last_seen: string | null
          mic_muted: boolean
          name: string
          ndi_source_name: string | null
          network: string | null
          operator_email: string | null
          operator_name: string | null
          resolution: string | null
          scene_name: string | null
          slot: number
          streaming: boolean
          updated_at: string
        }
        Insert: {
          assigned_operator_email?: string | null
          assigned_operator_name?: string | null
          battery?: number | null
          created_at?: string
          device_name?: string | null
          enabled?: boolean
          facing?: string | null
          fps?: number | null
          id?: string
          is_live?: boolean
          last_seen?: string | null
          mic_muted?: boolean
          name: string
          ndi_source_name?: string | null
          network?: string | null
          operator_email?: string | null
          operator_name?: string | null
          resolution?: string | null
          scene_name?: string | null
          slot: number
          streaming?: boolean
          updated_at?: string
        }
        Update: {
          assigned_operator_email?: string | null
          assigned_operator_name?: string | null
          battery?: number | null
          created_at?: string
          device_name?: string | null
          enabled?: boolean
          facing?: string | null
          fps?: number | null
          id?: string
          is_live?: boolean
          last_seen?: string | null
          mic_muted?: boolean
          name?: string
          ndi_source_name?: string | null
          network?: string | null
          operator_email?: string | null
          operator_name?: string | null
          resolution?: string | null
          scene_name?: string | null
          slot?: number
          streaming?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_graphics: {
        Row: {
          active: boolean
          created_at: string
          display_order: number
          id: string
          name: string
          payload: Json
          template: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          name: string
          payload?: Json
          template: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          payload?: Json
          template?: string
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_obs: {
        Row: {
          connected: boolean
          current_scene: string | null
          id: string
          last_seen: string | null
          preview_scene: string | null
          recording: boolean
          scenes: Json
          stats: Json
          stream_started_at: string | null
          streaming: boolean
          updated_at: string
        }
        Insert: {
          connected?: boolean
          current_scene?: string | null
          id?: string
          last_seen?: string | null
          preview_scene?: string | null
          recording?: boolean
          scenes?: Json
          stats?: Json
          stream_started_at?: string | null
          streaming?: boolean
          updated_at?: string
        }
        Update: {
          connected?: boolean
          current_scene?: string | null
          id?: string
          last_seen?: string | null
          preview_scene?: string | null
          recording?: boolean
          scenes?: Json
          stats?: Json
          stream_started_at?: string | null
          streaming?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_obs_commands: {
        Row: {
          command: string
          created_at: string
          id: string
          issued_by: string | null
          payload: Json
          result: Json | null
          status: string
          updated_at: string
        }
        Insert: {
          command: string
          created_at?: string
          id?: string
          issued_by?: string | null
          payload?: Json
          result?: Json | null
          status?: string
          updated_at?: string
        }
        Update: {
          command?: string
          created_at?: string
          id?: string
          issued_by?: string | null
          payload?: Json
          result?: Json | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_sessions: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          ends_at: string | null
          id: string
          room: string | null
          speaker_name: string | null
          starts_at: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          ends_at?: string | null
          id?: string
          room?: string | null
          speaker_name?: string | null
          starts_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          ends_at?: string | null
          id?: string
          room?: string | null
          speaker_name?: string | null
          starts_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_speakers: {
        Row: {
          bio: string | null
          created_at: string
          designation: string | null
          display_order: number
          display_title: string | null
          id: string
          name: string
          organization: string | null
          photo_url: string | null
          session_title: string | null
          updated_at: string
        }
        Insert: {
          bio?: string | null
          created_at?: string
          designation?: string | null
          display_order?: number
          display_title?: string | null
          id?: string
          name: string
          organization?: string | null
          photo_url?: string | null
          session_title?: string | null
          updated_at?: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          designation?: string | null
          display_order?: number
          display_title?: string | null
          id?: string
          name?: string
          organization?: string | null
          photo_url?: string | null
          session_title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_staff: {
        Row: {
          created_at: string
          created_by: string | null
          email: string
          enabled: boolean
          id: string
          label: string | null
          role: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          email: string
          enabled?: boolean
          id?: string
          label?: string | null
          role?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string
          enabled?: boolean
          id?: string
          label?: string | null
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_state: {
        Row: {
          created_at: string
          id: string
          state: Json
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          created_at?: string
          id?: string
          state?: Json
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          id?: string
          state?: Json
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      certificate_templates: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          name_font_color: string
          name_font_family: string
          name_font_size: number
          name_x: number
          name_y: number
          placements: Json
          qr_size: number
          qr_x: number
          qr_y: number
          telegram_file_id: string | null
          template_height: number
          template_url: string
          template_width: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          name_font_color?: string
          name_font_family?: string
          name_font_size?: number
          name_x?: number
          name_y?: number
          placements?: Json
          qr_size?: number
          qr_x?: number
          qr_y?: number
          telegram_file_id?: string | null
          template_height?: number
          template_url: string
          template_width?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          name_font_color?: string
          name_font_family?: string
          name_font_size?: number
          name_x?: number
          name_y?: number
          placements?: Json
          qr_size?: number
          qr_x?: number
          qr_y?: number
          telegram_file_id?: string | null
          template_height?: number
          template_url?: string
          template_width?: number
          updated_at?: string
        }
        Relationships: []
      }
      community_messages: {
        Row: {
          approved: boolean
          created_at: string
          featured: boolean
          id: string
          message: string
          name: string
          topic: string | null
        }
        Insert: {
          approved?: boolean
          created_at?: string
          featured?: boolean
          id?: string
          message: string
          name: string
          topic?: string | null
        }
        Update: {
          approved?: boolean
          created_at?: string
          featured?: boolean
          id?: string
          message?: string
          name?: string
          topic?: string | null
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string | null
          email: string
          id: string
          message: string
          name: string
          read: boolean | null
          replied_at: string | null
          replied_by: string | null
          reply: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          message: string
          name: string
          read?: boolean | null
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          message?: string
          name?: string
          read?: boolean | null
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
        }
        Relationships: []
      }
      coordinator_notes: {
        Row: {
          author: string | null
          body: string
          created_at: string
          id: string
          pinned: boolean
        }
        Insert: {
          author?: string | null
          body: string
          created_at?: string
          id?: string
          pinned?: boolean
        }
        Update: {
          author?: string | null
          body?: string
          created_at?: string
          id?: string
          pinned?: boolean
        }
        Relationships: []
      }
      courses: {
        Row: {
          active: boolean
          created_at: string
          display_order: number
          id: string
          name: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          name?: string
        }
        Relationships: []
      }
      email_audit: {
        Row: {
          created_at: string
          error: string | null
          id: string
          metadata: Json
          recipient: string
          status: string
          subject: string | null
          template: string
        }
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          metadata?: Json
          recipient: string
          status?: string
          subject?: string | null
          template: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          metadata?: Json
          recipient?: string
          status?: string
          subject?: string | null
          template?: string
        }
        Relationships: []
      }
      email_campaign_recipients: {
        Row: {
          attempts: number
          campaign_id: string
          content: string | null
          email: string
          error: string | null
          id: string
          message_id: string | null
          name: string
          provider: string | null
          sent_at: string | null
          status: string
          subject: string | null
          updated_at: string
        }
        Insert: {
          attempts?: number
          campaign_id: string
          content?: string | null
          email: string
          error?: string | null
          id?: string
          message_id?: string | null
          name?: string
          provider?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          campaign_id?: string
          content?: string | null
          email?: string
          error?: string | null
          id?: string
          message_id?: string | null
          name?: string
          provider?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "email_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      email_campaigns: {
        Row: {
          content: string
          created_at: string
          created_by: string
          failed: number
          heading: string | null
          id: string
          kind: string
          last_note: string | null
          next_run_at: string | null
          provider: string
          rate_per_hour: number
          sender: string
          sender_name: string
          sent: number
          status: string
          subject: string
          total: number
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by: string
          failed?: number
          heading?: string | null
          id?: string
          kind?: string
          last_note?: string | null
          next_run_at?: string | null
          provider?: string
          rate_per_hour?: number
          sender: string
          sender_name: string
          sent?: number
          status?: string
          subject: string
          total?: number
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          failed?: number
          heading?: string | null
          id?: string
          kind?: string
          last_note?: string | null
          next_run_at?: string | null
          provider?: string
          rate_per_hour?: number
          sender?: string
          sender_name?: string
          sent?: number
          status?: string
          subject?: string
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      evaluation_change_log: {
        Row: {
          changed_by: string | null
          created_at: string
          criterion_id: string
          id: string
          new_marks: number | null
          new_remarks: string | null
          old_marks: number | null
          old_remarks: string | null
          reason: string | null
          team_id: string
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          criterion_id: string
          id?: string
          new_marks?: number | null
          new_remarks?: string | null
          old_marks?: number | null
          old_remarks?: string | null
          reason?: string | null
          team_id: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          criterion_id?: string
          id?: string
          new_marks?: number | null
          new_remarks?: string | null
          old_marks?: number | null
          old_remarks?: string | null
          reason?: string | null
          team_id?: string
        }
        Relationships: []
      }
      evaluation_criteria: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          display_order: number
          id: string
          max_marks: number
          name: string
          round: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          max_marks?: number
          name: string
          round?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          max_marks?: number
          name?: string
          round?: number
          updated_at?: string
        }
        Relationships: []
      }
      event_coordinators: {
        Row: {
          created_at: string
          display_order: number
          email: string | null
          id: string
          name: string
          phone: string | null
          photo_url: string | null
          role: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          photo_url?: string | null
          role?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          photo_url?: string | null
          role?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      event_tasks: {
        Row: {
          assignee: string | null
          created_at: string
          done: boolean
          due_at: string | null
          id: string
          phase: string
          title: string
          updated_at: string
        }
        Insert: {
          assignee?: string | null
          created_at?: string
          done?: boolean
          due_at?: string | null
          id?: string
          phase?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee?: string | null
          created_at?: string
          done?: boolean
          due_at?: string | null
          id?: string
          phase?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      faqs: {
        Row: {
          answer: string
          created_at: string | null
          display_order: number | null
          id: string
          question: string
          updated_at: string | null
        }
        Insert: {
          answer: string
          created_at?: string | null
          display_order?: number | null
          id?: string
          question: string
          updated_at?: string | null
        }
        Update: {
          answer?: string
          created_at?: string | null
          display_order?: number | null
          id?: string
          question?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          enabled: boolean
          key: string
          label: string | null
          updated_at: string
        }
        Insert: {
          enabled?: boolean
          key: string
          label?: string | null
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          label?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          created_at: string | null
          email: string | null
          experience: string | null
          id: string
          name: string
          rating: number
          suggestions: string | null
          team_id: string | null
          would_recommend: boolean | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          experience?: string | null
          id?: string
          name: string
          rating?: number
          suggestions?: string | null
          team_id?: string | null
          would_recommend?: boolean | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          experience?: string | null
          id?: string
          name?: string
          rating?: number
          suggestions?: string | null
          team_id?: string | null
          would_recommend?: boolean | null
        }
        Relationships: []
      }
      file_assets: {
        Row: {
          created_at: string
          id: string
          name: string
          private: boolean
          provider_file_id: string | null
          source_url: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name?: string
          private?: boolean
          provider_file_id?: string | null
          source_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          private?: boolean
          provider_file_id?: string | null
          source_url?: string | null
        }
        Relationships: []
      }
      food_coupons: {
        Row: {
          created_at: string
          created_by: string | null
          emailed_at: string | null
          id: string
          meal: string
          member_email: string | null
          member_id: string
          member_name: string
          redeemed_at: string | null
          redeemed_by: string | null
          team_id: string
          team_name: string | null
          token: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          emailed_at?: string | null
          id?: string
          meal: string
          member_email?: string | null
          member_id: string
          member_name: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          team_id: string
          team_name?: string | null
          token?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          emailed_at?: string | null
          id?: string
          meal?: string
          member_email?: string | null
          member_id?: string
          member_name?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          team_id?: string
          team_name?: string | null
          token?: string
        }
        Relationships: []
      }
      gallery_images: {
        Row: {
          category: string
          created_at: string | null
          display_order: number | null
          featured: boolean
          id: string
          image_url: string
          title: string | null
        }
        Insert: {
          category?: string
          created_at?: string | null
          display_order?: number | null
          featured?: boolean
          id?: string
          image_url: string
          title?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          display_order?: number | null
          featured?: boolean
          id?: string
          image_url?: string
          title?: string | null
        }
        Relationships: []
      }
      hackathon_themes: {
        Row: {
          color: string
          created_at: string | null
          description: string
          details: string | null
          display_order: number | null
          icon_url: string
          id: string
          problem_statement: string | null
          problem_statements: Json | null
          title: string
          updated_at: string | null
        }
        Insert: {
          color?: string
          created_at?: string | null
          description: string
          details?: string | null
          display_order?: number | null
          icon_url: string
          id?: string
          problem_statement?: string | null
          problem_statements?: Json | null
          title: string
          updated_at?: string | null
        }
        Update: {
          color?: string
          created_at?: string | null
          description?: string
          details?: string | null
          display_order?: number | null
          icon_url?: string
          id?: string
          problem_statement?: string | null
          problem_statements?: Json | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      highlights: {
        Row: {
          color: string
          created_at: string | null
          description: string
          display_order: number | null
          icon_name: string
          id: string
          is_active: boolean
          title: string
          updated_at: string | null
        }
        Insert: {
          color?: string
          created_at?: string | null
          description: string
          display_order?: number | null
          icon_name?: string
          id?: string
          is_active?: boolean
          title: string
          updated_at?: string | null
        }
        Update: {
          color?: string
          created_at?: string | null
          description?: string
          display_order?: number | null
          icon_name?: string
          id?: string
          is_active?: boolean
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      judge_round_assignments: {
        Row: {
          created_at: string
          judge_id: string
          round: number
        }
        Insert: {
          created_at?: string
          judge_id: string
          round: number
        }
        Update: {
          created_at?: string
          judge_id?: string
          round?: number
        }
        Relationships: [
          {
            foreignKeyName: "judge_round_assignments_judge_id_fkey"
            columns: ["judge_id"]
            isOneToOne: false
            referencedRelation: "panel_judges"
            referencedColumns: ["id"]
          },
        ]
      }
      judge_scores: {
        Row: {
          created_at: string
          criterion_id: string
          id: string
          judge_id: string
          marks: number
          remarks: string | null
          round: number
          status: string
          team_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          criterion_id: string
          id?: string
          judge_id: string
          marks?: number
          remarks?: string | null
          round: number
          status?: string
          team_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criterion_id?: string
          id?: string
          judge_id?: string
          marks?: number
          remarks?: string | null
          round?: number
          status?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "judge_scores_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "evaluation_criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "judge_scores_judge_id_fkey"
            columns: ["judge_id"]
            isOneToOne: false
            referencedRelation: "panel_judges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "judge_scores_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "public_teams"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "judge_scores_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["team_id"]
          },
        ]
      }
      judge_team_assignments: {
        Row: {
          created_at: string
          judge_id: string
          team_id: string
        }
        Insert: {
          created_at?: string
          judge_id: string
          team_id: string
        }
        Update: {
          created_at?: string
          judge_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "judge_team_assignments_judge_id_fkey"
            columns: ["judge_id"]
            isOneToOne: false
            referencedRelation: "panel_judges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "judge_team_assignments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "public_teams"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "judge_team_assignments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["team_id"]
          },
        ]
      }
      judges: {
        Row: {
          bio: string | null
          created_at: string | null
          display_order: number | null
          id: string
          linkedin_url: string | null
          name: string
          photo_url: string
          title: string
          updated_at: string | null
        }
        Insert: {
          bio?: string | null
          created_at?: string | null
          display_order?: number | null
          id?: string
          linkedin_url?: string | null
          name: string
          photo_url: string
          title: string
          updated_at?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          display_order?: number | null
          id?: string
          linkedin_url?: string | null
          name?: string
          photo_url?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      member_change_confirmations: {
        Row: {
          created_at: string
          id: string
          incoming_name: string
          note: string | null
          outgoing_email: string | null
          outgoing_name: string
          outgoing_roll: string
          request_id: string
          responded_at: string | null
          status: string
          team_id: string
          token: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          incoming_name: string
          note?: string | null
          outgoing_email?: string | null
          outgoing_name: string
          outgoing_roll: string
          request_id: string
          responded_at?: string | null
          status?: string
          team_id: string
          token?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          incoming_name?: string
          note?: string | null
          outgoing_email?: string | null
          outgoing_name?: string
          outgoing_roll?: string
          request_id?: string
          responded_at?: string | null
          status?: string
          team_id?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_change_confirmations_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "team_member_change_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      member_credentials: {
        Row: {
          card_telegram_file_id: string | null
          card_url: string | null
          certificate_issued_at: string | null
          certificate_telegram_file_id: string | null
          certificate_url: string | null
          created_at: string
          credentials_emailed_at: string | null
          id: string
          member_email: string | null
          member_id: string
          member_index: number
          member_name: string
          member_passcode: string | null
          member_photo_url: string | null
          member_roll: string | null
          team_id: string
          updated_at: string
        }
        Insert: {
          card_telegram_file_id?: string | null
          card_url?: string | null
          certificate_issued_at?: string | null
          certificate_telegram_file_id?: string | null
          certificate_url?: string | null
          created_at?: string
          credentials_emailed_at?: string | null
          id?: string
          member_email?: string | null
          member_id: string
          member_index: number
          member_name: string
          member_passcode?: string | null
          member_photo_url?: string | null
          member_roll?: string | null
          team_id: string
          updated_at?: string
        }
        Update: {
          card_telegram_file_id?: string | null
          card_url?: string | null
          certificate_issued_at?: string | null
          certificate_telegram_file_id?: string | null
          certificate_url?: string | null
          created_at?: string
          credentials_emailed_at?: string | null
          id?: string
          member_email?: string | null
          member_id?: string
          member_index?: number
          member_name?: string
          member_passcode?: string | null
          member_photo_url?: string | null
          member_roll?: string | null
          team_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      mentors: {
        Row: {
          bio: string | null
          created_at: string | null
          display_order: number | null
          expertise: string
          id: string
          linkedin_url: string | null
          name: string
          photo_url: string
          updated_at: string | null
        }
        Insert: {
          bio?: string | null
          created_at?: string | null
          display_order?: number | null
          expertise: string
          id?: string
          linkedin_url?: string | null
          name: string
          photo_url: string
          updated_at?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          display_order?: number | null
          expertise?: string
          id?: string
          linkedin_url?: string | null
          name?: string
          photo_url?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          otp: string
          used: boolean
        }
        Insert: {
          created_at?: string
          email: string
          expires_at: string
          id?: string
          otp: string
          used?: boolean
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          otp?: string
          used?: boolean
        }
        Relationships: []
      }
      panel_judges: {
        Row: {
          active: boolean
          created_at: string
          email: string
          expertise: string | null
          id: string
          name: string
          photo_url: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          expertise?: string | null
          id?: string
          name: string
          photo_url?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          expertise?: string | null
          id?: string
          name?: string
          photo_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      presentation_assignments: {
        Row: {
          assigned_at: string
          created_at: string
          id: string
          manager_email: string
          team_id: string
        }
        Insert: {
          assigned_at?: string
          created_at?: string
          id?: string
          manager_email: string
          team_id: string
        }
        Update: {
          assigned_at?: string
          created_at?: string
          id?: string
          manager_email?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presentation_assignments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "public_teams"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "presentation_assignments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["team_id"]
          },
        ]
      }
      prizes: {
        Row: {
          amount: string
          color: string
          created_at: string | null
          description: string
          display_order: number | null
          icon_url: string
          id: string
          rank: string
          title: string
          updated_at: string | null
        }
        Insert: {
          amount: string
          color?: string
          created_at?: string | null
          description: string
          display_order?: number | null
          icon_url: string
          id?: string
          rank: string
          title: string
          updated_at?: string | null
        }
        Update: {
          amount?: string
          color?: string
          created_at?: string | null
          description?: string
          display_order?: number | null
          icon_url?: string
          id?: string
          rank?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          display_name: string | null
          id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          display_name?: string | null
          id?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          display_name?: string | null
          id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      qr_regeneration_log: {
        Row: {
          created_at: string
          emails_failed: number
          emails_sent: number
          id: string
          notes: string | null
          operator_email: string
          regenerated_count: number
        }
        Insert: {
          created_at?: string
          emails_failed?: number
          emails_sent?: number
          id?: string
          notes?: string | null
          operator_email: string
          regenerated_count?: number
        }
        Update: {
          created_at?: string
          emails_failed?: number
          emails_sent?: number
          id?: string
          notes?: string | null
          operator_email?: string
          regenerated_count?: number
        }
        Relationships: []
      }
      refreshment_orders: {
        Row: {
          created_at: string | null
          id: string
          items: Json
          payment_status: string | null
          phone_number: string
          team_id: string
          total_amount: number
          transaction_id: string | null
          updated_at: string | null
          user_name: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          items: Json
          payment_status?: string | null
          phone_number: string
          team_id: string
          total_amount: number
          transaction_id?: string | null
          updated_at?: string | null
          user_name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          items?: Json
          payment_status?: string | null
          phone_number?: string
          team_id?: string
          total_amount?: number
          transaction_id?: string | null
          updated_at?: string | null
          user_name?: string
        }
        Relationships: []
      }
      refreshments: {
        Row: {
          category: string
          created_at: string | null
          description: string
          details: Json | null
          display_order: number | null
          id: string
          image_url: string
          name: string
          price: number
          quantity_info: string | null
          updated_at: string | null
        }
        Insert: {
          category: string
          created_at?: string | null
          description: string
          details?: Json | null
          display_order?: number | null
          id?: string
          image_url: string
          name: string
          price: number
          quantity_info?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          description?: string
          details?: Json | null
          display_order?: number | null
          id?: string
          image_url?: string
          name?: string
          price?: number
          quantity_info?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      site_notifications: {
        Row: {
          active: boolean
          created_at: string
          cta_label: string | null
          cta_url: string | null
          ends_at: string | null
          id: string
          message: string
          priority: string
          starts_at: string | null
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          cta_label?: string | null
          cta_url?: string | null
          ends_at?: string | null
          id?: string
          message: string
          priority?: string
          starts_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          cta_label?: string | null
          cta_url?: string | null
          ends_at?: string | null
          id?: string
          message?: string
          priority?: string
          starts_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_resources: {
        Row: {
          active: boolean
          button_label: string
          created_at: string
          description: string
          display_order: number
          file_name: string | null
          file_url: string | null
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          button_label?: string
          created_at?: string
          description?: string
          display_order?: number
          file_name?: string | null
          file_url?: string | null
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          button_label?: string
          created_at?: string
          description?: string
          display_order?: number
          file_name?: string | null
          file_url?: string | null
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          created_at: string
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          created_at?: string
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          created_at?: string
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      sponsors: {
        Row: {
          created_at: string | null
          display_order: number | null
          id: string
          logo_url: string
          name: string
          tier: string
          updated_at: string | null
          website_url: string | null
        }
        Insert: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          logo_url: string
          name: string
          tier?: string
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          created_at?: string | null
          display_order?: number | null
          id?: string
          logo_url?: string
          name?: string
          tier?: string
          updated_at?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      staff_audit: {
        Row: {
          action: string
          created_at: string
          details: Json
          id: string
          staff_email: string
          staff_name: string | null
        }
        Insert: {
          action: string
          created_at?: string
          details?: Json
          id?: string
          staff_email: string
          staff_name?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json
          id?: string
          staff_email?: string
          staff_name?: string | null
        }
        Relationships: []
      }
      submission_codes: {
        Row: {
          code: string
          created_at: string
          team_id: string
        }
        Insert: {
          code: string
          created_at?: string
          team_id: string
        }
        Update: {
          code?: string
          created_at?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_codes_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "public_teams"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "submission_codes_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["team_id"]
          },
        ]
      }
      survey_votes: {
        Row: {
          created_at: string
          id: string
          selected_option: string
          survey_id: string
          voter_name: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          selected_option: string
          survey_id: string
          voter_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          selected_option?: string
          survey_id?: string
          voter_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "survey_votes_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      surveys: {
        Row: {
          active: boolean
          created_at: string
          id: string
          options: Json
          question: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          options?: Json
          question: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          options?: Json
          question?: string
          updated_at?: string
        }
        Relationships: []
      }
      team_evaluations: {
        Row: {
          created_at: string
          criterion_id: string
          evaluated_by: string | null
          id: string
          marks: number
          remarks: string | null
          team_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          criterion_id: string
          evaluated_by?: string | null
          id?: string
          marks?: number
          remarks?: string | null
          team_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criterion_id?: string
          evaluated_by?: string | null
          id?: string
          marks?: number
          remarks?: string | null
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_evaluations_criterion_id_fkey"
            columns: ["criterion_id"]
            isOneToOne: false
            referencedRelation: "evaluation_criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_evaluations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "public_teams"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "team_evaluations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["team_id"]
          },
        ]
      }
      team_finder_posts: {
        Row: {
          approved: boolean
          availability: string | null
          bio: string | null
          branch: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          interests: string[]
          looking_for: string | null
          owner_access_code: string | null
          phone: string | null
          preferred_contact: string | null
          skills: string[]
          status: string
          updated_at: string
          year_label: string
        }
        Insert: {
          approved?: boolean
          availability?: string | null
          bio?: string | null
          branch?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          interests?: string[]
          looking_for?: string | null
          owner_access_code?: string | null
          phone?: string | null
          preferred_contact?: string | null
          skills?: string[]
          status?: string
          updated_at?: string
          year_label?: string
        }
        Update: {
          approved?: boolean
          availability?: string | null
          bio?: string | null
          branch?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          interests?: string[]
          looking_for?: string | null
          owner_access_code?: string | null
          phone?: string | null
          preferred_contact?: string | null
          skills?: string[]
          status?: string
          updated_at?: string
          year_label?: string
        }
        Relationships: []
      }
      team_finder_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          post_id: string
          requester_email: string
          requester_name: string
          requester_skills: string[]
          responded_at: string | null
          response_note: string | null
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          post_id: string
          requester_email: string
          requester_name: string
          requester_skills?: string[]
          responded_at?: string | null
          response_note?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          post_id?: string
          requester_email?: string
          requester_name?: string
          requester_skills?: string[]
          responded_at?: string | null
          response_note?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_finder_requests_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "team_finder_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      team_member_change_requests: {
        Row: {
          amount_due: number
          changes: Json
          consent_confirmed: boolean
          created_at: string
          id: string
          leader_email: string
          member_count: number
          proof_note: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          team_id: string
          team_name: string | null
          transaction_id: string | null
          updated_at: string
        }
        Insert: {
          amount_due?: number
          changes?: Json
          consent_confirmed?: boolean
          created_at?: string
          id?: string
          leader_email: string
          member_count?: number
          proof_note?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          team_id: string
          team_name?: string | null
          transaction_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_due?: number
          changes?: Json
          consent_confirmed?: boolean
          created_at?: string
          id?: string
          leader_email?: string
          member_count?: number
          proof_note?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          team_id?: string
          team_name?: string | null
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_member_change_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "public_teams"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "team_member_change_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["team_id"]
          },
        ]
      }
      team_submissions: {
        Row: {
          error: string | null
          file_name: string | null
          file_sha256: string | null
          file_size: number | null
          file_type: string | null
          file_url: string | null
          id: string
          idempotency_key: string | null
          started_at: string
          status: string
          team_id: string
          team_name: string | null
          telegram_chat_id: string | null
          telegram_file_id: string | null
          telegram_file_unique_id: string | null
          telegram_message_id: number | null
          updated_at: string
          uploaded_at: string
          version: number
        }
        Insert: {
          error?: string | null
          file_name?: string | null
          file_sha256?: string | null
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          idempotency_key?: string | null
          started_at?: string
          status?: string
          team_id: string
          team_name?: string | null
          telegram_chat_id?: string | null
          telegram_file_id?: string | null
          telegram_file_unique_id?: string | null
          telegram_message_id?: number | null
          updated_at?: string
          uploaded_at?: string
          version?: number
        }
        Update: {
          error?: string | null
          file_name?: string | null
          file_sha256?: string | null
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          idempotency_key?: string | null
          started_at?: string
          status?: string
          team_id?: string
          team_name?: string | null
          telegram_chat_id?: string | null
          telegram_file_id?: string | null
          telegram_file_unique_id?: string | null
          telegram_message_id?: number | null
          updated_at?: string
          uploaded_at?: string
          version?: number
        }
        Relationships: []
      }
      teams: {
        Row: {
          certificate_url: string | null
          created_at: string
          id: string
          is_finalist: boolean | null
          is_winner: boolean | null
          leader_email: string | null
          leader_phone: string | null
          leader_roll: string | null
          marks: number | null
          member_details: Json | null
          passcode: string | null
          payment_amount: number
          payment_note: string | null
          payment_reviewed_at: string | null
          payment_reviewed_by: string | null
          payment_status: string
          payment_transaction_id: string | null
          public_member_details: Json
          receipt_no: string | null
          receipt_token: string | null
          result_grade: string | null
          result_token: string | null
          room_number: string | null
          team_id: string
          team_leader: string
          team_logo_url: string | null
          team_members: string[] | null
          team_name: string
          updated_at: string
          winner_photo_url: string | null
          winner_rank: number | null
        }
        Insert: {
          certificate_url?: string | null
          created_at?: string
          id?: string
          is_finalist?: boolean | null
          is_winner?: boolean | null
          leader_email?: string | null
          leader_phone?: string | null
          leader_roll?: string | null
          marks?: number | null
          member_details?: Json | null
          passcode?: string | null
          payment_amount?: number
          payment_note?: string | null
          payment_reviewed_at?: string | null
          payment_reviewed_by?: string | null
          payment_status?: string
          payment_transaction_id?: string | null
          public_member_details?: Json
          receipt_no?: string | null
          receipt_token?: string | null
          result_grade?: string | null
          result_token?: string | null
          room_number?: string | null
          team_id: string
          team_leader: string
          team_logo_url?: string | null
          team_members?: string[] | null
          team_name: string
          updated_at?: string
          winner_photo_url?: string | null
          winner_rank?: number | null
        }
        Update: {
          certificate_url?: string | null
          created_at?: string
          id?: string
          is_finalist?: boolean | null
          is_winner?: boolean | null
          leader_email?: string | null
          leader_phone?: string | null
          leader_roll?: string | null
          marks?: number | null
          member_details?: Json | null
          passcode?: string | null
          payment_amount?: number
          payment_note?: string | null
          payment_reviewed_at?: string | null
          payment_reviewed_by?: string | null
          payment_status?: string
          payment_transaction_id?: string | null
          public_member_details?: Json
          receipt_no?: string | null
          receipt_token?: string | null
          result_grade?: string | null
          result_token?: string | null
          room_number?: string | null
          team_id?: string
          team_leader?: string
          team_logo_url?: string | null
          team_members?: string[] | null
          team_name?: string
          updated_at?: string
          winner_photo_url?: string | null
          winner_rank?: number | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_teams: {
        Row: {
          created_at: string | null
          has_submission: boolean | null
          is_finalist: boolean | null
          is_winner: boolean | null
          marks: number | null
          member_details: Json | null
          room_number: string | null
          team_id: string | null
          team_leader: string | null
          team_logo_url: string | null
          team_members: string[] | null
          team_name: string | null
          winner_photo_url: string | null
          winner_rank: number | null
        }
        Insert: {
          created_at?: string | null
          has_submission?: never
          is_finalist?: boolean | null
          is_winner?: boolean | null
          marks?: never
          member_details?: Json | null
          room_number?: string | null
          team_id?: string | null
          team_leader?: string | null
          team_logo_url?: string | null
          team_members?: string[] | null
          team_name?: string | null
          winner_photo_url?: string | null
          winner_rank?: number | null
        }
        Update: {
          created_at?: string | null
          has_submission?: never
          is_finalist?: boolean | null
          is_winner?: boolean | null
          marks?: never
          member_details?: Json | null
          room_number?: string | null
          team_id?: string | null
          team_leader?: string | null
          team_logo_url?: string | null
          team_members?: string[] | null
          team_name?: string | null
          winner_photo_url?: string | null
          winner_rank?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_activity_summary: { Args: never; Returns: Json }
      admin_delete_team_submission: {
        Args: { _reason: string; _team_id: string }
        Returns: Json
      }
      admin_update_evaluation: {
        Args: {
          _criterion_id: string
          _marks: number
          _reason: string
          _remarks: string
          _team_id: string
        }
        Returns: Json
      }
      assign_broadcast_camera: {
        Args: {
          _camera_id: string
          _operator_email?: string
          _operator_name?: string
        }
        Returns: Json
      }
      attendance_lookup_member: { Args: { _member_id: string }; Returns: Json }
      auto_allocate_rooms: { Args: { _dry_run?: boolean }; Returns: Json }
      backfill_result_totals_and_grades: { Args: never; Returns: Json }
      begin_team_submission: {
        Args: {
          p_file_name: string
          p_file_size: number
          p_file_type: string
          p_idempotency_key: string
          p_passcode: string
          p_sha256: string
          p_team_id: string
        }
        Returns: Json
      }
      camera_claim: {
        Args: { _code: string; _operator?: string }
        Returns: Json
      }
      camera_heartbeat: {
        Args: { _telemetry: Json; _token: string }
        Returns: Json
      }
      camera_release: { Args: { _token: string }; Returns: Json }
      camera_session: { Args: { _token: string }; Returns: Json }
      coordinator_update_team: {
        Args: {
          _details: Json
          _expected_updated_at: string
          _id: string
          _members: Json
        }
        Returns: Json
      }
      ensure_result_tokens: { Args: never; Returns: Json }
      ensure_submission_codes: { Args: never; Returns: Json }
      evaluator_submissions: { Args: never; Returns: Json }
      fail_team_submission: {
        Args: { p_error: string; p_submission_id: string; p_team_id: string }
        Returns: Json
      }
      finalize_team_submission: {
        Args: {
          p_chat_id: string
          p_file_id: string
          p_file_unique_id: string
          p_file_url: string
          p_message_id: number
          p_submission_id: string
          p_team_id: string
          p_telegram_file_size: number
        }
        Returns: Json
      }
      gen_member_suffix: { Args: never; Returns: string }
      gen_result_token: { Args: never; Returns: string }
      gen_submission_code: { Args: never; Returns: string }
      generate_broadcast_camera_code: {
        Args: { _slot: number }
        Returns: string
      }
      get_broadcast_camera_management: { Args: never; Returns: Json }
      get_certificate: {
        Args: { _id: string; _passcode: string }
        Returns: Json
      }
      get_member_change_confirmation: {
        Args: { _token: string }
        Returns: Json
      }
      get_my_broadcast_access: { Args: never; Returns: Json }
      get_payment_receipt: { Args: { _token: string }; Returns: Json }
      has_broadcast_role: { Args: { _roles: string[] }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_attendance_staff: { Args: { _email: string }; Returns: boolean }
      is_broadcast_staff: { Args: never; Returns: boolean }
      is_portal_staff: { Args: { _portal: string }; Returns: boolean }
      jsonb_deep_merge: { Args: { _a: Json; _b: Json }; Returns: Json }
      judge_my_panel: { Args: never; Returns: Json }
      judge_save_scores: {
        Args: {
          _marks: Json
          _remarks: string
          _round: number
          _submit: boolean
          _team_id: string
        }
        Returns: Json
      }
      judge_shared_progress: { Args: never; Returns: Json }
      manage_broadcast_staff: {
        Args: {
          _email: string
          _enabled?: boolean
          _label?: string
          _role?: string
        }
        Returns: Json
      }
      mark_member_attendance:
        | { Args: { _is_present: boolean; _member_id: string }; Returns: Json }
        | {
            Args: { _is_present: boolean; _member_id: string; _room?: string }
            Returns: Json
          }
      member_change_requests_admin: { Args: never; Returns: Json }
      member_team_status: { Args: { _member_id: string }; Returns: Json }
      my_staff_access: { Args: never; Returns: Json }
      next_team_id: { Args: { p_team_name: string }; Returns: string }
      normalize_member_ids: { Args: never; Returns: Json }
      override_member_change_request: {
        Args: { _id: string; _reason: string; _txn_verified?: boolean }
        Returns: Json
      }
      patch_broadcast_state: {
        Args: { _actor?: string; _patch: Json }
        Returns: Json
      }
      public_event_counts: { Args: never; Returns: Json }
      public_team_marks: { Args: { _team_id: string }; Returns: Json }
      redeem_food_coupon: { Args: { _token: string }; Returns: Json }
      regenerate_submission_codes: { Args: never; Returns: Json }
      registration_is_open: { Args: never; Returns: boolean }
      release_broadcast_camera: { Args: { _camera_id: string }; Returns: Json }
      released_rounds: { Args: never; Returns: Json }
      reset_event_data: {
        Args: { _otp_a: string; _otp_b: string }
        Returns: Json
      }
      respond_member_change_confirmation: {
        Args: { _accept: boolean; _note?: string; _token: string }
        Returns: Json
      }
      results_publish_health: { Args: never; Returns: Json }
      results_released: { Args: never; Returns: boolean }
      review_member_change_request: {
        Args: {
          _approve: boolean
          _id: string
          _note?: string
          _txn_verified?: boolean
        }
        Returns: Json
      }
      rolls_taken: { Args: { _rolls: string[] }; Returns: Json }
      room_slot: { Args: { _room: string }; Returns: string }
      rotate_broadcast_camera_code: {
        Args: { _camera_id: string }
        Returns: Json
      }
      round_released: { Args: { _round: number }; Returns: boolean }
      save_coded_evaluation: {
        Args: { _code: string; _marks: Json; _remarks: string }
        Returns: Json
      }
      set_registration_open: {
        Args: { _message?: string; _open: boolean }
        Returns: Json
      }
      set_results_released: { Args: { _released: boolean }; Returns: Json }
      set_round_released: {
        Args: { _released: boolean; _round: number }
        Returns: Json
      }
      set_submission_window: {
        Args: { _deadline?: string; _message?: string; _open: boolean }
        Returns: Json
      }
      set_team_editor_open: {
        Args: { _message?: string; _open: boolean }
        Returns: Json
      }
      set_winners_published: { Args: { _published: boolean }; Returns: Json }
      submission_window: { Args: never; Returns: Json }
      submit_member_change_request: {
        Args: {
          p_changes: Json
          p_consent: boolean
          p_passcode: string
          p_proof_note: string
          p_team_id: string
          p_transaction_id: string
        }
        Returns: Json
      }
      submit_team_presentation: {
        Args: {
          p_file_name: string
          p_passcode: string
          p_team_id: string
          p_url: string
        }
        Returns: Json
      }
      team_finder_inbox: {
        Args: { _code: string; _email: string }
        Returns: Json
      }
      team_finder_respond: {
        Args: {
          _code: string
          _email: string
          _request_id: string
          _status: string
        }
        Returns: Json
      }
      team_result_by_token: { Args: { _token: string }; Returns: Json }
      team_status_lookup: {
        Args: { _email: string; _team_id: string }
        Returns: Json
      }
      team_submission_status: {
        Args: { p_passcode: string; p_team_id: string }
        Returns: Json
      }
      telegram_file_known: { Args: { _id: string }; Returns: boolean }
      verify_member_lookup: { Args: { _member_id: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
