/**
 * Canonical normalization for exams, subjects, chapters, and difficulties across
 * Admin, Teacher, Student, Express API, Supabase, and Firestore.
 */

export const CANONICAL_EXAMS = [
  { code: "JEE_MAIN", label: "JEE Main", slug: "jee-main" },
  { code: "JEE_ADVANCED", label: "JEE Advanced", slug: "jee-advanced" },
  { code: "GATE_CS", label: "GATE CS", slug: "gate-cs" },
  { code: "GATE_EC", label: "GATE EC", slug: "gate-ec" },
  { code: "GATE_EE", label: "GATE EE", slug: "gate-ee" },
  { code: "GATE_ME", label: "GATE ME", slug: "gate-me" },
  { code: "GATE_DA", label: "GATE DA", slug: "gate-da" },
  { code: "NEET", label: "NEET", slug: "neet" },
  { code: "BITSAT", label: "BITSAT", slug: "bitsat" },
  { code: "MHT_CET", label: "MHT-CET", slug: "mht-cet" },
  { code: "NDA", label: "NDA", slug: "nda" },
  { code: "VITEEE", label: "VITEEE", slug: "viteee" },
  { code: "ALL", label: "All Exams", slug: "all" },
] as const;

export const CANONICAL_SUBJECTS = [
  "Physics",
  "Chemistry",
  "Mathematics",
  "Biology",
  "Algorithms",
  "Data Structures",
  "Operating Systems",
  "DBMS",
  "Computer Networks",
  "Theory of Computation",
  "Digital Logic",
  "Computer Organization",
  "Compiler Design",
  "Engineering Mathematics",
  "General Aptitude",
  "Network Theory",
  "Signals & Systems",
  "Control Systems",
  "Analog & Digital Electronics",
  "Machine Learning & AI",
  "Thermodynamics",
  "Fluid Mechanics",
  "English Proficiency",
  "Logical Reasoning",
] as const;

export function normalizeExamCode(raw?: string): string {
  const s = (raw || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (!s) return "JEE_MAIN";
  if (s === "all" || s === "allexams") return "ALL";
  if (s === "jeemain" || s === "jeemains" || s === "jee") return "JEE_MAIN";
  if (s === "jeeadvanced" || s === "jeeadv") return "JEE_ADVANCED";
  if (s === "gatecs" || s === "gatecse" || s === "gate") return "GATE_CS";
  if (s === "gateec" || s === "gateece") return "GATE_EC";
  if (s === "gateee") return "GATE_EE";
  if (s === "gateme") return "GATE_ME";
  if (s === "gateda") return "GATE_DA";
  if (s === "neet" || s === "neetug" || s === "neetnta") return "NEET";
  if (s === "bitsat") return "BITSAT";
  if (s === "mhtcet") return "MHT_CET";
  if (s === "mhtcetpcb") return "MHT_CET_PCB";
  if (s === "nda") return "NDA";
  if (s === "viteee") return "VITEEE";
  if (s === "nest") return "NEST";
  if (s === "comedk") return "COMEDK";
  if (s === "school") return "SCHOOL";
  return (raw || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
}

export function examsMatch(questionExam?: string, targetExam?: string): boolean {
  if (!targetExam) return true;
  const target = normalizeExamCode(targetExam);
  if (target === "ALL") return true;
  if (!questionExam) return true;
  const qNorm = normalizeExamCode(questionExam);
  if (qNorm === "ALL") return true;
  return qNorm === target;
}

export function normalizeSubjectName(raw?: string): string {
  const s = (raw || "").trim();
  const low = s.toLowerCase();
  if (low === "maths" || low === "math" || low === "mathematics") return "Mathematics";
  if (low === "bio" || low === "biology") return "Biology";
  if (low === "phy" || low === "physics") return "Physics";
  if (low === "chem" || low === "chemistry") return "Chemistry";
  if (low === "engg maths" || low === "engg mathematics" || low === "engineering mathematics") {
    return "Engineering Mathematics";
  }
  if (low === "ds" || low === "dsa" || low === "data structures") return "Data Structures";
  if (low === "os" || low === "operating systems") return "Operating Systems";
  if (low === "cn" || low === "computer networks") return "Computer Networks";
  if (low === "toc" || low === "theory of computation") return "Theory of Computation";
  if (low === "coa" || low === "computer organization") return "Computer Organization";
  if (low === "ga" || low === "general aptitude") return "General Aptitude";
  return s || "General";
}

export function subjectsMatch(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  if (a.toLowerCase() === "all" || b.toLowerCase() === "all") return true;
  return normalizeSubjectName(a).toLowerCase() === normalizeSubjectName(b).toLowerCase();
}

export function normalizeChapterKey(raw?: string): string {
  const words = (raw || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
  return words.join(" ").trim();
}

export function chaptersMatch(qChapter?: string, targetChapter?: string): boolean {
  const aRaw = (qChapter || "").toLowerCase().trim();
  const bRaw = (targetChapter || "").toLowerCase().trim();
  if (!aRaw || !bRaw) return false;
  if (aRaw === bRaw || aRaw.includes(bRaw) || bRaw.includes(aRaw)) return true;

  const aKey = normalizeChapterKey(qChapter);
  const bKey = normalizeChapterKey(targetChapter);
  if (!aKey || !bKey) return false;
  return aKey === bKey || aKey.includes(bKey) || bKey.includes(aKey);
}

export function normalizeDifficulty(raw?: string): "Easy" | "Medium" | "Hard" {
  const low = (raw || "").trim().toLowerCase();
  if (low === "easy") return "Easy";
  if (low === "hard" || low === "advanced") return "Hard";
  return "Medium";
}
