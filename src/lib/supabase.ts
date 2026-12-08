/// <reference types="vite/client" />
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export async function ensureSupabaseSession(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.user?.id) {
      return data.session.user.id;
    }
    // Try anonymous Supabase session when Anonymous Sign-ins are enabled in Supabase Auth
    const anon = await supabase.auth.signInAnonymously();
    return anon?.data?.user?.id || null;
  } catch {
    return null;
  }
}

export async function checkSupabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  url: string;
  tablesReady: boolean;
  error?: string;
}> {
  if (!supabase) {
    return {
      configured: false,
      connected: false,
      url: "",
      tablesReady: false,
      error: "VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY missing",
    };
  }
  try {
    const { error } = await supabase.from("questions").select("id", { head: true, count: "exact" });
    if (error) {
      const missingTable =
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        error.message?.includes("schema cache") ||
        error.message?.includes("does not exist");
      return {
        configured: true,
        connected: true,
        url: SUPABASE_URL,
        tablesReady: !missingTable && false,
        error: missingTable ? "Connected to Supabase; schema SQL not yet applied." : error.message,
      };
    }
    return {
      configured: true,
      connected: true,
      url: SUPABASE_URL,
      tablesReady: true,
    };
  } catch (e: any) {
    return {
      configured: true,
      connected: false,
      url: SUPABASE_URL,
      tablesReady: false,
      error: e?.message || "Connection failed",
    };
  }
}

export async function fetchQuestionsFromSupabase(limit = 200) {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from("questions")
      .select("*")
      .eq("status", "active")
      .limit(limit);
    if (error || !Array.isArray(data)) return [];
    return data.map((row: any) => ({
      id: row.id,
      externalId: row.id,
      exam: row.exam,
      subject: row.subject,
      chapter: row.chapter,
      topic: row.topic,
      type: row.type,
      difficulty: row.difficulty,
      text: row.text,
      options: Array.isArray(row.options) ? row.options : [],
      correctAnswer: row.correct_answer,
      correctOptions: Array.isArray(row.correct_options) ? row.correct_options : undefined,
      tolerance: row.tolerance,
      marks: row.marks,
      negativeMarks: row.negative_marks,
      solution: row.solution,
      hints: Array.isArray(row.hints) ? row.hints : [],
      year: row.year,
      tags: Array.isArray(row.tags) ? row.tags : [],
      status: row.status,
    }));
  } catch {
    return [];
  }
}

export async function syncAttemptToSupabase(attempt: {
  id: string;
  studentId: string;
  studentName?: string;
  examId: string;
  examTitle: string;
  examType: string;
  totalScore: number;
  maximumMarks: number;
  accuracy: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  totalTimeSec: number;
  subjectBreakdown?: Record<string, unknown>;
  confidenceBreakdown?: Record<string, unknown>;
  responses?: unknown[];
}): Promise<boolean> {
  if (!supabase) return false;
  try {
    const supaUid = await ensureSupabaseSession();
    if (!supaUid) return false;
    const { error } = await supabase.from("test_attempts").upsert({
      id: attempt.id,
      user_id: supaUid,
      student_id: attempt.studentId,
      student_name: attempt.studentName || "Aspirant",
      exam_id: attempt.examId,
      exam_title: attempt.examTitle,
      exam_type: attempt.examType,
      total_score: attempt.totalScore,
      maximum_marks: attempt.maximumMarks,
      accuracy: attempt.accuracy,
      correct_count: attempt.correctCount,
      incorrect_count: attempt.incorrectCount,
      unattempted_count: attempt.unattemptedCount,
      total_time_sec: attempt.totalTimeSec,
      subject_breakdown: attempt.subjectBreakdown || {},
      confidence_breakdown: attempt.confidenceBreakdown || {},
      responses: attempt.responses || [],
    });
    return !error;
  } catch {
    return false;
  }
}

export async function syncSyllabusToSupabase(payload: {
  studentId: string;
  targetExam?: string;
  targetDate?: string;
  topics?: Record<string, unknown>;
}): Promise<boolean> {
  if (!supabase) return false;
  try {
    const supaUid = await ensureSupabaseSession();
    if (!supaUid) return false;
    const { error } = await supabase.from("syllabus_progress").upsert({
      id: `syl-${supaUid}`,
      user_id: supaUid,
      student_id: payload.studentId,
      target_exam: payload.targetExam || "GATE CS",
      target_date: payload.targetDate || new Date(Date.now() + 90 * 86400000).toISOString().split("T")[0],
      topics: payload.topics || {},
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}
