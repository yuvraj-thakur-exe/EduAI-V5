import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Clock,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  AlertCircle,
  Play,
  PenTool,
  Calculator,
  Check,
} from "lucide-react";
import { SubjectType, Question } from "./types";
import Scratchpad from "../Scratchpad";
import ScientificCalculator from "../ScientificCalculator";
import MathText from "../MathText";
import { syllabusData } from "../../data/syllabus";
import { getQuestionsForChapter } from "../../utils/questionBank";
import { isAnswerProvided } from "../../utils/scoring";

interface TestInterfaceProps {
  testData: any;
  onExit: () => void;
  onSubmit: (results: any) => void;
  isCountdownActive?: boolean;
}

const TestInterface: React.FC<TestInterfaceProps> = ({
  testData,
  onExit,
  onSubmit,
  isCountdownActive = false,
}) => {
  const defaultSubjects =
    testData.exam === "NEET"
      ? ["Physics", "Chemistry", "Biology"]
      : testData.exam === "GATE CS"
        ? ["Algorithms", "Operating Systems", "DBMS", "Computer Networks", "Engineering Mathematics", "General Aptitude"]
        : ["Physics", "Chemistry", "Mathematics"];

  const subjects: SubjectType[] =
    testData.subjects && testData.subjects.length > 0 ? testData.subjects : defaultSubjects;
  const duration = testData.duration || (testData.exam === "NEET" ? 200 : 180);
  const questionCount = testData.questionCount || (testData.exam === "NEET" ? 200 : 30);
  const storageKey = `active_test_${testData.id || testData.name || "session"}`;

  // Build questions list using real curated/backend questions (no fake numerical distortion)
  const questions: Question[] = React.useMemo(() => {
    if (testData.explicitQuestions && Array.isArray(testData.explicitQuestions) && testData.explicitQuestions.length > 0) {
      return testData.explicitQuestions as Question[];
    }

    const qCount = questionCount;
    const subCount = subjects.length;
    const qPerSub = Math.floor(qCount / subCount);
    const remainder = qCount % subCount;
    const seenIds = new Set<string>();

    return subjects.flatMap((sub: SubjectType, subIdx: number) => {
      const count = qPerSub + (subIdx < remainder ? 1 : 0);
      let subChapters = testData.chapters || [];
      if (subChapters.length === 0) {
        const exam = testData.exam || "JEE Main";
        const examData = (syllabusData as any)[exam] || (syllabusData as any)["JEE Main"];
        const syllabusChapters = examData?.[sub] || [];
        subChapters = syllabusChapters.slice(0, 4);
      }
      if (subChapters.length === 0) {
        subChapters = ["General"];
      }

      let realQs: any[] = [];
      subChapters.forEach((ch: string) => {
        let chName = ch;
        if (ch.includes("-")) {
          const exam = testData.exam || "JEE Main";
          const examData = (syllabusData as any)[exam] || (syllabusData as any)["JEE Main"];
          const chaptersList = examData?.[sub] || [];
          const parts = ch.split("-");
          const index = parseInt(parts[parts.length - 1], 10) - 1;
          if (index >= 0 && index < chaptersList.length) {
            chName = chaptersList[index];
          }
        }
        const qs = getQuestionsForChapter(sub, chName, testData.exam);
        realQs = [...realQs, ...qs];
      });

      // Deduplicate collected questions for this subject
      const deduped = realQs.filter((q) => {
        const key = String(q.id);
        if (seenIds.has(key)) return false;
        seenIds.add(key);
        return true;
      });
      const sourcePool = deduped.length > 0 ? deduped : realQs;
      const limit = Math.min(count, sourcePool.length || count);

      return Array.from({ length: limit }).map((_, i) => {
        const sourceQ = sourcePool[i % sourcePool.length];
        const qType: Question["type"] =
          sourceQ.type === "Numerical"
            ? "Numerical"
            : sourceQ.type === "Multiple Correct" || sourceQ.type === "MSQ"
              ? "MSQ"
              : "MCQ";

        const defaultMarks =
          sourceQ.marks ?? (testData._marksPerQ ?? (String(testData.exam || "").startsWith("GATE") ? 2 : 4));
        const defaultNeg =
          sourceQ.negativeMarks ??
          (qType === "Numerical" || qType === "MSQ"
            ? 0
            : testData._negativeMarks ?? (String(testData.exam || "").startsWith("GATE") ? 0.67 : 1));

        return {
          id: String(sourceQ.backendId || sourceQ.id || `${sub}-${i}`),
          type: qType,
          subject: sub,
          chapter: sourceQ.chapter || "General",
          topic: sourceQ.topic || sourceQ.chapter,
          text: sourceQ.text,
          options: qType === "Numerical" ? undefined : sourceQ.options,
          correctAnswer:
            qType === "Numerical"
              ? Number(sourceQ.correctAnswer)
              : sourceQ.options?.[sourceQ.correctAnswer] ?? sourceQ.correctAnswer ?? "",
          correctOptions: sourceQ.correctOptions,
          tolerance: sourceQ.tolerance ?? 0.01,
          explanation: sourceQ.solution || "Detailed solution will appear after submission.",
          hints: sourceQ.hints || [],
          points: defaultMarks,
          negativePoints: defaultNeg,
          imageUrl: sourceQ.imageUrl,
        };
      });
    });
  }, [testData, questionCount, subjects]);

  const savedDraft = React.useMemo(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [storageKey]);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(
    savedDraft?.currentQuestionIndex && savedDraft.currentQuestionIndex < questions.length
      ? savedDraft.currentQuestionIndex
      : 0
  );
  const [currentSubject, setCurrentSubject] = useState<SubjectType>(
    questions[savedDraft?.currentQuestionIndex || 0]?.subject || subjects[0]
  );
  const [timeLeft, setTimeLeft] = useState<number>(
    typeof savedDraft?.timeLeft === "number" && savedDraft.timeLeft > 0 ? savedDraft.timeLeft : duration * 60
  );
  const [answers, setAnswers] = useState<Record<string, string | number | number[]>>(
    savedDraft?.answers || {}
  );
  const [markedForReview, setMarkedForReview] = useState<string[]>(
    savedDraft?.markedForReview || []
  );
  const [visitedIds, setVisitedIds] = useState<string[]>(
    savedDraft?.visitedIds || (questions[0] ? [questions[0].id] : [])
  );
  const [questionTimes, setQuestionTimes] = useState<Record<string, number>>(
    savedDraft?.questionTimes || {}
  );
  const [confidenceMap, setConfidenceMap] = useState<Record<string, "sure" | "fifty_fifty" | "guess">>(
    savedDraft?.confidenceMap || {}
  );

  const [showNavModal, setShowNavModal] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const hasSubmittedRef = useRef(false);

  const currentQuestion = questions[currentQuestionIndex] || questions[0];

  // Mark current question visited
  useEffect(() => {
    if (currentQuestion && !visitedIds.includes(currentQuestion.id)) {
      setVisitedIds((prev) => [...prev, currentQuestion.id]);
    }
  }, [currentQuestion?.id]);

  // High-frequency auto-save for crash recovery
  useEffect(() => {
    if (hasSubmittedRef.current) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          answers,
          markedForReview,
          visitedIds,
          questionTimes,
          confidenceMap,
          timeLeft,
          currentQuestionIndex,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [answers, markedForReview, visitedIds, questionTimes, confidenceMap, timeLeft, currentQuestionIndex, storageKey]);

  // Countdown + per-question timer tick
  useEffect(() => {
    if (isPaused || isCountdownActive || showSubmitModal || showExitModal) return;

    const timer = setInterval(() => {
      if (currentQuestion) {
        setQuestionTimes((prev) => ({
          ...prev,
          [currentQuestion.id]: (prev[currentQuestion.id] || 0) + 1,
        }));
      }
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!hasSubmittedRef.current) {
            handleSubmit();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isPaused, isCountdownActive, showSubmitModal, showExitModal, currentQuestion?.id]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + ":" : ""}${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const handleAnswer = (answer: string | number) => {
    if (!currentQuestion) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: answer }));
  };

  const handleToggleMSQ = (optIndex: number) => {
    if (!currentQuestion) return;
    setAnswers((prev) => {
      const existing = Array.isArray(prev[currentQuestion.id])
        ? [...(prev[currentQuestion.id] as number[])]
        : [];
      const idx = existing.indexOf(optIndex);
      if (idx >= 0) existing.splice(idx, 1);
      else existing.push(optIndex);
      if (existing.length === 0) {
        const next = { ...prev };
        delete next[currentQuestion.id];
        return next;
      }
      return { ...prev, [currentQuestion.id]: existing.sort((a, b) => a - b) };
    });
  };

  const toggleMarkForReview = () => {
    if (!currentQuestion) return;
    setMarkedForReview((prev) =>
      prev.includes(currentQuestion.id)
        ? prev.filter((id) => id !== currentQuestion.id)
        : [...prev, currentQuestion.id]
    );
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      const nextIdx = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIdx);
      setCurrentSubject(questions[nextIdx].subject);
    } else {
      setShowSubmitModal(true);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      const prevIdx = currentQuestionIndex - 1;
      setCurrentQuestionIndex(prevIdx);
      setCurrentSubject(questions[prevIdx].subject);
    }
  };

  const handleSubmit = () => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    onSubmit({
      name: testData.name || "Mock Test",
      answers,
      markedForReview,
      questionTimes,
      confidenceMap,
      timeSpent: Math.max(1, duration * 60 - timeLeft),
      questions,
    });
  };

  // Official NTA / GATE 5-state palette
  const getQuestionStatus = (index: number) => {
    const qId = questions[index]?.id;
    if (!qId) return "not_visited";
    const hasAns = isAnswerProvided(answers[qId]);
    const isMarked = markedForReview.includes(qId);
    const isVisited = visitedIds.includes(qId);

    if (index === currentQuestionIndex) return "current";
    if (isMarked && hasAns) return "ans_marked_review";
    if (isMarked) return "marked_review";
    if (hasAns) return "answered";
    if (isVisited) return "not_answered";
    return "not_visited";
  };

  const availableSubjectsInTest = Array.from(new Set(questions.map((q) => q.subject))) as SubjectType[];

  if (!currentQuestion) {
    return (
      <div className="fixed inset-0 bg-white dark:bg-slate-900 flex flex-col items-center justify-center p-6 text-center z-50">
        <p className="text-lg font-bold text-slate-800 dark:text-white mb-2">No questions found for this test configuration.</p>
        <button onClick={onExit} className="px-5 py-2.5 rounded-xl bg-brand text-slate-900 font-bold">
          Back
        </button>
      </div>
    );
  }

  const isLowTime = timeLeft < 300;

  return (
    <div className="fixed inset-0 bg-white dark:bg-slate-900 text-slate-900 dark:text-white flex flex-col z-50 overflow-hidden">
      {/* Top Bar */}
      <header className="px-4 sm:px-6 py-3.5 flex items-center justify-between border-b border-slate-900/5 dark:border-white/5 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowExitModal(true)}
            className="p-2 -ml-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            title="Exit Test"
          >
            <X size={22} />
          </button>
          <div className="flex flex-col">
            <h2 className="text-sm font-bold truncate max-w-[140px] sm:max-w-[260px]">
              {testData.name || `${testData.exam || "Entrance Arena"} Test`}
            </h2>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                {testData.exam || "CBT Mode"} · {questions.length} Qs
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCalculator((c) => !c)}
            className={`p-2 rounded-xl border transition-colors ${showCalculator ? "bg-brand/20 border-brand/50 text-brand" : "bg-slate-50 dark:bg-slate-800 border-slate-900/5 dark:border-white/5 text-slate-500 dark:text-slate-400 hover:text-brand"}`}
            title="GATE Scientific Calculator"
          >
            <Calculator size={18} />
          </button>
          <button
            onClick={() => setShowScratchpad(!showScratchpad)}
            className={`p-2 rounded-xl border transition-colors ${showScratchpad ? "bg-brand/20 border-brand/50 text-brand" : "bg-slate-50 dark:bg-slate-800 border-slate-900/5 dark:border-white/5 text-slate-500 dark:text-slate-400 hover:text-brand"}`}
            title="Scratchpad"
          >
            <PenTool size={18} />
          </button>
          <button
            onClick={() => setIsPaused(true)}
            className="p-2 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-900/5 dark:border-white/5 text-slate-500 dark:text-slate-400 hover:text-brand transition-colors"
            title="Pause Test"
          >
            <Clock size={18} />
          </button>
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
              isLowTime
                ? "bg-rose-500/15 border-rose-500/40 text-rose-500 animate-pulse"
                : "bg-slate-50 dark:bg-slate-800 border-slate-900/5 dark:border-white/5 text-brand"
            }`}
          >
            <span className="font-mono font-bold text-base sm:text-lg tabular-nums">
              {formatTime(timeLeft)}
            </span>
          </div>
        </div>

        <button
          onClick={() => setShowSubmitModal(true)}
          className="px-4 sm:px-6 py-2 bg-brand text-slate-900 font-bold rounded-xl shadow-lg shadow-brand/20 hover:bg-brand/90 transition-colors text-sm"
        >
          Submit
        </button>
      </header>

      {/* Calculator & Scratchpad Overlays */}
      {showCalculator && (
        <ScientificCalculator
          onClose={() => setShowCalculator(false)}
          onInsertResult={
            currentQuestion.type === "Numerical" ? (val) => handleAnswer(val) : undefined
          }
        />
      )}
      <AnimatePresence>
        {showScratchpad && (
          <Scratchpad onClose={() => setShowScratchpad(false)} />
        )}
      </AnimatePresence>

      {/* Subject Tabs */}
      <div className="flex px-4 bg-slate-50/60 dark:bg-slate-900/40 border-b border-slate-900/5 dark:border-white/5 overflow-x-auto no-scrollbar">
        {availableSubjectsInTest.map((sub: SubjectType) => (
          <button
            key={sub}
            onClick={() => {
              const firstQIndex = questions.findIndex((q) => q.subject === sub);
              if (firstQIndex >= 0) {
                setCurrentQuestionIndex(firstQIndex);
                setCurrentSubject(sub);
              }
            }}
            className={`px-5 py-3.5 text-sm font-bold whitespace-nowrap transition-all relative ${
              currentSubject === sub ? "text-brand" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {sub}
            {currentSubject === sub && (
              <motion.div
                layoutId="activeTab"
                className="absolute bottom-0 left-0 right-0 h-1 bg-brand rounded-t-full"
              />
            )}
          </button>
        ))}
      </div>

      {/* NTA 5-State Question Palette Strip */}
      <div className="px-4 py-2.5 bg-slate-50/30 dark:bg-slate-900/20 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-900/5 dark:border-white/5">
        {questions.map((q, i) => {
          const status = getQuestionStatus(i);
          return (
            <button
              key={q.id}
              onClick={() => {
                setCurrentQuestionIndex(i);
                setCurrentSubject(q.subject);
              }}
              className={`relative min-w-[38px] h-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all border ${
                status === "current"
                  ? "bg-brand border-brand text-slate-900 scale-105 shadow-sm"
                  : status === "ans_marked_review"
                    ? "bg-violet-600 border-violet-500 text-white"
                    : status === "marked_review"
                      ? "bg-violet-500/20 border-violet-500 text-violet-400"
                      : status === "answered"
                        ? "bg-emerald-500 border-emerald-500 text-white"
                        : status === "not_answered"
                          ? "bg-rose-500/15 border-rose-500/40 text-rose-500"
                          : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400"
              }`}
            >
              {i + 1}
              {status === "ans_marked_review" && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-900" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Question Area */}
      <main className="flex-1 overflow-y-auto p-5 sm:p-8 max-w-4xl w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl font-black text-brand">Q{currentQuestionIndex + 1}</span>
            <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold rounded-lg uppercase tracking-wider">
              {currentQuestion.type}
            </span>
            {currentQuestion.chapter && (
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">
                · {currentQuestion.chapter}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-slate-500">
              {formatTime(questionTimes[currentQuestion.id] || 0)} on Q
            </span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500">
              +{currentQuestion.points} / -{currentQuestion.negativePoints ?? 0}
            </span>
          </div>
        </div>

        <div className="text-base sm:text-lg leading-relaxed text-slate-800 dark:text-slate-100">
          <MathText text={currentQuestion.text} />
        </div>

        {currentQuestion.imageUrl && (
          <div className="rounded-2xl overflow-hidden border border-slate-900/10 dark:border-white/10 p-2 max-h-[300px] flex items-center justify-center">
            <img
              src={currentQuestion.imageUrl}
              alt="Question Diagram"
              className="max-h-[280px] max-w-full object-contain rounded-xl"
            />
          </div>
        )}

        {/* Answer Input by Question Type */}
        <div className="space-y-3 pt-2">
          {currentQuestion.type === "MCQ" && (
            <div className="grid grid-cols-1 gap-3">
              {currentQuestion.options?.map((option, i) => {
                const isSelected = answers[currentQuestion.id] === option;
                return (
                  <button
                    key={i}
                    onClick={() => handleAnswer(option)}
                    className={`p-4 sm:p-5 rounded-2xl border-2 text-left transition-all flex items-center gap-4 ${
                      isSelected
                        ? "bg-brand/10 border-brand shadow-md shadow-brand/10"
                        : "bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-white/10 hover:border-brand/40"
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0 ${
                        isSelected
                          ? "bg-brand border-brand text-slate-900"
                          : "border-slate-400 dark:border-slate-600 text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {String.fromCharCode(65 + i)}
                    </div>
                    <span className={`text-sm sm:text-base ${isSelected ? "text-slate-900 dark:text-white font-semibold" : "text-slate-700 dark:text-slate-300"}`}>
                      <MathText text={option} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === "MSQ" && (
            <div className="grid grid-cols-1 gap-3">
              <p className="text-xs font-bold uppercase tracking-wider text-violet-500">
                Multiple Select Question (MSQ) — Select all correct options
              </p>
              {currentQuestion.options?.map((option, i) => {
                const selectedArr = Array.isArray(answers[currentQuestion.id])
                  ? (answers[currentQuestion.id] as number[])
                  : [];
                const isSelected = selectedArr.includes(i);
                return (
                  <button
                    key={i}
                    onClick={() => handleToggleMSQ(i)}
                    className={`p-4 sm:p-5 rounded-2xl border-2 text-left transition-all flex items-center gap-4 ${
                      isSelected
                        ? "bg-violet-500/10 border-violet-500 shadow-md shadow-violet-500/10"
                        : "bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-white/10 hover:border-violet-400/50"
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-violet-500 border-violet-500 text-white"
                          : "border-slate-400 dark:border-slate-600"
                      }`}
                    >
                      {isSelected && <Check size={14} />}
                    </div>
                    <span className="text-xs font-bold text-slate-500 w-5">{String.fromCharCode(65 + i)}.</span>
                    <span className={`text-sm sm:text-base ${isSelected ? "text-slate-900 dark:text-white font-semibold" : "text-slate-700 dark:text-slate-300"}`}>
                      <MathText text={option} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {currentQuestion.type === "Numerical" && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Numerical Answer Type (NAT) — Enter exact numerical value
              </p>
              <input
                type="number"
                step="any"
                placeholder="Enter numerical value (e.g., 120 or 3.14)"
                value={(answers[currentQuestion.id] as string | number) ?? ""}
                onChange={(e) => handleAnswer(e.target.value)}
                className="w-full p-5 bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-white/10 rounded-2xl text-2xl font-mono font-bold text-brand focus:border-brand outline-none transition-all"
              />
            </div>
          )}
        </div>

        {/* Confidence Tagging (GateAI style) */}
        <div className="pt-2 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Confidence:
          </span>
          {(
            [
              { id: "sure", label: "Sure", active: "bg-emerald-500/15 border-emerald-500 text-emerald-500" },
              { id: "fifty_fifty", label: "50-50", active: "bg-amber-500/15 border-amber-500 text-amber-500" },
              { id: "guess", label: "Guess", active: "bg-rose-500/15 border-rose-500 text-rose-500" },
            ] as const
          ).map((c) => {
            const isSel = confidenceMap[currentQuestion.id] === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setConfidenceMap((prev) => ({
                    ...prev,
                    [currentQuestion.id]: c.id,
                  }))
                }
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  isSel
                    ? c.active
                    : "border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:border-slate-400"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </main>

      {/* Footer Controls */}
      <footer className="p-4 sm:p-5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-lg border-t border-slate-900/5 dark:border-white/5">
        <div className="max-w-4xl mx-auto space-y-3">
          <div className="flex gap-3">
            <button
              onClick={() => {
                setAnswers((prev) => {
                  const next = { ...prev };
                  delete next[currentQuestion.id];
                  return next;
                });
              }}
              className="flex-1 py-2.5 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
            >
              Clear Response
            </button>
            <button
              onClick={toggleMarkForReview}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl border transition-all ${
                markedForReview.includes(currentQuestion.id)
                  ? "bg-violet-500/15 border-violet-500 text-violet-500"
                  : "text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {markedForReview.includes(currentQuestion.id) ? "Unmark Review" : "Mark for Review"}
            </button>
            <button
              onClick={() => setShowNavModal(true)}
              className="px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <LayoutGrid size={15} />
              <span className="hidden sm:inline">Palette</span>
            </button>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handlePrev}
              disabled={currentQuestionIndex === 0}
              className={`flex-1 py-3.5 rounded-2xl flex items-center justify-center gap-2 font-bold transition-all ${
                currentQuestionIndex === 0
                  ? "opacity-30 cursor-not-allowed bg-slate-100 dark:bg-slate-800"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              <ChevronLeft size={18} />
              Previous
            </button>
            <button
              onClick={handleNext}
              className="flex-[2] py-3.5 bg-brand text-slate-900 rounded-2xl flex items-center justify-center gap-2 font-bold shadow-lg shadow-brand/25 hover:bg-brand/90"
            >
              {currentQuestionIndex === questions.length - 1 ? "Review & Submit" : "Save & Next"}
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </footer>

      {/* Question Palette Modal */}
      <AnimatePresence>
        {showNavModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] p-4 sm:p-6 flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-6 max-h-[82vh] overflow-y-auto border border-slate-200 dark:border-white/10"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold">NTA / GATE Question Palette</h3>
                <button
                  onClick={() => setShowNavModal(false)}
                  className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-6">
                {availableSubjectsInTest.map((sub: SubjectType) => (
                  <div key={sub} className="space-y-3">
                    <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      {sub}
                    </h4>
                    <div className="grid grid-cols-6 sm:grid-cols-8 gap-2.5">
                      {questions
                        .map((q, idx) => ({ q, idx }))
                        .filter(({ q }) => q.subject === sub)
                        .map(({ q, idx }) => {
                          const status = getQuestionStatus(idx);
                          return (
                            <button
                              key={q.id}
                              onClick={() => {
                                setCurrentQuestionIndex(idx);
                                setCurrentSubject(sub);
                                setShowNavModal(false);
                              }}
                              className={`relative h-10 rounded-xl flex items-center justify-center text-xs font-bold border transition-all ${
                                status === "current"
                                  ? "bg-brand border-brand text-slate-900"
                                  : status === "ans_marked_review"
                                    ? "bg-violet-600 border-violet-500 text-white"
                                    : status === "marked_review"
                                      ? "bg-violet-500/20 border-violet-500 text-violet-400"
                                      : status === "answered"
                                        ? "bg-emerald-500 border-emerald-500 text-white"
                                        : status === "not_answered"
                                          ? "bg-rose-500/15 border-rose-500/40 text-rose-500"
                                          : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-white/10 text-slate-500"
                              }`}
                            >
                              {idx + 1}
                              {status === "ans_marked_review" && (
                                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-slate-900" />
                              )}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded bg-emerald-500 inline-block" /> Answered</div>
                <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded bg-rose-500/40 inline-block" /> Not Answered</div>
                <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded bg-violet-500/30 border border-violet-500 inline-block" /> Marked Review</div>
                <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded bg-violet-600 inline-block" /> Answered & Marked</div>
                <div className="flex items-center gap-2"><span className="w-3.5 h-3.5 rounded bg-slate-200 dark:bg-slate-700 inline-block" /> Not Visited</div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pause Modal */}
      <AnimatePresence>
        {isPaused && (
          <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[80] flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-8 text-center border border-white/10"
            >
              <div className="w-16 h-16 bg-brand/10 rounded-full flex items-center justify-center text-brand mx-auto mb-5">
                <Clock size={32} />
              </div>
              <h3 className="text-2xl font-bold mb-2">Test Paused</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                Your answers and per-question timing are auto-saved locally.
              </p>
              <button
                onClick={() => setIsPaused(false)}
                className="w-full py-3.5 bg-brand text-slate-900 font-bold rounded-2xl flex items-center justify-center gap-2"
              >
                <Play size={18} />
                Resume Test
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Exit Modal */}
      <AnimatePresence>
        {showExitModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[70] flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-8 text-center border border-white/10"
            >
              <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center text-amber-500 mx-auto mb-5">
                <AlertCircle size={32} />
              </div>
              <h3 className="text-xl font-bold mb-2">Pause & Exit?</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                Your session draft is auto-saved so you can resume without losing answers.
              </p>
              <div className="space-y-3">
                <button
                  onClick={onExit}
                  className="w-full py-3.5 bg-amber-500 text-white font-bold rounded-2xl"
                >
                  Confirm Exit
                </button>
                <button
                  onClick={() => setShowExitModal(false)}
                  className="w-full py-3.5 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold rounded-2xl"
                >
                  Continue Test
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* NTA Summary Submit Modal */}
      <AnimatePresence>
        {showSubmitModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[70] flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-white/10"
            >
              <h3 className="text-xl font-bold mb-4 text-center">Test Submission Summary</h3>
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden mb-5 text-xs">
                <table className="w-full">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500">
                    <tr>
                      <th className="p-2.5 text-left">Section</th>
                      <th className="p-2.5 text-center">Total</th>
                      <th className="p-2.5 text-center">Answered</th>
                      <th className="p-2.5 text-center">Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {availableSubjectsInTest.map((sub) => {
                      const subQs = questions.filter((q) => q.subject === sub);
                      const ansC = subQs.filter((q) => isAnswerProvided(answers[q.id])).length;
                      const revC = subQs.filter((q) => markedForReview.includes(q.id)).length;
                      return (
                        <tr key={sub} className="border-t border-slate-100 dark:border-white/5">
                          <td className="p-2.5 font-semibold">{sub}</td>
                          <td className="p-2.5 text-center">{subQs.length}</td>
                          <td className="p-2.5 text-center text-emerald-500 font-bold">{ansC}</td>
                          <td className="p-2.5 text-center text-violet-500 font-bold">{revC}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="space-y-3">
                <button
                  onClick={handleSubmit}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl shadow-lg"
                >
                  Confirm & Submit
                </button>
                <button
                  onClick={() => setShowSubmitModal(false)}
                  className="w-full py-3.5 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold rounded-2xl"
                >
                  Return to Test
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TestInterface;
