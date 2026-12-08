import { addDoc, collection } from "firebase/firestore";
import { auth, db } from "../firebase";
import { apiClient } from "./apiClient";

export interface UnifiedReport {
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

const LOCAL_REPORTS_KEY = "ea_reports_store";

function readLocalReports(): UnifiedReport[] {
  try {
    const raw = localStorage.getItem(LOCAL_REPORTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeLocalReports(list: UnifiedReport[]) {
  try {
    localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("ea_reports_changed"));
  }
}

export async function submitReportFlag(payload: {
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
}): Promise<UnifiedReport> {
  const now = new Date().toISOString();
  const fallbackRecord: UnifiedReport = {
    id: `rep-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type: payload.type === "solution" ? "solution" : "question",
    questionId: String(payload.questionId),
    solutionId: payload.solutionId,
    questionText: payload.questionText,
    subject: payload.subject,
    chapter: payload.chapter,
    exam: payload.exam,
    issueType: payload.issueType,
    comments: payload.comments || "",
    reporterId: payload.reporterId || "guest",
    reporterName: payload.reporterName || "Student",
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };

  let savedReport = fallbackRecord;
  try {
    const res = await apiClient.createReport({
      ...payload,
      questionId: String(payload.questionId),
    });
    if (res?.report) {
      savedReport = res.report;
    }
  } catch {
    // Local persistence still captures report cleanly
  }

  const current = readLocalReports();
  writeLocalReports([savedReport, ...current.filter((r) => r.id !== savedReport.id)]);

  if (auth.currentUser) {
    addDoc(collection(db, "reports"), {
      ...savedReport,
      createdAtMs: Date.now(),
    }).catch(() => {});
  }

  return savedReport;
}

export async function fetchAllReports(): Promise<UnifiedReport[]> {
  const map = new Map<string, UnifiedReport>();
  for (const r of readLocalReports()) {
    map.set(r.id, r);
  }
  try {
    const res = await apiClient.getReports("all");
    if (res?.reports && Array.isArray(res.reports)) {
      for (const r of res.reports) {
        map.set(r.id, r);
      }
    }
  } catch {
    // Keep local reports
  }
  const merged = Array.from(map.values()).sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  writeLocalReports(merged);
  return merged;
}

export async function updateReportFlagStatus(
  id: string,
  status: "resolved" | "dismissed" | "pending",
  resolutionNote?: string
): Promise<UnifiedReport | null> {
  let updated: UnifiedReport | null = null;
  try {
    const res = await apiClient.updateReport(id, {
      status: status as "resolved" | "dismissed",
      resolutionNote,
    });
    if (res?.report) updated = res.report;
  } catch {
    // Fallback local update
  }

  const list = readLocalReports().map((r) =>
    r.id === id
      ? updated || {
          ...r,
          status,
          ...(resolutionNote !== undefined ? { resolutionNote } : {}),
          updatedAt: new Date().toISOString(),
        }
      : r
  );
  writeLocalReports(list);
  return updated || list.find((r) => r.id === id) || null;
}
