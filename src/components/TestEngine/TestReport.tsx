import React, { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ChevronRight,
  Target,
  Clock,
  Zap,
  BarChart3,
  PieChart,
  BookOpen,
  BookMarked,
  Award,
} from "lucide-react";
import { SubjectType } from "./types";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { useUser } from "../../context/UserContext";
import { getTestReports } from "../../utils/analysis";
import { evaluateTestResults, isAnswerProvided, isQuestionCorrect } from "../../utils/scoring";

interface TestReportProps {
  results: any;
  onBack: () => void;
  onViewSolutions: () => void;
  onViewAnalysis?: () => void;
  onViewMistakes?: () => void;
  onReattempt?: () => void;
}

const TestReport: React.FC<TestReportProps> = ({
  results,
  onBack,
  onViewSolutions,
  onViewAnalysis,
  onViewMistakes,
  onReattempt,
}) => {
  const [activeTab, setActiveTab] = useState<"Overall" | SubjectType>("Overall");
  const { theme } = useUser();

  const filteredQuestions =
    activeTab === "Overall"
      ? results.questions
      : results.questions.filter((q: any) => q.subject === activeTab);

  const stats = evaluateTestResults(
    filteredQuestions,
    results.answers || {},
    results.markedForReview || [],
    results.questionTimes || {}
  );

  const {
    totalQuestions,
    attempted,
    correct,
    incorrect,
    score,
    maxScore,
    accuracy,
    timeCorrectSec,
    timeIncorrectSec,
    timeUnattemptedSec,
  } = stats;

  const totalQTime = Math.max(1, timeCorrectSec + timeIncorrectSec + timeUnattemptedSec);
  const correctTimePct = Math.round((timeCorrectSec / totalQTime) * 100);
  const incorrectTimePct = Math.round((timeIncorrectSec / totalQTime) * 100);
  const unattemptedTimePct = Math.max(0, 100 - correctTimePct - incorrectTimePct);

  const subjects = Array.from(
    new Set(results.questions.map((q: any) => q.subject))
  ) as SubjectType[];

  const subjectBreakdownData = subjects.map((sub) => {
    const qs = results.questions.filter((q: any) => q.subject === sub);
    const attQ = qs.filter((q: any) => isAnswerProvided(results.answers?.[q.id])).length;
    const corQ = qs.filter((q: any) => isQuestionCorrect(q, results.answers?.[q.id])).length;
    const incQ = attQ - corQ;
    const unattQ = qs.length - attQ;
    return {
      name: sub,
      Correct: corQ,
      Incorrect: incQ,
      Unattempted: unattQ,
    };
  });

  const allReports = getTestReports();
  const sortedReports = [...allReports].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const now = Date.now();
  const isAlreadySaved = sortedReports.some(
    (r) => Math.abs(now - new Date(r.date).getTime()) < 15000 && r.score === score
  );

  const finalReports = [...sortedReports];
  if (!isAlreadySaved) {
    finalReports.push({
      id: "current",
      email: "",
      testId: "current",
      subject: activeTab,
      chapter: "",
      correct,
      wrong: incorrect,
      skipped: totalQuestions - attempted,
      total: totalQuestions,
      score,
      timeTaken: results.timeSpent,
      date: new Date().toISOString(),
    });
  }

  let trendData = finalReports.slice(-6).map((r, index) => ({
    name: `Test ${index + 1}`,
    accuracy: r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0,
  }));

  if (trendData.length === 1) {
    trendData = [
      { name: "Start", accuracy: 0 },
      { name: "Test 1", accuracy: trendData[0].accuracy },
    ];
  }

  const gridStroke = theme === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
  const labelColor = theme === "dark" ? "#94a3b8" : "#475569";

  const MetricTile = ({ icon: Icon, label, value, color }: any) => (
    <div className="bg-slate-50/40 dark:bg-slate-800/40 p-5 rounded-3xl border border-slate-900/5 dark:border-white/5 flex flex-col items-center text-center">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${color}`}>
        <Icon size={20} />
      </div>
      <div className="text-lg font-black">{value}</div>
      <div className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
        {label}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-white pb-24">
      <header className="px-6 pt-8 pb-4 sticky top-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg z-40">
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={onBack}
            className="p-2 -ml-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
          >
            <ArrowLeft size={24} />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold truncate">{results.name || "Report Card"}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Test Performance Analysis
            </p>
          </div>
          {results.percentile !== undefined && (
            <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 text-xs font-bold flex items-center gap-1.5">
              <Award size={14} />
              <span>{results.percentile}%ile · #{results.rank}</span>
            </div>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
          {["Overall", ...subjects].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-6 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-all border ${
                activeTab === tab
                  ? "bg-brand border-brand text-slate-900 shadow-lg shadow-brand/20"
                  : "bg-slate-50 dark:bg-slate-800 border-slate-900/5 dark:border-white/5 text-slate-500 dark:text-slate-400"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </header>

      <main className="px-6 mt-6 space-y-6 max-w-4xl mx-auto">
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-gradient-to-br from-brand to-indigo-600 p-8 rounded-[2.5rem] text-center relative overflow-hidden shadow-2xl shadow-brand/20"
        >
          <div className="relative z-10">
            <div className="text-sm font-bold text-white/80 uppercase tracking-widest mb-2">
              Marks Obtained
            </div>
            <div className="text-6xl font-black mb-2 text-white">{score}</div>
            <div className="text-sm font-bold text-white/90">Out of {maxScore}</div>
          </div>
        </motion.div>

        <div className="grid grid-cols-3 gap-3">
          <MetricTile
            icon={Target}
            label="Attempted"
            value={`${attempted}/${totalQuestions}`}
            color="bg-blue-500/10 text-blue-500"
          />
          <MetricTile
            icon={Zap}
            label="Accuracy"
            value={`${accuracy}%`}
            color="bg-orange-500/10 text-orange-500"
          />
          <MetricTile
            icon={Clock}
            label="Time Taken"
            value={`${Math.floor((results.timeSpent || 0) / 60)}m ${(results.timeSpent || 0) % 60}s`}
            color="bg-emerald-500/10 text-emerald-500"
          />
        </div>

        {activeTab === "Overall" && (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-white/10 shadow-sm">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-6">
              <BarChart3 size={18} className="text-brand" />
              Accuracy Trend
            </h3>
            <div className="h-56 w-full min-w-0 -ml-4">
              <ResponsiveContainer width="99%" height={224} minWidth={1} minHeight={200}>
                <LineChart data={trendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: labelColor, fontSize: 12 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{ fill: labelColor, fontSize: 12 }} domain={[0, 100]} axisLine={false} tickLine={false} dx={-10} tickFormatter={(val) => `${val}%`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "var(--card)", borderColor: "var(--border)", borderRadius: "12px", color: "var(--card-foreground)" }}
                    itemStyle={{ color: "var(--card-foreground)" }}
                    labelStyle={{ color: "var(--muted-foreground)" }}
                    formatter={(value: any) => [`${Math.round(Number(value))}%`, "Accuracy"]}
                  />
                  <Line type="monotone" dataKey="accuracy" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab === "Overall" && subjects.length > 1 && (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-white/10 shadow-sm">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-6">
              <PieChart size={18} className="text-brand" />
              Subject Breakdown
            </h3>
            <div className="h-64 w-full min-w-0 -ml-4">
              <ResponsiveContainer width="99%" height={256} minWidth={1} minHeight={220}>
                <BarChart data={subjectBreakdownData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: labelColor, fontSize: 12 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis tick={{ fill: labelColor, fontSize: 12 }} axisLine={false} tickLine={false} dx={-10} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "var(--card)", borderColor: "var(--border)", borderRadius: "12px", color: "var(--card-foreground)" }}
                    itemStyle={{ color: "var(--card-foreground)" }}
                    labelStyle={{ color: "var(--muted-foreground)" }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: "12px", paddingTop: "20px" }} />
                  <Bar dataKey="Correct" stackId="a" fill="#10b981" barSize={32} />
                  <Bar dataKey="Incorrect" stackId="a" fill="#ef4444" />
                  <Bar dataKey="Unattempted" stackId="a" fill="#64748b" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Attempt Details */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-200 dark:border-white/10 shadow-sm">
          <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-6">
            <Target size={18} className="text-brand" />
            Attempt Details
          </h3>
          <div className="flex items-center justify-around py-4">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full border-4 border-emerald-500 flex items-center justify-center mb-2 mx-auto">
                <span className="text-lg font-bold">{correct}</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase">Correct</div>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 rounded-full border-4 border-red-500 flex items-center justify-center mb-2 mx-auto">
                <span className="text-lg font-bold">{incorrect}</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase">Incorrect</div>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 rounded-full border-4 border-slate-300 dark:border-slate-700 flex items-center justify-center mb-2 mx-auto">
                <span className="text-lg font-bold">{totalQuestions - attempted}</span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase">Unattempted</div>
            </div>
          </div>
        </div>

        {/* Real Measured Time Allocation */}
        <div className="bg-slate-50/40 dark:bg-slate-800/40 p-6 rounded-[2rem] border border-slate-900/5 dark:border-white/5">
          <h3 className="font-bold flex items-center gap-2 mb-6">
            <Clock size={18} className="text-brand" />
            Measured Time Allocation
          </h3>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm font-bold">
                <span className="text-emerald-500">Correct Questions</span>
                <span>{Math.floor(timeCorrectSec / 60)}m {timeCorrectSec % 60}s ({correctTimePct}%)</span>
              </div>
              <div className="h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${correctTimePct}%` }} />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm font-bold">
                <span className="text-red-500">Incorrect Questions</span>
                <span>{Math.floor(timeIncorrectSec / 60)}m {timeIncorrectSec % 60}s ({incorrectTimePct}%)</span>
              </div>
              <div className="h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full bg-red-500 rounded-full" style={{ width: `${incorrectTimePct}%` }} />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm font-bold">
                <span className="text-slate-500 dark:text-slate-400">Skipped / Unattempted</span>
                <span>{Math.floor(timeUnattemptedSec / 60)}m {timeUnattemptedSec % 60}s ({unattemptedTimePct}%)</span>
              </div>
              <div className="h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-slate-400 dark:bg-slate-500 rounded-full" style={{ width: `${unattemptedTimePct}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3 pb-6">
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={onViewSolutions}
            className="w-full py-4 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold rounded-2xl flex items-center justify-center gap-3 border border-slate-200 dark:border-white/10 shadow-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            <BookOpen size={20} />
            View Step-by-Step Solutions
            <ChevronRight size={20} />
          </motion.button>

          {onViewMistakes && incorrect > 0 && (
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={onViewMistakes}
              className="w-full py-4 bg-rose-500/15 text-rose-500 border border-rose-500/30 font-bold rounded-2xl flex items-center justify-center gap-3 hover:bg-rose-500/20 transition"
            >
              <BookMarked size={20} />
              Review {incorrect} Mistake(s) in Mistake Notebook
              <ChevronRight size={20} />
            </motion.button>
          )}

          {onReattempt && (
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={onReattempt}
              className="w-full py-4 bg-emerald-600 text-white font-bold rounded-2xl flex items-center justify-center gap-3 shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 transition"
            >
              <Zap size={20} />
              Reattempt Test
              <ChevronRight size={20} />
            </motion.button>
          )}

          {onViewAnalysis && (
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={onViewAnalysis}
              className="w-full py-4 bg-brand text-slate-900 font-bold rounded-2xl flex items-center justify-center gap-3 shadow-lg shadow-brand/20 hover:bg-brand/90 transition"
            >
              <BarChart3 size={20} />
              Full Deep Analysis
              <ChevronRight size={20} />
            </motion.button>
          )}
        </div>
      </main>
    </div>
  );
};

export default TestReport;
