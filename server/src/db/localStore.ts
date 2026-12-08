import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  CURATED_QUESTIONS,
  CURATED_EXAMS,
  type SeedQuestion,
  type SeedExam,
} from "../data/curatedQuestions.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_SERVERLESS = Boolean(process.env.VERCEL);
const DATA_DIR = IS_SERVERLESS
  ? path.join("/tmp", "entrancearena-data")
  : path.resolve(__dirname, "../../data");
const DB_FILE = path.join(DATA_DIR, "entrancearena.db.json");

export interface StoredMistake {
  id: string;
  studentId: string;
  questionId: string;
  attemptId?: string;
  examTitle?: string;
  questionText?: string;
  options?: string[];
  solution?: string;
  subject: string;
  chapter: string;
  topic: string;
  errorCategory:
    | "Conceptual Gap"
    | "Calculation Error"
    | "Silly Mistake"
    | "Time Pressure"
    | "Formula Forgotten"
    | "Guessed Wrong";
  userAnswer?: string;
  correctAnswer?: string;
  personalNotes?: string;
  boxStage: 1 | 2 | 3;
  nextReviewDate: string;
  revisionCount: number;
  isMastered: boolean;
  lastReviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSyllabusTopic {
  topicKey: string;
  exam: string;
  subject: string;
  chapter: string;
  status: "not_started" | "in_progress" | "completed";
  priority?: "High" | "Medium" | "Low";
  confidence?: number; // 1-5
  updatedAt: string;
}

export interface StoredSyllabusRecord {
  studentId: string;
  targetExam: string;
  targetDate: string;
  topics: Record<string, StoredSyllabusTopic>;
}

export interface StoredBookmark {
  id: string;
  studentId: string;
  questionId: string;
  subject: string;
  chapter: string;
  text: string;
  options: string[];
  correctAnswer: number | string;
  solution?: string;
  folder: string;
  notes?: string;
  createdAt: string;
}

export interface StoredReport {
  id: string;
  type: "question" | "solution";
  questionId: string;
  solutionId?: string;
  questionText?: string;
  subject?: string;
  chapter?: string;
  exam?: string;
  issueType: string;
  comments?: string;
  reporterId: string;
  reporterName?: string;
  status: "pending" | "resolved" | "dismissed";
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAttempt {
  _id: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  examId: string;
  examTitle: string;
  examType?: string;
  responses: any[];
  totalScore: number;
  maximumMarks: number;
  positiveMarks: number;
  negativeMarks: number;
  accuracy: number;
  totalTimeSpentSeconds: number;
  rank: number;
  percentile: number;
  subjectBreakdown: Record<string, any>;
  confidenceBreakdown?: any;
  submittedAt: string;
}

interface DatabaseSchema {
  questions: SeedQuestion[];
  exams: SeedExam[];
  attempts: StoredAttempt[];
  mistakes: StoredMistake[];
  syllabus: Record<string, StoredSyllabusRecord>;
  bookmarks: StoredBookmark[];
  reports: StoredReport[];
}

function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

class LocalPersistentStore {
  private data: DatabaseSchema;
  private writeChain: Promise<void> = Promise.resolve();

  constructor() {
    this.data = this.loadFromDisk();
  }

  private createInitialState(): DatabaseSchema {
    return {
      questions: [...CURATED_QUESTIONS],
      exams: [...CURATED_EXAMS],
      attempts: [],
      mistakes: [],
      syllabus: {},
      bookmarks: [],
      reports: [],
    };
  }

  private loadFromDisk(): DatabaseSchema {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, "utf-8");
        const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
        const initial = this.createInitialState();

        // Merge curated questions/exams so new updates appear while preserving user records
        const existingQIds = new Set((parsed.questions || []).map((q) => q.id));
        const mergedQuestions = [
          ...(parsed.questions || []),
          ...initial.questions.filter((q) => !existingQIds.has(q.id)),
        ];

        const existingExamIds = new Set((parsed.exams || []).map((e) => e.id));
        const mergedExams = [
          ...(parsed.exams || []),
          ...initial.exams.filter((e) => !existingExamIds.has(e.id)),
        ];

