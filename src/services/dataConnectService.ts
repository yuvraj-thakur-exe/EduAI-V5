import { connectDataConnectEmulator, getDataConnect, type DataConnect } from "firebase/data-connect";
import { app, auth } from "../firebase";
import {
  connectorConfig,
  listInstitutes,
  listQuestionsByExam,
  saveTestAttemptRecord,
  upsertSyllabusTopic,
  upsertUserProfile,
} from "../lib/dataconnect";

let dcInstance: DataConnect | null = null;
let emulatorConnected = false;

const isEmulatorEnabled = () =>
  (import.meta as any).env?.VITE_USE_DATACONNECT_EMULATOR === "true";

const isRemoteEnabled = () =>
  (import.meta as any).env?.VITE_ENABLE_DATACONNECT_REMOTE === "true" || isEmulatorEnabled();

export function getFirebaseSqlConnect(): DataConnect {
  if (!dcInstance) {
    dcInstance = getDataConnect(app, connectorConfig);
    if (!emulatorConnected && isEmulatorEnabled()) {
      connectDataConnectEmulator(dcInstance, "127.0.0.1", 9399);
      emulatorConnected = true;
    }
  }
  return dcInstance;
}

export async function checkDataConnectHealth(): Promise<{
  service: string;
  location: string;
  connected: boolean;
  error?: string;
}> {
  if (!isRemoteEnabled()) {
    return {
      service: connectorConfig.service,
      location: connectorConfig.location,
      connected: false,
      error: "Schema & SDK compiled locally (Cloud SQL trial not provisioned)",
    };
  }
  try {
    const dc = getFirebaseSqlConnect();
    await listInstitutes(dc);
    return {
      service: connectorConfig.service,
      location: connectorConfig.location,
      connected: true,
    };
  } catch (e: any) {
    return {
      service: connectorConfig.service,
      location: connectorConfig.location,
      connected: false,
      error: e?.message || "Firebase SQL Connect service not provisioned yet",
    };
  }
}

export async function syncProfileToSqlConnect(vars: {
  displayName?: string;
  role: string;
  targetExam?: string;
  targetYear?: number;
}): Promise<boolean> {
  if (!isRemoteEnabled() || !auth.currentUser) return false;
  try {
    const dc = getFirebaseSqlConnect();
    await upsertUserProfile(dc, {
      displayName: vars.displayName || auth.currentUser.displayName || "Aspirant",
      role: vars.role || "student",
      targetExam: vars.targetExam || "GATE CS",
      targetYear: vars.targetYear || 2027,
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncAttemptToSqlConnect(vars: {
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
}): Promise<boolean> {
  if (!isRemoteEnabled() || !auth.currentUser) return false;
  try {
    const dc = getFirebaseSqlConnect();
    await saveTestAttemptRecord(dc, vars);
    return true;
  } catch {
    return false;
  }
}

export async function syncSyllabusTopicToSqlConnect(vars: {
  topicKey: string;
  exam: string;
  subject: string;
  chapter: string;
  status: string;
  priority: string;
  confidence: number;
}): Promise<boolean> {
  if (!isRemoteEnabled() || !auth.currentUser) return false;
  try {
    const dc = getFirebaseSqlConnect();
    await upsertSyllabusTopic(dc, vars);
    return true;
  } catch {
    return false;
  }
}

export async function fetchSqlConnectQuestions(exam?: string) {
  if (!isRemoteEnabled()) return [];
  try {
    const dc = getFirebaseSqlConnect();
    const res = await listQuestionsByExam(dc, exam ? { exam } : {});
    return res.data?.questionItems || [];
  } catch {
    return [];
  }
}
