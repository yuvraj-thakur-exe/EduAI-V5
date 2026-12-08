import { Request, Response } from "express";
import { Question } from "../models/Question.js";
import { cacheService } from "../db/redis.js";
import { localStore } from "../db/localStore.js";

const CUSTOM_QUESTIONS_REDIS_KEY = "ea:custom_questions";
const CUSTOM_Q_TTL = 60 * 60 * 24 * 30;

function normalizeExamServer(raw?: string): string {
  const s = (raw || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (!s) return "JEE_MAIN";
  if (s === "all" || s === "allexams") return "ALL";
  if (s === "jeemain" || s === "jeemains" || s === "jee") return "JEE_MAIN";
  if (s === "jeeadvanced" || s === "jeeadv") return "JEE_ADVANCED";
  if (s === "gatecs" || s === "gatecse" || s === "gate") return "GATE_CS";
  if (s === "gateec" || s === "gateece") return "GATE_EC";
  if (s === "gateee") return "GATE_EE";
  if (s === "gateme") return "GATE_ME";
  if (s === "gateda") return "GATE_DA";
  if (s === "neet" || s === "neetug" || s === "neetnta") return "NEET";
  if (s === "bitsat") return "BITSAT";
  return (raw || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
}

function normalizeSubjectServer(raw?: string): string {
  const low = (raw || "").trim().toLowerCase();
  if (low === "maths" || low === "math" || low === "mathematics") return "Mathematics";
  if (low === "bio" || low === "biology") return "Biology";
  if (low === "phy" || low === "physics") return "Physics";
  if (low === "chem" || low === "chemistry") return "Chemistry";
  return (raw || "").trim() || "Physics";
}

function normalizeDifficultyServer(raw?: string): "Easy" | "Medium" | "Hard" {
  const low = (raw || "").trim().toLowerCase();
  if (low === "easy") return "Easy";
  if (low === "hard" || low === "advanced") return "Hard";
  return "Medium";
}

async function hydrateRedisCustomQuestionsIntoLocal() {
  const redisCustom = await cacheService.get<any[]>(CUSTOM_QUESTIONS_REDIS_KEY);
  if (Array.isArray(redisCustom) && redisCustom.length > 0) {
    for (const q of redisCustom) {
      localStore.createQuestion(q);
    }
  }
}

export async function getQuestions(req: Request, res: Response) {
  try {
    const {
      subject,
      chapter,
      difficulty,
      exam,
      type,
      year,
      search,
      status = "active",
      page = "1",
      limit = "50",
    } = req.query;

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit as string, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const cacheKey = `ea:questions:${JSON.stringify(req.query)}`;
    const cachedData = await cacheService.get(cacheKey);
    if (cachedData) {
      res.setHeader("X-Cache", "HIT");
      return res.json({ success: true, cached: true, ...cachedData });
    }
    res.setHeader("X-Cache", "MISS");

    await hydrateRedisCustomQuestionsIntoLocal();

    let result: any = null;

    if (Question.db.readyState === 1) {
      try {
        const filter: any = {};
        if (status && status !== "all") filter.status = status;
        if (subject && subject !== "All") filter.subject = subject;
        if (chapter) filter.chapter = { $regex: chapter, $options: "i" };
        if (difficulty && difficulty !== "All") filter.difficulty = difficulty;
        if (exam && exam !== "All") filter.exam = exam;
        if (type) filter.type = type;
        if (year) filter.year = parseInt(year as string, 10);
        if (search) {
          filter.$or = [
            { text: { $regex: search, $options: "i" } },
            { chapter: { $regex: search, $options: "i" } },
            { topic: { $regex: search, $options: "i" } },
          ];
        }

        const [questions, total] = await Promise.all([
          Question.find(filter)
            .sort({ year: -1, createdAt: -1 })
            .skip(skip)
            .limit(limitNum)
            .lean(),
          Question.countDocuments(filter),
        ]);

        if (total > 0) {
          result = {
            questions,
            pagination: {
              total,
              page: pageNum,
              limit: limitNum,
              totalPages: Math.ceil(total / limitNum) || 1,
            },
          };
        }
      } catch (dbErr: any) {
        console.warn("[QuestionController] MongoDB query fallback:", dbErr.message);
      }
    }

    if (!result) {
      result = localStore.listQuestions({
        subject: subject as string,
        chapter: chapter as string,
        difficulty: difficulty as string,
        exam: exam as string,
        type: type as string,
        year: year ? parseInt(year as string, 10) : undefined,
        search: search as string,
        status: status as string,
        page: pageNum,
        limit: limitNum,
      });
    }

    await cacheService.set(cacheKey, result, 60);
    return res.json({ success: true, cached: false, ...result });
  } catch (error: any) {
    console.error("[getQuestions] Error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function getQuestionById(req: Request, res: Response) {
  try {
    const { id } = req.params;
    let question: any = null;

    if (Question.db.readyState === 1 && id.length === 24) {
      try {
        question = await Question.findById(id).lean();
      } catch {
        // Fallback to local store
      }
    }

    if (!question) {
      question = localStore.getQuestionById(id);
    }

    if (!question) {
      return res.status(404).json({ success: false, error: "Question not found" });
    }
    return res.json({ success: true, question });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function createQuestion(req: Request, res: Response) {
  try {
    const {
      id,
      externalId,
      text,
      options,
      correctAnswer,
      correctOptions,
      tolerance,
      type,
      subject,
      chapter,
      topic,
      difficulty,
      exam,
      year,
      marks,
      negativeMarks,
      solution,
      hints,
      tags,
      status,
      uploadedBy,
      uploadedByName,
    } = req.body;

    if (!text || correctAnswer === undefined || !subject || !chapter) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: text, correctAnswer, subject, chapter",
      });
    }

    const normSubject = normalizeSubjectServer(subject);
    const normExam = normalizeExamServer(exam);
    const normDifficulty = normalizeDifficultyServer(difficulty);

    const resolvedExternalId = Number.isFinite(Number(externalId))
      ? Number(externalId)
      : Number.isFinite(Number(id))
        ? Number(id)
        : undefined;

    const savedLocal = localStore.createQuestion({
      id: req.params?.id || id,
      externalId: resolvedExternalId,
      text,
      options: options || [],
      correctAnswer,
      correctOptions,
      tolerance,
      type: type || "single",
      subject: normSubject,
      chapter: String(chapter).trim(),
      topic: (topic && String(topic).trim()) || String(chapter).trim(),
      difficulty: normDifficulty,
      exam: normExam,
      year: year ? parseInt(String(year), 10) : new Date().getFullYear(),
      marks,
      negativeMarks,
      solution: solution || "Detailed solution pending.",
      hints: hints || [],
      tags: tags || [],
      status: status || "active",
    });

    const existingRedisCustom = (await cacheService.get<any[]>(CUSTOM_QUESTIONS_REDIS_KEY)) || [];
    const nextRedisCustom = [
      savedLocal,
      ...existingRedisCustom.filter((q) => String(q.id) !== String(savedLocal.id)),
    ];
    await cacheService.set(CUSTOM_QUESTIONS_REDIS_KEY, nextRedisCustom, CUSTOM_Q_TTL);

    let mongoQuestion: any = null;
    if (Question.db.readyState === 1) {
      try {
        mongoQuestion = await Question.create({
          externalId: savedLocal.externalId,
          text,
          options: savedLocal.options,
          correctAnswer: savedLocal.correctAnswer,
          correctOptions,
          tolerance,
          type: savedLocal.type,
          subject,
          chapter,
          topic: savedLocal.topic,
          difficulty: savedLocal.difficulty,
          exam: savedLocal.exam,
          year: savedLocal.year,
          marks: savedLocal.marks,
          negativeMarks: savedLocal.negativeMarks,
          solution: savedLocal.solution,
          hints: savedLocal.hints,
          tags: savedLocal.tags,
          status: savedLocal.status,
          uploadedBy,
          uploadedByName,
        });
      } catch (err: any) {
        console.warn("[createQuestion] Mongo mirror skipped:", err.message);
      }
    }

    await cacheService.clearPrefix("ea:questions:");
    return res.status(201).json({ success: true, question: mongoQuestion || savedLocal });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function deleteQuestion(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const removedLocal = localStore.deleteQuestion(id);
    const existingRedisCustom = (await cacheService.get<any[]>(CUSTOM_QUESTIONS_REDIS_KEY)) || [];
    const nextRedisCustom = existingRedisCustom.filter(
      (q) => String(q.id) !== String(id) && String(q.externalId) !== String(id)
    );
    await cacheService.set(CUSTOM_QUESTIONS_REDIS_KEY, nextRedisCustom, CUSTOM_Q_TTL);

    if (Question.db.readyState === 1) {
      try {
        if (id.length === 24) {
          await Question.findByIdAndDelete(id);
        } else {
          await Question.deleteMany({ $or: [{ externalId: id }, { externalId: Number(id) }] });
        }
      } catch {
        // Ignore Mongo cleanup failure
      }
    }

    await cacheService.clearPrefix("ea:questions:");
    await cacheService.delete("ea:pyq:stats");
    return res.json({ success: true, deleted: removedLocal });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function bulkImportQuestions(req: Request, res: Response) {
  try {
    const { questions } = req.body;
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ success: false, error: "Array of questions required" });
    }

    const normalized = questions.map((q: any) => ({
      ...q,
      subject: normalizeSubjectServer(q.subject),
      exam: normalizeExamServer(q.exam),
      difficulty: normalizeDifficultyServer(q.difficulty),
      chapter: String(q.chapter || "General").trim(),
    }));

    const insertedLocal = localStore.bulkCreateQuestions(normalized);
    const existingRedisCustom = (await cacheService.get<any[]>(CUSTOM_QUESTIONS_REDIS_KEY)) || [];
    const insertedIds = new Set(insertedLocal.map((q) => String(q.id)));
    const nextRedisCustom = [
      ...insertedLocal,
      ...existingRedisCustom.filter((q) => !insertedIds.has(String(q.id))),
    ];
    await cacheService.set(CUSTOM_QUESTIONS_REDIS_KEY, nextRedisCustom, CUSTOM_Q_TTL);

    if (Question.db.readyState === 1) {
      try {
        await Question.insertMany(insertedLocal);
      } catch (err: any) {
        console.warn("[bulkImportQuestions] Mongo mirror warning:", err.message);
      }
    }

    await cacheService.clearPrefix("ea:questions:");
    await cacheService.delete("ea:pyq:stats");
    return res.status(201).json({
      success: true,
      message: `Successfully imported ${insertedLocal.length} questions`,
      count: insertedLocal.length,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function getPyqStats(req: Request, res: Response) {
  try {
    const cacheKey = "ea:pyq:stats";
    const cached = await cacheService.get(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      return res.json({ success: true, cached: true, stats: cached });
    }
    res.setHeader("X-Cache", "MISS");

    if (Question.db.readyState === 1) {
      try {
        const stats = await Question.aggregate([
          { $match: { year: { $exists: true, $ne: null } } },
          {
            $group: {
              _id: { year: "$year", subject: "$subject", exam: "$exam" },
              count: { $sum: 1 },
            },
          },
          { $sort: { "_id.year": -1, "_id.subject": 1 } },
        ]);
        if (stats.length > 0) {
          await cacheService.set(cacheKey, stats, 120);
          return res.json({ success: true, stats });
        }
      } catch {
        // Fallback to localStore
      }
    }

    const stats = localStore.getPyqStats();
    await cacheService.set(cacheKey, stats, 120);
    return res.json({ success: true, stats });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

function extractReadableTextFromPdfBuffer(buf: Buffer): string {
  const raw = buf.toString("latin1");
  const matches: string[] = [];
  const parenRegex = /\(([^()\\]{3,200})\)/g;
  let m: RegExpExecArray | null;
  while ((m = parenRegex.exec(raw)) !== null) {
    const cleaned = m[1].replace(/[^\x20-\x7E\n]/g, " ").replace(/\s+/g, " ").trim();
    if (cleaned.length >= 3 && /[a-zA-Z0-9]/.test(cleaned)) {
      matches.push(cleaned);
    }
  }
  return matches.join("\n");
}

function parseQuestionsDeterministically(rawText: string) {
  try {
    const cleanJson = rawText.replace(/```json|```/g, "").trim();
    if (cleanJson.startsWith("[")) {
      const parsed = JSON.parse(cleanJson);
      if (Array.isArray(parsed)) {
        return parsed.map((q: any) => ({
          text: String(q.text || q.question || "").trim(),
          options: Array.isArray(q.options) ? q.options.map(String) : [],
          correctAnswer: Number(q.correctAnswer ?? 0),
          solution: String(q.solution || "Imported from paper."),
          subject: String(q.subject || "Physics"),
          chapter: String(q.chapter || "General"),
          difficulty: ["Easy", "Medium", "Hard"].includes(q.difficulty) ? q.difficulty : "Medium",
          exam: String(q.exam || "JEE_MAIN"),
          type: q.type || "single",
        }));
      }
    }
  } catch {
    // Continue to text block parsing
  }

  const normalized = rawText.replace(/\r\n/g, "\n");
  const blocks = normalized
    .split(/(?:^|\n)(?:Q\.?\s*\d+[.):]|\d+[.)])\s+/g)
    .map((b) => b.trim())
    .filter((b) => b.length > 15);

  const extracted: any[] = [];

  for (const block of blocks) {
    const ansMatch = block.match(/(?:Ans(?:wer)?|Correct(?:\s*Option)?)\s*[:-]\s*([A-D0-9.-]+)/i);
    const solMatch = block.match(/(?:Sol(?:ution)?|Explanation)\s*[:-]\s*([\s\S]+)$/i);

    let body = block;
    if (solMatch && solMatch.index !== undefined) {
      body = body.slice(0, solMatch.index).trim();
    }
    if (ansMatch && ansMatch.index !== undefined) {
      body = body.slice(0, ansMatch.index).trim();
    }

    const optMatches = Array.from(
      body.matchAll(/(?:^|\n|\s)(?:\(?([A-Da-d])[).]\s+)([^\n]+)/g)
    );

    let questionText = body;
    let options: string[] = [];

    if (optMatches.length >= 2) {
      const firstOptIdx = optMatches[0].index ?? body.length;
      questionText = body.slice(0, firstOptIdx).trim();
      options = optMatches.slice(0, 4).map((m) => m[2].trim());
    }

    while (options.length > 0 && options.length < 4) {
      options.push(`Option ${String.fromCharCode(65 + options.length)}`);
    }

    const ansToken = ansMatch ? ansMatch[1].trim().toUpperCase() : "A";
    const letterIdx = ["A", "B", "C", "D"].indexOf(ansToken[0]);
    const isNumerical = options.length === 0 && !Number.isNaN(Number(ansToken));

    extracted.push({
      text: questionText || block.slice(0, 180),
      options: isNumerical ? [] : options.length === 4 ? options : ["Option A", "Option B", "Option C", "Option D"],
      correctAnswer: isNumerical ? Number(ansToken) : letterIdx >= 0 ? letterIdx : 0,
      type: isNumerical ? "numerical" : "single",
      solution: solMatch ? solMatch[1].trim() : "Refer to textbook derivation and standard formulas.",
      subject: /algorithm|cache|deadlock|paging|cpu|sql|tcp|automata/i.test(block)
        ? "Algorithms"
        : /integral|matrix|eigen|derivative|probability|limit/i.test(block)
          ? "Mathematics"
          : /cell|mitosis|dna|enzyme|gene|chlorophyll/i.test(block)
            ? "Biology"
            : /mole|orbital|ligand|acid|ph|reaction|alkene/i.test(block)
              ? "Chemistry"
              : "Physics",
      chapter: "Imported Paper",
      difficulty: "Medium",
      exam: /gate|tlb|b\+ tree|pipeline|subnet/i.test(block) ? "GATE_CS" : "JEE_MAIN",
    });
  }

  return extracted;
}

export async function parseQuestionsFromPaper(req: Request, res: Response) {
  try {
    const { rawText, pdfBase64, fileName } = req.body;
    let extractedText = typeof rawText === "string" ? rawText : "";

    if (!extractedText && typeof pdfBase64 === "string" && pdfBase64.length > 0) {
      const cleanB64 = pdfBase64.replace(/^data:application\/pdf;base64,/, "");
      const buffer = Buffer.from(cleanB64, "base64");
      extractedText = extractReadableTextFromPdfBuffer(buffer);
    }

    if (!extractedText || extractedText.trim().length < 15) {
      return res.status(400).json({
        success: false,
        error:
          "Could not extract readable text from this file. If it is a scanned PDF, paste the question text directly into the Raw Text Importer tab.",
      });
    }

    const questions = parseQuestionsDeterministically(extractedText);
    if (questions.length === 0) {
      return res.status(422).json({
        success: false,
        error:
          "No structured questions detected. Ensure questions start with Q1. or 1. and include options (A), (B), (C), (D).",
      });
    }

    return res.json({
      success: true,
      source: "entrance-arena-parser",
      fileName,
      questions,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
