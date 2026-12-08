import { Request, Response } from "express";
import { localStore, type StoredBookmark } from "../db/localStore.js";
import { cacheService } from "../db/redis.js";

const BMK_TTL = 60 * 60 * 24 * 30;

export async function getBookmarks(req: Request, res: Response) {
  try {
    const { studentId } = req.params;
    const redisList = await cacheService.get<StoredBookmark[]>(`ea:bookmarks:${studentId}`);
    const localList = localStore.listBookmarks(studentId);
    const map = new Map<string, StoredBookmark>();
    for (const item of [...(redisList || []), ...localList]) {
      map.set(String(item.questionId), item);
    }
    const bookmarks = Array.from(map.values());
    return res.json({ success: true, count: bookmarks.length, bookmarks });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

export async function toggleBookmark(req: Request, res: Response) {
  try {
    const { studentId, questionId, subject, chapter, text, options, correctAnswer, solution, folder, notes } =
      req.body;

    if (!studentId || !questionId) {
      return res.status(400).json({ success: false, error: "studentId and questionId required" });
    }

    const existingRedis = (await cacheService.get<StoredBookmark[]>(`ea:bookmarks:${studentId}`)) || [];
    const existsInRedis = existingRedis.some((b) => String(b.questionId) === String(questionId));
    const localList = localStore.listBookmarks(studentId);
    const existsInLocal = localList.some((b) => String(b.questionId) === String(questionId));
    const wasBookmarked = existsInRedis || existsInLocal;

    let nextRedis: StoredBookmark[];
    let bookmarked = !wasBookmarked;
    let bookmark: StoredBookmark | undefined;

    if (wasBookmarked) {
      if (existsInLocal) {
        localStore.toggleBookmark({
          studentId,
          questionId: String(questionId),
          subject: subject || "General",
          chapter: chapter || "General",
          text: text || "",
          options: options || [],
          correctAnswer: correctAnswer ?? 0,
          solution,
          folder: folder || "Important Questions",
          notes,
        });
      }
      nextRedis = existingRedis.filter((b) => String(b.questionId) !== String(questionId));
    } else {
      const localResult = localStore.toggleBookmark({
        studentId,
        questionId: String(questionId),
        subject: subject || "General",
        chapter: chapter || "General",
        text: text || "",
        options: options || [],
        correctAnswer: correctAnswer ?? 0,
        solution,
        folder: folder || "Important Questions",
        notes,
      });
      if (!localResult.bookmarked) {
        const retry = localStore.toggleBookmark({
          studentId,
          questionId: String(questionId),
          subject: subject || "General",
          chapter: chapter || "General",
          text: text || "",
          options: options || [],
          correctAnswer: correctAnswer ?? 0,
          solution,
          folder: folder || "Important Questions",
          notes,
        });
        bookmark = retry.bookmark;
      } else {
        bookmark = localResult.bookmark;
      }
      nextRedis = bookmark
        ? [bookmark, ...existingRedis.filter((b) => String(b.questionId) !== String(questionId))]
        : existingRedis;
      bookmarked = true;
    }

    await cacheService.set(`ea:bookmarks:${studentId}`, nextRedis, BMK_TTL);

    return res.json({ success: true, bookmarked, bookmark });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}
