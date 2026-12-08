import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Layers,
  Play,
  RefreshCw,
  RotateCcw,
  Tag,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "../context/UserContext";
import { apiClient } from "../services/apiClient";
import {
  fetchUnifiedBookmarks,
  toggleUnifiedBookmark,
} from "../services/bookmarksSync";
import MathText from "../components/MathText";
import type { Question, SubjectType } from "../components/TestEngine/types";

interface MistakeItem {
  id: string;
  studentId: string;
  questionId: string;
  examTitle?: string;
  questionText: string;
  options?: string[];
  solution?: string;
  subject: string;
  chapter: string;
  topic?: string;
  errorCategory: string;
  userAnswer?: unknown;
  correctAnswer?: unknown;
  personalNotes?: string;
  boxStage: 1 | 2 | 3;
  nextReviewDate: string;
  revisionCount: number;
  isMastered: boolean;
  createdAt?: string;
}

interface BookmarkItem {
  id: string;
  questionId: string;
  subject: string;
  chapter: string;
  text: string;
  options: string[];
  correctAnswer: number | number[];
  solution?: string;
  folder?: string;
}

const ERROR_CATEGORIES = [
  "Conceptual Gap",
  "Calculation Error",
  "Silly Mistake",
  "Time Pressure",
  "Formula Forgotten",
  "Guessed Wrong",
];

function formatAnswerDisplay(ans: unknown, options?: string[]): string {
  if (ans === null || ans === undefined || ans === "") return "Unattempted";
  if (Array.isArray(ans)) {
    return ans
      .map((item) => {
        if (typeof item === "number" && options?.[item]) {
          return `${String.fromCharCode(65 + item)} (${options[item]})`;
        }
        return String(item);
      })
      .join(", ");
  }
  if (typeof ans === "number" && options?.[ans]) {
    return `${String.fromCharCode(65 + ans)}. ${options[ans]}`;
  }
  return String(ans);
}

