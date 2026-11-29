import "server-only";

import { z } from "zod";

import type {
  CallAnalysisStatus,
  Improvement,
  ScoreDecision,
  Strength,
} from "@/lib/domain/call-analysis";
import { createClient } from "@/lib/supabase/server";

export type CallAnalysisSummary = {
  id: string;
  title: string | null;
  callDate: string;
  status: CallAnalysisStatus;
  createdAt: string;
};

export async function listCallAnalyses(memberId: string): Promise<CallAnalysisSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("call_analyses")
    .select("id, title, call_date, status, created_at")
    .eq("subject_membership_id", memberId)
    .order("call_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((a) => ({
    id: a.id,
    title: a.title,
    callDate: a.call_date,
    status: a.status,
    createdAt: a.created_at,
  }));
}

const strengthsSchema = z.array(
  z.object({ skill_id: z.string(), title: z.string(), evidence: z.string() }),
);
const improvementsSchema = z.array(
  z.object({ skill_id: z.string(), title: z.string(), why: z.string(), advice: z.string() }),
);

export type ProposedScore = {
  skillId: string;
  skillName: string;
  competencyName: string;
  proposedScore: number;
  justification: string | null;
  decision: ScoreDecision;
  finalScore: number | null;
  repScore: number | null;
  repComment: string | null;
};

export type CallAnalysisDetail = {
  id: string;
  organizationId: string;
  subjectMembershipId: string;
  repName: string;
  authorName: string | null;
  title: string | null;
  callDate: string;
  status: CallAnalysisStatus;
  error: string | null;
  durationSeconds: number | null;
  summary: string | null;
  strengths: (Strength & { skillName: string })[];
  improvements: (Improvement & { skillName: string })[];
  scores: ProposedScore[];
  transcript: string | null;
  /** Le regard du commercial sur son appel, avant le débrief. */
  repComment: string | null;
  authorUserId: string | null;
  actionId: string | null;
  audioDeleted: boolean;
  createdAt: string;
  analyzedAt: string | null;
  validatedAt: string | null;
};

export async function getCallAnalysis(id: string): Promise<CallAnalysisDetail | null> {
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("call_analyses")
    .select(
      "id, organization_id, subject_membership_id, author_user_id, title, call_date, status, error, duration_seconds, summary, strengths, improvements, rep_comment, action_id, audio_deleted_at, created_at, analyzed_at, validated_at, memberships!inner(profiles!inner(first_name, last_name)), profiles(first_name, last_name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!a) return null;

  const [{ data: scoreRows }, { data: transcriptRow }, { data: skillRows }] = await Promise.all([
    supabase
      .from("call_analysis_scores")
      .select(
        "skill_id, proposed_score, justification, decision, final_score, rep_score, rep_comment",
      )
      .eq("analysis_id", id),
    supabase
      .from("call_analysis_transcripts")
      .select("transcript")
      .eq("analysis_id", id)
      .maybeSingle(),
    supabase
      .from("skills")
      .select("id, name, competencies!inner(name)")
      .eq("organization_id", a.organization_id),
  ]);
  const skills = new Map(
    (skillRows ?? []).map((s) => [s.id, { name: s.name, competency: s.competencies.name }]),
  );
  const skillName = (skillId: string) => skills.get(skillId)?.name ?? "Compétence retirée";

  const strengths = strengthsSchema.safeParse(a.strengths);
  const improvements = improvementsSchema.safeParse(a.improvements);
  const rep = a.memberships.profiles;

  return {
    id: a.id,
    organizationId: a.organization_id,
    subjectMembershipId: a.subject_membership_id,
    repName: `${rep.first_name} ${rep.last_name}`,
    authorName: a.profiles ? `${a.profiles.first_name} ${a.profiles.last_name}` : null,
    title: a.title,
    callDate: a.call_date,
    status: a.status,
    error: a.error,
    durationSeconds: a.duration_seconds,
    summary: a.summary,
    strengths: (strengths.success ? strengths.data : []).map((s) => ({
      ...s,
      skillName: skillName(s.skill_id),
    })),
    improvements: (improvements.success ? improvements.data : []).map((s) => ({
      ...s,
      skillName: skillName(s.skill_id),
    })),
    scores: (scoreRows ?? [])
      .map((s) => ({
        skillId: s.skill_id,
        skillName: skillName(s.skill_id),
        competencyName: skills.get(s.skill_id)?.competency ?? "",
        proposedScore: s.proposed_score,
        justification: s.justification,
        decision: s.decision,
        finalScore: s.final_score,
        repScore: s.rep_score,
        repComment: s.rep_comment,
      }))
      .sort((x, y) => x.competencyName.localeCompare(y.competencyName, "fr")),
    transcript: transcriptRow?.transcript ?? null,
    repComment: a.rep_comment,
    authorUserId: a.author_user_id,
    actionId: a.action_id,
    audioDeleted: a.audio_deleted_at !== null,
    createdAt: a.created_at,
    analyzedAt: a.analyzed_at,
    validatedAt: a.validated_at,
  };
}
