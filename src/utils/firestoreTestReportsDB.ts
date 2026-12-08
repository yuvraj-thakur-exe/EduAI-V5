import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  where,
} from "firebase/firestore";
import { db, auth } from "../firebase";

export interface TestReport {
  id: string;
  userId: string;
  testId: string;
  subject: string;
  chapter: string;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  score: number;
  timeTaken: number;
  date: string;
  createdAt: number;
}

const GUEST_REPORTS_KEY = "entrancearena_guest_reports";

function readGuestReports(userId: string): TestReport[] {
  try {
    const all: TestReport[] = JSON.parse(localStorage.getItem(GUEST_REPORTS_KEY) || "[]");
    return all.filter((r) => r.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveTestReport(
  userId: string,
  report: Omit<TestReport, "id" | "userId" | "createdAt">,
): Promise<TestReport> {
  if (!auth.currentUser || userId.startsWith("guest_") || localStorage.getItem("eduai_guest_mode") === "true") {
    const localReport: TestReport = {
      ...report,
      id: `rep-${Date.now()}`,
      userId,
      createdAt: Date.now(),
    };
    try {
      const existing: TestReport[] = JSON.parse(localStorage.getItem(GUEST_REPORTS_KEY) || "[]");
      localStorage.setItem(GUEST_REPORTS_KEY, JSON.stringify([localReport, ...existing].slice(0, 100)));
    } catch {
      // Ignore quota errors
    }
    return localReport;
  }

  const ref = collection(db, `users/${userId}/testReports`);
  const newReport = {
    ...report,
    userId,
    createdAt: Date.now(),
  };
  const docRef = await addDoc(ref, newReport);
  return { id: docRef.id, ...newReport };
}

export async function getTestReports(userId: string): Promise<TestReport[]> {
  if (!auth.currentUser || userId.startsWith("guest_") || localStorage.getItem("eduai_guest_mode") === "true") {
    return readGuestReports(userId);
  }
  try {
    const ref = collection(db, `users/${userId}/testReports`);
    const q = query(ref, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as TestReport));
  } catch (error) {
    console.warn("Test reports fallback to local:", error);
    return readGuestReports(userId);
  }
}

export async function getTestReportsBySubject(
  userId: string,
  subject: string,
): Promise<TestReport[]> {
  if (!auth.currentUser || userId.startsWith("guest_") || localStorage.getItem("eduai_guest_mode") === "true") {
    return readGuestReports(userId).filter((r) => r.subject === subject);
  }
  try {
    const ref = collection(db, `users/${userId}/testReports`);
    const q = query(
      ref,
      where("subject", "==", subject),
      orderBy("createdAt", "desc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as TestReport));
  } catch (error) {
    console.warn("Subject test reports fallback to local:", error);
    return readGuestReports(userId).filter((r) => r.subject === subject);
  }
}