const MistakeNotebook: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const studentId = user?.uid || "guest-student";

  const [activeTab, setActiveTab] = useState<"mistakes" | "bookmarks">("mistakes");
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [dueOnly, setDueOnly] = useState(false);
  const [showMastered, setShowMastered] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [expandedSolutions, setExpandedSolutions] = useState<Record<string, boolean>>({});
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, unifiedBookmarks] = await Promise.all([
        apiClient.getMistakes(studentId).catch(() => ({ mistakes: [] })),
        fetchUnifiedBookmarks(user?.uid),
      ]);
      const list: MistakeItem[] = mRes?.mistakes || [];
      setMistakes(list);
      const notesMap: Record<string, string> = {};
      list.forEach((m) => {
        notesMap[m.id] = m.personalNotes || "";
      });
      setEditingNotes(notesMap);
      setBookmarks(
        unifiedBookmarks.map((b) => ({
          id: b.id,
          questionId: String(b.questionId),
          subject: b.subject || "General",
          chapter: b.chapter || "Revision",
          text: b.text || "",
          options: b.options || [],
          correctAnswer: b.correctAnswer ?? 0,
          solution: b.solution || "",
          folder: b.source,
        }))
      );
    } catch {
      toast.error("Could not load Mistake Notebook.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const onBmChange = () => {
      fetchUnifiedBookmarks(user?.uid).then((list) =>
        setBookmarks(
          list.map((b) => ({
            id: b.id,
            questionId: String(b.questionId),
            subject: b.subject || "General",
            chapter: b.chapter || "Revision",
            text: b.text || "",
            options: b.options || [],
            correctAnswer: b.correctAnswer ?? 0,
            solution: b.solution || "",
            folder: b.source,
          }))
        )
      );
    };
    window.addEventListener("ea_bookmarks_changed", onBmChange);
    return () => window.removeEventListener("ea_bookmarks_changed", onBmChange);
  }, [studentId, user?.uid]);

  const subjects = useMemo(() => {
    const s = new Set(mistakes.map((m) => m.subject).filter(Boolean));
    return ["All", ...Array.from(s)];
  }, [mistakes]);

  const nowIso = new Date().toISOString();

  const stats = useMemo(() => {
    const total = mistakes.length;
    const due = mistakes.filter((m) => !m.isMastered && m.nextReviewDate <= nowIso).length;
    const box1 = mistakes.filter((m) => !m.isMastered && m.boxStage === 1).length;
    const box2 = mistakes.filter((m) => !m.isMastered && m.boxStage === 2).length;
    const box3 = mistakes.filter((m) => !m.isMastered && m.boxStage === 3).length;
    const mastered = mistakes.filter((m) => m.isMastered).length;
    return { total, due, box1, box2, box3, mastered };
  }, [mistakes, nowIso]);

  const filteredMistakes = useMemo(() => {
    return mistakes.filter((m) => {
      if (!showMastered && m.isMastered) return false;
      if (dueOnly && (m.isMastered || m.nextReviewDate > nowIso)) return false;
      if (subjectFilter !== "All" && m.subject !== subjectFilter) return false;
      if (categoryFilter !== "All" && m.errorCategory !== categoryFilter) return false;
      return true;
    });
  }, [mistakes, showMastered, dueOnly, subjectFilter, categoryFilter, nowIso]);

  const handleUpdateMistake = async (
    id: string,
    payload: {
      errorCategory?: string;
      personalNotes?: string;
      isMastered?: boolean;
      reviewResult?: "correct" | "wrong";
    },
    successMsg?: string
  ) => {
    try {
      const res = await apiClient.updateMistake(id, payload);
      if (res?.mistake) {
        setMistakes((prev) => prev.map((m) => (m.id === id ? res.mistake : m)));
        if (successMsg) toast.success(successMsg);
      }
    } catch {
      toast.error("Failed to update mistake record.");
    }
  };

  const handleDeleteMistake = async (id: string) => {
    try {
      await apiClient.deleteMistake(id);
      setMistakes((prev) => prev.filter((m) => m.id !== id));
      toast.success("Mistake entry removed.");
    } catch {
      toast.error("Failed to delete entry.");
    }
  };

  const handleStartRecoveryDrill = () => {
    const pool = filteredMistakes.filter((m) => m.questionText);
    if (pool.length === 0) {
      toast.info("No active mistakes match your current filters to drill.");
      return;
    }

    const questions: Question[] = pool.map((m, idx) => {
      const hasOpts = Array.isArray(m.options) && m.options.length > 0;
      const isMsq = Array.isArray(m.correctAnswer);
      const qType: Question["type"] = !hasOpts ? "Numerical" : isMsq ? "MSQ" : "MCQ";
      const parsedCorrectOpts = isMsq
        ? (m.correctAnswer as unknown[]).map((v) =>
            typeof v === "number" ? v : String(v).trim().toUpperCase().charCodeAt(0) - 65
          )
        : undefined;

      return {
        id: String(m.questionId || idx + 1),
        subject: (m.subject || "Algorithms") as SubjectType,
        chapter: m.chapter || "Revision",
        type: qType,
        text: m.questionText,
        options: hasOpts ? m.options : [],
        correctAnswer:
          !hasOpts && (typeof m.correctAnswer === "number" || typeof m.correctAnswer === "string")
            ? m.correctAnswer
            : typeof m.correctAnswer === "number"
              ? m.correctAnswer
              : 0,
        correctOptions: parsedCorrectOpts,
        explanation: m.solution || "Refer to mistake notebook reflection notes.",
        points: 2,
        negativePoints: !hasOpts || isMsq ? 0 : 0.66,
      };
    });

    const subjectsList = Array.from(new Set(questions.map((q) => q.subject)));

    navigate("/app/tests", {
      state: {
        initialView: "test-interface",
        explicitTest: {
          id: `mistake-retest-${Date.now()}`,
          name: `Mistake Recovery Drill (${questions.length} Qs)`,
          exam: "GATE CS",
          duration: Math.max(15, questions.length * 3),
          subjects: subjectsList,
          explicitQuestions: questions,
        },
      },
    });
  };

  const handleRemoveBookmark = async (b: BookmarkItem) => {
    try {
      await toggleUnifiedBookmark(user?.uid, {
        questionId: b.questionId,
        subject: b.subject,
        chapter: b.chapter,
        text: b.text,
      });
      setBookmarks((prev) => prev.filter((item) => String(item.questionId) !== String(b.questionId)));
      toast.success("Removed bookmark");
    } catch {
      toast.error("Failed to remove bookmark.");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/app")}
              className="p-2 rounded-xl border border-border hover:bg-muted transition-colors"
              aria-label="Back to home"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight flex items-center gap-2">
                <BrainCircuit size={20} className="text-primary" />
                Mistake Notebook & Spaced Repetition
              </h1>
              <p className="text-xs text-muted-foreground">
                Leitner 3-Box mastery system with error taxonomy and instant retest drills
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs font-semibold hover:bg-muted transition-colors"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
            {activeTab === "mistakes" && (
              <button
                onClick={handleStartRecoveryDrill}
                disabled={filteredMistakes.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                <Play size={14} />
                Start Mistake Drill ({filteredMistakes.length})
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* KPI Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Due Today</span>
              <Clock size={15} className="text-amber-500" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-amber-500">{stats.due}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Ready for spaced recall</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Leitner Boxes</span>
              <Layers size={15} className="text-blue-500" />
            </div>
            <div className="mt-2 text-sm font-bold flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-500">B1: {stats.box1}</span>
              <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-500">B2: {stats.box2}</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500">B3: {stats.box3}</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">Daily · 3-Day · Weekly</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Mastered Concepts</span>
              <CheckCircle2 size={15} className="text-emerald-500" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-emerald-500">{stats.mastered}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Out of {stats.total} logged</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Bookmarked PYQs</span>
              <Bookmark size={15} className="text-purple-500" />
            </div>
            <div className="mt-2 text-2xl font-extrabold">{bookmarks.length}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Saved for revision</p>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <button
            onClick={() => setActiveTab("mistakes")}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
              activeTab === "mistakes"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            Mistake Log ({mistakes.length})
          </button>
          <button
            onClick={() => setActiveTab("bookmarks")}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
              activeTab === "bookmarks"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            Bookmarked PYQs ({bookmarks.length})
          </button>
        </div>

        {activeTab === "mistakes" ? (
          <>
            {/* Filter Controls */}
            <div className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground mr-1">
                <Filter size={14} /> Filters:
              </div>

              <button
                onClick={() => setDueOnly((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  dueOnly
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-500"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                Due Today Only ({stats.due})
              </button>

              <button
                onClick={() => setShowMastered((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  showMastered
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-500"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                Include Mastered
              </button>

              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-background border border-border"
              >
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    Subject: {sub}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-background border border-border"
              >
                <option value="All">Error Type: All</option>
                {ERROR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Mistake List */}
            {loading ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                Loading your Mistake Notebook...
              </div>
            ) : filteredMistakes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card/50 p-12 text-center space-y-3">
                <BookOpen size={36} className="mx-auto text-muted-foreground" />
                <h3 className="text-lg font-bold">No Mistakes Match Current Filters</h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  Any incorrect answer from mock tests or PYQs automatically logs here with spaced repetition scheduling.
                </p>
                <button
                  onClick={() => navigate("/app/tests")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
                >
                  <Play size={15} /> Attempt a Mock Test
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredMistakes.map((m) => {
                  const isDue = !m.isMastered && m.nextReviewDate <= nowIso;
                  const solOpen = !!expandedSolutions[m.id];

                  return (
                    <article
                      key={m.id}
                      className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm"
                    >
                      {/* Top Metadata Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider bg-muted text-foreground">
                            {m.subject}
                          </span>
                          <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-primary/10 text-primary">
                            {m.chapter}
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                              m.boxStage === 1
                                ? "bg-rose-500/10 text-rose-500"
                                : m.boxStage === 2
                                ? "bg-amber-500/10 text-amber-500"
                                : "bg-emerald-500/10 text-emerald-500"
                            }`}
                          >
                            Box {m.boxStage} · Rev {m.revisionCount}
                          </span>
                          {isDue && (
                            <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-500 text-white">
                              Due Today
                            </span>
                          )}
                          {m.isMastered && (
                            <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-600 text-white">
                              Mastered
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="sr-only" htmlFor={`err-cat-${m.id}`}>
                            Root cause tag
                          </label>
                          <div className="flex items-center gap-1 bg-background border border-border rounded-lg px-2 py-1">
                            <Tag size={12} className="text-muted-foreground" />
                            <select
                              id={`err-cat-${m.id}`}
                              value={m.errorCategory}
                              onChange={(e) =>
                                handleUpdateMistake(
                                  m.id,
                                  { errorCategory: e.target.value },
                                  "Error category updated"
                                )
                              }
                              className="bg-transparent text-xs font-semibold focus:outline-none"
                            >
                              {ERROR_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            onClick={() => handleDeleteMistake(m.id)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                            title="Delete mistake"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      {/* Question Text */}
                      <div className="text-sm sm:text-base font-medium leading-relaxed">
                        <MathText text={m.questionText} />
                      </div>

                      {/* Answer Comparison */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-3.5 py-2.5">
                          <span className="font-bold uppercase tracking-wider text-rose-500 block mb-0.5">
                            Your Response
                          </span>
                          <span className="font-medium">
                            <MathText text={formatAnswerDisplay(m.userAnswer, m.options)} />
                          </span>
                        </div>
                        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5">
                          <span className="font-bold uppercase tracking-wider text-emerald-500 block mb-0.5">
                            Correct Answer
                          </span>
                          <span className="font-medium">
                            <MathText text={formatAnswerDisplay(m.correctAnswer, m.options)} />
                          </span>
                        </div>
                      </div>

                      {/* Personal Notes */}
                      <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Takeaway / Rule to Remember
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editingNotes[m.id] ?? ""}
                            onChange={(e) =>
                              setEditingNotes((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            placeholder="Write why this slipped (e.g., forgot boundary condition at n=0)..."
                            className="flex-1 px-3 py-2 rounded-xl bg-background border border-border text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
                          />
                          <button
                            onClick={() =>
                              handleUpdateMistake(
                                m.id,
                                { personalNotes: editingNotes[m.id] || "" },
                                "Note saved"
                              )
                            }
                            className="px-3.5 py-2 rounded-xl border border-border text-xs font-bold hover:bg-muted transition-colors"
                          >
                            Save Note
                          </button>
                        </div>
                      </div>

                      {/* Action Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() =>
                              setExpandedSolutions((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border border-border hover:bg-muted transition-colors"
                          >
                            {solOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            {solOpen ? "Hide Solution" : "View Solution"}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() =>
                              handleUpdateMistake(
                                m.id,
                                { reviewResult: "wrong" },
                                "Moved back to Box 1 for tomorrow's recall"
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition-colors"
                          >
                            <RotateCcw size={13} />
                            Still Stuck (Box 1)
                          </button>
                          <button
                            onClick={() =>
                              handleUpdateMistake(
                                m.id,
                                { reviewResult: "correct" },
                                "Recalled correctly! Advanced Leitner Box."
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:opacity-90 transition-opacity"
                          >
                            <CheckCircle2 size={13} />
                            Got It Right (+Box)
                          </button>
                        </div>
                      </div>

                      {/* Expanded Official Solution */}
                      {solOpen && m.solution && (
                        <div className="rounded-xl bg-muted/60 p-4 text-xs sm:text-sm space-y-1 border border-border">
                          <div className="font-bold text-emerald-500 uppercase tracking-wider text-[11px]">
                            Official Solution
                          </div>
                          <div className="whitespace-pre-line leading-relaxed">
                            <MathText text={m.solution} />
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* Bookmarks Tab */
          <div className="space-y-4">
            {bookmarks.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border bg-card/50 p-12 text-center space-y-3">
                <Bookmark size={36} className="mx-auto text-muted-foreground" />
                <h3 className="text-lg font-bold">No Bookmarked Questions Yet</h3>
                <p className="text-sm text-muted-foreground">
                  Bookmark tricky PYQs while practicing so they appear right here for quick revision.
                </p>
              </div>
            ) : (
              bookmarks.map((b) => (
                <div key={b.id || b.questionId} className="rounded-2xl border border-border bg-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-muted">
                        {b.subject}
                      </span>
                      <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-primary/10 text-primary">
                        {b.chapter}
                      </span>
                    </div>
                    <button
                      onClick={() => handleRemoveBookmark(b)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                  <div className="text-sm font-medium leading-relaxed">
                    <MathText text={b.text} />
                  </div>
                  {b.solution && (
                    <div className="rounded-xl bg-muted/60 p-3 text-xs leading-relaxed">
                      <MathText text={b.solution} />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default MistakeNotebook;
