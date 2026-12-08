import { db, auth } from "../firebase";
import { collection, getDocs, doc, setDoc, deleteDoc } from "firebase/firestore";
import { notifyQuestionBankChanged } from "../services/dataService";
import { apiClient } from "../services/apiClient";
import { fetchQuestionsFromSupabase } from "../lib/supabase";
import {
  chaptersMatch,
  examsMatch,
  normalizeChapterKey,
  normalizeDifficulty,
  normalizeExamCode,
  normalizeSubjectName,
  subjectsMatch,
} from "./examNormalization";

export interface Question {
  id: number;
  backendId?: string;
  subject: string;
  chapter: string;
  difficulty: "Easy" | "Medium" | "Hard";
  text: string;
  options: string[];
  correctAnswer: number;
  correctOptions?: number[];
  tolerance?: number;
  marks?: number;
  negativeMarks?: number;
  solution: string;
  hints?: string[];
  communitySolutions: {
    id: string;
    userName: string;
    upvotes: number;
    text: string;
  }[];
  type?: "Single Correct" | "Multiple Correct" | "Numerical" | "MCQ" | "MSQ" | "NAT";
  exam?: string;
  year?: number | string;
  imageUrl?: string;
  topic?: string;
  language?: "en" | "hi" | "both";
  tags?: string[];
  source?: string;
  status?: "active" | "pending" | "rejected";
  uploadedBy?: string;
  uploadedByName?: string;
}

