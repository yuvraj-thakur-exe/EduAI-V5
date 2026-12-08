import { Request, Response } from "express";
import { Exam } from "../models/Exam.js";
import { localStore } from "../db/localStore.js";
import { cacheService } from "../db/redis.js";

export async function getExams(req: Request, res: Response) {
  try {
    const { examType, isPublished = "true" } = req.query;
    const cacheKey = `ea:exams:${String(examType || "all")}:${String(isPublished)}`;
    const cached = await cacheService.get<any[]>(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      return res.json({ success: true, cached: true, count: cached.length, exams: cached });
    }
    res.setHeader("X-Cache", "MISS");

    let exams: any[] = [];

    if (Exam.db.readyState === 1) {
      try {
        const filter: any = {};
        if (examType) filter.examType = examType;
        if (isPublished !== "all") filter.isPublished = isPublished === "true";

        exams = await Exam.find(filter)
          .select("-sections.questionIds")
          .sort({ createdAt: -1 })
          .lean();
      } catch (dbErr: any) {
        console.warn("[ExamController] MongoDB query warning:", dbErr.message);
      }
    }

    if (exams.length === 0) {
      exams = localStore.listExams({
        examType: examType as string,
        isPublished: isPublished as string,
      });
    }

    await cacheService.set(cacheKey, exams, 120);
    return res.json({ success: true, count: exams.length, exams });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function getExamById(req: Request, res: Response) {
  try {
    const { id } = req.params;
    let exam: any = null;

    if (Exam.db.readyState === 1 && id.length === 24) {
      try {
        exam = await Exam.findById(id)
          .populate({
            path: "sections.questionIds",
            model: "Question",
            select: "-solution",
          })
          .lean();
      } catch {
        // Fallback to localStore
      }
    }

    if (!exam) {
      exam = localStore.getExamById(id);
    }

    if (!exam) {
      return res.status(404).json({ success: false, error: "Exam not found" });
    }

    return res.json({ success: true, exam });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function createExam(req: Request, res: Response) {
  try {
    const {
      title,
      description,
      examType,
      durationMinutes,
      totalMarks,
      sections,
    } = req.body;

    if (!title || !examType || !sections || !Array.isArray(sections)) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: title, examType, sections",
      });
    }

    const localExam = localStore.createExam({
      title,
      description: description || "",
      examType,
      durationMinutes: durationMinutes || 180,
      totalMarks: totalMarks || 300,
      sections,
      isPublished: true,
    });

    await cacheService.clearPrefix("ea:exams:");
    if (Exam.db.readyState === 1) {
      try {
        const newExam = await Exam.create({
          title,
          description,
          examType,
          durationMinutes: durationMinutes || 180,
          totalMarks: totalMarks || 300,
          sections,
          isPublished: true,
        });
        return res.status(201).json({ success: true, exam: newExam });
      } catch (err: any) {
        console.warn("[createExam] Mongo mirror skipped:", err.message);
      }
    }

    return res.status(201).json({ success: true, exam: localExam });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
