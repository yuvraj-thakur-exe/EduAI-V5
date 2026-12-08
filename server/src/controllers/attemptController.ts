import { Request, Response } from "express";
import { TestAttempt, IQuestionResponse } from "../models/TestAttempt.js";
import { Exam } from "../models/Exam.js";
import { Question } from "../models/Question.js";
import { MistakeNotebook } from "../models/MistakeNotebook.js";
import { leaderboardService, cacheService } from "../db/redis.js";
import { localStore } from "../db/localStore.js";

function arraysEqualSorted(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.every((val, idx) => val === sb[idx]);
}

export async function submitAttempt(req: Request, res: Response) {
  try {
    const {
      studentId,
      studentName,
      studentEmail,
      examId,
      examTitle,
      examType,
      responses,
      totalTimeSpentSeconds = 0,
    } = req.body;

    if (!studentId || !examId || !Array.isArray(responses)) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: studentId, examId, responses",
      });
    }

    let exam: any = localStore.getExamById(examId);
    if (!exam && Exam.db.readyState === 1 && examId.length === 24) {
      try {
        exam = await Exam.findById(examId).lean();
      } catch {
        // Fallback below
      }
    }

    if (!exam) {
      exam = {
        _id: examId,
        title: examTitle || "Practice / Mock Exam",
        examType: examType || "JEE_MAIN",
        totalMarks: responses.length * 4,
      };
    }

    const questionIds = responses.map((r: any) => String(r.questionId));
    let questions: any[] = localStore.getQuestionsByIds(questionIds);

    if (questions.length === 0 && Question.db.readyState === 1) {
      try {
        questions = await Question.find({ _id: { $in: questionIds } }).lean();
      } catch {
        // Fallback handled per response
      }
    }

    const questionMap = new Map<string, any>();
    for (const q of questions) {
      questionMap.set(String(q._id || q.id), q);
      if (q.externalId !== undefined) questionMap.set(String(q.externalId), q);
    }

    let totalScore = 0;
    let positiveMarks = 0;
    let negativeMarks = 0;
    let maxPossibleMarks = 0;
    let correctCount = 0;
    let attemptedCount = 0;

    const subjectBreakdown: Record<string, any> = {};
    const confidenceBreakdown = {
      sure: { total: 0, correct: 0 },
      fifty_fifty: { total: 0, correct: 0 },
      guess: { total: 0, correct: 0 },
    };

    const evaluatedResponses: IQuestionResponse[] = [];
    const mistakesToLog: any[] = [];

    for (const r of responses) {
      const q = questionMap.get(String(r.questionId)) || {
        id: String(r.questionId),
        text: r.questionText || "Practice question",
        options: Array.isArray(r.options)
          ? r.options.map((o: any) => (typeof o === "string" ? { text: o } : o))
          : [],
        correctAnswer: r.correctAnswer ?? 0,
        correctOptions: r.correctOptions,
        type: r.type === "Numerical" ? "numerical" : r.type === "MSQ" ? "multiple" : r.type || "single",
        subject: r.subject || "General",
        chapter: r.chapter || "General",
        topic: r.topic || r.chapter || "General",
        marks: r.marks ?? 4,
        negativeMarks: r.negativeMarks ?? (r.type === "Numerical" || r.type === "MSQ" ? 0 : 1),
        tolerance: r.tolerance ?? 0.01,
        solution: r.solution || "",
      };

      const sub = q.subject || "General";
      if (!subjectBreakdown[sub]) {
        subjectBreakdown[sub] = {
          score: 0,
          totalQuestions: 0,
          attempted: 0,
          correct: 0,
          incorrect: 0,
          timeSpentSeconds: 0,
          accuracy: 0,
        };
      }

      const qMarks = Number(q.marks ?? 4);
      const qNeg = Number(q.negativeMarks ?? (q.type === "single" ? 1 : 0));
      maxPossibleMarks += qMarks;

      subjectBreakdown[sub].totalQuestions += 1;
      subjectBreakdown[sub].timeSpentSeconds += Number(r.timeSpentSeconds || 0);

      const rawOption =
        r.selectedOption !== undefined
          ? r.selectedOption
          : !Array.isArray(r.userAnswer) && (typeof r.userAnswer === "number" || typeof r.userAnswer === "string")
            ? r.userAnswer
            : undefined;
      const rawMulti =
        Array.isArray(r.selectedOptions)
          ? r.selectedOptions
          : Array.isArray(r.userAnswer)
            ? r.userAnswer
            : undefined;
      const rawNumeric =
        r.numericalAnswer !== undefined
          ? r.numericalAnswer
          : !Array.isArray(r.userAnswer) && (typeof r.userAnswer === "number" || typeof r.userAnswer === "string")
            ? r.userAnswer
            : undefined;

      const hasOption =
        rawOption !== undefined && rawOption !== null && rawOption !== -1 && rawOption !== "";
      const hasMulti = Array.isArray(rawMulti) && rawMulti.length > 0;
      const hasNumeric = rawNumeric !== undefined && rawNumeric !== null && rawNumeric !== "";

      const isAttempted =
        r.status !== "marked_review" && (hasOption || hasMulti || hasNumeric);

      let isCorrect = false;
      let marksObtained = 0;

      if (isAttempted) {
        attemptedCount += 1;
        subjectBreakdown[sub].attempted += 1;

        if (q.type === "numerical" || q.type === "Numerical") {
          const userNum = Number(hasNumeric ? rawNumeric : rawOption);
          const expected = Number(q.correctAnswer);
          const tol = Number(q.tolerance ?? 0.01);
          isCorrect = !Number.isNaN(userNum) && Math.abs(userNum - expected) <= tol;
        } else if (q.type === "multiple" || q.type === "MSQ") {
          const chosen = (hasMulti ? rawMulti : []).map(Number);
          const expected = (q.correctOptions || [Number(q.correctAnswer)]).map(Number);
          isCorrect = arraysEqualSorted(chosen, expected);
        } else {
          if (typeof rawOption === "string" && isNaN(Number(rawOption))) {
            const expectedText = q.options?.[Number(q.correctAnswer)]?.text ?? String(q.correctAnswer);
            isCorrect = rawOption === expectedText;
          } else {
            isCorrect = Number(rawOption) === Number(q.correctAnswer);
          }
        }

        if (r.confidence && confidenceBreakdown[r.confidence as keyof typeof confidenceBreakdown]) {
          confidenceBreakdown[r.confidence as keyof typeof confidenceBreakdown].total += 1;
          if (isCorrect) {
            confidenceBreakdown[r.confidence as keyof typeof confidenceBreakdown].correct += 1;
          }
        }

        if (isCorrect) {
          correctCount += 1;
          subjectBreakdown[sub].correct += 1;
          marksObtained = qMarks;
          positiveMarks += qMarks;
          totalScore += qMarks;
          subjectBreakdown[sub].score += qMarks;
        } else {
          subjectBreakdown[sub].incorrect += 1;
          marksObtained = -qNeg;
          negativeMarks += qNeg;
          totalScore -= qNeg;
          subjectBreakdown[sub].score -= qNeg;

          const optionTexts = Array.isArray(q.options)
            ? q.options.map((o: any) => (typeof o === "string" ? o : o.text || ""))
            : [];

          const userAnsStr =
            q.type === "numerical"
              ? String(hasNumeric ? rawNumeric : rawOption)
              : q.type === "multiple"
                ? (rawMulti || []).map((i: number) => optionTexts[i] || `Opt ${i + 1}`).join(", ")
                : optionTexts[Number(rawOption)] || String(rawOption);

          const correctAnsStr =
            q.type === "numerical"
              ? String(q.correctAnswer)
              : q.type === "multiple"
                ? (q.correctOptions || []).map((i: number) => optionTexts[i] || `Opt ${i + 1}`).join(", ")
                : optionTexts[Number(q.correctAnswer)] || String(q.correctAnswer);

          mistakesToLog.push({
            studentId,
            questionId: String(q.id || q._id),
            examTitle: exam.title,
            questionText: q.text,
            options: optionTexts,
            solution: q.solution,
            subject: sub,
            chapter: q.chapter || "General",
            topic: q.topic || q.chapter || "General",
            errorCategory:
              r.confidence === "guess"
                ? "Guessed Wrong"
                : Number(r.timeSpentSeconds || 0) > 150
                  ? "Time Pressure"
                  : "Conceptual Gap",
            userAnswer: userAnsStr,
            correctAnswer: correctAnsStr,
          });
        }
      }

      evaluatedResponses.push({
        questionId: String(q.id || q._id),
        selectedOption: typeof rawOption === "number" ? rawOption : undefined,
        selectedOptions: Array.isArray(rawMulti) ? rawMulti : undefined,
        numericalAnswer: hasNumeric ? Number(rawNumeric) : undefined,
        confidence: r.confidence,
        isCorrect,
        marksObtained: Math.round(marksObtained * 100) / 100,
        timeSpentSeconds: Number(r.timeSpentSeconds || 0),
        status: r.status || (isAttempted ? "answered" : "unanswered"),
      });
    }

    totalScore = Math.round(totalScore * 100) / 100;
    positiveMarks = Math.round(positiveMarks * 100) / 100;
    negativeMarks = Math.round(negativeMarks * 100) / 100;

    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    for (const sub of Object.keys(subjectBreakdown)) {
      const data = subjectBreakdown[sub];
      data.score = Math.round(data.score * 100) / 100;
      data.accuracy = data.attempted > 0 ? Math.round((data.correct / data.attempted) * 100) : 0;
    }

    const incorrectCount = Math.max(0, attemptedCount - correctCount);
    const unattemptedCount = Math.max(0, responses.length - attemptedCount);

    const attemptPayload = {
      _id: `attempt-${Date.now()}`,
      studentId,
      studentName: studentName || "Student",
      studentEmail,
      examId: String(exam._id || exam.id),
      examTitle: exam.title,
      examType: exam.examType || examType || "JEE_MAIN",
      responses: evaluatedResponses,
      totalScore,
      maximumMarks: exam.totalMarks || maxPossibleMarks || 100,
      positiveMarks,
      negativeMarks,
      accuracy,
      correctCount,
      incorrectCount,
      unattemptedCount,
      totalTimeSpentSeconds,
      subjectBreakdown,
      confidenceBreakdown,
      submittedAt: new Date().toISOString(),
    };

    const savedAttempt = localStore.saveAttempt(attemptPayload);

    if (mistakesToLog.length > 0) {
      localStore.upsertMistakes(
        mistakesToLog.map((m) => ({ ...m, attemptId: savedAttempt._id }))
      );
    }

    if (TestAttempt.db.readyState === 1) {
      try {
        const createdAttempt = await TestAttempt.create({
          ...attemptPayload,
          submittedAt: new Date(),
          rank: savedAttempt.rank,
          percentile: savedAttempt.percentile,
        });
        if (mistakesToLog.length > 0 && MistakeNotebook.db.readyState === 1) {
          await MistakeNotebook.insertMany(
            mistakesToLog.map((m) => ({
              ...m,
              attemptId: String(createdAttempt._id),
              boxStage: 1,
              nextReviewDate: new Date(Date.now() + 86400000).toISOString().split("T")[0],
            }))
          );
        }
      } catch (saveErr: any) {
        console.warn("[TestAttempt] Mongo write warning:", saveErr.message);
      }
    }

    const lbMeta = {
      studentName: studentName || "Student",
      accuracy,
    };
    await leaderboardService.recordScore(`ea:leaderboard:${attemptPayload.examId}`, studentId, totalScore, lbMeta);
    await leaderboardService.recordScore("ea:leaderboard:global", studentId, totalScore, lbMeta);
    await cacheService.delete(`ea:analytics:${studentId}`);

    return res.status(201).json({
      success: true,
      id: savedAttempt._id,
      attemptId: savedAttempt._id,
      score: totalScore,
      positiveMarks,
      negativeMarks,
      accuracy,
      correctCount,
      incorrectCount,
      unattemptedCount,
      rank: savedAttempt.rank,
      percentile: savedAttempt.percentile,
      mistakesLogged: mistakesToLog.length,
      attempt: { ...savedAttempt, id: savedAttempt._id },
    });
  } catch (error: any) {
    console.error("[submitAttempt] Error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function getStudentAttempts(req: Request, res: Response) {
  try {
    const { studentId } = req.params;
    let attempts: any[] = [];

    if (TestAttempt.db.readyState === 1) {
      try {
        attempts = await TestAttempt.find({ studentId })
          .select("-responses")
          .sort({ submittedAt: -1 })
          .lean();
      } catch {
        // Fallback below
      }
    }

    if (attempts.length === 0) {
      attempts = localStore.listAttemptsByStudent(studentId);
    }

    return res.json({ success: true, count: attempts.length, attempts });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function getAttemptAnalysis(req: Request, res: Response) {
  try {
    const { id } = req.params;
    let attempt: any = localStore.getAttemptById(id);

    if (!attempt && TestAttempt.db.readyState === 1 && id.length === 24) {
      try {
        attempt = await TestAttempt.findById(id).lean();
      } catch {
        // Not found
      }
    }

    if (!attempt) {
      return res.status(404).json({ success: false, error: "Attempt not found" });
    }

    return res.json({ success: true, attempt });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
