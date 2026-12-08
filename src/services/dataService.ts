import { apiClient, QuestionFilter } from "./apiClient";
import { db, auth } from "../firebase";
import { doc, setDoc, deleteDoc } from "firebase/firestore";
import type { Question } from "../utils/questionBank";
import {
  normalizeDifficulty,
  normalizeExamCode,
  normalizeSubjectName,
  examsMatch,
  subjectsMatch,
  chaptersMatch,
} from "../utils/examNormalization";

function mapBackendQuestion(q: any, idx: number): Question {
  const mappedType: Question["type"] =
    q.type === "numerical"
      ? "Numerical"
      : q.type === "multiple"
        ? "Multiple Correct"
        : "Single Correct";

  return {
    id: q.externalId || q.id || q._id || idx + 1,
    backendId: q.id || q._id,
    subject: normalizeSubjectName(q.subject || "Physics"),
    chapter: (q.chapter || "General").trim(),
    difficulty: normalizeDifficulty(q.difficulty),
    type: mappedType,
    text: q.text || "",
    options: Array.isArray(q.options)
      ? q.options.map((opt: any) => (typeof opt === "string" ? opt : opt.text || ""))
      : [],
    correctAnswer: typeof q.correctAnswer === "number" ? q.correctAnswer : 0,
    correctOptions: Array.isArray(q.correctOptions) ? q.correctOptions : undefined,
    tolerance: q.tolerance,
    marks: q.marks,
    negativeMarks: q.negativeMarks,
    solution: q.solution || "",
    hints: Array.isArray(q.hints) ? q.hints : [],
    communitySolutions: [],
    exam: normalizeExamCode(q.exam || "JEE_MAIN"),
    year: q.year,
    topic: q.topic,
    tags: q.tags,
    status: q.status || "active",
    uploadedBy: q.uploadedBy,
    uploadedByName: q.uploadedByName,
  };
}

