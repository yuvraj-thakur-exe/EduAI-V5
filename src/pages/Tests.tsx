import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import TestsHome from "../components/TestEngine/TestsHome";
import CreateTestList from "../components/TestEngine/CreateTestList";
import CreateTestFlow from "../components/TestEngine/CreateTestFlow";
import TestInterface from "../components/TestEngine/TestInterface";
import TestReport from "../components/TestEngine/TestReport";
import GroupTestRankBanner from "../components/TestEngine/GroupTestRankBanner";
import SolutionViewer from "../components/TestEngine/SolutionViewer";
import PYQHome from "../components/TestEngine/PYQ/PYQHome";
import PYQDashboard from "../components/TestEngine/PYQ/PYQDashboard";
import PYQChapterView from "../components/TestEngine/PYQ/PYQChapterView";
import PYQQuestionViewer from "../components/TestEngine/PYQ/PYQQuestionViewer";
import PYQExamList from "../components/TestEngine/PYQ/PYQExamList";
import ClassTestList from "../components/TestEngine/ClassTestList";
import { CustomTest, PYQPaper } from "../components/TestEngine/types";
import TestCountdown from "../components/TestEngine/TestCountdown";
import ErrorBoundary from "../components/ErrorBoundary";
import TestSeriesView from "../components/TestEngine/TestSeriesView";
import { useUser } from "../context/UserContext";
import { evaluateTestResults, isAnswerProvided } from "../utils/scoring";
import { apiClient } from "../services/apiClient";
import { toast } from "sonner";

type ViewState =
  | "home"
  | "create-list"
  | "create-flow"
  | "test-interface"
  | "test-report"
  | "solution-viewer"
  | "pyq-home"
  | "pyq-dashboard"
  | "pyq-chapter-view"
  | "pyq-question-viewer"
  | "pyq-exam-list"
  | "class-test-list"
  | "test-series-view";

const CUSTOM_TESTS_STORAGE_KEY = "entrancearena_custom_tests";

