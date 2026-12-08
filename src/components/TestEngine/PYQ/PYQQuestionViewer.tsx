import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  Flag,
  Bookmark,
  PenTool,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  BookOpen,
} from "lucide-react";
import { toast } from "sonner";
import Scratchpad from "../../Scratchpad";
import MathText from "../../MathText";
import { apiClient } from "../../../services/apiClient";

import { useUser } from "../../../context/UserContext";
import { getQuestionsForChapter } from "../../../utils/questionBank";
import { fetchUnifiedBookmarks, toggleUnifiedBookmark } from "../../../services/bookmarksSync";
import { submitReportFlag } from "../../../services/reportsSync";

interface PYQQuestionViewerProps {
  questionId: string;
  exam?: string;
  subject: string;
  chapter: string;
  onBack: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  hasNext?: boolean;
  hasPrev?: boolean;
}

const PYQQuestionViewer: React.FC<PYQQuestionViewerProps> = ({
  questionId,
  exam,
  subject,
  chapter,
  onBack,
  onNext,
  onPrev,
  hasNext = false,
  hasPrev = false,
}) => {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [natInput, setNatInput] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const { user } = useUser();
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [mistakeSaved, setMistakeSaved] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportIssueType, setReportIssueType] = useState("Wrong Answer / Key");
  const [reportComments, setReportComments] = useState("");

  const { question, currentIdx, totalCount } = React.useMemo(() => {
    const list = getQuestionsForChapter(subject, chapter, exam);
    const idx = list.findIndex((item: any) => item.id.toString() === questionId);
    const resolvedIdx = idx >= 0 ? idx : 0;
    const q = list[resolvedIdx] || {
      id: 0,
      subject,
      chapter,
      difficulty: "Medium",
      type: "MCQ",
      text: "Sample question",
      options: ["A", "B", "C", "D"],
      correctAnswer: 0,
      solution: "Explanation",
    };
    const isNat = q.type === "NAT" || q.type === "Numerical" || !q.options || q.options.length === 0;
    return {
      currentIdx: resolvedIdx + 1,
      totalCount: Math.max(1, list.length),
      question: {
        id: q.id.toString(),
        type: isNat ? "NAT" : q.type || "MCQ",
        subject: q.subject,
        topic: q.chapter,
        difficulty: q.difficulty,
        text: q.text,
        options:
          !isNat && q.options
            ? q.options.map((opt: string, i: number) => ({
                id: String.fromCharCode(65 + i),
                text: opt,
              }))
            : [],
        correctId:
          !isNat && q.options
            ? String.fromCharCode(65 + (typeof q.correctAnswer === "number" ? q.correctAnswer : 0))
            : String(q.correctAnswer ?? ""),
        rawCorrectAnswer: q.correctAnswer,
        tolerance: q.tolerance ?? 0.05,
        explanation: q.solution || "Step-by-step explanation is not available.",
        imageUrl: (q as any).imageUrl,
      },
    };
  }, [questionId, subject, chapter]);

  useEffect(() => {
    setSelectedOption(null);
    setNatInput("");
    setIsSubmitted(false);
    setMistakeSaved(false);
  }, [questionId]);

  useEffect(() => {
    const syncBm = () => {
      fetchUnifiedBookmarks(user?.uid)
        .then((list) => {
          setIsBookmarked(list.some((b) => String(b.questionId) === String(questionId)));
        })
        .catch(() => {});
    };
    syncBm();
    window.addEventListener("ea_bookmarks_changed", syncBm);
    return () => window.removeEventListener("ea_bookmarks_changed", syncBm);
  }, [user?.uid, questionId]);

  const handleToggleBookmark = async () => {
    try {
      const res = await toggleUnifiedBookmark(user?.uid, {
        questionId: String(questionId),
        subject,
        chapter,
        difficulty: question.difficulty || "Medium",
        text: question.text,
        options: question.options.map((o) => o.text),
        correctAnswer: question.options.findIndex((o) => o.id === question.correctId),
        solution: question.explanation,
        source: exam ? `PYQ - ${exam}` : "PYQ",
      });
      setIsBookmarked(res.bookmarked);
      toast.success(res.bookmarked ? "Added to Bookmarks" : "Removed from Bookmarks");
    } catch {
      toast.error("Could not update bookmark.");
    }
  };

  const handleSubmitFlag = async () => {
    if (!reportIssueType.trim()) {
      toast.error("Select an issue type.");
      return;
    }
    try {
      await submitReportFlag({
        type: "question",
        questionId: String(questionId),
        questionText: question.text,
        subject,
        chapter,
        exam: exam || "JEE Main",
        issueType: reportIssueType,
        comments: reportComments,
        reporterId: user?.uid || "guest",
        reporterName: user?.name || "Student",
      });
      toast.success("Question flagged! Admin & faculty team have received it.");
      setShowReportModal(false);
      setReportComments("");
    } catch {
      toast.error("Could not submit flag.");
    }
  };

  const handleSaveMistake = async () => {
    const sid = user?.uid || "guest-student";
    try {
      await apiClient.createMistake({
        studentId: sid,
        questionId: question.id,
        examTitle: `${subject} PYQ Practice`,
        questionText: question.text,
        options: question.options.map((o) => o.text),
        solution: question.explanation,
        subject: question.subject,
        chapter: question.topic,
        topic: question.topic,
        errorCategory: "Conceptual Gap",
        userAnswer: question.type === "NAT" ? natInput : selectedOption,
        correctAnswer: question.correctId,
      });
      setMistakeSaved(true);
      toast.success("Added to Mistake Notebook for spaced repetition.");
    } catch {
      toast.error("Failed to save to Mistake Notebook.");
    }
  };

  const isAnswerRight = React.useMemo(() => {
    if (question.type === "NAT") {
      const parsed = parseFloat(natInput);
      const expected = typeof question.rawCorrectAnswer === "number" ? question.rawCorrectAnswer : parseFloat(question.correctId);
      return !isNaN(parsed) && !isNaN(expected) && Math.abs(parsed - expected) <= question.tolerance;
    }
    return selectedOption === question.correctId;
  }, [question, natInput, selectedOption]);

  return (
    <div className="fixed inset-0 bg-white dark:bg-slate-900 z-50 flex flex-col font-sans">
      {/* Top Header */}
      <header className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800 border-b border-slate-900/5 dark:border-white/5 shadow-sm relative z-40">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 -ml-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="font-bold text-sm tracking-wide text-slate-900 dark:text-white">
            Q{currentIdx} / {totalCount}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={handleToggleBookmark}
            className={`p-2 rounded-xl border transition-colors ${isBookmarked ? "bg-orange-500/10 border-orange-500 text-orange-500" : "text-slate-500 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800"}`}
            title="Bookmark"
          >
            <Bookmark size={18} fill={isBookmarked ? "currentColor" : "none"} />
          </button>
          <button
            onClick={() => setShowReportModal(true)}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-rose-500 rounded-xl hover:bg-rose-500/10 transition-colors"
            title="Flag / Report Issue"
          >
            <Flag size={18} />
          </button>
          <button
            onClick={() => setShowScratchpad(!showScratchpad)}
            className={`p-2 rounded-xl border transition-colors ${showScratchpad ? "bg-brand/20 border-brand/50 text-brand" : "text-slate-500 dark:text-slate-400 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"}`}
            title="Rough Scratchpad"
          >
            <PenTool size={18} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto relative z-30">
        <div className="max-w-3xl mx-auto w-full p-5 sm:p-8 space-y-6 pb-32">
          {/* Tags */}
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold uppercase tracking-wider rounded-lg border border-slate-900/5 dark:border-white/5">
              {question.subject}
            </span>
            <span className="px-3 py-1 bg-slate-50 dark:bg-slate-800 text-brand text-xs font-bold uppercase tracking-wider rounded-lg border border-brand/10">
              {question.topic}
            </span>
            <span className="px-3 py-1 bg-slate-50 dark:bg-slate-800 text-yellow-500 text-xs font-bold uppercase tracking-wider rounded-lg border border-yellow-500/10">
              {question.difficulty}
            </span>
          </div>

          {/* Question Text */}
          <div className="prose prose-invert max-w-none">
            <div className="text-lg sm:text-xl text-slate-700 dark:text-slate-200 font-medium leading-relaxed">
              <MathText text={question.text} />
            </div>
          </div>

          {/* Question Diagram */}
          {question.imageUrl && (
            <div className="mb-6 rounded-2xl overflow-hidden border border-slate-900/10 dark:border-white/10 bg-slate-950/40 p-2 max-h-[300px] flex items-center justify-center cursor-zoom-in group relative shadow-inner">
              <img
                src={question.imageUrl}
                alt="Question Diagram"
                className="max-h-[280px] max-w-full object-contain rounded-xl"
              />
            </div>
          )}

          {/* NAT input or Options */}
          {question.type === "NAT" ? (
            <div className="mt-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Numerical Answer Type (Enter Exact Value)
              </label>
              <input
                type="number"
                step="any"
                disabled={isSubmitted}
                value={natInput}
                onChange={(e) => setNatInput(e.target.value)}
                placeholder="Type your numerical answer..."
                className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-brand"
              />
              {isSubmitted && (
                <div className={`text-sm font-bold ${isAnswerRight ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {isAnswerRight ? "Correct Answer!" : `Expected Answer: ${question.correctId} (±${question.tolerance})`}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 pt-4">
              {question.options.map((opt) => {
              const isSelected = selectedOption === opt.id;

              let stateClass ="bg-slate-50 dark:bg-slate-800 border-slate-200/50 dark:border-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-600";
              if (isSelected && !isSubmitted) {
                stateClass ="bg-brand/10 border-brand text-slate-900 dark:text-white shadow-[0_0_15px_rgba(59,130,246,0.15)] ring-1 ring-brand/50";
              } else if (isSubmitted) {
                if (opt.id === question.correctId) {
                  stateClass ="bg-emerald-500/10 border-emerald-500 text-white ring-1 ring-emerald-500/50";
                } else if (isSelected && opt.id !== question.correctId) {
                  stateClass ="bg-rose-500/10 border-rose-500 text-slate-900 dark:text-white ring-1 ring-rose-500/50 opacity-80";
                } else {
                  stateClass ="bg-slate-50 dark:bg-slate-800 border-slate-200/30 dark:border-slate-700/30 text-slate-500 dark:text-slate-400 opacity-50";
                }
              }

              return (
                <button
                  key={opt.id}
                  disabled={isSubmitted}
                  onClick={() => setSelectedOption(opt.id)}
                  className={`w-full p-4 rounded-2xl border text-left transition-all duration-200 flex items-center gap-4 group ${stateClass}`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 transition-colors ${
                      isSelected && !isSubmitted
                        ?"bg-brand text-slate-900 shadow-lg shadow-brand/30"
                        : isSubmitted && opt.id === question.correctId
                          ?"bg-emerald-500 text-white shadow-lg shadow-emerald-500/30"
                          : isSubmitted &&
                              isSelected &&
                              opt.id !== question.correctId
                            ?"bg-rose-500 text-slate-900 dark:text-white"
                            :"bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-700 group-hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {opt.id}
                  </div>
                  <div className="flex-1 text-[15px] sm:text-base font-medium">
                    <MathText text={opt.text} />
                  </div>
                  {isSubmitted && opt.id === question.correctId && (
                    <CheckCircle2
                      size={24}
                      className="text-emerald-500 shrink-0"
                    />
                  )}
                </button>
              );
            })}
          </div>
          )}

          {/* Explanation/Solution Card */}
          {isSubmitted && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-900/5 dark:border-white/5 rounded-3xl p-6 mt-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-sm text-emerald-500 uppercase tracking-wider">
                  Step-by-Step Explanation
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSaveMistake}
                    disabled={mistakeSaved}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 disabled:opacity-60 transition-colors"
                  >
                    <BookOpen size={14} />
                    {mistakeSaved ? "Saved to Notebook" : "Save to Mistake Notebook"}
                  </button>
                </div>
              </div>
              <div className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed whitespace-pre-line font-medium">
                <MathText text={question.explanation} />
              </div>
            </motion.div>
          )}
        </div>
      </main>

      {/* Bottom Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-t border-slate-900/10 dark:border-white/10 z-40">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <button
            onClick={onPrev}
            disabled={!hasPrev}
            className="flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 bg-slate-50 hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-700 border border-slate-900/5 dark:border-white/5 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={18} /> Previous
          </button>

          {!isSubmitted ? (
            <button
              onClick={() => setIsSubmitted(true)}
              disabled={question.type === "NAT" ? !natInput.trim() : !selectedOption}
              className="flex-1 max-w-[200px] flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-white bg-brand shadow-lg shadow-brand/20 hover:bg-blue-600 disabled:opacity-50 disabled:shadow-none transition-all"
            >
              Submit Answer
            </button>
          ) : (
            <button
              onClick={handleSaveMistake}
              disabled={mistakeSaved}
              className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-60"
            >
              <BookOpen size={16} className="text-amber-500" />
              {mistakeSaved ? "Saved to Notebook" : "Save Mistake"}
            </button>
          )}

          <button
            onClick={onNext}
            disabled={!hasNext}
            className="flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 bg-slate-50 hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-700 border border-slate-900/5 dark:border-white/5 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Next <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Scratchpad Overlay */}
      <AnimatePresence>
        {showScratchpad && (
          <Scratchpad onClose={() => setShowScratchpad(false)} />
        )}
      </AnimatePresence>

      {/* Flag Question Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowReportModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flag size={16} className="text-rose-500" /> Report / Flag Question
            </h3>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">Issue Category</label>
              <select
                value={reportIssueType}
                onChange={(e) => setReportIssueType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option>Wrong Answer / Key</option>
                <option>Incorrect / Unclear Wording</option>
                <option>Typo in Formula or Options</option>
                <option>Missing / Wrong Chapter Tag</option>
                <option>Solution Needs Improvement</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">Additional Details (Optional)</label>
              <textarea
                rows={3}
                value={reportComments}
                onChange={(e) => setReportComments(e.target.value)}
                placeholder="Explain the discrepancy..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowReportModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitFlag}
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
};

export default PYQQuestionViewer;
