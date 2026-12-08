import { Request, Response } from "express";
import { TestAttempt } from "../models/TestAttempt.js";
import { MistakeNotebook } from "../models/MistakeNotebook.js";
import { localStore } from "../db/localStore.js";
import { cacheService } from "../db/redis.js";

export async function getStudentAnalytics(req: Request, res: Response) {
  try {
    const { studentId } = req.params;
    const cacheKey = `ea:analytics:${studentId}`;
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      return res.json({ success: true, cached: true, analytics: cached });
    }
    res.setHeader("X-Cache", "MISS");

    let attempts: any[] = [];
    if (TestAttempt.db.readyState === 1) {
      try {
        attempts = await TestAttempt.find({ studentId }).sort({ submittedAt: 1 }).lean();
      } catch {
        // Fallback to localStore
      }
    }

    if (attempts.length === 0) {
      attempts = [...localStore.listAttemptsByStudent(studentId)].reverse();
    }

    const localMistakes = localStore.listMistakes({ studentId });
    const dueMistakes = localStore.listMistakes({ studentId, dueOnly: true });

    let totalMistakes = localMistakes.length;
    let unresolvedMistakes = localMistakes.filter((m) => !m.isMastered).length;

    if (MistakeNotebook.db.readyState === 1 && totalMistakes === 0) {
      try {
        [totalMistakes, unresolvedMistakes] = await Promise.all([
          MistakeNotebook.countDocuments({ studentId }),
          MistakeNotebook.countDocuments({ studentId, isMastered: false }),
        ]);
      } catch {
        // Keep local counts
      }
    }

    const totalTests = attempts.length;
    if (totalTests === 0) {
      return res.json({
        success: true,
        analytics: {
          totalTests: 0,
          averageScore: 0,
          highestScore: 0,
          averageAccuracy: 0,
          totalQuestionsAttempted: 0,
          subjectAccuracy: {},
          confidenceBreakdown: {
            sure: { total: 0, correct: 0 },
            fifty_fifty: { total: 0, correct: 0 },
            guess: { total: 0, correct: 0 },
          },
          mistakesCount: totalMistakes,
          unresolvedMistakesCount: unresolvedMistakes,
          dueReviewCount: dueMistakes.length,
          scoreTrajectory: [],
        },
      });
    }

    let sumScore = 0;
    let highestScore = -Infinity;
    let sumAccuracy = 0;
    let totalQs = 0;

    const subjectStats: Record<string, { correct: number; attempted: number }> = {};
    const confidenceAgg = {
      sure: { total: 0, correct: 0 },
      fifty_fifty: { total: 0, correct: 0 },
      guess: { total: 0, correct: 0 },
    };

    const scoreTrajectory = attempts.map((a) => {
      sumScore += a.totalScore || 0;
      if ((a.totalScore || 0) > highestScore) highestScore = a.totalScore || 0;
      sumAccuracy += a.accuracy || 0;

      if (a.subjectBreakdown) {
        for (const [sub, data] of Object.entries(a.subjectBreakdown as Record<string, any>)) {
          if (!subjectStats[sub]) subjectStats[sub] = { correct: 0, attempted: 0 };
          subjectStats[sub].correct += data.correct || 0;
          subjectStats[sub].attempted += data.attempted || 0;
          totalQs += data.attempted || 0;
        }
      }

      if (a.confidenceBreakdown) {
        for (const k of ["sure", "fifty_fifty", "guess"] as const) {
          confidenceAgg[k].total += a.confidenceBreakdown[k]?.total || 0;
          confidenceAgg[k].correct += a.confidenceBreakdown[k]?.correct || 0;
        }
      }

      const dateVal = typeof a.submittedAt === "string" ? a.submittedAt : new Date(a.submittedAt).toISOString();
      return {
        date: dateVal.split("T")[0],
        examTitle: a.examTitle,
        score: a.totalScore,
        accuracy: a.accuracy,
        percentile: a.percentile || 0,
      };
    });

    const subjectAccuracy: Record<string, number> = {};
    for (const [sub, stat] of Object.entries(subjectStats)) {
      subjectAccuracy[sub] = stat.attempted > 0 ? Math.round((stat.correct / stat.attempted) * 100) : 0;
    }

    const analyticsPayload = {
      totalTests,
      averageScore: Math.round((sumScore / totalTests) * 10) / 10,
      highestScore: highestScore === -Infinity ? 0 : highestScore,
      averageAccuracy: Math.round(sumAccuracy / totalTests),
      totalQuestionsAttempted: totalQs,
      subjectAccuracy,
      confidenceBreakdown: confidenceAgg,
      mistakesCount: totalMistakes,
      unresolvedMistakesCount: unresolvedMistakes,
      dueReviewCount: dueMistakes.length,
      scoreTrajectory,
    };

    await cacheService.set(cacheKey, analyticsPayload, 45);
    return res.json({
      success: true,
      analytics: analyticsPayload,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
