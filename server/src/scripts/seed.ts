import { Question } from "../models/Question.js";
import { Exam } from "../models/Exam.js";
import { connectMongoDB } from "../db/mongo.js";
import { CURATED_QUESTIONS, CURATED_EXAMS } from "../data/curatedQuestions.js";
import { localStore } from "../db/localStore.js";

export const SAMPLE_QUESTIONS = CURATED_QUESTIONS;

export async function runSeed() {
  const localCount = localStore.listQuestions({ limit: 1 }).pagination.total;
  const isMongo = await connectMongoDB();
  if (!isMongo) {
    return {
      mode: "localStore",
      questionsCount: localCount,
      examsCount: localStore.listExams().length,
    };
  }

  const idMap = new Map<string, any>();
  for (const q of CURATED_QUESTIONS) {
    const existing = await Question.findOne({ text: q.text });
    if (!existing) {
      const created = await Question.create({
        externalId: q.externalId,
        text: q.text,
        options: q.options,
        correctAnswer: q.correctAnswer,
        correctOptions: q.correctOptions,
        tolerance: q.tolerance,
        type: q.type,
        subject: q.subject,
        chapter: q.chapter,
        topic: q.topic,
        difficulty: q.difficulty,
        exam: q.exam,
        year: q.year,
        marks: q.marks,
        negativeMarks: q.negativeMarks,
        solution: q.solution,
        hints: q.hints,
        tags: q.tags,
        status: q.status,
      });
      idMap.set(q.id, created._id);
    } else {
      idMap.set(q.id, existing._id);
    }
  }

  for (const exam of CURATED_EXAMS) {
    const existingExam = await Exam.findOne({ title: exam.title });
    if (!existingExam) {
      await Exam.create({
        title: exam.title,
        description: exam.description,
        examType: exam.examType,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        isPublished: exam.isPublished,
        sections: exam.sections.map((s) => ({
          ...s,
          questionIds: s.questionIds.map((qid) => idMap.get(qid)).filter(Boolean),
        })),
      });
    }
  }

  return {
    mode: "mongodb",
    questionsCount: await Question.countDocuments(),
    examsCount: await Exam.countDocuments(),
  };
}

if (process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js")) {
  runSeed()
    .then((res) => {
      console.log("Seed completed:", res);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err.message);
      process.exit(1);
    });
}
