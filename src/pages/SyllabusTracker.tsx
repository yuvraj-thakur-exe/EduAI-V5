import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Search,
  ListChecks,
  Target,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "../context/UserContext";
import { apiClient } from "../services/apiClient";
import { EXAM_DEFAULT_WEIGHTAGE, syllabusData } from "../data/syllabus";
import type { ExamType } from "../components/TestEngine/types";

type TopicStatus = "not_started" | "in_progress" | "completed";
type TopicPriority = "High" | "Medium" | "Low";

interface TopicProgress {
  topicKey: string;
  exam: string;
  subject: string;
  chapter: string;
  status: TopicStatus;
  priority: TopicPriority;
  confidence: number;
}

const SUPPORTED_EXAMS: ExamType[] = [
  "GATE CS",
  "GATE EC",
  "GATE EE",
  "GATE ME",
  "GATE DA",
  "JEE Main",
  "JEE Advanced",
  "NEET",
  "BITSAT",
];

function defaultTargetDate(): string {
  const d = new Date(Date.now() + 90 * 86400000);
  return d.toISOString().split("T")[0];
}

const SyllabusTracker: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const studentId = user?.uid || "guest-student";

  const [selectedExam, setSelectedExam] = useState<ExamType>("GATE CS");
  const [targetDate, setTargetDate] = useState<string>(defaultTargetDate());
  const [topicMap, setTopicMap] = useState<Record<string, TopicProgress>>({});
  const [subjectFilter, setSubjectFilter] = useState<string>("All");
  const [priorityFilter, setPriorityFilter] = useState<"All" | TopicPriority>("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"checklist" | "roadmap">("checklist");
  const [dailyHours, setDailyHours] = useState(5);
  const [planLoading, setPlanLoading] = useState(false);
  const [roadmap, setRoadmap] = useState<{
    daysRemaining: number;
    weeksRemaining: number;
    completedTopicsCount: number;
    dueMistakesCount: number;
    focusQueue: string[];
    weeklySchedule: Array<{ phase: string; dailySplit: string; goal: string }>;
    summary?: string;
  } | null>(null);

  const handleGenerateRoadmap = async () => {
    setPlanLoading(true);
    setActiveTab("roadmap");
    try {
      const weakSubs = Object.keys(examStructure).slice(0, 2);
      const res = await apiClient.generateStudyPlan({
        studentId,
        targetExam: selectedExam,
        targetDate,
        dailyHours,
        weakSubjects: weakSubs,
      });
      setRoadmap(res.plan);
    } catch {
      toast.error("Could not calculate study roadmap.");
    } finally {
      setPlanLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    apiClient
      .getSyllabus(studentId)
      .then((res) => {
        if (!mounted || !res?.syllabus) return;
        const s = res.syllabus;
        if (s.targetExam && SUPPORTED_EXAMS.includes(s.targetExam as ExamType)) {
          setSelectedExam(s.targetExam as ExamType);
        }
        if (s.targetDate) setTargetDate(s.targetDate.split("T")[0]);
        if (s.topics) setTopicMap(s.topics);
      })
      .catch(() => {
        toast.error("Failed to fetch syllabus progress.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [studentId]);

  const examStructure = useMemo(() => syllabusData[selectedExam] || {}, [selectedExam]);
  const subjects = useMemo(() => ["All", ...Object.keys(examStructure)], [examStructure]);

  useEffect(() => {
    setSubjectFilter("All");
  }, [selectedExam]);

  const allRows = useMemo(() => {
    const rows: Array<TopicProgress> = [];
    const weightMap = EXAM_DEFAULT_WEIGHTAGE[selectedExam] || {};

    Object.entries(examStructure).forEach(([subject, chapters]) => {
      const defaultPrio: TopicPriority = weightMap[subject] || "Medium";
      (chapters as string[]).forEach((chapter) => {
        const topicKey = `${selectedExam}::${subject}::${chapter}`;
        const saved = topicMap[topicKey];
        rows.push({
          topicKey,
          exam: selectedExam,
          subject,
          chapter,
          status: saved?.status || "not_started",
          priority: saved?.priority || defaultPrio,
          confidence: saved?.confidence ?? 3,
        });
      });
    });
    return rows;
  }, [examStructure, selectedExam, topicMap]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((row) => {
      if (subjectFilter !== "All" && row.subject !== subjectFilter) return false;
      if (priorityFilter !== "All" && row.priority !== priorityFilter) return false;
      if (q && !row.chapter.toLowerCase().includes(q) && !row.subject.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allRows, subjectFilter, priorityFilter, search]);

  const summary = useMemo(() => {
    const total = allRows.length;
    const completed = allRows.filter((r) => r.status === "completed").length;
    const inProgress = allRows.filter((r) => r.status === "in_progress").length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    const daysRemaining = Math.max(
      1,
      Math.ceil((new Date(targetDate).getTime() - Date.now()) / 86400000)
    );
    const weeksRemaining = Math.max(1, daysRemaining / 7);
    const remaining = Math.max(0, total - completed);
    const chaptersPerWeek = (remaining / weeksRemaining).toFixed(1);

    return { total, completed, inProgress, pct, daysRemaining, chaptersPerWeek };
  }, [allRows, targetDate]);

  const handleMetaSave = async (nextExam: ExamType, nextDate: string) => {
    setSelectedExam(nextExam);
    setTargetDate(nextDate);
    try {
      await apiClient.updateSyllabus(studentId, {
        targetExam: nextExam,
        targetDate: nextDate,
      });
    } catch {
      toast.error("Could not persist exam target.");
    }
  };

  const handleTopicChange = async (
    row: TopicProgress,
    patch: Partial<Pick<TopicProgress, "status" | "priority" | "confidence">>
  ) => {
    const updated: TopicProgress = {
      ...row,
      ...patch,
    };
    setTopicMap((prev) => ({ ...prev, [row.topicKey]: updated }));
    try {
      await apiClient.updateSyllabus(studentId, {
        targetExam: selectedExam,
        targetDate,
        topicUpdate: updated,
      });
    } catch {
      toast.error("Failed to sync topic status.");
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
                <Target size={20} className="text-primary" />
                Syllabus & Weightage Tracker
              </h1>
              <p className="text-xs text-muted-foreground">
                Track completion velocity, weightage priority, and launch chapter practice
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("checklist")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === "checklist"
                  ? "bg-primary text-primary-foreground"
                  : "border border-border hover:bg-muted"
              }`}
            >
              <ListChecks size={14} /> Checklist
            </button>
            <button
              onClick={handleGenerateRoadmap}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === "roadmap"
                  ? "bg-primary text-primary-foreground"
                  : "border border-border hover:bg-muted"
              }`}
            >
              <Calendar size={14} /> Study Roadmap
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* Target Controls & Summary Cards */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Target Exam & Date
            </div>
            <div className="space-y-2.5">
              <select
                value={selectedExam}
                onChange={(e) => handleMetaSave(e.target.value as ExamType, targetDate)}
                className="w-full px-3 py-2.5 rounded-xl bg-background border border-border text-sm font-bold"
              >
                {SUPPORTED_EXAMS.map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-muted-foreground shrink-0" />
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => handleMetaSave(selectedExam, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs font-semibold"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Coverage Progress
              </span>
              <TrendingUp size={16} className="text-emerald-500" />
            </div>
            <div className="mt-2">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-3xl font-extrabold text-primary">{summary.pct}%</span>
                <span className="text-xs text-muted-foreground font-semibold">
                  {summary.completed} / {summary.total} chapters done · {summary.inProgress} active
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${summary.pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Exam Countdown & Pace
              </span>
              <Clock size={16} className="text-amber-500" />
            </div>
            <div className="mt-2 flex items-end justify-between">
              <div>
                <div className="text-3xl font-extrabold text-amber-500">
                  {summary.daysRemaining}d
                </div>
                <div className="text-xs text-muted-foreground">Days remaining</div>
              </div>
              <div className="text-right">
                <div className="text-xl font-bold">{summary.chaptersPerWeek} / wk</div>
                <div className="text-xs text-muted-foreground">Required pace</div>
              </div>
            </div>
          </div>
        </section>

        {/* Filters */}
        <section className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chapter or subject..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-background border border-border text-xs font-medium"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-background border border-border text-xs font-semibold"
          >
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                Subject: {sub}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as "All" | TopicPriority)}
            className="px-3 py-2 rounded-xl bg-background border border-border text-xs font-semibold"
          >
            <option value="All">Weightage: All</option>
            <option value="High">High Weightage</option>
            <option value="Medium">Medium Weightage</option>
            <option value="Low">Low Weightage</option>
          </select>
        </section>

        {/* Chapter Table */}
        {activeTab === "roadmap" ? (
          <section className="rounded-2xl border border-border bg-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-extrabold">4-Week Exam Readiness Schedule</h2>
                <p className="text-xs text-muted-foreground">
                  Calculated from remaining syllabus weightage and Leitner mistake queue
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-xs font-bold text-muted-foreground">
                  Daily Hours: {dailyHours}h
                </label>
                <input
                  type="range"
                  min={2}
                  max={12}
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                />
                <button
                  onClick={handleGenerateRoadmap}
                  disabled={planLoading}
                  className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
                >
                  {planLoading ? "Calculating..." : "Recalculate"}
                </button>
              </div>
            </div>

            {roadmap ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {roadmap.focusQueue.map((item, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold"
                    >
                      {item}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {roadmap.weeklySchedule.map((w, idx) => (
                    <div key={idx} className="rounded-xl border border-border bg-background p-4 space-y-1">
                      <div className="text-sm font-bold text-primary">{w.phase}</div>
                      <div className="text-xs font-semibold">{w.dailySplit}</div>
                      <div className="text-xs text-muted-foreground">{w.goal}</div>
                    </div>
                  ))}
                </div>
                {roadmap.summary && (
                  <p className="text-xs sm:text-sm text-muted-foreground rounded-xl bg-muted/50 p-4">
                    {roadmap.summary}
                  </p>
                )}
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Calculating schedule...
              </div>
            )}
          </section>
        ) : loading ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            Loading syllabus roadmap...
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredRows.map((row) => (
              <div
                key={row.topicKey}
                className="rounded-2xl border border-border bg-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-primary/30 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-muted text-muted-foreground">
                      {row.subject}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                        row.priority === "High"
                          ? "bg-rose-500/10 text-rose-500"
                          : row.priority === "Medium"
                          ? "bg-amber-500/10 text-amber-500"
                          : "bg-slate-500/10 text-slate-500"
                      }`}
                    >
                      {row.priority} Weightage
                    </span>
                  </div>
                  <div className="font-bold text-sm truncate">{row.chapter}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex rounded-xl border border-border bg-background p-1 gap-1">
                    {(["not_started", "in_progress", "completed"] as TopicStatus[]).map((st) => {
                      const active = row.status === st;
                      const label =
                        st === "not_started"
                          ? "Todo"
                          : st === "in_progress"
                          ? "Studying"
                          : "Done";
                      return (
                        <button
                          key={st}
                          onClick={() => handleTopicChange(row, { status: st })}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                            active
                              ? st === "completed"
                                ? "bg-emerald-600 text-white"
                                : st === "in_progress"
                                ? "bg-amber-500 text-white"
                                : "bg-muted text-foreground"
                              : "text-muted-foreground hover:bg-muted/60"
                          }`}
                        >
                          {st === "completed" ? (
                            <CheckCircle2 size={12} />
                          ) : st === "in_progress" ? (
                            <Clock size={12} />
                          ) : (
                            <Circle size={12} />
                          )}
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <select
                    aria-label={`Confidence for ${row.chapter}`}
                    value={row.confidence}
                    onChange={(e) =>
                      handleTopicChange(row, { confidence: Number(e.target.value) })
                    }
                    className="px-2.5 py-1.5 rounded-xl border border-border bg-background text-xs font-semibold"
                  >
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Conf: {lvl}/5
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => navigate(`/app/exam/${encodeURIComponent(selectedExam)}`)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-primary/30 text-primary bg-primary/5 hover:bg-primary/10 text-xs font-bold transition-colors"
                  >
                    Practice <ExternalLink size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default SyllabusTracker;
