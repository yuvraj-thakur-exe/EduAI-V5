import { Request, Response } from "express";
import { MistakeNotebook } from "../models/MistakeNotebook.js";
import { localStore } from "../db/localStore.js";

export async function getStudentMistakes(req: Request, res: Response) {
  try {
    const { studentId } = req.params;
    const { subject, chapter, errorCategory, isMastered, dueOnly } = req.query;

    let mistakes: any[] = [];

    if (MistakeNotebook.db.readyState === 1) {
      try {
        const filter: any = { studentId };
        if (subject && subject !== "All") filter.subject = subject;
        if (chapter) filter.chapter = chapter;
        if (errorCategory) filter.errorCategory = errorCategory;
        if (isMastered !== undefined) filter.isMastered = isMastered === "true";

        mistakes = await MistakeNotebook.find(filter).sort({ createdAt: -1 }).lean();
      } catch {
        // Fallback to localStore
      }
    }

    if (mistakes.length === 0) {
      mistakes = localStore.listMistakes({
        studentId,
        subject: subject as string,
        chapter: chapter as string,
        errorCategory: errorCategory as string,
        isMastered: isMastered !== undefined ? isMastered === "true" : undefined,
        dueOnly: dueOnly === "true",
      });
    }

    return res.json({ success: true, count: mistakes.length, mistakes });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function createMistake(req: Request, res: Response) {
  try {
    const {
      studentId,
      questionId,
      examTitle,
      questionText,
      options,
      solution,
      subject,
      chapter,
      topic,
      errorCategory,
      userAnswer,
      correctAnswer,
      personalNotes,
    } = req.body;

    if (!studentId || !questionId) {
      return res.status(400).json({ success: false, error: "studentId and questionId required" });
    }

    const [created] = localStore.upsertMistakes([
      {
        studentId,
        questionId: String(questionId),
        examTitle,
        questionText,
        options,
        solution,
        subject,
        chapter,
        topic,
        errorCategory,
        userAnswer,
        correctAnswer,
        personalNotes,
      },
    ]);

    if (MistakeNotebook.db.readyState === 1) {
      try {
        await MistakeNotebook.create(created);
      } catch {
        // Local store persisted safely
      }
    }

    return res.status(201).json({ success: true, mistake: created });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function updateMistake(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { errorCategory, personalNotes, isMastered, reviewResult } = req.body;

    const updatedLocal = localStore.updateMistake(id, {
      errorCategory,
      personalNotes,
      isMastered,
      reviewResult,
    });

    if (MistakeNotebook.db.readyState === 1 && id.length === 24) {
      try {
        const updateFields: any = { lastReviewedAt: new Date() };
        if (errorCategory) updateFields.errorCategory = errorCategory;
        if (personalNotes !== undefined) updateFields.personalNotes = personalNotes;
        if (isMastered !== undefined) {
          updateFields.isMastered = isMastered;
          if (isMastered) updateFields.$inc = { revisionCount: 1 };
        }
        const updatedMongo = await MistakeNotebook.findByIdAndUpdate(id, updateFields, { new: true });
        if (updatedMongo) {
          return res.json({ success: true, mistake: updatedMongo });
        }
      } catch {
        // Fallback to updatedLocal
      }
    }

    if (!updatedLocal) {
      return res.status(404).json({ success: false, error: "Mistake entry not found" });
    }

    return res.json({ success: true, mistake: updatedLocal });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function deleteMistake(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const deleted = localStore.deleteMistake(id);

    if (MistakeNotebook.db.readyState === 1 && id.length === 24) {
      try {
        await MistakeNotebook.findByIdAndDelete(id);
      } catch {
        // Ignore Mongo error
      }
    }

    return res.json({ success: true, deleted });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
