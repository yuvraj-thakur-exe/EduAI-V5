import { Request, Response } from "express";
import { leaderboardService } from "../db/redis.js";
import { TestAttempt } from "../models/TestAttempt.js";
import { localStore } from "../db/localStore.js";

export async function getExamLeaderboard(req: Request, res: Response) {
  try {
    const { examId } = req.params;
    const { limit = "20" } = req.query;
    const limitNum = parseInt(limit as string, 10) || 20;

    const boardKey = `ea:leaderboard:${examId}`;
    const ranks = await leaderboardService.getTopRanks(boardKey, limitNum);

    if (ranks.length > 0) {
      const localAttempts = localStore.getLeaderboardForExam(examId, limitNum);
      const localMap = new Map(localAttempts.map((a) => [a.studentId, a]));

      let mongoAttempts: any[] = [];
      if (TestAttempt.db.readyState === 1) {
        try {
          const studentIds = ranks.map((r) => r.memberId);
          mongoAttempts = await TestAttempt.find({
            ...(examId !== "global" ? { examId } : {}),
            studentId: { $in: studentIds },
          })
            .select("studentId studentName totalScore accuracy submittedAt")
            .sort({ totalScore: -1 })
            .lean();
        } catch {
          // Fallback to local
        }
      }

      const mongoMap = new Map(mongoAttempts.map((a) => [a.studentId, a]));
      const metaMap = await leaderboardService.getMetaBatch(ranks.map((r) => r.memberId));

      const enriched = ranks.map((r) => {
        const att = mongoMap.get(r.memberId) || localMap.get(r.memberId);
        const meta = metaMap[r.memberId];
        return {
          rank: r.rank,
          studentId: r.memberId,
          studentName: meta?.studentName || att?.studentName || "Aspirant",
          score: r.score,
          accuracy: meta?.accuracy ?? att?.accuracy ?? 0,
        };
      });

      return res.json({ success: true, source: "redis", count: enriched.length, leaderboard: enriched });
    }

    if (TestAttempt.db.readyState === 1) {
      try {
        const filter = examId === "global" ? {} : { examId };
        const dbLeaderboard = await TestAttempt.find(filter)
          .select("studentId studentName totalScore accuracy percentile rank")
          .sort({ totalScore: -1 })
          .limit(limitNum)
          .lean();

        if (dbLeaderboard.length > 0) {
          const formatted = dbLeaderboard.map((item, idx) => ({
            rank: idx + 1,
            studentId: item.studentId,
            studentName: item.studentName,
            score: item.totalScore,
            accuracy: item.accuracy,
            percentile: item.percentile,
          }));
          return res.json({ success: true, count: formatted.length, leaderboard: formatted });
        }
      } catch {
        // Fallback to localStore
      }
    }

    const formatted = localStore.getLeaderboardForExam(examId, limitNum);
    return res.json({ success: true, count: formatted.length, leaderboard: formatted });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