// Built-in verified baseline questions used when neither backend nor local cache is populated
const BUILTIN_FALLBACK_BANK: Question[] = [
  {
    id: 1001,
    subject: "Algorithms",
    chapter: "Asymptotic Analysis & Recurrences",
    difficulty: "Medium",
    type: "Single Correct",
    exam: "GATE_CS",
    year: 2024,
    marks: 1,
    negativeMarks: 0.33,
    text: "Consider the recurrence relation $T(n) = 2T(n/2) + n \\log_2 n$. What is the asymptotic tight bound for $T(n)$?",
    options: ["$\\Theta(n \\log n)$", "$\\Theta(n \\log^2 n)$", "$\\Theta(n^2)$", "$\\Theta(n \\sqrt{\\log n})$"],
    correctAnswer: 1,
    solution: "By Case 2 of the extended Master Theorem ($a=2, b=2, k=1$), $T(n) = \\Theta(n \\log^2 n)$.",
    communitySolutions: [],
  },
  {
    id: 1002,
    subject: "Algorithms",
    chapter: "Sorting & Searching",
    difficulty: "Easy",
    type: "Multiple Correct",
    exam: "GATE_CS",
    year: 2023,
    marks: 2,
    negativeMarks: 0,
    text: "Which of the following sorting algorithms are stable in their standard textbook implementations?",
    options: ["Merge Sort", "Insertion Sort", "In-place Quicksort", "Max-Heap Sort"],
    correctAnswer: 0,
    correctOptions: [0, 1],
    solution: "Merge Sort and Insertion Sort preserve relative ordering of equal keys; standard Quicksort and Heapsort do not.",
    communitySolutions: [],
  },
  {
    id: 1006,
    subject: "Operating Systems",
    chapter: "Memory Management & Virtual Memory",
    difficulty: "Easy",
    type: "Numerical",
    exam: "GATE_CS",
    year: 2024,
    marks: 2,
    negativeMarks: 0,
    text: "A system uses a TLB with a hit ratio of $90\\%$. TLB lookup takes $10\\text{ ns}$ and main memory access takes $100\\text{ ns}$. Find the Effective Memory Access Time in ns.",
    options: [],
    correctAnswer: 120,
    tolerance: 0.1,
    solution: "$\\text{EAT} = 0.9(10 + 100) + 0.1(10 + 200) = 99 + 21 = 120\\text{ ns}$.",
    communitySolutions: [],
  },
  {
    id: 1008,
    subject: "DBMS",
    chapter: "Indexing & B+ Trees",
    difficulty: "Medium",
    type: "Numerical",
    exam: "GATE_CS",
    year: 2024,
    marks: 2,
    negativeMarks: 0,
    text: "A B+ tree internal node has block size $512\\text{ bytes}$, block pointer $8\\text{ bytes}$, and key size $12\\text{ bytes}$. Find maximum order $p$.",
    options: [],
    correctAnswer: 26,
    tolerance: 0,
    solution: "$8p + 12(p - 1) \\le 512 \\implies 20p \\le 524 \\implies p = 26$.",
    communitySolutions: [],
  },
  {
    id: 1010,
    subject: "Computer Networks",
    chapter: "IP Addressing & Subnetting",
    difficulty: "Easy",
    type: "Numerical",
    exam: "GATE_CS",
    year: 2024,
    marks: 1,
    negativeMarks: 0,
    text: "How many usable host IPv4 addresses are available in a `/26` subnet?",
    options: [],
    correctAnswer: 62,
    tolerance: 0,
    solution: "Host bits $= 32 - 26 = 6$. Usable hosts $= 2^6 - 2 = 62$.",
    communitySolutions: [],
  },
  {
    id: 2001,
    subject: "Physics",
    chapter: "Kinematics",
    difficulty: "Medium",
    type: "Single Correct",
    exam: "JEE_MAIN",
    year: 2024,
    marks: 4,
    negativeMarks: 1,
    text: "A particle is projected with velocity $u$ at an angle $\\theta$ with the horizontal. The radius of curvature of its trajectory at the highest point is:",
    options: [
      "$\\frac{u^2 \\cos^2\\theta}{g}$",
      "$\\frac{u^2 \\sin^2\\theta}{g}$",
      "$\\frac{u^2}{g}$",
      "$\\frac{u^2 \\cos\\theta}{g}$",
    ],
    correctAnswer: 0,
    solution: "At the highest point, $v = u\\cos\\theta$ and $a_n = g$, so $\\rho = \\frac{v^2}{g} = \\frac{u^2 \\cos^2\\theta}{g}$.",
    communitySolutions: [],
  },
  {
    id: 2003,
    subject: "Physics",
    chapter: "Rotational Motion",
    difficulty: "Easy",
    type: "Single Correct",
    exam: "JEE_MAIN",
    year: 2023,
    marks: 4,
    negativeMarks: 1,
    text: "The moment of inertia of a uniform solid sphere of mass $M$ and radius $R$ about a tangent to its surface is:",
    options: ["$\\frac{2}{5}MR^2$", "$\\frac{7}{5}MR^2$", "$\\frac{5}{3}MR^2$", "$\\frac{2}{3}MR^2$"],
    correctAnswer: 1,
    solution: "By parallel axis theorem: $I = \\frac{2}{5}MR^2 + MR^2 = \\frac{7}{5}MR^2$.",
    communitySolutions: [],
  },
  {
    id: 2101,
    subject: "Chemistry",
    chapter: "Coordination Compounds",
    difficulty: "Medium",
    type: "Single Correct",
    exam: "JEE_MAIN",
    year: 2024,
    marks: 4,
    negativeMarks: 1,
    text: "Which complex ion is diamagnetic with an octahedral $d^2sp^3$ geometry?",
    options: [
      "$[\\text{Co}(\\text{NH}_3)_6]^{3+}$",
      "$[\\text{CoF}_6]^{3-}$",
      "$[\\text{Fe}(\\text{H}_2\\text{O})_6]^{2+}$",
      "$[\\text{NiCl}_4]^{2-}$",
    ],
    correctAnswer: 0,
    solution: "Strong-field $\\text{NH}_3$ pairs all six $3d$ electrons of $\\text{Co}^{3+}$ into $t_{2g}^6 e_g^0$ (diamagnetic, $d^2sp^3$).",
    communitySolutions: [],
  },
  {
    id: 2201,
    subject: "Mathematics",
    chapter: "Definite Integrals",
    difficulty: "Medium",
    type: "Single Correct",
    exam: "JEE_MAIN",
    year: 2024,
    marks: 4,
    negativeMarks: 1,
    text: "The value of $I = \\int_{-\\pi/2}^{\\pi/2} \\frac{\\cos x}{1 + e^x} dx$ is:",
    options: ["$1$", "$2$", "$\\frac{\\pi}{2}$", "$0$"],
    correctAnswer: 0,
    solution: "Using $I = \\int_{-\\pi/2}^{\\pi/2} f(-x)dx$ and adding gives $2I = \\int_{-\\pi/2}^{\\pi/2} \\cos x\\,dx = 2 \\implies I = 1$.",
    communitySolutions: [],
  },
  {
    id: 2301,
    subject: "Biology",
    chapter: "Cell Structure and Function",
    difficulty: "Easy",
    type: "Single Correct",
    exam: "NEET",
    year: 2024,
    marks: 4,
    negativeMarks: 1,
    text: "During cell division, crossing over between non-sister chromatids occurs at which stage?",
    options: ["Pachytene of Prophase I", "Leptotene of Prophase I", "Metaphase II", "Anaphase I"],
    correctAnswer: 0,
    solution: "Crossing over mediated by recombinase takes place during Pachytene of Prophase I.",
    communitySolutions: [],
  },
];

