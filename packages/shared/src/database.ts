
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string,"met": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string,"met"?: boolean
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string,"met"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"compliment_templates": {
                  Row: {
                    "active": boolean,"category": string,"id": number,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category": string,"id"?: never,"text": string
                  }
                  Update: {
                    "active"?: boolean,"category"?: string,"id"?: never,"text"?: string
                  }
                  Relationships: [
                    
                  ]
                },"compliments": {
                  Row: {
                    "created_at": string,"event_id": string | null,"expires_at": string,"id": string,"receiver_id": string,"receiver_name": string,"responded_at": string | null,"sender_id": string,"status": string,"template_id": number,"template_text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id"?: string | null,"expires_at": string,"id"?: string,"receiver_id": string,"receiver_name": string,"responded_at"?: string | null,"sender_id": string,"status"?: string,"template_id": number,"template_text": string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string | null,"expires_at"?: string,"id"?: string,"receiver_id"?: string,"receiver_name"?: string,"responded_at"?: string | null,"sender_id"?: string,"status"?: string,"template_id"?: number,"template_text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "compliments_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compliments_receiver_id_fkey"
      columns: ["receiver_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compliments_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compliments_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "compliment_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "allowed_email_domain": string | null,"capacity": number,"created_at": string,"ends_at": string,"id": string,"is_demo": boolean,"join_mode": string,"max_session_minutes": number,"name": string,"purged_at": string | null,"short_code": string,"starts_at": string,"status": string,"venue_label": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed_email_domain"?: string | null,"capacity"?: number,"created_at"?: string,"ends_at": string,"id"?: string,"is_demo"?: boolean,"join_mode"?: string,"max_session_minutes"?: number,"name": string,"purged_at"?: string | null,"short_code": string,"starts_at": string,"status"?: string,"venue_label": string
                  }
                  Update: {
                    "allowed_email_domain"?: string | null,"capacity"?: number,"created_at"?: string,"ends_at"?: string,"id"?: string,"is_demo"?: boolean,"join_mode"?: string,"max_session_minutes"?: number,"name"?: string,"purged_at"?: string | null,"short_code"?: string,"starts_at"?: string,"status"?: string,"venue_label"?: string
                  }
                  Relationships: [
                    
                  ]
                },"match_reads": {
                  Row: {
                    "last_read_at": string,"match_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_read_at"?: string,"match_id": string,"user_id": string
                  }
                  Update: {
                    "last_read_at"?: string,"match_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_reads_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "match_reads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "compliment_from": string,"compliment_id": string | null,"compliment_text": string,"created_at": string,"ended_at": string | null,"ended_by": string | null,"event_id": string | null,"id": string,"user_a": string,"user_b": string
                  }
                  ComputedFields: never
                  Insert: {
                    "compliment_from": string,"compliment_id"?: string | null,"compliment_text": string,"created_at"?: string,"ended_at"?: string | null,"ended_by"?: string | null,"event_id"?: string | null,"id"?: string,"user_a": string,"user_b": string
                  }
                  Update: {
                    "compliment_from"?: string,"compliment_id"?: string | null,"compliment_text"?: string,"created_at"?: string,"ended_at"?: string | null,"ended_by"?: string | null,"event_id"?: string | null,"id"?: string,"user_a"?: string,"user_b"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "matches_compliment_id_fkey"
      columns: ["compliment_id"]
isOneToOne: false
      referencedRelation: "compliments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_user_a_fkey"
      columns: ["user_a"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "matches_user_b_fkey"
      columns: ["user_b"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string,"client_id": string,"created_at": string,"flagged": boolean,"held": boolean,"id": string,"match_id": string,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"client_id": string,"created_at"?: string,"flagged"?: boolean,"held"?: boolean,"id"?: string,"match_id": string,"sender_id": string
                  }
                  Update: {
                    "body"?: string,"client_id"?: string,"created_at"?: string,"flagged"?: boolean,"held"?: boolean,"id"?: string,"match_id"?: string,"sender_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_photos": {
                  Row: {
                    "created_at": string,"id": string,"moderation_status": string,"position": number,"storage_path": string,"thumb_path": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"moderation_status"?: string,"position": number,"storage_path": string,"thumb_path"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"moderation_status"?: string,"position"?: number,"storage_path"?: string,"thumb_path"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_photos_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_private": {
                  Row: {
                    "date_of_birth": string | null,"gender": string | null,"preferences_changed_at": string | null,"show_me": (string)[],"terms_accepted_at": string | null,"terms_version": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "date_of_birth"?: string | null,"gender"?: string | null,"preferences_changed_at"?: string | null,"show_me"?: (string)[],"terms_accepted_at"?: string | null,"terms_version"?: string | null,"user_id": string
                  }
                  Update: {
                    "date_of_birth"?: string | null,"gender"?: string | null,"preferences_changed_at"?: string | null,"show_me"?: (string)[],"terms_accepted_at"?: string | null,"terms_version"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_private_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "bio": string,"created_at": string,"first_name": string | null,"id": string,"intent": string | null,"removed_at": string | null,"status": string,"verification_status": string,"vibe_tags": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "bio"?: string,"created_at"?: string,"first_name"?: string | null,"id": string,"intent"?: string | null,"removed_at"?: string | null,"status"?: string,"verification_status"?: string,"vibe_tags"?: (string)[]
                  }
                  Update: {
                    "bio"?: string,"created_at"?: string,"first_name"?: string | null,"id"?: string,"intent"?: string | null,"removed_at"?: string | null,"status"?: string,"verification_status"?: string,"vibe_tags"?: (string)[]
                  }
                  Relationships: [
                    
                  ]
                },"push_tokens": {
                  Row: {
                    "platform": string,"token": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "platform": string,"token": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "platform"?: string,"token"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "context_id": string | null,"context_type": string,"counts": boolean,"created_at": string,"details": string,"hid": boolean,"id": string,"priority": string,"reason": string,"reported_id": string,"reporter_id": string,"reviewed_at": string | null,"spent": boolean,"status": string,"unfounded": boolean,"used_alone": boolean,"used_voice": boolean,"waiting": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "context_id"?: string | null,"context_type": string,"counts"?: boolean,"created_at"?: string,"details"?: string,"hid"?: boolean,"id"?: string,"priority"?: string,"reason": string,"reported_id": string,"reporter_id": string,"reviewed_at"?: string | null,"spent"?: boolean,"status"?: string,"unfounded"?: boolean,"used_alone"?: boolean,"used_voice"?: boolean,"waiting"?: boolean
                  }
                  Update: {
                    "context_id"?: string | null,"context_type"?: string,"counts"?: boolean,"created_at"?: string,"details"?: string,"hid"?: boolean,"id"?: string,"priority"?: string,"reason"?: string,"reported_id"?: string,"reporter_id"?: string,"reviewed_at"?: string | null,"spent"?: boolean,"status"?: string,"unfounded"?: boolean,"used_alone"?: boolean,"used_voice"?: boolean,"waiting"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"room_sessions": {
                  Row: {
                    "event_id": string,"expires_at": string,"id": string,"joined_at": string,"left_at": string | null,"open_from": string | null,"open_until": string | null,"photo_mode": string,"user_id": string,"visibility": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"expires_at": string,"id"?: string,"joined_at"?: string,"left_at"?: string | null,"open_from"?: string | null,"open_until"?: string | null,"photo_mode": string,"user_id": string,"visibility": string
                  }
                  Update: {
                    "event_id"?: string,"expires_at"?: string,"id"?: string,"joined_at"?: string,"left_at"?: string | null,"open_from"?: string | null,"open_until"?: string | null,"photo_mode"?: string,"user_id"?: string,"visibility"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "room_sessions_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "room_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"verification_requests": {
                  Row: {
                    "created_at": string,"delete_after": string | null,"id": string,"pose_code": string,"reject_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"selfie_path": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"delete_after"?: string | null,"id"?: string,"pose_code": string,"reject_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"selfie_path"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"delete_after"?: string | null,"id"?: string,"pose_code"?: string,"reject_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"selfie_path"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verification_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_terms":
{ Args: { "p_version": string }; Returns: Json
                           },
"admin_add_filter_term":
{ Args: { "p_severity": string,"p_term": string }; Returns: Json
                           },
"admin_assign_host":
{ Args: { "p_email": string,"p_event_id": string }; Returns: Json
                           },
"admin_clear_flag":
{ Args: { "p_message_id": string }; Returns: Json
                           },
"admin_counts":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_crashes":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"name": string,"place": string,"platform": string,"version": string
            }[]
                           },
"admin_end_event":
{ Args: { "p_event_id": string }; Returns: Json
                           },
"admin_event_metrics":
{ Args: { "p_event_id": string }; Returns: Json
                           },
"admin_find_users":
{ Args: { "p_email"?: string }; Returns: {
              "first_name": string,"id": string,"open_reports": number,"status": string
            }[]
                           },
"admin_flagged_messages":
{ Args: Record<PropertyKey, never>; Returns: {
              "body": string,"created_at": string,"id": string,"sender_id": string,"sender_name": string
            }[]
                           },
"admin_get_user":
{ Args: { "p_user_id": string }; Returns: Json
                           },
"admin_list_events":
{ Args: Record<PropertyKey, never>; Returns: {
              "allowed_email_domain": string,"capacity": number,"ends_at": string,"host_emails": (string)[],"id": string,"join_mode": string,"live_count": number,"max_session_minutes": number,"name": string,"starts_at": string,"status": string,"venue_label": string
            }[]
                           },
"admin_me":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_photo_queue":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"first_name": string,"id": string,"path": string,"photo_position": number,"user_id": string
            }[]
                           },
"admin_remove_host":
{ Args: { "p_email": string,"p_event_id": string }; Returns: Json
                           },
"admin_remove_photo":
{ Args: { "p_photo_id": string,"p_reason": string }; Returns: Json
                           },
"admin_report_detail":
{ Args: { "p_id": string }; Returns: Json
                           },
"admin_report_queue":
{ Args: Record<PropertyKey, never>; Returns: {
              "context_type": string,"created_at": string,"id": string,"open_reporters": number,"priority": string,"reason": string,"reported_id": string,"reported_name": string,"reported_status": string
            }[]
                           },
"admin_resolve_report":
{ Args: { "p_id": string,"p_reason": string,"p_unfounded"?: boolean }; Returns: Json
                           },
"admin_reveal_private":
{ Args: { "p_reason": string,"p_report_id": string,"p_user_id": string }; Returns: Json
                           },
"admin_review_photo":
{ Args: { "p_approve": boolean,"p_id": string,"p_reason"?: string }; Returns: Json
                           },
"admin_review_verification":
{ Args: { "p_approve": boolean,"p_id": string,"p_photo_ids"?: (string)[],"p_reason"?: string }; Returns: Json
                           },
"admin_save_event":
{ Args: { "p_allowed_email_domain": string,"p_capacity": number,"p_ends_at": string,"p_id": string,"p_join_mode": string,"p_max_session_minutes": number,"p_name": string,"p_starts_at": string,"p_status": string,"p_venue_label": string }; Returns: Json
                           },
"admin_user_action":
{ Args: { "p_action": string,"p_reason": string,"p_user_id": string }; Returns: Json
                           },
"admin_verification_queue":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"first_name": string,"id": string,"photo_ids": (string)[],"photo_paths": (string)[],"pose_code": string,"selfie_path": string,"user_id": string
            }[]
                           },
"authorize_media":
{ Args: { "p_paths": (string)[] }; Returns: {
              "bucket": string,"path": string
            }[]
                           },
"block_user":
{ Args: { "p_user_id": string }; Returns: Json
                           },
"complete_onboarding":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"delete_photo":
{ Args: { "p_id": string }; Returns: Json
                           },
"export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_blocked":
{ Args: Record<PropertyKey, never>; Returns: {
              "first_name": string,"user_id": string
            }[]
                           },
"get_compliment_allowance":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_inbox_compliments":
{ Args: Record<PropertyKey, never>; Returns: {
              "age": number,"first_name": string,"id": string,"photo_path": string,"sender_id": string,"text": string,"vibe_tags": (string)[]
            }[]
                           },
"get_match_profile":
{ Args: { "p_match_id": string }; Returns: Json
                           },
"get_matches":
{ Args: Record<PropertyKey, never>; Returns: {
              "age": number,"compliment_from_me": boolean,"compliment_text": string,"first_name": string,"last_at": string,"last_body": string,"last_from_me": boolean,"match_id": string,"other_id": string,"photo_path": string,"unread": boolean,"vibe_tags": (string)[]
            }[]
                           },
"get_me":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_reports":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"id": string,"reason": string,"status": string
            }[]
                           },
"get_my_session":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_past_matches":
{ Args: Record<PropertyKey, never>; Returns: {
              "first_name": string,"match_id": string,"other_id": string
            }[]
                           },
"get_room_members":
{ Args: { "p_event_id": string }; Returns: {
              "age": number,"first_name": string,"photo_path": string,"thumb_path": string,"user_id": string,"vibe_tags": (string)[]
            }[]
                           },
"get_sent_compliments":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"match_id": string,"receiver_id": string,"receiver_name": string,"state": string,"text": string,"this_event": boolean
            }[]
                           },
"host_get_code":
{ Args: { "p_event_id": string }; Returns: Json
                           },
"host_list_events":
{ Args: Record<PropertyKey, never>; Returns: {
              "ends_at": string,"id": string,"join_mode": string,"name": string,"starts_at": string,"status": string,"venue_label": string
            }[]
                           },
"host_new_poster_code":
{ Args: { "p_event_id": string }; Returns: Json
                           },
"join_event":
{ Args: { "p_photo_mode": string,"p_ticket": string,"p_visibility": string }; Returns: Json
                           },
"leave_event":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"mark_read":
{ Args: { "p_match_id": string }; Returns: Json
                           },
"preview_event":
{ Args: { "p_code": string }; Returns: Json
                           },
"register_push_token":
{ Args: { "p_platform": string,"p_token": string }; Returns: Json
                           },
"remove_push_tokens":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"report_crash":
{ Args: { "p_name": string,"p_place": string,"p_platform": string,"p_version": string }; Returns: Json
                           },
"report_user":
{ Args: { "p_block"?: boolean,"p_context_id"?: string,"p_context_type"?: string,"p_details"?: string,"p_reason": string,"p_reported_id": string }; Returns: Json
                           },
"respond_to_compliment":
{ Args: { "p_accept": boolean,"p_id": string }; Returns: Json
                           },
"send_compliment":
{ Args: { "p_receiver_id": string,"p_template_id": number }; Returns: Json
                           },
"send_message":
{ Args: { "p_body": string,"p_client_id": string,"p_match_id": string }; Returns: Json
                           },
"service_add_photo":
{ Args: { "p_path": string,"p_position": number,"p_thumb"?: string,"p_user": string }; Returns: Json
                           },
"service_orphan_logins":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string
            }[]
                           },
"service_storage_deleted":
{ Args: { "p_ids": (number)[] }; Returns: undefined
                           },
"service_storage_deletions":
{ Args: Record<PropertyKey, never>; Returns: {
              "bucket": string,"id": number,"path": string
            }[]
                           },
"service_submit_selfie":
{ Args: { "p_path": string,"p_request": string,"p_user": string }; Returns: Json
                           },
"service_take_notifications":
{ Args: Record<PropertyKey, never>; Returns: {
              "platform": string,"token": string
            }[]
                           },
"set_birth_date":
{ Args: { "p_date": string }; Returns: Json
                           },
"set_preferences":
{ Args: { "p_gender": string,"p_show_me": (string)[] }; Returns: Json
                           },
"start_verification":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"unblock_user":
{ Args: { "p_user_id": string }; Returns: Json
                           },
"unmatch":
{ Args: { "p_match_id": string }; Returns: Json
                           },
"update_profile":
{ Args: { "p_bio"?: string,"p_first_name"?: string,"p_intent"?: string,"p_vibe_tags"?: (string)[] }; Returns: Json
                           },
"update_session":
{ Args: { "p_photo_mode": string,"p_visibility": string }; Returns: Json
                           },
"watch_room":
{ Args: Record<PropertyKey, never>; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