export const dataService = {
  async getQuestions(filter: QuestionFilter = {}): Promise<{ questions: Question[]; total: number }> {
    try {
      const res = await apiClient.getQuestions(filter);
      if (res && res.success && Array.isArray(res.questions)) {
        const mapped = res.questions.map(mapBackendQuestion);
        return {
          questions: mapped,
          total: res.pagination?.total ?? mapped.length,
        };
      }
    } catch (apiErr) {
      console.warn("[DataService] Backend API unavailable, falling back to local cache:", apiErr);
    }

    try {
      const saved = localStorage.getItem("custom_questions");
      if (saved) {
        const list: Question[] = JSON.parse(saved);
        let filtered = list;
        if (filter.subject && filter.subject !== "All") {
          filtered = filtered.filter((q) => subjectsMatch(q.subject, filter.subject));
        }
        if (filter.chapter) {
          filtered = filtered.filter((q) => chaptersMatch(q.chapter, filter.chapter));
        }
        if (filter.exam && filter.exam !== "All") {
          filtered = filtered.filter((q) => examsMatch(q.exam, filter.exam));
        }
        return { questions: filtered, total: filtered.length };
      }
    } catch (storageErr) {
      console.warn("[DataService] LocalStorage read error:", storageErr);
    }

    return { questions: [], total: 0 };
  },

  async getQuestionCount(): Promise<number> {
    try {
      const res = await apiClient.getQuestions({ limit: 1 });
      if (res && res.pagination?.total !== undefined) {
        return res.pagination.total;
      }
    } catch (err) {
      console.warn("[DataService] Count fallback to local cache:", err);
    }

    const saved = localStorage.getItem("custom_questions");
    if (saved) {
      try {
        return JSON.parse(saved).length;
      } catch (parseErr) {
        console.warn("[DataService] Invalid local cache JSON:", parseErr);
      }
    }
    return 0;
  },

  async saveQuestion(q: Partial<Question>): Promise<void> {
    const id = q.id || Date.now();
    const normSubject = normalizeSubjectName(q.subject || "Physics");
    const normExam = normalizeExamCode(q.exam || "JEE_MAIN");
    const normDifficulty = normalizeDifficulty(q.difficulty);
    const normChapter = (q.chapter || "General").trim();
    const backendType =
      q.type === "Numerical"
        ? "numerical"
        : q.type === "Multiple Correct"
          ? "multiple"
          : "single";

    const normalizedQuestion: Partial<Question> = {
      ...q,
      id,
      subject: normSubject,
      chapter: normChapter,
      topic: (q.topic || normChapter).trim(),
      difficulty: normDifficulty,
      exam: normExam,
      status: q.status || "active",
    };

    const payload = {
      id: (q as any).backendId || String(id),
      externalId: typeof id === "number" ? id : undefined,
      text: q.text || "",
      options: (q.options || []).map((o) => ({ text: o })),
      correctAnswer: q.correctAnswer ?? 0,
      correctOptions: q.correctOptions,
      tolerance: q.tolerance,
      type: backendType,
      subject: normSubject,
      chapter: normChapter,
      topic: normalizedQuestion.topic,
      difficulty: normDifficulty,
      exam: normExam,
      year: typeof q.year === "string" ? parseInt(q.year, 10) : q.year,
      marks: q.marks,
      negativeMarks: q.negativeMarks,
      solution: q.solution || "",
      hints: q.hints || [],
      tags: q.tags || [],
      status: q.status || "active",
      uploadedBy: q.uploadedBy,
      uploadedByName: q.uploadedByName,
    };

    try {
      const apiRes = await apiClient.createQuestion(payload);
      if (apiRes?.question?.id) {
        normalizedQuestion.backendId = String(apiRes.question.id);
      }
    } catch (err) {
      console.warn("[DataService] Backend save skipped/queued:", err);
    }

    try {
      const saved = localStorage.getItem("custom_questions");
      const list: Question[] = saved ? JSON.parse(saved) : [];
      const textFp = (q.text || "").trim().toLowerCase();
      const existingIdx = list.findIndex(
        (item) =>
          String(item.id) === String(id) ||
          (normalizedQuestion.backendId && String(item.backendId || "") === String(normalizedQuestion.backendId)) ||
          (textFp && (item.text || "").trim().toLowerCase() === textFp && subjectsMatch(item.subject, normSubject) && chaptersMatch(item.chapter, normChapter))
      );
      if (existingIdx >= 0) {
        list[existingIdx] = { ...list[existingIdx], ...normalizedQuestion } as Question;
      } else {
        list.unshift({ communitySolutions: [], ...normalizedQuestion, id } as Question);
      }
      localStorage.setItem("custom_questions", JSON.stringify(list));
      notifyQuestionBankChanged();
    } catch (localErr) {
      console.warn("[DataService] LocalStorage update warning:", localErr);
    }

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, "custom_questions", String(id)), {
          ...normalizedQuestion,
          id,
          updatedAt: Date.now(),
        });
      } catch (err) {
        console.warn("[DataService] Firestore mirror skipped:", err);
      }
    }
  },

  async deleteQuestion(id: number | string): Promise<void> {
    try {
      await apiClient.deleteQuestion(id);
    } catch (err) {
      console.warn("[DataService] Backend delete skipped:", err);
    }

    try {
      const saved = localStorage.getItem("custom_questions");
      if (saved) {
        const list: Question[] = JSON.parse(saved);
        const filtered = list.filter(
          (q) => String(q.id) !== String(id) && String(q.backendId || "") !== String(id)
        );
        localStorage.setItem("custom_questions", JSON.stringify(filtered));
        notifyQuestionBankChanged();
      }
    } catch (localErr) {
      console.warn("[DataService] LocalStorage delete warning:", localErr);
    }

    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, "custom_questions", String(id)));
      } catch (err) {
        console.warn("[DataService] Firestore delete skipped:", err);
      }
    }
  },

  async getExams(examType?: string) {
    try {
      const res = await apiClient.getExams(examType);
      if (res && res.success && Array.isArray(res.exams)) {
        return res.exams;
      }
    } catch (err) {
      console.warn("[DataService] Failed to load exams from API:", err);
    }
    return [];
  },
};

export function notifyQuestionBankChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("eduai_questions_changed", { detail: { timestamp: Date.now() } }));
    try {
      const bc = new BroadcastChannel("eduai_questions_channel");
      bc.postMessage({ type: "QUESTIONS_CHANGED", timestamp: Date.now() });
      bc.close();
    } catch (err) {
      console.debug("[DataService] BroadcastChannel unavailable:", err);
    }
  }
}