        return {
          questions: mergedQuestions,
          exams: mergedExams,
          attempts: parsed.attempts || [],
          mistakes: parsed.mistakes || [],
          syllabus: parsed.syllabus || {},
          bookmarks: parsed.bookmarks || [],
          reports: parsed.reports || [],
        };
      }
    } catch (err: any) {
      console.warn("[LocalStore] Failed to load DB file, initializing fresh store:", err.message);
    }

    const fresh = this.createInitialState();
    this.persistSync(fresh);
    return fresh;
  }

  private persistSync(snapshot: DatabaseSchema) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), "utf-8");
      fs.renameSync(tmp, DB_FILE);
    } catch (err: any) {
      console.warn("[LocalStore] Disk persist skipped:", err?.message || err);
    }
  }

  private persistAsync() {
    const snapshot = this.data;
    this.writeChain = this.writeChain
      .then(async () => {
        this.persistSync(snapshot);
      })
      .catch((err) => {
        console.error("[LocalStore] Persist error:", err);
      });
    return this.writeChain;
  }

  // ── Questions ──────────────────────────────────────────────────────────────
  listQuestions(filter: {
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
  }) {
    const {
      subject,
      chapter,
      difficulty,
      exam,
      type,
      year,
      search,
      status = "active",
      page = 1,
      limit = 50,
    } = filter;

    let list = this.data.questions.filter((q) => {
      if (status && status !== "all" && q.status !== status) return false;
      if (subject && subject !== "All" && q.subject.toLowerCase() !== subject.toLowerCase()) return false;
      if (chapter && !q.chapter.toLowerCase().includes(chapter.toLowerCase())) return false;
      if (difficulty && difficulty !== "All" && q.difficulty.toLowerCase() !== difficulty.toLowerCase()) return false;
      if (exam && exam !== "All") {
        const normExam = exam.toUpperCase().replace(/[\s-]+/g, "_");
        const qExam = (q.exam || "").toUpperCase().replace(/[\s-]+/g, "_");
        if (qExam !== normExam && !qExam.includes(normExam)) return false;
      }
      if (type && q.type !== type) return false;
      if (year && Number(q.year) !== Number(year)) return false;
      if (search) {
        const s = search.toLowerCase();
        const hit =
          q.text.toLowerCase().includes(s) ||
          q.chapter.toLowerCase().includes(s) ||
          (q.topic || "").toLowerCase().includes(s) ||
          (q.tags || []).some((t) => t.toLowerCase().includes(s));
        if (!hit) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => (b.year || 0) - (a.year || 0));
    const total = list.length;
    const start = (page - 1) * limit;
    const paginated = list.slice(start, start + limit);

    return {
      questions: paginated,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  getQuestionById(id: string) {
    return (
      this.data.questions.find(
        (q) => q.id === id || String(q.externalId) === String(id)
      ) || null
    );
  }

  getQuestionsByIds(ids: string[]) {
    const idSet = new Set(ids.map(String));
    return this.data.questions.filter(
      (q) => idSet.has(q.id) || idSet.has(String(q.externalId))
    );
  }

  createQuestion(input: Partial<SeedQuestion> & Record<string, any>): SeedQuestion {
    const id = input.id ? String(input.id) : `q-custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const existingIdx = this.data.questions.findIndex((q) => q.id === id);

    const normalizedOptions = Array.isArray(input.options)
      ? input.options.map((opt: any) => (typeof opt === "string" ? { text: opt } : { text: opt.text || "", image: opt.image }))
      : [];

    const record: SeedQuestion = {
      id,
      externalId: input.externalId || (typeof input.id === "number" ? input.id : Date.now()),
      text: input.text || "",
      options: normalizedOptions,
      correctAnswer: Number(input.correctAnswer ?? 0),
      correctOptions: Array.isArray(input.correctOptions) ? input.correctOptions : undefined,
      tolerance: input.tolerance ?? 0.01,
      type: input.type || "single",
      subject: input.subject || "Physics",
      chapter: input.chapter || "General",
      topic: input.topic || input.chapter || "General",
      difficulty: input.difficulty || "Medium",
      exam: input.exam || "JEE_MAIN",
      year: input.year ? Number(input.year) : new Date().getFullYear(),
      marks: input.marks ?? 4,
      negativeMarks: input.negativeMarks ?? 1,
      solution: input.solution || "",
      hints: Array.isArray(input.hints) ? input.hints : [],
      tags: Array.isArray(input.tags) ? input.tags : [],
      status: input.status || "active",
    };

    if (existingIdx >= 0) {
      this.data.questions[existingIdx] = record;
    } else {
      this.data.questions.unshift(record);
    }
    this.persistAsync();
    return record;
  }

  bulkCreateQuestions(items: any[]): SeedQuestion[] {
    return items.map((item) => this.createQuestion(item));
  }

  deleteQuestion(id: string): boolean {
    const prevLen = this.data.questions.length;
    this.data.questions = this.data.questions.filter(
      (q) => q.id !== id && String(q.externalId) !== String(id)
    );
    const removed = this.data.questions.length < prevLen;
    if (removed) this.persistAsync();
    return removed;
  }

  getPyqStats() {
    const map = new Map<string, { _id: { year: number; subject: string; exam: string }; count: number }>();
    for (const q of this.data.questions) {
      if (q.status !== "active") continue;
      const key = `${q.year || 2024}|${q.subject}|${q.exam}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          _id: { year: q.year || 2024, subject: q.subject, exam: q.exam },
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => b._id.year - a._id.year || a._id.subject.localeCompare(b._id.subject)
    );
  }

  // ── Exams ──────────────────────────────────────────────────────────────────
  listExams(filter: { examType?: string; isPublished?: string } = {}) {
    return this.data.exams
      .filter((e) => {
        if (filter.examType && e.examType !== filter.examType) return false;
        if (filter.isPublished !== "all" && filter.isPublished !== undefined) {
          if (e.isPublished !== (filter.isPublished === "true")) return false;
        }
        return true;
      })
      .map((e) => ({
        ...e,
        _id: e.id,
        sections: e.sections.map((s) => ({
          ...s,
          questionCount: s.questionIds.length,
        })),
      }));
  }

  getExamById(id: string) {
    const exam = this.data.exams.find((e) => e.id === id);
    if (!exam) return null;
    const populatedSections = exam.sections.map((sec) => ({
      ...sec,
      questions: sec.questionIds
        .map((qid) => this.getQuestionById(qid))
        .filter(Boolean),
    }));
    return { ...exam, _id: exam.id, sections: populatedSections };
  }

  createExam(input: Omit<SeedExam, "id" | "createdAt">) {
    const exam: SeedExam = {
      ...input,
      id: `exam-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    this.data.exams.unshift(exam);
    this.persistAsync();
    return { ...exam, _id: exam.id };
  }

  // ── Attempts ───────────────────────────────────────────────────────────────
  saveAttempt(attempt: Omit<StoredAttempt, "rank" | "percentile">): StoredAttempt {
    const sameExamScores = this.data.attempts
      .filter((a) => a.examId === attempt.examId)
      .map((a) => a.totalScore);
    sameExamScores.push(attempt.totalScore);
    sameExamScores.sort((a, b) => b - a);

    const rank = sameExamScores.indexOf(attempt.totalScore) + 1;
    const percentile =
      sameExamScores.length > 1
        ? Math.round(((sameExamScores.length - rank) / (sameExamScores.length - 1)) * 1000) / 10
        : 100;

    const saved: StoredAttempt = {
      ...attempt,
      rank,
      percentile,
    };
    this.data.attempts.unshift(saved);
    this.persistAsync();
    return saved;
  }

  listAttemptsByStudent(studentId: string) {
    return this.data.attempts.filter((a) => a.studentId === studentId);
  }

  getAttemptById(id: string) {
    return this.data.attempts.find((a) => a._id === id) || null;
  }

  getLeaderboardForExam(examId: string, limit = 20) {
    const list =
      examId === "global"
        ? this.data.attempts
        : this.data.attempts.filter((a) => a.examId === examId);

    const bestByStudent = new Map<string, StoredAttempt>();
    for (const att of list) {
      const prev = bestByStudent.get(att.studentId);
      if (!prev || att.totalScore > prev.totalScore) {
        bestByStudent.set(att.studentId, att);
      }
    }

    return Array.from(bestByStudent.values())
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, limit)
      .map((a, idx) => ({
        rank: idx + 1,
        studentId: a.studentId,
        studentName: a.studentName,
        score: a.totalScore,
        accuracy: a.accuracy,
        percentile: a.percentile,
      }));
  }

  // ── Mistake Notebook (with Leitner Spaced Repetition) ──────────────────────
  listMistakes(filter: {
    studentId: string;
    subject?: string;
    chapter?: string;
    errorCategory?: string;
    isMastered?: boolean;
    dueOnly?: boolean;
  }) {
    const today = addDaysISO(0);
    return this.data.mistakes
      .filter((m) => {
        if (m.studentId !== filter.studentId) return false;
        if (filter.subject && filter.subject !== "All" && m.subject !== filter.subject) return false;
        if (filter.chapter && m.chapter !== filter.chapter) return false;
        if (filter.errorCategory && m.errorCategory !== filter.errorCategory) return false;
        if (filter.isMastered !== undefined && m.isMastered !== filter.isMastered) return false;
        if (filter.dueOnly && (m.isMastered || m.nextReviewDate > today)) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  upsertMistakes(entries: Array<Partial<StoredMistake> & { studentId: string; questionId: string }>) {
    const now = new Date().toISOString();
    const tomorrow = addDaysISO(1);
    const saved: StoredMistake[] = [];

    for (const entry of entries) {
      const existingIdx = this.data.mistakes.findIndex(
        (m) => m.studentId === entry.studentId && m.questionId === entry.questionId
      );

      if (existingIdx >= 0) {
        const cur = this.data.mistakes[existingIdx];
        const updated: StoredMistake = {
          ...cur,
          ...entry,
          boxStage: 1,
          nextReviewDate: tomorrow,
          isMastered: false,
          updatedAt: now,
        };
        this.data.mistakes[existingIdx] = updated;
        saved.push(updated);
      } else {
        const created: StoredMistake = {
          id: `mst-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          studentId: entry.studentId,
          questionId: entry.questionId,
          attemptId: entry.attemptId,
          examTitle: entry.examTitle || "Practice Session",
          questionText: entry.questionText,
          options: entry.options,
          solution: entry.solution,
          subject: entry.subject || "General",
          chapter: entry.chapter || "General",
          topic: entry.topic || entry.chapter || "General",
          errorCategory: entry.errorCategory || "Conceptual Gap",
          userAnswer: entry.userAnswer,
          correctAnswer: entry.correctAnswer,
          personalNotes: entry.personalNotes || "",
          boxStage: 1,
          nextReviewDate: tomorrow,
          revisionCount: 0,
          isMastered: false,
          createdAt: now,
          updatedAt: now,
        };
        this.data.mistakes.unshift(created);
        saved.push(created);
      }
    }

    this.persistAsync();
    return saved;
  }

  updateMistake(
    id: string,
    patch: {
      errorCategory?: StoredMistake["errorCategory"];
      personalNotes?: string;
      isMastered?: boolean;
      reviewResult?: "correct" | "wrong";
    }
  ): StoredMistake | null {
    const idx = this.data.mistakes.findIndex((m) => m.id === id);
    if (idx < 0) return null;

    const cur = this.data.mistakes[idx];
    const now = new Date().toISOString();
    let nextStage: 1 | 2 | 3 = cur.boxStage;
    let nextReviewDate = cur.nextReviewDate;
    let isMastered = patch.isMastered ?? cur.isMastered;
    let revisionCount = cur.revisionCount;

    if (patch.reviewResult === "correct") {
      revisionCount += 1;
      if (cur.boxStage === 1) {
        nextStage = 2;
        nextReviewDate = addDaysISO(4);
      } else if (cur.boxStage === 2) {
        nextStage = 3;
        nextReviewDate = addDaysISO(14);
      } else {
        nextStage = 3;
        isMastered = true;
      }
    } else if (patch.reviewResult === "wrong") {
      revisionCount += 1;
      nextStage = 1;
      nextReviewDate = addDaysISO(1);
      isMastered = false;
    } else if (patch.isMastered === true) {
      revisionCount += 1;
    }

    const updated: StoredMistake = {
      ...cur,
      errorCategory: patch.errorCategory ?? cur.errorCategory,
      personalNotes: patch.personalNotes !== undefined ? patch.personalNotes : cur.personalNotes,
      boxStage: nextStage,
      nextReviewDate,
      revisionCount,
      isMastered,
      lastReviewedAt: now,
      updatedAt: now,
    };

    this.data.mistakes[idx] = updated;
    this.persistAsync();
    return updated;
  }

  deleteMistake(id: string): boolean {
    const prev = this.data.mistakes.length;
    this.data.mistakes = this.data.mistakes.filter((m) => m.id !== id);
    if (this.data.mistakes.length < prev) {
      this.persistAsync();
      return true;
    }
    return false;
  }

  // ── Syllabus Tracker ───────────────────────────────────────────────────────
  getSyllabus(studentId: string): StoredSyllabusRecord {
    if (!this.data.syllabus[studentId]) {
      this.data.syllabus[studentId] = {
        studentId,
        targetExam: "GATE CS",
        targetDate: "2027-02-07",
        topics: {},
      };
    }
    return this.data.syllabus[studentId];
  }

  upsertSyllabus(
    studentId: string,
    payload: {
      targetExam?: string;
      targetDate?: string;
      topicUpdate?: StoredSyllabusTopic;
    }
  ): StoredSyllabusRecord {
    const current = this.getSyllabus(studentId);
    if (payload.targetExam) current.targetExam = payload.targetExam;
    if (payload.targetDate) current.targetDate = payload.targetDate;
    if (payload.topicUpdate) {
      current.topics[payload.topicUpdate.topicKey] = {
        ...payload.topicUpdate,
        updatedAt: new Date().toISOString(),
      };
    }
    this.data.syllabus[studentId] = current;
    this.persistAsync();
    return current;
  }

  // ── Bookmarks ──────────────────────────────────────────────────────────────
  listBookmarks(studentId: string) {
    return this.data.bookmarks.filter((b) => b.studentId === studentId);
  }

  toggleBookmark(input: Omit<StoredBookmark, "id" | "createdAt">) {
    const idx = this.data.bookmarks.findIndex(
      (b) => b.studentId === input.studentId && b.questionId === input.questionId
    );
    if (idx >= 0) {
      this.data.bookmarks.splice(idx, 1);
      this.persistAsync();
      return { bookmarked: false };
    }
    const created: StoredBookmark = {
      ...input,
      id: `bmk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString(),
    };
    this.data.bookmarks.unshift(created);
    this.persistAsync();
    return { bookmarked: true, bookmark: created };
  }

  // ── Flagged Question & Solution Reports ──────────────────────────────────
  listReports(status: string = "all"): StoredReport[] {
    const list = this.data.reports || [];
    if (!status || status === "all") return [...list];
    return list.filter((r) => r.status === status);
  }

  createReport(
    input: Omit<StoredReport, "id" | "status" | "createdAt" | "updatedAt">
  ): StoredReport {
    const now = new Date().toISOString();
    const record: StoredReport = {
      ...input,
      id: `rep-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };
    if (!this.data.reports) this.data.reports = [];
    this.data.reports.unshift(record);
    this.persistAsync();
    return record;
  }

  updateReport(
    id: string,
    patch: { status?: "pending" | "resolved" | "dismissed"; resolutionNote?: string }
  ): StoredReport | null {
    if (!this.data.reports) return null;
    const idx = this.data.reports.findIndex((r) => r.id === id);
    if (idx < 0) return null;
    const updated: StoredReport = {
      ...this.data.reports[idx],
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.resolutionNote !== undefined ? { resolutionNote: patch.resolutionNote } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.data.reports[idx] = updated;
    this.persistAsync();
    return updated;
  }
}

export const localStore = new LocalPersistentStore();