function toNumericId(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const s = String(raw || "");
  const asNum = Number(s);
  if (s && Number.isFinite(asNum)) return asNum;
  let hash = 2166136261;
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) + 100000;
}

function dedupeQuestions(list: Question[]): Question[] {
  const seenIds = new Set<string>();
  const seenBackendIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  const result: Question[] = [];

  for (const q of list) {
    if (!q || !q.text) continue;
    const idKey = String(q.id);
    const bIdKey = q.backendId ? String(q.backendId) : "";
    const fp = `${normalizeExamCode(q.exam)}::${normalizeSubjectName(q.subject)}::${normalizeChapterKey(q.chapter)}::${q.text.trim().toLowerCase()}`;
    if (seenIds.has(idKey)) continue;
    if (bIdKey && seenBackendIds.has(bIdKey)) continue;
    if (seenFingerprints.has(fp)) continue;
    seenIds.add(idKey);
    if (bIdKey) seenBackendIds.add(bIdKey);
    seenFingerprints.add(fp);
    result.push(q);
  }
  return result;
}

export async function syncQuestionsFromFirestore() {
  const mergedMap = new Map<string, Question>();

  // 1. Seed from existing local cache first
  for (const q of getCustomQuestions()) {
    mergedMap.set(String(q.id), q);
  }

  // 2. Fetch from Express backend (LocalStore / MongoDB + Redis cache)
  try {
    const data = await apiClient.getQuestions({ limit: 200 });
    if (data?.questions && Array.isArray(data.questions) && data.questions.length > 0) {
      for (const q of data.questions) {
        const mappedType: Question["type"] =
          q.type === "numerical"
            ? "Numerical"
            : q.type === "multiple"
              ? "Multiple Correct"
              : "Single Correct";
        const rawId = q.externalId || q.id || q._id;
        const id = toNumericId(rawId);
        mergedMap.set(String(id), {
          id,
          backendId: String(q.id || q._id || rawId),
          subject: q.subject || "Physics",
          chapter: q.chapter || "General",
          topic: q.topic,
          difficulty: q.difficulty || "Medium",
          type: mappedType,
          text: q.text || "",
          options: Array.isArray(q.options)
            ? q.options.map((o: any) => (typeof o === "string" ? o : o.text || ""))
            : [],
          correctAnswer: q.correctAnswer ?? 0,
          correctOptions: Array.isArray(q.correctOptions) ? q.correctOptions : undefined,
          tolerance: q.tolerance,
          marks: q.marks,
          negativeMarks: q.negativeMarks,
          solution: q.solution || "",
          hints: Array.isArray(q.hints) ? q.hints : [],
          communitySolutions: [],
          exam: q.exam || "JEE_MAIN",
          year: q.year,
          tags: q.tags,
          status: q.status || "active",
        });
      }
    }
  } catch (apiErr) {
    console.warn("[QuestionBank] Backend sync unavailable:", apiErr);
  }

  // 3. Merge Supabase Postgres questions (direct browser Data API)
  try {
    const supaQuestions = await fetchQuestionsFromSupabase(200);
    for (const q of supaQuestions) {
      const id = toNumericId(q.id);
      if (!mergedMap.has(String(id))) {
        const mappedType: Question["type"] =
          q.type === "numerical" ? "Numerical" : q.type === "multiple" ? "Multiple Correct" : "Single Correct";
        mergedMap.set(String(id), {
          id,
          backendId: String(q.id),
          subject: q.subject || "Physics",
          chapter: q.chapter || "General",
          topic: q.topic,
          difficulty: q.difficulty || "Medium",
          type: mappedType,
          text: q.text || "",
          options: Array.isArray(q.options)
            ? q.options.map((o: any) => (typeof o === "string" ? o : o.text || ""))
            : [],
          correctAnswer: q.correctAnswer ?? 0,
          correctOptions: Array.isArray(q.correctOptions) ? q.correctOptions : undefined,
          tolerance: q.tolerance,
          marks: q.marks,
          negativeMarks: q.negativeMarks,
          solution: q.solution || "",
          hints: Array.isArray(q.hints) ? q.hints : [],
          communitySolutions: [],
          exam: q.exam || "JEE_MAIN",
          year: q.year,
          tags: q.tags,
          status: q.status || "active",
        });
      }
    }
  } catch {
    // Non-blocking fallback
  }

  // 4. Merge Firestore custom_questions only when authenticated with Firebase Auth
  if (auth.currentUser) {
    try {
      const querySnapshot = await getDocs(collection(db, "custom_questions"));
      querySnapshot.forEach((docSnap) => {
        const q = docSnap.data() as Question;
        if (q && q.text) {
          mergedMap.set(String(toNumericId(q.id ?? docSnap.id)), {
            ...q,
            id: toNumericId(q.id ?? docSnap.id),
            communitySolutions: q.communitySolutions || [],
          });
        }
      });
    } catch (e) {
      console.warn("[QuestionBank] Firestore fallback skipped:", e);
    }
  }

  const finalList = dedupeQuestions(Array.from(mergedMap.values()));
  if (finalList.length > 0) {
    localStorage.setItem("custom_questions", JSON.stringify(finalList));
    notifyQuestionBankChanged();
  }
}

