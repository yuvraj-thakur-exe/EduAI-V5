import React, { useEffect, useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Bookmark,
  AlertTriangle,
  MoreVertical,
} from "lucide-react";
import { toast } from "sonner";
import { auth } from "../firebase";
import { getQuestionsForChapter } from "../utils/questionBank";
import { saveDppAttempt } from "../utils/firestoreDppDB";
import { useUser } from "../context/UserContext";
import { fetchUnifiedBookmarks, toggleUnifiedBookmark } from "../services/bookmarksSync";
import { submitReportFlag } from "../services/reportsSync";

export default function DPPAssignment() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, saveActivity } = useUser();
  
  const subject = location.state?.subject || "Physics";
  const chapterName = location.state?.chapterName || "DPP Assignment";
  const dppId = location.state?.dppId || `dpp_1`;
  const chapterId = location.state?.chapterId || chapterName.replace(/\s+/g,"_");
  const examFilter = location.state?.exam;

  const questions = useMemo(() => {
    const list = getQuestionsForChapter(subject, chapterName, examFilter);
    return list.map((q) => ({
      id: q.id,
      text: q.text,
      options: q.options,
      correctAnswer: q.correctAnswer,
      solution: q.solution,
    }));
  }, [subject, chapterName, examFilter]);

  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [showSolutions, setShowSolutions] = useState<Record<number, boolean>>({});
  const [bookmarked, setBookmarked] = useState<Record<number, boolean>>({});
  const [reportingQ, setReportingQ] = useState<{ id: number; text: string } | null>(null);
  const [flagIssue, setFlagIssue] = useState("Wrong Answer / Key");
  const [flagComment, setFlagComment] = useState("");

  useEffect(() => {
    const loadBm = async () => {
      const list = await fetchUnifiedBookmarks(user?.uid);
      const map: Record<number, boolean> = {};
      list.forEach((b) => {
        const n = Number(b.questionId);
        if (!Number.isNaN(n)) map[n] = true;
      });
      setBookmarked(map);
    };
    loadBm();
    window.addEventListener("ea_bookmarks_changed", loadBm);
    return () => window.removeEventListener("ea_bookmarks_changed", loadBm);
  }, [user?.uid]);

  const handleOptionSelect = (questionId: number, optionIndex: number) => {
    const next = { ...userAnswers, [questionId]: optionIndex };
    setUserAnswers(next);
    // Auto-save when all questions answered
    if (questions.length && Object.keys(next).length === questions.length) {
      const correct = Object.entries(next).filter(([id, ans]) => {
        const q = questions.find((item) => item.id === Number(id));
        return q && q.correctAnswer === ans;
      }).length;
      if (auth.currentUser && user) {
        saveDppAttempt(user.uid, chapterId, dppId, correct, questions.length);
      } else {
        try {
          const storeKey = `ea_guest_dpp_${user?.uid || "guest"}`;
          const prev = JSON.parse(localStorage.getItem(storeKey) || "{}");
          prev[`${chapterId}__${dppId}`] = { correct, total: questions.length, updatedAt: Date.now() };
          localStorage.setItem(storeKey, JSON.stringify(prev));
        } catch {
          // Ignore storage write error
        }
      }
      saveActivity(
        correct,
        questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0,
        questions.length * 2,
        correct * 4 - (questions.length - correct),
        chapterName,
        undefined,
        undefined,
        undefined,
        questions.length,
        correct
      );
    }
  };

  const toggleSolution = (questionId: number) => {
    setShowSolutions((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const toggleBookmark = async (q: { id: number; text: string; options: string[]; correctAnswer: number; solution: string }) => {
    setBookmarked((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
    try {
      const res = await toggleUnifiedBookmark(user?.uid, {
        questionId: q.id,
        subject,
        chapter: chapterName,
        difficulty: "Medium",
        text: q.text,
        options: q.options,
        correctAnswer: q.correctAnswer,
        solution: q.solution,
        source: "dpp-assignment",
      });
      toast.success(res.bookmarked ? "Added to Bookmarks" : "Removed from Bookmarks");
    } catch {
      toast.error("Failed to sync bookmark.");
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-white flex flex-col pb-20">
      {/* Header */}
      <header className="px-4 py-3 border-b border-slate-900/5 dark:border-white/5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="font-bold text-sm md:text-base line-clamp-1">
              {chapterName}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Assignment Mode
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors hidden md:block"
            title="Menu"
          >
            <MoreVertical size={20} />
          </button>
        </div>
      </header>

      {/* Questions List */}
      <main className="flex-1 max-w-3xl w-full mx-auto p-4 md:p-6 space-y-6">
        {questions.map((q, index) => {
          const selectedOption = userAnswers[q.id];
          const isAnswered = selectedOption !== undefined;
          const isCorrect = selectedOption === q.correctAnswer;
          const showingSolution = showSolutions[q.id];

          return (
            <motion.div
              key={q.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-slate-50/50 dark:bg-slate-800/50 border border-slate-900/5 dark:border-white/5 rounded-2xl p-5 md:p-6"
            >
              <div className="flex justify-between items-start mb-4">
                <span className="text-sm font-bold text-brand bg-brand/10 px-3 py-1 rounded-lg">
                  Q{index + 1}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => toggleBookmark(q)}
                    title="Bookmark question"
                    className={`p-2 rounded-full transition-colors ${bookmarked[q.id] ?"text-yellow-500 bg-yellow-500/10" :"text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                  >
                    <Bookmark
                      size={16}
                      fill={bookmarked[q.id] ?"currentColor" :"none"}
                    />
                  </button>
                  <button
                    onClick={() => setReportingQ({ id: q.id, text: q.text })}
                    title="Report / Flag Question"
                    className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-full transition-colors"
                  >
                    <AlertTriangle size={16} />
                  </button>
                </div>
              </div>

              <h2 className="text-base md:text-lg font-medium leading-relaxed mb-6 whitespace-pre-wrap">
                {q.text}
              </h2>

              <div className="space-y-3">
                {q.options.map((option, optIndex) => {
                  const isSelected = selectedOption === optIndex;
                  const isActuallyCorrect = q.correctAnswer === optIndex;

                  let optionClass ="bg-slate-50 dark:bg-slate-800 border-slate-900/10 dark:border-white/10 hover:border-brand/50 hover:bg-slate-50/80 dark:hover:bg-slate-800/80";
                  let icon = null;

                  if (isAnswered) {
                    if (isActuallyCorrect) {
                      optionClass ="bg-emerald-500/10 border-emerald-500/50 text-emerald-400";
                      icon = (
                        <CheckCircle2 size={20} className="text-emerald-500" />
                      );
                    } else if (isSelected) {
                      optionClass ="bg-rose-500/10 border-rose-500/50 text-rose-400";
                      icon = <XCircle size={20} className="text-rose-500" />;
                    } else {
                      optionClass ="bg-slate-50/50 dark:bg-slate-800/50 border-slate-900/5 dark:border-white/5 opacity-50";
                    }
                  } else if (isSelected) {
                    optionClass ="bg-brand/10 border-brand text-brand";
                  }

                  return (
                    <button
                      key={optIndex}
                      onClick={() => handleOptionSelect(q.id, optIndex)}
                      disabled={isAnswered}
                      className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between group ${optionClass}`}
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${
                            isAnswered && isActuallyCorrect
                              ?"bg-emerald-500/20 text-emerald-500"
                              : isAnswered && isSelected && !isActuallyCorrect
                                ?"bg-rose-500/20 text-rose-500"
                                : isSelected
                                  ?"bg-brand text-slate-900"
                                  :"bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200 dark:hover:bg-slate-600"
                          }`}
                        >
                          {String.fromCharCode(65 + optIndex)}
                        </span>
                        <span className="font-medium whitespace-pre-wrap">
                          {option}
                        </span>
                      </div>
                      {icon}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div className="mt-6">
                  <button
                    onClick={() => toggleSolution(q.id)}
                    className="w-full py-3 bg-slate-50 text-slate-900 dark:text-white border border-slate-900/10 dark:border-white/10 rounded-xl font-bold hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-700 transition-colors"
                  >
                    {showingSolution ?"Hide Solution" :"Show Solution"}
                  </button>

                  {showingSolution && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height:"auto" }}
                      className="mt-4 p-5 bg-slate-50/80 dark:bg-slate-800/80 border border-slate-900/5 dark:border-white/5 rounded-xl"
                    >
                      <h4 className="text-sm font-bold text-brand mb-2">
                        Official Solution
                      </h4>
                      <div className="text-slate-600 dark:text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">
                        {q.solution}
                      </div>
                    </motion.div>
                  )}
                </div>
              )}
            </motion.div>
          );
        })}
      </main>

      {reportingQ && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReportingQ(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle size={16} className="text-rose-500" /> Report / Flag Question
            </h3>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Issue Category
              </label>
              <select
                value={flagIssue}
                onChange={(e) => setFlagIssue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option>Wrong Answer / Key</option>
                <option>Incorrect / Unclear Wording</option>
                <option>Typo in Formula or Options</option>
                <option>Solution Needs Improvement</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Comments (Optional)
              </label>
              <textarea
                rows={3}
                value={flagComment}
                onChange={(e) => setFlagComment(e.target.value)}
                placeholder="Describe what needs fixing..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setReportingQ(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await submitReportFlag({
                      type: "question",
                      questionId: String(reportingQ.id),
                      questionText: reportingQ.text,
                      subject,
                      chapter: chapterName,
                      exam: examFilter || "DPP",
                      issueType: flagIssue,
                      comments: flagComment,
                      reporterId: user?.uid || "guest",
                      reporterName: user?.name || "Student",
                    });
                    toast.success("Flag submitted & synced with Admin Question Bank!");
                    setReportingQ(null);
                    setFlagComment("");
                  } catch {
                    toast.error("Failed to submit flag.");
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600"
              >
                Submit Flag
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
