import { auth } from "../firebase";
import { apiClient } from "./apiClient";
import {
  addBookmark as fsAddBookmark,
  removeBookmark as fsRemoveBookmark,
  getBookmarks as fsGetBookmarks,
} from "../utils/firestoreBookmarksDB";

export interface UnifiedBookmark {
  id: string;
  questionId: string;
  subject: string;
  chapter: string;
  difficulty?: string;
  text: string;
  options: string[];
  correctAnswer: number;
  solution?: string;
  source?: string;
  createdAt: string;
}

const STORAGE_PREFIX = "ea_bookmarks_";

function readLocalBookmarks(uid: string): UnifiedBookmark[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalBookmarks(uid: string, list: UnifiedBookmark[]) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("ea_bookmarks_changed", { detail: { uid } }));
  }
}

export async function fetchUnifiedBookmarks(userId?: string | null): Promise<UnifiedBookmark[]> {
  const uid = userId || "guest";
  const merged = new Map<string, UnifiedBookmark>();

  for (const item of readLocalBookmarks(uid)) {
    merged.set(String(item.questionId), item);
  }

  try {
    const res = await apiClient.getBookmarks(uid);
    if (res?.bookmarks && Array.isArray(res.bookmarks)) {
      for (const b of res.bookmarks) {
        const qId = String(b.questionId);
        merged.set(qId, {
          id: String(b.id || `bmk-${qId}`),
          questionId: qId,
          subject: b.subject || "General",
          chapter: b.chapter || "General",
          difficulty: b.difficulty || "Medium",
          text: b.text || "",
          options: Array.isArray(b.options) ? b.options : [],
          correctAnswer: typeof b.correctAnswer === "number" ? b.correctAnswer : 0,
          solution: b.solution || "",
          source: b.source || "practice",
          createdAt: b.createdAt || new Date().toISOString(),
        });
      }
    }
  } catch {
    // Keep local bookmarks
  }

  if (auth.currentUser && uid === auth.currentUser.uid) {
    try {
      const fsList = await fsGetBookmarks(uid);
      for (const b of fsList) {
        const qId = String(b.questionId);
        if (!merged.has(qId)) {
          merged.set(qId, {
            id: b.id,
            questionId: qId,
            subject: b.subject || "General",
            chapter: b.chapter || "General",
            difficulty: b.difficulty || "Medium",
            text: b.text || "",
            options: Array.isArray(b.options) ? b.options : [],
            correctAnswer: typeof b.correctAnswer === "number" ? b.correctAnswer : 0,
            solution: b.solution || "",
            source: b.source || "practice",
            createdAt: new Date(b.bookmarkedAt || Date.now()).toISOString(),
          });
        }
      }
    } catch {
      // Ignore offline Firestore read
    }
  }

  const finalList = Array.from(merged.values());
  writeLocalBookmarks(uid, finalList);
  return finalList;
}

export async function toggleUnifiedBookmark(
  userId: string | undefined | null,
  q: {
    questionId: string | number;
    subject?: string;
    chapter?: string;
    difficulty?: string;
    text?: string;
    options?: string[];
    correctAnswer?: number;
    solution?: string;
    source?: string;
  }
): Promise<{ bookmarked: boolean; list: UnifiedBookmark[] }> {
  const uid = userId || "guest";
  const qId = String(q.questionId);
  const current = readLocalBookmarks(uid);
  const exists = current.some((b) => String(b.questionId) === qId);

  let next: UnifiedBookmark[];
  if (exists) {
    next = current.filter((b) => String(b.questionId) !== qId);
  } else {
    const entry: UnifiedBookmark = {
      id: `${q.source || "q"}-${qId}`,
      questionId: qId,
      subject: q.subject || "General",
      chapter: q.chapter || "General",
      difficulty: q.difficulty || "Medium",
      text: q.text || "",
      options: Array.isArray(q.options) ? q.options : [],
      correctAnswer: typeof q.correctAnswer === "number" ? q.correctAnswer : 0,
      solution: q.solution || "",
      source: q.source || "practice",
      createdAt: new Date().toISOString(),
    };
    next = [entry, ...current];
  }
  writeLocalBookmarks(uid, next);

  // Sync to Express + Redis backend
  apiClient
    .toggleBookmark({
      studentId: uid,
      questionId: qId,
      subject: q.subject || "General",
      chapter: q.chapter || "General",
      text: q.text || "",
      options: Array.isArray(q.options) ? q.options : [],
      correctAnswer: typeof q.correctAnswer === "number" ? q.correctAnswer : 0,
      solution: q.solution || "",
      folder: "Saved Questions",
    })
    .catch(() => {});

  // Mirror to Firestore when signed into Firebase Auth
  if (auth.currentUser && uid === auth.currentUser.uid) {
    const fsId = `${q.source || "q"}_${qId}`;
    if (exists) {
      fsRemoveBookmark(uid, fsId).catch(() => {});
    } else {
      fsAddBookmark(uid, {
        id: fsId,
        questionId: Number(q.questionId) || 0,
        subject: q.subject || "General",
        chapter: q.chapter || "General",
        difficulty: q.difficulty || "Medium",
        text: q.text || "",
        options: Array.isArray(q.options) ? q.options : [],
        correctAnswer: typeof q.correctAnswer === "number" ? q.correctAnswer : 0,
        solution: q.solution || "",
        source: q.source || "practice",
      }).catch(() => {});
    }
  }

  return { bookmarked: !exists, list: next };
}