export function getQuestionsForChapter(subject: string, chapter: string, examFilter?: string): Question[] {
  const pool = [...getCustomQuestions(), ...BUILTIN_FALLBACK_BANK].filter(
    (q) => q.status !== "pending" && q.status !== "rejected"
  );

  // Deduplicate cleanly by id, backendId, and normalized question content
  const uniquePool = dedupeQuestions(pool);

  // 1a. Exact (exam + subject + chapter) match
  const exactExamChapterMatches = uniquePool.filter(
    (q) =>
      examsMatch(q.exam, examFilter) &&
      subjectsMatch(q.subject, subject) &&
      chaptersMatch(q.chapter, chapter)
  );
  if (exactExamChapterMatches.length > 0) return exactExamChapterMatches;

  // 1b. Cross-exam (subject + chapter) match
  const exactChapterMatches = uniquePool.filter(
    (q) => subjectsMatch(q.subject, subject) && chaptersMatch(q.chapter, chapter)
  );
  if (exactChapterMatches.length > 0) return exactChapterMatches;

  // 2. Same exam + subject questions
  if (examFilter) {
    const examSubMatches = uniquePool.filter(
      (q) => examsMatch(q.exam, examFilter) && subjectsMatch(q.subject, subject)
    );
    if (examSubMatches.length > 0) return examSubMatches;
  }

  // 3. Same subject across exams
  const subjectMatches = uniquePool.filter((q) => subjectsMatch(q.subject, subject));
  if (subjectMatches.length > 0) return subjectMatches;

  // 4. Same exam questions if cross-domain
  if (examFilter) {
    const examMatches = uniquePool.filter((q) => examsMatch(q.exam, examFilter));
    if (examMatches.length > 0) return examMatches;
  }

  return uniquePool.slice(0, 10);
}

