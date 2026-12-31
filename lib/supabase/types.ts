/**
 * Types de la base.
 * Écrits pour correspondre exactement aux migrations de supabase/migrations.
 * Quand Supabase local est disponible, `pnpm db:types` régénère ce fichier
 * (la sortie générée remplace intégralement ce contenu).
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type OrgRole = "org_admin" | "manager" | "sales_rep";
export type OrgStatus = "actif" | "suspendu" | "archive";
export type AiPlan = "aucune" | "dojos" | "pack_ia";
export type AiUsageKind = "dojo" | "analyse_appel";

type ProfileRow = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  avatar_url: string | null;
  is_super_admin: boolean;
  last_seen_at: string | null;
  terms_accepted_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type OrganizationRow = {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  status: OrgStatus;
  settings: Json;
  archived_at: string | null;
  ai_plan: AiPlan;
  ai_plan_updated_at: string | null;
  is_demo: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string | null;
};

type CallAnalysisRow = {
  id: string;
  organization_id: string;
  subject_membership_id: string;
  author_user_id: string | null;
  title: string | null;
  call_date: string;
  consent_confirmed: boolean;
  status: "envoi" | "en_cours" | "a_valider" | "validee" | "echec";
  error: string | null;
  audio_path: string | null;
  audio_deleted_at: string | null;
  duration_seconds: number | null;
  summary: string | null;
  strengths: Json;
  improvements: Json;
  evaluation_id: string | null;
  rep_comment: string | null;
  action_id: string | null;
  analyzed_at: string | null;
  validated_at: string | null;
  created_at: string;
};

type CallAnalysisTranscriptRow = {
  analysis_id: string;
  organization_id: string;
  transcript: string;
};

type CallAnalysisScoreRow = {
  analysis_id: string;
  skill_id: string;
  organization_id: string;
  proposed_score: number;
  justification: string | null;
  decision: "proposee" | "acceptee" | "ecartee";
  final_score: number | null;
  rep_score: number | null;
  rep_comment: string | null;
};

type AiInstructionVersionRow = {
  id: string;
  kind: "dojo";
  method: string;
  example_library_dojo_id: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

type AiUsageRow = {
  id: string;
  organization_id: string;
  kind: AiUsageKind;
  user_id: string | null;
  created_at: string;
};

type TeamRow = {
  id: string;
  organization_id: string;
  name: string;
  active: boolean;
  created_at: string;
  updated_at: string | null;
};

type MembershipRow = {
  id: string;
  organization_id: string;
  user_id: string;
  role: OrgRole;
  job_title: string | null;
  team_id: string | null;
  active: boolean;
  hired_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type TeamManagerRow = {
  team_id: string;
  membership_id: string;
  organization_id: string;
  created_at: string;
};

type InvitationRow = {
  id: string;
  organization_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: OrgRole;
  team_id: string | null;
  job_title: string | null;
  token_hash: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  invited_by: string | null;
  last_sent_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type AuditLogRow = {
  id: number;
  organization_id: string | null;
  actor_user_id: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Json | null;
  created_at: string;
};

type EmailLogRow = {
  id: string;
  organization_id: string | null;
  to_email: string;
  template: string;
  status: "envoye" | "redirige" | "simule" | "echec";
  provider_id: string | null;
  error: string | null;
  created_at: string;
};


type LevelDescriptors = {
  level_0: string | null;
  level_1: string | null;
  level_2: string | null;
  level_3: string | null;
  level_4: string | null;
};

type FrameworkTemplateRow = {
  id: string;
  name: string;
  description: string | null;
  published: boolean;
  created_at: string;
  updated_at: string | null;
};

type TemplateBlockRow = {
  id: string;
  template_id: string;
  name: string;
  position: number;
  created_at: string;
  updated_at: string | null;
};

type TemplateCompetencyRow = {
  id: string;
  block_id: string;
  name: string;
  statement: string | null;
  position: number;
  created_at: string;
  updated_at: string | null;
};

type TemplateSkillRow = LevelDescriptors & {
  id: string;
  competency_id: string;
  name: string;
  statement: string | null;
  position: number;
  created_at: string;
  updated_at: string | null;
};

type FrameworkRow = {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  source_template_id: string | null;
  active: boolean;
  created_at: string;
  updated_at: string | null;
};

type BlockRow = {
  id: string;
  organization_id: string;
  framework_id: string;
  name: string;
  position: number;
  active: boolean;
  created_at: string;
  updated_at: string | null;
};

type CompetencyRow = {
  id: string;
  organization_id: string;
  block_id: string;
  name: string;
  statement: string | null;
  position: number;
  active: boolean;
  created_at: string;
  updated_at: string | null;
};

type SkillRow = LevelDescriptors & {
  id: string;
  organization_id: string;
  competency_id: string;
  name: string;
  statement: string | null;
  position: number;
  active: boolean;
  created_at: string;
  updated_at: string | null;
};


type LibraryDojoRow = {
  id: string;
  title: string;
  content: Json;
  pptx_path: string | null;
  created_at: string;
  updated_at: string | null;
};

type LibraryDojoSkillRow = { library_dojo_id: string; template_skill_id: string };

type DojoRow = {
  id: string;
  organization_id: string;
  skill_id: string | null;
  kind: "competence" | "actualite";
  brief: string | null;
  title: string;
  content: Json;
  status: "brouillon" | "a_tester" | "valide" | "archive";
  source: "bibliotheque" | "ia" | "manuel";
  library_dojo_id: string | null;
  pptx_path: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string | null;
};

/** Champs générés par la base : facultatifs à l'insertion. */
type EvaluationRow = {
  id: string;
  organization_id: string;
  subject_membership_id: string;
  author_membership_id: string | null;
  author_user_id: string;
  framework_id: string;
  kind: "manager" | "self";
  status: "brouillon" | "validee";
  general_comment: string | null;
  validated_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type EvaluationScoreRow = {
  evaluation_id: string;
  skill_id: string;
  organization_id: string;
  score: number | null;
  comment: string | null;
  updated_at: string | null;
};

type ManagerNoteRow = {
  id: string;
  organization_id: string;
  subject_membership_id: string;
  author_user_id: string;
  body: string;
  created_at: string;
  updated_at: string | null;
};

type LatestSkillScoreRow = {
  subject_membership_id: string;
  skill_id: string;
  organization_id: string;
  score: number;
  evaluated_at: string;
  evaluation_id: string;
};

type CoachingRequestRow = {
  id: string;
  organization_id: string;
  requester_membership_id: string;
  message: string | null;
  status: "en_attente" | "acceptee" | "refusee";
  answer: string | null;
  answered_by: string | null;
  answered_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type CoachingRequestSkillRow = { request_id: string; skill_id: string; organization_id: string };

type CoachingRow = {
  id: string;
  organization_id: string;
  subject_membership_id: string;
  coach_membership_id: string | null;
  coach_user_id: string;
  scheduled_at: string;
  duration_minutes: number;
  mode: "terrain" | "distance";
  location: string | null;
  objective: string | null;
  status: "planifie" | "cloture" | "annule";
  cancel_reason: string | null;
  rep_comment: string | null;
  closed_at: string | null;
  reopened_at: string | null;
  reopen_reason: string | null;
  request_id: string | null;
  reminder_sent_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type CoachingSkillRow = { coaching_id: string; skill_id: string; organization_id: string };

type CoachingReportRow = {
  coaching_id: string;
  organization_id: string;
  context: string | null;
  strengths: string | null;
  improvements: string | null;
  action_plan: Json;
  updated_at: string | null;
};

type CoachingObservationRow = {
  coaching_id: string;
  skill_id: string;
  organization_id: string;
  score: number | null;
  comment: string | null;
  updated_at: string | null;
};

type ActionRow = {
  id: string;
  organization_id: string;
  subject_membership_id: string;
  skill_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  status: "a_faire" | "en_cours" | "faite" | "abandonnee";
  source: "coaching" | "evaluation" | "manuelle" | "analyse_appel";
  coaching_id: string | null;
  created_by: string;
  done_at: string | null;
  created_at: string;
  updated_at: string | null;
};

type DojoSessionRow = {
  id: string;
  organization_id: string;
  dojo_id: string;
  coach_user_id: string;
  held_on: string;
  scenario: number | null;
  went_well: string | null;
  priority_axis: string | null;
  commitment: string | null;
  coaching_id: string | null;
  created_at: string;
  updated_at: string | null;
};

type DojoSessionParticipantRow = { session_id: string; membership_id: string; organization_id: string };

type FieldAuditRow = {
  id: string;
  client_name: string;
  sector: string | null;
  headcount: string | null;
  flow_studied: string | null;
  contacts: string | null;
  context_notes: string | null;
  audit_date: string | null;
  status: "en_cours" | "termine" | "archive";
  volume_period: "jour" | "semaine" | "mois";
  sample_interval_minutes: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deal_id: string | null;
};

type CrmCompanyRow = {
  id: string;
  name: string;
  contact_name: string | null;
  contact_role: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  address: string | null;
  sector: string | null;
  headcount: string | null;
  created_at: string;
  updated_at: string;
};

type CrmDealRow = {
  id: string;
  company_id: string;
  portfolio: "formation" | "ia" | "sites" | "caleido" | "ouvre_moi";
  stage: string;
  status: "en_cours" | "client" | "perdu";
  next_label: string | null;
  next_on: string | null;
  next_at: string | null;
  followups: number;
  details: Json;
  source: string | null;
  organization_id: string | null;
  closed_at: string | null;
  last_contact_at: string | null;
  created_at: string;
  updated_at: string;
};

type CrmEventRow = {
  id: string;
  deal_id: string;
  kind: "note" | "appel" | "etape" | "devis" | "creation";
  content: string;
  created_at: string;
};

type CrmTaskRow = {
  id: string;
  deal_id: string;
  title: string;
  due_on: string;
  done_at: string | null;
  created_at: string;
};

type CrmOptionRow = {
  id: string;
  deal_id: string;
  title: string;
  days: number | null;
  price: number;
  gain: string | null;
  chosen: boolean;
  created_at: string;
};

export type CrmScriptRow = {
  portfolio: "formation" | "ia" | "sites" | "caleido" | "ouvre_moi";
  content: string;
  updated_at: string;
};
type CrmQuoteRow = {
  id: string;
  deal_id: string;
  label: string;
  amount: number;
  sent_on: string;
  status: "envoye" | "accepte" | "refuse";
  answered_at: string | null;
  created_at: string;
};

type GuideContactRow = {
  id: string;
  first_name: string;
  company: string;
  email: string;
  phone: string | null;
  consent_at: string | null;
  download_token: string;
  downloaded_at: string | null;
  contacted_at: string | null;
  last_requested_at: string;
  created_at: string;
  deal_id: string | null;
};

type FieldAuditStageRow = {
  id: string;
  audit_id: string;
  position: number;
  name: string;
  volume: number | null;
  lost: number | null;
  delay_days: number | null;
  source: "observe" | "entretien" | "donnees" | null;
  notes: string | null;
  is_bottleneck: boolean;
  flow_id: string;
  created_at: string;
};

type FieldAuditSampleRow = {
  id: string;
  audit_id: string;
  flow_id: string;
  sampled_at: string;
  activity: "appel_utile" | "ressaisie" | "recherche" | "attente" | "admin" | "pause";
  note: string | null;
  created_at: string;
};

type FieldAuditStepRow = {
  id: string;
  audit_id: string;
  position: number;
  actor: string | null;
  gesture: string | null;
  tool: string | null;
  data_in_out: string | null;
  duration: string | null;
  frequency: string | null;
  pain_points: string | null;
  workarounds: string | null;
  captured_at: string | null;
  quick_note: string | null;
  tags: string[];
  voice_transcript: string | null;
  prefilled_at: string | null;
  validated_at: string | null;
  stage_id: string | null;
  flow_id: string;
  created_at: string;
};

type FieldAuditToolRow = {
  id: string;
  audit_id: string;
  name: string;
  used_by: string | null;
  data_held: string | null;
  export_possible: "oui" | "non" | "a_verifier";
  connection_possible: "oui" | "non" | "a_verifier";
  notes: string | null;
  created_at: string;
};

type FieldAuditPainPointRow = {
  id: string;
  audit_id: string;
  description: string;
  time_lost: number;
  frequency: number;
  ease: number;
  lever: "temps" | "volume" | "transformation" | null;
  origin_ref: string | null;
  dismissed: boolean;
  created_at: string;
};

type FieldAuditIdeaRow = {
  id: string;
  audit_id: string;
  content: string;
  origin_ref: string | null;
  dismissed: boolean;
  created_at: string;
};

type FieldAuditFlowRow = {
  id: string;
  audit_id: string;
  kind: "parcours" | "direct" | "journee";
  name: string;
  position: number;
  stage_id: string | null;
  volume_period: "jour" | "semaine" | "mois";
  sample_interval_minutes: number;
  created_at: string;
};

type FieldAuditFileRow = {
  id: string;
  audit_id: string;
  step_id: string | null;
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  caption: string | null;
  uploaded: boolean;
  created_at: string;
};

type Generated = "id" | "created_at" | "updated_at";
type InsertOf<Row, Optional extends keyof Row> = Omit<Row, Optional> & Partial<Pick<Row, Optional>>;

type Rel<Name extends string, Cols extends string[], Ref extends string, RefCols extends string[]> = {
  foreignKeyName: Name;
  columns: Cols;
  isOneToOne: false;
  referencedRelation: Ref;
  referencedColumns: RefCols;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: InsertOf<
          ProfileRow,
          | "created_at"
          | "updated_at"
          | "phone"
          | "avatar_url"
          | "is_super_admin"
          | "last_seen_at"
          | "terms_accepted_at"
        >;
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      organizations: {
        Row: OrganizationRow;
        Insert: InsertOf<
          OrganizationRow,
          | Generated
          | "logo_url"
          | "status"
          | "settings"
          | "created_by"
          | "archived_at"
          | "ai_plan"
          | "ai_plan_updated_at"
          | "is_demo"
        >;
        Update: Partial<OrganizationRow>;
        Relationships: [];
      };
      call_analyses: {
        Row: CallAnalysisRow;
        Insert: InsertOf<
          CallAnalysisRow,
          | "id"
          | "created_at"
          | "author_user_id"
          | "title"
          | "status"
          | "error"
          | "audio_path"
          | "audio_deleted_at"
          | "duration_seconds"
          | "summary"
          | "strengths"
          | "improvements"
          | "evaluation_id"
          | "rep_comment"
          | "action_id"
          | "analyzed_at"
          | "validated_at"
        >;
        Update: Partial<CallAnalysisRow>;
        Relationships: [
          Rel<"call_analyses_organization_id_fkey", ["organization_id"], "organizations", ["id"]>,
          Rel<
            "call_analyses_subject_membership_id_organization_id_fkey",
            ["subject_membership_id", "organization_id"],
            "memberships",
            ["id", "organization_id"]
          >,
          Rel<"call_analyses_author_user_id_fkey", ["author_user_id"], "profiles", ["id"]>,
        ];
      };
      call_analysis_transcripts: {
        Row: CallAnalysisTranscriptRow;
        Insert: CallAnalysisTranscriptRow;
        Update: Partial<CallAnalysisTranscriptRow>;
        Relationships: [];
      };
      call_analysis_scores: {
        Row: CallAnalysisScoreRow;
        Insert: InsertOf<
          CallAnalysisScoreRow,
          "decision" | "final_score" | "justification" | "rep_score" | "rep_comment"
        >;
        Update: Partial<CallAnalysisScoreRow>;
        Relationships: [
          Rel<
            "call_analysis_scores_skill_id_organization_id_fkey",
            ["skill_id", "organization_id"],
            "skills",
            ["id", "organization_id"]
          >,
        ];
      };
      ai_instruction_versions: {
        Row: AiInstructionVersionRow;
        Insert: InsertOf<
          AiInstructionVersionRow,
          "id" | "created_at" | "kind" | "example_library_dojo_id" | "note" | "created_by"
        >;
        Update: Partial<AiInstructionVersionRow>;
        Relationships: [
          Rel<
            "ai_instruction_versions_example_library_dojo_id_fkey",
            ["example_library_dojo_id"],
            "library_dojos",
            ["id"]
          >,
          Rel<"ai_instruction_versions_created_by_fkey", ["created_by"], "profiles", ["id"]>,
        ];
      };
      ai_usage: {
        Row: AiUsageRow;
        Insert: InsertOf<AiUsageRow, "id" | "created_at" | "user_id">;
        Update: Partial<AiUsageRow>;
        Relationships: [
          Rel<"ai_usage_organization_id_fkey", ["organization_id"], "organizations", ["id"]>,
        ];
      };
      teams: {
        Row: TeamRow;
        Insert: InsertOf<TeamRow, Generated | "active">;
        Update: Partial<TeamRow>;
        Relationships: [
          Rel<"teams_organization_id_fkey", ["organization_id"], "organizations", ["id"]>,
        ];
      };
      memberships: {
        Row: MembershipRow;
        Insert: InsertOf<MembershipRow, Generated | "job_title" | "team_id" | "active" | "hired_at">;
        Update: Partial<MembershipRow>;
        Relationships: [
          Rel<"memberships_user_id_fkey", ["user_id"], "profiles", ["id"]>,
          Rel<"memberships_organization_id_fkey", ["organization_id"], "organizations", ["id"]>,
          Rel<
            "memberships_team_id_organization_id_fkey",
            ["team_id", "organization_id"],
            "teams",
            ["id", "organization_id"]
          >,
        ];
      };
      team_managers: {
        Row: TeamManagerRow;
        Insert: InsertOf<TeamManagerRow, "created_at">;
        Update: Partial<TeamManagerRow>;
        Relationships: [
          Rel<
            "team_managers_team_id_organization_id_fkey",
            ["team_id", "organization_id"],
            "teams",
            ["id", "organization_id"]
          >,
          Rel<
            "team_managers_membership_id_organization_id_fkey",
            ["membership_id", "organization_id"],
            "memberships",
            ["id", "organization_id"]
          >,
        ];
      };
      invitations: {
        Row: InvitationRow;
        Insert: InsertOf<
          InvitationRow,
          | Generated
          | "team_id"
          | "job_title"
          | "accepted_at"
          | "revoked_at"
          | "invited_by"
          | "last_sent_at"
        >;
        Update: Partial<InvitationRow>;
        Relationships: [
          Rel<"invitations_organization_id_fkey", ["organization_id"], "organizations", ["id"]>,
          Rel<
            "invitations_team_id_organization_id_fkey",
            ["team_id", "organization_id"],
            "teams",
            ["id", "organization_id"]
          >,
        ];
      };
      audit_log: {
        Row: AuditLogRow;
        Insert: InsertOf<
          AuditLogRow,
          "id" | "created_at" | "organization_id" | "actor_user_id" | "target_type" | "target_id" | "details"
        >;
        Update: Partial<AuditLogRow>;
        Relationships: [
          Rel<"audit_log_actor_user_id_fkey", ["actor_user_id"], "profiles", ["id"]>,
          Rel<"audit_log_organization_id_fkey", ["organization_id"], "organizations", ["id"]>,
        ];
      };
      email_log: {
        Row: EmailLogRow;
        Insert: InsertOf<EmailLogRow, "id" | "created_at" | "organization_id" | "provider_id" | "error">;
        Update: Partial<EmailLogRow>;
        Relationships: [];
      };
      framework_templates: {
        Row: FrameworkTemplateRow;
        Insert: InsertOf<FrameworkTemplateRow, Generated | "description" | "published">;
        Update: Partial<FrameworkTemplateRow>;
        Relationships: [];
      };
      template_blocks: {
        Row: TemplateBlockRow;
        Insert: InsertOf<TemplateBlockRow, Generated | "position">;
        Update: Partial<TemplateBlockRow>;
        Relationships: [
          Rel<"template_blocks_template_id_fkey", ["template_id"], "framework_templates", ["id"]>,
        ];
      };
      template_competencies: {
        Row: TemplateCompetencyRow;
        Insert: InsertOf<TemplateCompetencyRow, Generated | "position" | "statement">;
        Update: Partial<TemplateCompetencyRow>;
        Relationships: [
          Rel<"template_competencies_block_id_fkey", ["block_id"], "template_blocks", ["id"]>,
        ];
      };
      template_skills: {
        Row: TemplateSkillRow;
        Insert: InsertOf<TemplateSkillRow, Generated | "position" | "statement" | keyof LevelDescriptors>;
        Update: Partial<TemplateSkillRow>;
        Relationships: [
          Rel<"template_skills_competency_id_fkey", ["competency_id"], "template_competencies", ["id"]>,
        ];
      };
      frameworks: {
        Row: FrameworkRow;
        Insert: InsertOf<FrameworkRow, Generated | "description" | "source_template_id" | "active">;
        Update: Partial<FrameworkRow>;
        Relationships: [];
      };
      blocks: {
        Row: BlockRow;
        Insert: InsertOf<BlockRow, Generated | "position" | "active">;
        Update: Partial<BlockRow>;
        Relationships: [
          Rel<
            "blocks_framework_id_organization_id_fkey",
            ["framework_id", "organization_id"],
            "frameworks",
            ["id", "organization_id"]
          >,
        ];
      };
      competencies: {
        Row: CompetencyRow;
        Insert: InsertOf<CompetencyRow, Generated | "position" | "active" | "statement">;
        Update: Partial<CompetencyRow>;
        Relationships: [
          Rel<
            "competencies_block_id_organization_id_fkey",
            ["block_id", "organization_id"],
            "blocks",
            ["id", "organization_id"]
          >,
        ];
      };
      skills: {
        Row: SkillRow;
        Insert: InsertOf<SkillRow, Generated | "position" | "active" | "statement" | keyof LevelDescriptors>;
        Update: Partial<SkillRow>;
        Relationships: [
          Rel<
            "skills_competency_id_organization_id_fkey",
            ["competency_id", "organization_id"],
            "competencies",
            ["id", "organization_id"]
          >,
        ];
      };
      library_dojos: {
        Row: LibraryDojoRow;
        Insert: InsertOf<LibraryDojoRow, Generated | "pptx_path">;
        Update: Partial<LibraryDojoRow>;
        Relationships: [];
      };
      library_dojo_skills: {
        Row: LibraryDojoSkillRow;
        Insert: LibraryDojoSkillRow;
        Update: Partial<LibraryDojoSkillRow>;
        Relationships: [
          Rel<"library_dojo_skills_library_dojo_id_fkey", ["library_dojo_id"], "library_dojos", ["id"]>,
          Rel<"library_dojo_skills_template_skill_id_fkey", ["template_skill_id"], "template_skills", ["id"]>,
        ];
      };
      dojos: {
        Row: DojoRow;
        Insert: InsertOf<
          DojoRow,
          | Generated
          | "status"
          | "source"
          | "library_dojo_id"
          | "pptx_path"
          | "created_by"
          | "skill_id"
          | "kind"
          | "brief"
        >;
        Update: Partial<DojoRow>;
        Relationships: [
          Rel<
            "dojos_skill_id_organization_id_fkey",
            ["skill_id", "organization_id"],
            "skills",
            ["id", "organization_id"]
          >,
          Rel<"dojos_created_by_fkey", ["created_by"], "profiles", ["id"]>,
          Rel<"dojos_organization_id_fkey", ["organization_id"], "organizations", ["id"]>,
        ];
      };
      evaluations: {
        Row: EvaluationRow;
        Insert: InsertOf<
          EvaluationRow,
          Generated | "status" | "author_user_id" | "author_membership_id" | "general_comment" | "validated_at"
        >;
        Update: Partial<EvaluationRow>;
        Relationships: [
          Rel<
            "evaluations_subject_membership_id_organization_id_fkey",
            ["subject_membership_id", "organization_id"],
            "memberships",
            ["id", "organization_id"]
          >,
          Rel<"evaluations_author_user_id_fkey", ["author_user_id"], "profiles", ["id"]>,
        ];
      };
      evaluation_scores: {
        Row: EvaluationScoreRow;
        Insert: InsertOf<EvaluationScoreRow, "comment" | "updated_at">;
        Update: Partial<EvaluationScoreRow>;
        Relationships: [
          Rel<
            "evaluation_scores_evaluation_id_organization_id_fkey",
            ["evaluation_id", "organization_id"],
            "evaluations",
            ["id", "organization_id"]
          >,
        ];
      };
      manager_notes: {
        Row: ManagerNoteRow;
        Insert: InsertOf<ManagerNoteRow, Generated | "author_user_id">;
        Update: Partial<ManagerNoteRow>;
        Relationships: [Rel<"manager_notes_author_user_id_fkey", ["author_user_id"], "profiles", ["id"]>];
      };
      coaching_requests: {
        Row: CoachingRequestRow;
        Insert: InsertOf<
          CoachingRequestRow,
          Generated | "message" | "status" | "answer" | "answered_by" | "answered_at"
        >;
        Update: Partial<CoachingRequestRow>;
        Relationships: [
          Rel<
            "coaching_requests_requester_membership_id_organization_id_fkey",
            ["requester_membership_id", "organization_id"],
            "memberships",
            ["id", "organization_id"]
          >,
        ];
      };
      coaching_request_skills: {
        Row: CoachingRequestSkillRow;
        Insert: CoachingRequestSkillRow;
        Update: Partial<CoachingRequestSkillRow>;
        Relationships: [
          Rel<
            "coaching_request_skills_request_id_organization_id_fkey",
            ["request_id", "organization_id"],
            "coaching_requests",
            ["id", "organization_id"]
          >,
          Rel<
            "coaching_request_skills_skill_id_organization_id_fkey",
            ["skill_id", "organization_id"],
            "skills",
            ["id", "organization_id"]
          >,
        ];
      };
      coachings: {
        Row: CoachingRow;
        Insert: InsertOf<
          CoachingRow,
          | Generated
          | "coach_membership_id"
          | "coach_user_id"
          | "duration_minutes"
          | "mode"
          | "location"
          | "objective"
          | "status"
          | "cancel_reason"
          | "rep_comment"
          | "closed_at"
          | "reopened_at"
          | "reopen_reason"
          | "request_id"
          | "reminder_sent_at"
        >;
        Update: Partial<CoachingRow>;
        Relationships: [
          Rel<
            "coachings_subject_membership_id_organization_id_fkey",
            ["subject_membership_id", "organization_id"],
            "memberships",
            ["id", "organization_id"]
          >,
          Rel<"coachings_coach_user_id_fkey", ["coach_user_id"], "profiles", ["id"]>,
          Rel<"coachings_organization_id_fkey", ["organization_id"], "organizations", ["id"]>,
        ];
      };
      coaching_skills: {
        Row: CoachingSkillRow;
        Insert: CoachingSkillRow;
        Update: Partial<CoachingSkillRow>;
        Relationships: [
          Rel<
            "coaching_skills_coaching_id_organization_id_fkey",
            ["coaching_id", "organization_id"],
            "coachings",
            ["id", "organization_id"]
          >,
          Rel<
            "coaching_skills_skill_id_organization_id_fkey",
            ["skill_id", "organization_id"],
            "skills",
            ["id", "organization_id"]
          >,
        ];
      };
      coaching_reports: {
        Row: CoachingReportRow;
        Insert: InsertOf<CoachingReportRow, "context" | "strengths" | "improvements" | "action_plan" | "updated_at">;
        Update: Partial<CoachingReportRow>;
        Relationships: [
          Rel<
            "coaching_reports_coaching_id_organization_id_fkey",
            ["coaching_id", "organization_id"],
            "coachings",
            ["id", "organization_id"]
          >,
        ];
      };
      coaching_observations: {
        Row: CoachingObservationRow;
        Insert: InsertOf<CoachingObservationRow, "score" | "comment" | "updated_at">;
        Update: Partial<CoachingObservationRow>;
        Relationships: [
          Rel<
            "coaching_observations_coaching_id_organization_id_fkey",
            ["coaching_id", "organization_id"],
            "coachings",
            ["id", "organization_id"]
          >,
        ];
      };
      actions: {
        Row: ActionRow;
        Insert: InsertOf<
          ActionRow,
          | Generated
          | "skill_id"
          | "description"
          | "due_date"
          | "status"
          | "source"
          | "coaching_id"
          | "created_by"
          | "done_at"
        >;
        Update: Partial<ActionRow>;
        Relationships: [
          Rel<
            "actions_subject_membership_id_organization_id_fkey",
            ["subject_membership_id", "organization_id"],
            "memberships",
            ["id", "organization_id"]
          >,
          Rel<"actions_skill_id_organization_id_fkey", ["skill_id", "organization_id"], "skills", ["id", "organization_id"]>,
        ];
      };
      dojo_sessions: {
        Row: DojoSessionRow;
        Insert: InsertOf<
          DojoSessionRow,
          Generated | "coach_user_id" | "held_on" | "scenario" | "went_well" | "priority_axis" | "commitment" | "coaching_id"
        >;
        Update: Partial<DojoSessionRow>;
        Relationships: [
          Rel<"dojo_sessions_dojo_id_organization_id_fkey", ["dojo_id", "organization_id"], "dojos", ["id", "organization_id"]>,
          Rel<"dojo_sessions_coach_user_id_fkey", ["coach_user_id"], "profiles", ["id"]>,
        ];
      };
      dojo_session_participants: {
        Row: DojoSessionParticipantRow;
        Insert: DojoSessionParticipantRow;
        Update: Partial<DojoSessionParticipantRow>;
        Relationships: [
          Rel<
            "dojo_session_participants_session_id_organization_id_fkey",
            ["session_id", "organization_id"],
            "dojo_sessions",
            ["id", "organization_id"]
          >,
          Rel<
            "dojo_session_participants_membership_id_organization_id_fkey",
            ["membership_id", "organization_id"],
            "memberships",
            ["id", "organization_id"]
          >,
        ];
      };
      crm_companies: {
        Row: CrmCompanyRow;
        Insert: InsertOf<CrmCompanyRow, "id" | "contact_name" | "contact_role" | "phone" | "email" | "city" | "address" | "sector" | "headcount" | "created_at" | "updated_at">;
        Update: Partial<CrmCompanyRow>;
        Relationships: [];
      };
      crm_deals: {
        Row: CrmDealRow;
        Insert: InsertOf<CrmDealRow, "id" | "status" | "next_label" | "next_on" | "next_at" | "followups" | "details" | "source" | "organization_id" | "closed_at" | "last_contact_at" | "created_at" | "updated_at">;
        Update: Partial<CrmDealRow>;
        Relationships: [];
      };
      crm_events: {
        Row: CrmEventRow;
        Insert: InsertOf<CrmEventRow, "id" | "created_at">;
        Update: Partial<CrmEventRow>;
        Relationships: [];
      };
      crm_tasks: {
        Row: CrmTaskRow;
        Insert: InsertOf<CrmTaskRow, "id" | "done_at" | "created_at">;
        Update: Partial<CrmTaskRow>;
        Relationships: [];
      };
      crm_options: {
        Row: CrmOptionRow;
        Insert: InsertOf<CrmOptionRow, "id" | "days" | "gain" | "chosen" | "created_at">;
        Update: Partial<CrmOptionRow>;
        Relationships: [];
      };
      crm_scripts: {
        Row: CrmScriptRow;
        Insert: InsertOf<CrmScriptRow, "updated_at">;
        Update: Partial<CrmScriptRow>;
        Relationships: [];
      };
      crm_quotes: {
        Row: CrmQuoteRow;
        Insert: InsertOf<CrmQuoteRow, "id" | "status" | "answered_at" | "created_at">;
        Update: Partial<CrmQuoteRow>;
        Relationships: [];
      };
      guide_contacts: {
        Row: GuideContactRow;
        Insert: InsertOf<
          GuideContactRow,
          | "id"
          | "created_at"
          | "phone"
          | "consent_at"
          | "download_token"
          | "downloaded_at"
          | "contacted_at"
          | "deal_id"
          | "last_requested_at"
        >;
        Update: Partial<GuideContactRow>;
        Relationships: [];
      };
      field_audits: {
        Row: FieldAuditRow;
        Insert: InsertOf<
          FieldAuditRow,
          | Generated
          | "sector"
          | "headcount"
          | "flow_studied"
          | "contacts"
          | "context_notes"
          | "audit_date"
          | "status"
          | "volume_period"
          | "sample_interval_minutes"
          | "deal_id"
          | "created_by"
        >;
        Update: Partial<FieldAuditRow>;
        Relationships: [];
      };
      field_audit_steps: {
        Row: FieldAuditStepRow;
        Insert: InsertOf<
          FieldAuditStepRow,
          | "id"
          | "created_at"
          | "position"
          | "actor"
          | "gesture"
          | "tool"
          | "data_in_out"
          | "duration"
          | "frequency"
          | "pain_points"
          | "workarounds"
          | "captured_at"
          | "quick_note"
          | "tags"
          | "voice_transcript"
          | "prefilled_at"
          | "validated_at"
          | "stage_id"
          | "stage_id"
        >;
        Update: Partial<FieldAuditStepRow>;
        Relationships: [Rel<"field_audit_steps_audit_id_fkey", ["audit_id"], "field_audits", ["id"]>];
      };
      field_audit_tools: {
        Row: FieldAuditToolRow;
        Insert: InsertOf<
          FieldAuditToolRow,
          "id" | "created_at" | "used_by" | "data_held" | "export_possible" | "connection_possible" | "notes"
        >;
        Update: Partial<FieldAuditToolRow>;
        Relationships: [Rel<"field_audit_tools_audit_id_fkey", ["audit_id"], "field_audits", ["id"]>];
      };
      field_audit_pain_points: {
        Row: FieldAuditPainPointRow;
        Insert: InsertOf<
          FieldAuditPainPointRow,
          | "id"
          | "created_at"
          | "time_lost"
          | "frequency"
          | "ease"
          | "lever"
          | "origin_ref"
          | "dismissed"
        >;
        Update: Partial<FieldAuditPainPointRow>;
        Relationships: [Rel<"field_audit_pain_points_audit_id_fkey", ["audit_id"], "field_audits", ["id"]>];
      };
      field_audit_stages: {
        Row: FieldAuditStageRow;
        Insert: InsertOf<
          FieldAuditStageRow,
          "id" | "created_at" | "volume" | "lost" | "delay_days" | "source" | "notes" | "is_bottleneck"
        >;
        Update: Partial<FieldAuditStageRow>;
        Relationships: [Rel<"field_audit_stages_audit_id_fkey", ["audit_id"], "field_audits", ["id"]>];
      };
      field_audit_samples: {
        Row: FieldAuditSampleRow;
        Insert: InsertOf<FieldAuditSampleRow, "id" | "created_at" | "sampled_at" | "note">;
        Update: Partial<FieldAuditSampleRow>;
        Relationships: [Rel<"field_audit_samples_audit_id_fkey", ["audit_id"], "field_audits", ["id"]>];
      };
      field_audit_flows: {
        Row: FieldAuditFlowRow;
        Insert: InsertOf<
          FieldAuditFlowRow,
          "id" | "created_at" | "position" | "stage_id" | "volume_period" | "sample_interval_minutes"
        >;
        Update: Partial<FieldAuditFlowRow>;
        Relationships: [Rel<"field_audit_flows_audit_id_fkey", ["audit_id"], "field_audits", ["id"]>];
      };
      field_audit_ideas: {
        Row: FieldAuditIdeaRow;
        Insert: InsertOf<FieldAuditIdeaRow, "id" | "created_at" | "origin_ref" | "dismissed">;
        Update: Partial<FieldAuditIdeaRow>;
        Relationships: [Rel<"field_audit_ideas_audit_id_fkey", ["audit_id"], "field_audits", ["id"]>];
      };
      field_audit_files: {
        Row: FieldAuditFileRow;
        Insert: InsertOf<FieldAuditFileRow, "id" | "created_at" | "step_id" | "caption" | "uploaded">;
        Update: Partial<FieldAuditFileRow>;
        Relationships: [Rel<"field_audit_files_audit_id_fkey", ["audit_id"], "field_audits", ["id"]>];
      };
    };
    Views: {
      v_latest_skill_scores: { Row: LatestSkillScoreRow; Relationships: [] };
    };
    Functions: {
      is_super_admin: { Args: Record<string, never>; Returns: boolean };
      my_role: { Args: { org: string }; Returns: OrgRole | null };
      is_org_admin: { Args: { org: string }; Returns: boolean };
      can_manage_member: { Args: { member: string }; Returns: boolean };
      managed_member_ids: { Args: { org: string }; Returns: string[] };
      can_view_member: { Args: { member: string }; Returns: boolean };
      copy_template_to_organization: { Args: { template: string; org: string }; Returns: string };
      is_skill_used: { Args: { skill: string }; Returns: boolean };
      is_competency_used: { Args: { competency: string }; Returns: boolean };
      is_block_used: { Args: { block: string }; Returns: boolean };
      used_skill_ids: { Args: { org: string }; Returns: string[] };
      duplicate_template: { Args: { template: string; new_name: string }; Returns: string };
      mastery_percent: { Args: { member: string }; Returns: number | null };
      anonymize_profile: { Args: { target: string }; Returns: undefined };
      purge_organization: { Args: { org: string }; Returns: string[] };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