export default function Tests() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, saveActivity } = useUser();

  const queryParams = new URLSearchParams(location.search);
  const viewParam = queryParams.get("view") as ViewState | null;

  const [view, setView] = useState<ViewState>(
    viewParam || location.state?.initialView || "home"
  );
  const [tests, setTests] = useState<CustomTest[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_TESTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activeTestData, setActiveTestData] = useState<any>(
    location.state?.explicitTest || null
  );
  const [testResults, setTestResults] = useState<any>(null);
  const [selectedExam, setSelectedExam] = useState<any>(
    location.state?.selectedExam || null
  );
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<string | null>(null);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [pyqPapers, setPyqPapers] = useState<PYQPaper[]>([]);
  const [showCountdown, setShowCountdown] = useState(
    Boolean(location.state?.explicitTest && location.state?.initialView === "test-interface")
  );
  const [pyqQuestions, setPyqQuestions] = useState<any[]>([]);
  const [pyqActiveIndex, setPyqActiveIndex] = useState<number>(0);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TESTS_STORAGE_KEY, JSON.stringify(tests));
    } catch {
      // Ignore quota
    }
  }, [tests]);

  useEffect(() => {
    if (location.state?.initialView) {
      setView(location.state.initialView);
      if (location.state.selectedExam) {
        setSelectedExam(location.state.selectedExam);
      }
      if (location.state.explicitTest) {
        setActiveTestData(location.state.explicitTest);
        if (location.state.initialView === "test-interface") {
          setShowCountdown(true);
        }
      }
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    const currentParams = new URLSearchParams(window.location.search);
    if (view === "home") {
      currentParams.delete("view");
    } else {
      currentParams.set("view", view);
    }
    const newSearch = currentParams.toString();
    navigate(
      {
        pathname: window.location.pathname,
        search: newSearch ? `?${newSearch}` : "",
      },
      { replace: true }
    );
  }, [view, navigate]);

  useEffect(() => {
    const bottomNav = document.getElementById("bottom-nav");
    if (bottomNav) {
      bottomNav.style.display = view === "home" ? "block" : "none";
    }
    return () => {
      if (bottomNav) bottomNav.style.display = "block";
    };
  }, [view]);

  const handleBack = () => {
    setView("home");
  };

  const handleFinishTest = async (results: any) => {
    const marksPerQ = activeTestData?._marksPerQ ?? 4;
    const negMarks = activeTestData?._negativeMarks ?? 1;
    const evaluated = evaluateTestResults(
      results.questions,
      results.answers,
      results.markedForReview || [],
      results.questionTimes || {},
      marksPerQ,
      negMarks
    );

    const enrichedResults = {
      ...results,
      evaluated,
    };
    setTestResults(enrichedResults);

    // Update saved custom test record
    if (activeTestData?.id) {
      setTests((prev) =>
        prev.map((t) =>
          t.id === activeTestData.id
            ? {
                ...t,
                status: "Attempted",
                score: evaluated.score,
                totalMarks: evaluated.maxScore,
              }
            : t
        )
      );
    }

    // Save local + Firestore report
    import("../utils/analysis").then(({ saveTestReport }) => {
      saveTestReport(
        {
          email: user?.email || "student@entrancearena.app",
          testId: activeTestData?.id || "custom",
          subject: activeTestData?.subjects?.[0] || "Mixed",
          chapter: activeTestData?.chapters?.[0] || activeTestData?.name || "Mixed",
          correct: evaluated.correct,
          wrong: evaluated.incorrect,
          skipped: evaluated.unattempted,
          total: evaluated.totalQuestions,
          score: evaluated.score,
          timeTaken: results.timeSpent,
          date: new Date().toISOString(),
        },
        user?.uid
      );
    });

    // Update user streak/points activity
    if (user) {
      saveActivity(
        evaluated.attempted,
        evaluated.accuracy,
        Math.max(1, Math.round((results.timeSpent || 60) / 60)),
        Math.max(0, evaluated.correct * 10),
        activeTestData?.chapters?.[0]
      ).catch(() => {});
    }

    // Submit to Entrance Arena Express backend (persists attempt, rank/percentile & Mistake Notebook)
    try {
      const apiRes = await apiClient.submitAttempt({
        studentId: user?.uid || "guest",
        studentName: user?.name || "Student",
        studentEmail: user?.email,
        examId: activeTestData?.id || "custom-test",
        examTitle: activeTestData?.name || "Custom Practice Test",
        examType: activeTestData?.exam || "JEE_MAIN",
        totalTimeSpentSeconds: results.timeSpent || 0,
        responses: results.questions.map((q: any) => {
          const rawAns = results.answers[q.id];
          const isMarked = (results.markedForReview || []).includes(q.id);
          const hasAns = isAnswerProvided(rawAns);
          const optIdx =
            q.type === "MCQ" && q.options
              ? q.options.indexOf(String(rawAns))
              : undefined;

          return {
            questionId: String(q.id),
            questionText: q.text,
            options: q.options || [],
            correctAnswer:
              q.type === "Numerical"
                ? Number(q.correctAnswer)
                : q.options
                  ? Math.max(0, q.options.indexOf(String(q.correctAnswer)))
                  : q.correctAnswer,
            correctOptions: q.correctOptions,
            type: q.type,
            subject: q.subject,
            chapter: q.chapter,
            topic: q.topic,
            marks: q.points ?? marksPerQ,
            negativeMarks: q.negativePoints ?? (q.type === "Numerical" || q.type === "MSQ" ? 0 : negMarks),
            solution: q.explanation,
            selectedOption: optIdx !== undefined && optIdx >= 0 ? optIdx : undefined,
            selectedOptions: Array.isArray(rawAns) ? rawAns : undefined,
            numericalAnswer: q.type === "Numerical" && hasAns ? Number(rawAns) : undefined,
            confidence: results.confidenceMap?.[q.id],
            timeSpentSeconds: results.questionTimes?.[q.id] || 0,
            status:
              isMarked && hasAns
                ? "marked_and_answered"
                : isMarked
                  ? "marked_review"
                  : hasAns
                    ? "answered"
                    : "unanswered",
          };
        }),
      });

      if (apiRes?.success) {
        setTestResults((prev: any) => ({
          ...prev,
          rank: apiRes.rank,
          percentile: apiRes.percentile,
          mistakesLogged: apiRes.mistakesLogged,
        }));
        if (apiRes.mistakesLogged > 0) {
          toast.info(`${apiRes.mistakesLogged} wrong answer(s) auto-logged to your Mistake Notebook.`);
        }
      }
    } catch (err) {
      console.warn("[Tests] Backend attempt submit skipped:", err);
    }

    if (activeTestData?._isGroupTest && user) {
      import("../services/groupTestsDB").then(({ submitAttempt }) => {
        submitAttempt({
          testId: activeTestData._groupTestId,
          studentId: user.uid,
          studentName: user.name,
          instituteId: user.instituteId || "default",
          examGroupId: activeTestData._examGroupId || user.examGroupId || "",
          answers: results.answers || {},
          markedForReview: results.markedForReview || [],
          score: evaluated.score,
          totalMarks: activeTestData.totalMarks || evaluated.maxScore,
          timeTakenSec: results.timeSpent || 0,
        }).catch((e) => console.warn("Failed to record group-test attempt:", e));
      });
    }

    setView("test-report");
  };

  const handleCreateTestFinish = (testData: any) => {
    const newTest: CustomTest = {
      id: Math.random().toString(36).slice(2, 11),
      name: testData.name,
      exam: testData.exam,
      subjects: testData.subjects,
      chapters: testData.chapters,
      questionCount: testData.questionCount,
      duration: testData.duration,
      createdAt: new Date().toISOString(),
      status: "Not Attempted",
      yearFilter: testData.yearFilter,
      specificYears: testData.specificYears,
    };
    setTests([newTest, ...tests]);
    if (testData.startNow) {
      setActiveTestData(newTest);
      setShowCountdown(true);
      setView("test-interface");
    } else {
      setView("create-list");
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900">
      {view === "home" && (
        <TestsHome
          onBack={() => navigate("/app")}
          onCreateTest={() => setView("create-list")}
          onViewPYQs={() => setView("pyq-home")}
          onSolveDPPs={() => navigate("/app/dpp")}
          onViewTestSeries={(id) => {
            setSelectedSeriesId(id);
            setView("test-series-view");
          }}
          onViewClassTests={() => setView("class-test-list")}
          onStartOfficialMock={(examData) => {
            setActiveTestData(examData);
            setShowCountdown(true);
            setView("test-interface");
          }}
        />
      )}

      {view === "class-test-list" && (
        <ErrorBoundary>
          <ClassTestList
            onBack={handleBack}
            onAttemptTest={(test) => {
              setActiveTestData(test);
              setShowCountdown(true);
              setView("test-interface");
            }}
            onViewAnalysis={(test) => {
              if (test.status !== "Attempted") {
                toast.info("Complete this test first to view analysis.");
                return;
              }
              const storedResults = (test as any)._storedResults;
              if (storedResults) {
                setTestResults(storedResults);
                setActiveTestData(test);
                setView("test-report");
              } else {
                toast.error("Test results not found. Please retake the test.");
              }
            }}
          />
        </ErrorBoundary>
      )}

      {view === "create-list" && (
        <CreateTestList
          tests={tests}
          onBack={handleBack}
          onCreateNew={() => setView("create-flow")}
          onAttemptTest={(test) => {
            setActiveTestData(test);
            setShowCountdown(true);
            setView("test-interface");
          }}
          onViewAnalysis={(test) => {
            if (test.status !== "Attempted") {
              toast.info("Complete this test first to view analysis.");
              return;
            }
            const storedResults = (test as any)._storedResults;
            if (storedResults) {
              setTestResults(storedResults);
              setActiveTestData(test);
              setView("test-report");
            } else {
              navigate("/app/analysis");
            }
          }}
        />
      )}

      {view === "create-flow" && (
        <CreateTestFlow
          onBack={() => setView("create-list")}
          onFinish={handleCreateTestFinish}
        />
      )}

      {view === "test-interface" && activeTestData && (
        <TestInterface
          testData={activeTestData}
          onSubmit={handleFinishTest}
          onExit={() => setView(activeTestData?.id?.startsWith("exam-") ? "home" : "create-list")}
          isCountdownActive={showCountdown}
        />
      )}

      {view === "test-report" && testResults && (
        <>
          {activeTestData?._isGroupTest && (
            <GroupTestRankBanner testId={activeTestData._groupTestId} studentId={user?.uid} />
          )}
          <TestReport
            results={testResults}
            onBack={() => {
              if (activeTestData?._isGroupTest || activeTestData?.id?.startsWith("ct-")) {
                setView("class-test-list");
              } else if (activeTestData?.id?.startsWith("ts-")) {
                setView("test-series-view");
              } else {
                setView("home");
              }
            }}
            onViewSolutions={() => setView("solution-viewer")}
            onViewAnalysis={() => navigate("/app/analysis")}
            onViewMistakes={() => navigate("/app/mistakes")}
            onReattempt={() => {
              setShowCountdown(true);
              setView("test-interface");
            }}
          />
        </>
      )}

      {view === "test-series-view" && selectedSeriesId && (
        <TestSeriesView
          seriesId={selectedSeriesId}
          onBack={handleBack}
          onAttemptTest={(test) => {
            setActiveTestData(test);
            setShowCountdown(true);
            setView("test-interface");
          }}
          onViewAnalysis={(test) => {
            if (test.status !== "Attempted") {
              toast.info("Complete this test first to view analysis.");
              return;
            }
            const storedResults = (test as any)._storedResults;
            if (storedResults) {
              setTestResults(storedResults);
              setActiveTestData(test);
              setView("test-report");
            } else {
              navigate("/app/analysis");
            }
          }}
        />
      )}

      {view === "solution-viewer" && testResults && (
        <SolutionViewer results={testResults} onBack={() => setView("test-report")} />
      )}

      {view === "pyq-home" && (
        <PYQHome
          onBack={handleBack}
          onSelectExam={(exam) => {
            setSelectedExam(exam);
            setView("pyq-dashboard");
          }}
        />
      )}

      {view === "pyq-dashboard" && selectedExam && (
        <PYQDashboard
          exam={selectedExam}
          onBack={() => setView("pyq-home")}
          onSelectChapter={(subject, chapter) => {
            setSelectedSubject(subject);
            setSelectedChapter(chapter);
            setView("pyq-chapter-view");
          }}
          onOpenFullPapers={() => setView("pyq-exam-list")}
        />
      )}

      {view === "pyq-chapter-view" && selectedExam && selectedSubject && selectedChapter && (
        <PYQChapterView
          exam={selectedExam}
          subject={selectedSubject}
          chapter={selectedChapter}
          onBack={() => setView("pyq-dashboard")}
          onSelectQuestion={(questionId) => {
            import("../utils/questionBank").then(({ getQuestionsForChapter }) => {
              const list = getQuestionsForChapter(selectedSubject, selectedChapter, selectedExam);
              setPyqQuestions(list);
              const idx = list.findIndex((q) => q.id.toString() === questionId);
              setPyqActiveIndex(idx >= 0 ? idx : 0);
              setSelectedQuestionId(questionId);
              setView("pyq-question-viewer");
            });
          }}
        />
      )}

      {view === "pyq-question-viewer" && selectedQuestionId && pyqQuestions.length > 0 && (
        <PYQQuestionViewer
          questionId={selectedQuestionId}
          exam={selectedExam || "JEE Main"}
          subject={selectedSubject || "Physics"}
          chapter={selectedChapter || "General"}
          onBack={() => setView("pyq-chapter-view")}
          onNext={() => {
            if (pyqActiveIndex < pyqQuestions.length - 1) {
              const nextIdx = pyqActiveIndex + 1;
              setPyqActiveIndex(nextIdx);
              setSelectedQuestionId(pyqQuestions[nextIdx].id.toString());
            }
          }}
          onPrev={() => {
            if (pyqActiveIndex > 0) {
              const prevIdx = pyqActiveIndex - 1;
              setPyqActiveIndex(prevIdx);
              setSelectedQuestionId(pyqQuestions[prevIdx].id.toString());
            }
          }}
          hasNext={pyqActiveIndex < pyqQuestions.length - 1}
          hasPrev={pyqActiveIndex > 0}
        />
      )}

      {view === "pyq-exam-list" && selectedExam && (
        <PYQExamList
          exam={selectedExam}
          papers={pyqPapers}
          setPapers={setPyqPapers}
          onBack={() => setView("pyq-dashboard")}
          onSelectPaper={(paper) => {
            setActiveTestData(paper);
            setShowCountdown(true);
            setView("test-interface");
          }}
          onViewAnalysis={(paper) => {
            if ((paper as any).status !== "Attempted") {
              toast.info("Complete this paper first to view analysis.");
              return;
            }
            const storedResults = (paper as any)._storedResults;
            if (storedResults) {
              setTestResults(storedResults);
              setActiveTestData(paper);
              setView("test-report");
            } else {
              navigate("/app/analysis");
            }
          }}
        />
      )}

      {showCountdown && <TestCountdown onComplete={() => setShowCountdown(false)} />}
    </div>
  );
}