/**
 * Merges static syllabus chapter names with any custom/admin/teacher chapters
 * added for the active exam & subject so every uploaded chapter appears cleanly.
 */
export function getMergedChaptersForExamSubject(
  exam: string,
  subject: string,
  staticChapters: string[]
): string[] {
  const pool = [...getCustomQuestions(), ...BUILTIN_FALLBACK_BANK].filter(
    (q) => q.status !== "pending" && q.status !== "rejected"
  );
  const result = [...staticChapters];

  for (const q of pool) {
    if (!examsMatch(q.exam, exam) || !subjectsMatch(q.subject, subject)) continue;
    const ch = (q.chapter || "").trim();
    if (!ch) continue;
    const alreadyInList = result.some((existing) => chaptersMatch(ch, existing));
    if (!alreadyInList) {
      result.push(ch);
    }
  }

  return result;
}

export function getCustomQuestions(): Question[] {
  const saved = localStorage.getItem("custom_questions");
  if (!saved) return [];
  try {
    return JSON.parse(saved);
  } catch {
    return [];
  }
}

export function addCustomQuestion(q: Omit<Question, "communitySolutions">) {
  const list = getCustomQuestions();
  const newQ: Question = {
    ...q,
    subject: normalizeSubjectName(q.subject),
    chapter: (q.chapter || "General").trim(),
    difficulty: normalizeDifficulty(q.difficulty),
    exam: normalizeExamCode(q.exam || "JEE_MAIN"),
    communitySolutions: [],
  };
  list.unshift(newQ);
  localStorage.setItem("custom_questions", JSON.stringify(list));
  notifyQuestionBankChanged();

  apiClient
    .createQuestion({
      externalId: newQ.id,
      text: newQ.text,
      options: newQ.options.map((opt) => ({ text: opt })),
      correctAnswer: newQ.correctAnswer,
      correctOptions: newQ.correctOptions,
      type:
        newQ.type === "Numerical"
          ? "numerical"
          : newQ.type === "Multiple Correct"
            ? "multiple"
            : "single",
      subject: newQ.subject,
      chapter: newQ.chapter,
      difficulty: newQ.difficulty,
      solution: newQ.solution,
      exam: newQ.exam || "JEE_MAIN",
      year: newQ.year,
      status: newQ.status || "active",
    })
    .catch((err) => console.warn("Backend add question skipped:", err));

  if (auth.currentUser) {
    setDoc(doc(db, "custom_questions", newQ.id.toString()), newQ).catch((err) => {
      console.warn("Firestore sync warning:", err);
    });
  }
}

export function removeCustomQuestion(id: number | string) {
  const list = getCustomQuestions().filter((q) => q.id.toString() !== id.toString());
  localStorage.setItem("custom_questions", JSON.stringify(list));
  notifyQuestionBankChanged();

  apiClient.deleteQuestion(id).catch((err) => console.warn("Backend delete skipped:", err));
  if (auth.currentUser) {
    deleteDoc(doc(db, "custom_questions", id.toString())).catch((err) => {
      console.warn("Firestore delete warning:", err);
    });
  }
}

export function updateCustomQuestion(updatedQ: Question) {
  const list = getCustomQuestions();
  const index = list.findIndex((q) => q.id.toString() === updatedQ.id.toString());
  if (index !== -1) {
    list[index] = { ...list[index], ...updatedQ };
  } else {
    list.unshift(updatedQ);
  }
  localStorage.setItem("custom_questions", JSON.stringify(list));
  notifyQuestionBankChanged();

  if (auth.currentUser) {
    setDoc(doc(db, "custom_questions", updatedQ.id.toString()), updatedQ).catch((err) => {
      console.error("Failed to sync updated question to Firestore:", err);
    });
  }
}
