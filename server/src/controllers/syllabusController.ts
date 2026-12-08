import { Request, Response } from "express";
import { localStore } from "../db/localStore.js";

export async function getStudentSyllabus(req: Request, res: Response) {
  try {
    const { studentId } = req.params;
    const record = localStore.getSyllabus(studentId);
    return res.json({ success: true, syllabus: record });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function updateStudentSyllabus(req: Request, res: Response) {
  try {
    const { studentId } = req.params;
    const { targetExam, targetDate, topicUpdate } = req.body;
    const record = localStore.upsertSyllabus(studentId, {
      targetExam,
      targetDate,
      topicUpdate,
    });
    return res.json({ success: true, syllabus: record });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function generateStudyPlan(req: Request, res: Response) {
  try {
    const {
      studentId = "guest",
      targetExam = "GATE CS",
      targetDate = "2027-02-07",
      dailyHours = 4,
      weakSubjects = [] as string[],
    } = req.body;

    const mistakes = localStore.listMistakes({ studentId, isMastered: false });
    const syllabus = localStore.getSyllabus(studentId);
    const daysLeft = Math.max(
      1,
      Math.ceil((new Date(targetDate).getTime() - Date.now()) / 86400000)
    );
    const weeksLeft = Math.max(1, Math.ceil(daysLeft / 7));

    const priorityChapters = Array.from(
      new Set([
        ...mistakes.map((m) => `${m.subject}: ${m.chapter}`),
        ...weakSubjects.map((s: string) => `${s} Core Drills`),
      ])
    ).slice(0, 6);

    const completedCount = Object.values(syllabus.topics).filter(
      (t) => t.status === "completed"
    ).length;

    const structuredPlan = {
      targetExam,
      daysRemaining: daysLeft,
      weeksRemaining: weeksLeft,
      dailyHours,
      completedTopicsCount: completedCount,
      dueMistakesCount: localStore.listMistakes({ studentId, dueOnly: true }).length,
      focusQueue:
        priorityChapters.length > 0
          ? priorityChapters
          : targetExam.includes("GATE")
            ? [
                "Algorithms: Recurrences & Graph Traversals",
                "Operating Systems: Virtual Memory & Deadlocks",
                "DBMS: Normalization & B+ Trees",
                "Computer Networks: Subnetting & TCP Congestion",
              ]
            : [
                "Physics: Mechanics & Electrostatics PYQs",
                "Chemistry: Coordination Compounds & Equilibrium",
                "Mathematics: Definite Integrals & Matrices",
              ],
      weeklySchedule: [
        {
          phase: "Week 1 — Foundation & Mistake Recovery",
          dailySplit: `${Math.max(1, Math.round(dailyHours * 0.4))}h Concept + ${Math.max(1, Math.round(dailyHours * 0.6))}h PYQ & Mistake Review`,
          goal: `Clear ${mistakes.length} active mistake notebook items and complete 2 topic tests.`,
        },
        {
          phase: "Week 2 — High-Weightage Sprint",
          dailySplit: `${Math.max(1, Math.round(dailyHours * 0.35))}h Formula Revision + ${Math.max(1, Math.round(dailyHours * 0.65))}h Timed Drills`,
          goal: "Target 75%+ accuracy on Priority-A chapters with confidence tagging.",
        },
        {
          phase: "Week 3 — Mixed Sectional Mocks",
          dailySplit: "Alternating 90-min CBT mocks + deep post-test error tagging",
          goal: "Eliminate silly mistakes and speed up NAT / numerical solving.",
        },
        {
          phase: "Week 4 — Full CBT Simulation & Spaced Recall",
          dailySplit: "2 Full-length mocks + Leitner Box 1/2/3 formula recall",
          goal: "Stabilize score variance and simulate exact exam-day pacing.",
        },
      ],
      summary: `Balanced ${dailyHours}h/day schedule across ${weeksLeft} weeks toward ${targetExam}. Prioritizes ${weakSubjects.length > 0 ? weakSubjects.join(", ") : "high-weightage chapters"} alongside Leitner spaced-repetition drills.`,
    };

    return res.json({ success: true, plan: structuredPlan });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
