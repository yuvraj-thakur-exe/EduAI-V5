/// <reference types="vite/client" />
/**
 * Entrance Arena — Universal API Client
 * Connects React Frontend to Express API Gateway, Firebase SQL Connect, and Supabase Postgres
 */
import { syncAttemptToSupabase, syncSyllabusToSupabase } from "../lib/supabase";
import { syncAttemptToSqlConnect, syncSyllabusTopicToSqlConnect } from "./dataConnectService";

const configuredApiUrl = ((import.meta as any).env?.VITE_API_URL || "").trim();
const isLocalHostBrowser =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
const isFirebaseHosted =
  typeof window !== "undefined" &&
  (window.location.hostname.endsWith(".web.app") ||
    window.location.hostname.endsWith(".firebaseapp.com"));

const DEFAULT_PUBLIC_API_URL = "https://entrancearena.vercel.app";

const API_BASE_URL =
  !isLocalHostBrowser && configuredApiUrl.includes("localhost")
    ? isFirebaseHosted
      ? DEFAULT_PUBLIC_API_URL
      : ""
    : configuredApiUrl || (isFirebaseHosted ? DEFAULT_PUBLIC_API_URL : "");

export interface QuestionFilter {
  subject?: string;
  chapter?: string;
  difficulty?: string;
  exam?: string;
  type?: string;
  year?: number;
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export const apiClient = {
  baseUrl: API_BASE_URL,

  async getHealth() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/health`);
      return await res.json();
    } catch (e: any) {
      return { status: "offline", error: e.message };
    }
  },

  async getQuestions(filter: QuestionFilter = {}) {
    const params = new URLSearchParams();
    if (filter.subject) params.append("subject", filter.subject);
    if (filter.chapter) params.append("chapter", filter.chapter);
    if (filter.difficulty) params.append("difficulty", filter.difficulty);
    if (filter.exam) params.append("exam", filter.exam);
    if (filter.type) params.append("type", filter.type);
    if (filter.year) params.append("year", filter.year.toString());
    if (filter.search) params.append("search", filter.search);
    if (filter.status) params.append("status", filter.status);
    if (filter.page) params.append("page", filter.page.toString());
    if (filter.limit) params.append("limit", filter.limit.toString());

    const res = await fetch(`${API_BASE_URL}/api/questions?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async createQuestion(payload: Record<string, any>) {
    const res = await fetch(`${API_BASE_URL}/api/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async deleteQuestion(id: string | number) {
    const res = await fetch(`${API_BASE_URL}/api/questions/${encodeURIComponent(String(id))}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async bulkImportQuestions(questions: any[]) {
    const res = await fetch(`${API_BASE_URL}/api/questions/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questions }),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async getReports(status: string = "all") {
    const res = await fetch(`${API_BASE_URL}/api/reports?status=${encodeURIComponent(status)}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async createReport(payload: {
    type?: "question" | "solution";
    questionId: string | number;
    solutionId?: string;
    questionText?: string;
    subject?: string;
    chapter?: string;
    exam?: string;
    issueType: string;
    comments?: string;
    reporterId?: string;
    reporterName?: string;
  }) {
    const res = await fetch(`${API_BASE_URL}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async updateReport(id: string, payload: { status?: "pending" | "resolved" | "dismissed"; resolutionNote?: string }) {
    const res = await fetch(`${API_BASE_URL}/api/reports/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async getExams(examType?: string) {
    const url = examType
      ? `${API_BASE_URL}/api/exams?examType=${encodeURIComponent(examType)}`
      : `${API_BASE_URL}/api/exams`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async getExamById(id: string) {
    const res = await fetch(`${API_BASE_URL}/api/exams/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async submitAttempt(payload: {
    studentId: string;
    studentName: string;
    studentEmail?: string;
    examId: string;
    examTitle?: string;
    examType?: string;
    responses: Array<{
      questionId: string;
      questionText?: string;
      options?: string[];
      correctAnswer?: number | string;
      correctOptions?: number[];
      type?: string;
      subject?: string;
      chapter?: string;
      topic?: string;
      marks?: number;
      negativeMarks?: number;
      solution?: string;
      selectedOption?: number | string;
      selectedOptions?: number[];
      numericalAnswer?: number;
      confidence?: "sure" | "fifty_fifty" | "guess";
      timeSpentSeconds?: number;
      status?: string;
    }>;
    totalTimeSpentSeconds: number;
  }) {
    const res = await fetch(`${API_BASE_URL}/api/attempts/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();

    // Non-blocking dual-sync to Supabase & Firebase SQL Connect
    const attemptObj = data?.attempt;
    if (attemptObj) {
      syncAttemptToSupabase({
        id: attemptObj._id || data.id || `att-${Date.now()}`,
        studentId: payload.studentId,
        studentName: payload.studentName,
        examId: payload.examId,
        examTitle: payload.examTitle || attemptObj.examTitle || "Mock Exam",
        examType: payload.examType || attemptObj.examType || "GATE_CS",
        totalScore: Number(attemptObj.totalScore ?? data.score ?? 0),
        maximumMarks: Number(attemptObj.maximumMarks ?? 100),
        accuracy: Number(attemptObj.accuracy ?? data.accuracy ?? 0),
        correctCount: Number(attemptObj.correctCount ?? data.correctCount ?? 0),
        incorrectCount: Number(attemptObj.incorrectCount ?? data.incorrectCount ?? 0),
        unattemptedCount: Number(attemptObj.unattemptedCount ?? data.unattemptedCount ?? 0),
        totalTimeSec: Number(payload.totalTimeSpentSeconds || 0),
        subjectBreakdown: attemptObj.subjectBreakdown,
        confidenceBreakdown: attemptObj.confidenceBreakdown,
        responses: attemptObj.responses,
      }).catch(() => {});

      syncAttemptToSqlConnect({
        examId: payload.examId,
        examTitle: payload.examTitle || attemptObj.examTitle || "Mock Exam",
        examType: payload.examType || attemptObj.examType || "GATE_CS",
        totalScore: Number(attemptObj.totalScore ?? data.score ?? 0),
        maximumMarks: Number(attemptObj.maximumMarks ?? 100),
        accuracy: Number(attemptObj.accuracy ?? data.accuracy ?? 0),
        correctCount: Number(attemptObj.correctCount ?? data.correctCount ?? 0),
        incorrectCount: Number(attemptObj.incorrectCount ?? data.incorrectCount ?? 0),
        unattemptedCount: Number(attemptObj.unattemptedCount ?? data.unattemptedCount ?? 0),
        totalTimeSec: Number(payload.totalTimeSpentSeconds || 0),
      }).catch(() => {});
    }

    return data;
  },

  async getStudentAttempts(studentId: string) {
    const res = await fetch(`${API_BASE_URL}/api/attempts/student/${encodeURIComponent(studentId)}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async getAttemptAnalysis(attemptId: string) {
    const res = await fetch(`${API_BASE_URL}/api/attempts/${encodeURIComponent(attemptId)}/analysis`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async getMistakes(
    studentId: string,
    filter: { subject?: string; isMastered?: boolean; dueOnly?: boolean; errorCategory?: string } = {}
  ) {
    const params = new URLSearchParams();
    if (filter.subject) params.append("subject", filter.subject);
    if (filter.errorCategory) params.append("errorCategory", filter.errorCategory);
    if (filter.isMastered !== undefined) params.append("isMastered", String(filter.isMastered));
    if (filter.dueOnly) params.append("dueOnly", "true");

    const res = await fetch(
      `${API_BASE_URL}/api/mistakes/${encodeURIComponent(studentId)}?${params.toString()}`
    );
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async createMistake(payload: Record<string, any>) {
    const res = await fetch(`${API_BASE_URL}/api/mistakes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async updateMistake(
    id: string,
    update: {
      errorCategory?: string;
      personalNotes?: string;
      isMastered?: boolean;
      reviewResult?: "correct" | "wrong";
    }
  ) {
    const res = await fetch(`${API_BASE_URL}/api/mistakes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async deleteMistake(id: string) {
    const res = await fetch(`${API_BASE_URL}/api/mistakes/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async getSyllabus(studentId: string) {
    const res = await fetch(`${API_BASE_URL}/api/syllabus/${encodeURIComponent(studentId)}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async updateSyllabus(
    studentId: string,
    payload: { targetExam?: string; targetDate?: string; topicUpdate?: Record<string, any> }
  ) {
    const res = await fetch(`${API_BASE_URL}/api/syllabus/${encodeURIComponent(studentId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();

    // Non-blocking dual-sync to Supabase & Firebase SQL Connect
    if (data?.syllabus) {
      syncSyllabusToSupabase({
        studentId,
        targetExam: data.syllabus.targetExam,
        targetDate: data.syllabus.targetDate,
        topics: data.syllabus.topics,
      }).catch(() => {});
    }
    if (payload.topicUpdate?.topicKey) {
      syncSyllabusTopicToSqlConnect({
        topicKey: payload.topicUpdate.topicKey,
        exam: payload.topicUpdate.exam || payload.targetExam || "GATE CS",
        subject: payload.topicUpdate.subject || "General",
        chapter: payload.topicUpdate.chapter || "General",
        status: payload.topicUpdate.status || "in_progress",
        priority: payload.topicUpdate.priority || "Medium",
        confidence: Number(payload.topicUpdate.confidence ?? 3),
      }).catch(() => {});
    }

    return data;
  },

  async getBookmarks(studentId: string) {
    const res = await fetch(`${API_BASE_URL}/api/bookmarks/${encodeURIComponent(studentId)}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async toggleBookmark(payload: Record<string, any>) {
    const res = await fetch(`${API_BASE_URL}/api/bookmarks/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async generateStudyPlan(payload: {
    studentId: string;
    targetExam: string;
    targetDate: string;
    dailyHours: number;
    weakSubjects?: string[];
  }) {
    const res = await fetch(`${API_BASE_URL}/api/syllabus/plan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async parseQuestionsFromPaper(payload: { rawText?: string; pdfBase64?: string; fileName?: string }) {
    const res = await fetch(`${API_BASE_URL}/api/questions/parse-paper`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || `HTTP error! status: ${res.status}`);
    return data;
  },

  async getLeaderboard(examId: string, limit = 20) {
    const res = await fetch(`${API_BASE_URL}/api/leaderboard/${encodeURIComponent(examId)}?limit=${limit}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },

  async getStudentAnalytics(studentId: string) {
    const res = await fetch(`${API_BASE_URL}/api/analytics/student/${encodeURIComponent(studentId)}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  },
};
