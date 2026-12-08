import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, CheckCircle2, BookOpen } from "lucide-react";
import { syllabusData } from "../../../data/syllabus";
import type { ExamType } from "../types";
import {
  getCustomQuestions,
  getMergedChaptersForExamSubject,
  syncQuestionsFromFirestore,
} from "../../../utils/questionBank";
import { chaptersMatch, examsMatch, subjectsMatch } from "../../../utils/examNormalization";

interface PYQDashboardProps {
  exam: ExamType;
  onBack: () => void;
  onSelectChapter: (subject: string, chapter: string) => void;
  onOpenFullPapers: () => void;
}

const PYQDashboard: React.FC<PYQDashboardProps> = ({
  exam,
  onBack,
  onSelectChapter,
  onOpenFullPapers,
}) => {
  const examSyllabus = (syllabusData[exam] || syllabusData["JEE Main"]) as Record<string, string[]>;
  const subjects = Object.keys(examSyllabus);
  const [activeSubject, setActiveSubject] = useState<string>(subjects[0] || "Physics");
  const [qVersion, setQVersion] = useState(0);

  useEffect(() => {
    syncQuestionsFromFirestore();
    const onRefresh = () => setQVersion((v) => v + 1);
    window.addEventListener("eduai_questions_changed", onRefresh);
    window.addEventListener("storage", onRefresh);
    return () => {
      window.removeEventListener("eduai_questions_changed", onRefresh);
      window.removeEventListener("storage", onRefresh);
    };
  }, []);

  const customQuestions = useMemo(
    () => getCustomQuestions().filter((q) => q.status !== "pending" && q.status !== "rejected"),
    [qVersion]
  );

  const chapters = useMemo(
    () => getMergedChaptersForExamSubject(exam, activeSubject, examSyllabus[activeSubject] || []),
    [exam, activeSubject, examSyllabus, customQuestions]
  );

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-white pb-24">
      <header className="px-6 pt-8 pb-4 sticky top-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg z-40 border-b border-slate-900/5 dark:border-white/5">
        <div className="flex items-center justify-between mb-4 max-w-4xl mx-auto">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="p-2 -ml-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            >
              <ArrowLeft size={24} />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-brand/20 rounded-xl flex items-center justify-center text-brand border border-brand/30">
                <CheckCircle2 size={24} className="text-brand" />
              </div>
              <div>
                <h1 className="text-xl font-bold leading-tight">{exam}</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  {subjects.length} Subjects · Chapter & Full Paper PYQs
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="px-4 sm:px-6 mt-6 max-w-4xl mx-auto space-y-6">
        <div className="p-6 bg-gradient-to-br from-brand/10 to-indigo-500/10 border border-brand/25 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold">Full Length PYQ Mock Papers</h3>
            <p className="text-slate-600 dark:text-slate-300 text-sm mt-1">
              Attempt timed official previous year papers in authentic CBT mode.
            </p>
          </div>
          <button
            onClick={onOpenFullPapers}
            className="px-6 py-3 bg-brand text-slate-900 font-bold rounded-xl shadow-lg shadow-brand/20 inline-flex items-center gap-2 shrink-0"
          >
            View All Papers <ChevronRight size={18} />
          </button>
        </div>

        {/* Subject Tabs */}
        <div>
          <h3 className="text-base font-bold mb-3">Practice PYQs by Chapter</h3>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
            {subjects.map((sub) => (
              <button
                key={sub}
                onClick={() => setActiveSubject(sub)}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                  activeSubject === sub
                    ? "bg-brand text-slate-900"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {chapters.map((chapter) => {
            const customCount = customQuestions.filter(
              (q) => examsMatch(q.exam, exam) && subjectsMatch(q.subject, activeSubject) && chaptersMatch(q.chapter, chapter)
            ).length;
            return (
              <button
                key={chapter}
                onClick={() => onSelectChapter(activeSubject, chapter)}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10 hover:border-brand/50 flex items-center justify-between text-left transition-all group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0">
                    <BookOpen size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-sm truncate block group-hover:text-brand transition-colors">
                      {chapter}
                    </span>
                    {customCount > 0 && (
                      <span className="text-[11px] font-medium text-brand">
                        +{customCount} added question{customCount > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight size={16} className="text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};

export default PYQDashboard;
