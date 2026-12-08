import { Request, Response } from "express";
import { localStore, type StoredReport } from "../db/localStore.js";
import { cacheService } from "../db/redis.js";

const REPORTS_STORE_KEY = "ea:reports:store";
const REPORT_TTL = 60 * 60 * 24 * 30;

async function readPersistentReports(): Promise<StoredReport[]> {
  const fromRedis = await cacheService.get<StoredReport[]>(REPORTS_STORE_KEY);
  const fromLocal = localStore.listReports("all");
  if (!fromRedis || fromRedis.length === 0) return fromLocal;
  const map = new Map<string, StoredReport>();
  for (const r of [...fromRedis, ...fromLocal]) {
    map.set(r.id, r);
  }
  return Array.from(map.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listReports(req: Request, res: Response) {
  try {
    const { status = "all" } = req.query;
    const reports = await readPersistentReports();
    const filtered =
      status && status !== "all"
        ? reports.filter((r) => r.status === status)
        : reports;

    return res.json({ success: true, count: filtered.length, reports: filtered });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function createReport(req: Request, res: Response) {
  try {
    const {
      type = "question",
      questionId,
      solutionId,
      questionText,
      subject,
      chapter,
      exam,
      issueType,
      comments,
      reporterId = "anonymous",
      reporterName = "Student",
    } = req.body;

    if (!questionId || !issueType) {
      return res.status(400).json({
        success: false,
        error: "questionId and issueType are required",
      });
    }

    const report = localStore.createReport({
      type: type === "solution" ? "solution" : "question",
      questionId: String(questionId),
      solutionId: solutionId ? String(solutionId) : undefined,
      questionText: questionText ? String(questionText) : undefined,
      subject: subject ? String(subject) : undefined,
      chapter: chapter ? String(chapter) : undefined,
      exam: exam ? String(exam) : undefined,
      issueType: String(issueType),
      comments: comments ? String(comments) : "",
      reporterId: String(reporterId),
      reporterName: String(reporterName),
    });

    const merged = [report, ...(await readPersistentReports()).filter((r) => r.id !== report.id)];
    await cacheService.set(REPORTS_STORE_KEY, merged, REPORT_TTL);

    return res.status(201).json({ success: true, report });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function updateReport(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { status, resolutionNote } = req.body;
    const existingList = await readPersistentReports();
    let updated = localStore.updateReport(id, { status, resolutionNote });

    if (!updated) {
      const idx = existingList.findIndex((r) => r.id === id);
      if (idx < 0) {
        return res.status(404).json({ success: false, error: "Report not found" });
      }
      updated = {
        ...existingList[idx],
        ...(status ? { status } : {}),
        ...(resolutionNote !== undefined ? { resolutionNote } : {}),
        updatedAt: new Date().toISOString(),
      };
    }

    const nextList = existingList.map((r) => (r.id === id ? updated! : r));
    await cacheService.set(REPORTS_STORE_KEY, nextList, REPORT_TTL);

    return res.json({ success: true, report: updated });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
