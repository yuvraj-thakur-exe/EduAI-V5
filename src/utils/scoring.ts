import type { Question } from "../components/TestEngine/types";

export function isAnswerProvided(answer: unknown): boolean {
  if (answer === undefined || answer === null || answer === "") return false;
  if (Array.isArray(answer)) return answer.length > 0;
  return true;
}

export function isQuestionCorrect(
  q: Question,
  userAnswer: string | number | number[] | undefined
): boolean {
  if (!isAnswerProvided(userAnswer)) return false;

  if (q.type === "Numerical") {
    const userNum = Number(userAnswer);
    const expectedNum = Number(q.correctAnswer);
    if (Number.isNaN(userNum) || Number.isNaN(expectedNum)) return false;
    const tol = q.tolerance ?? 0.01;
    return Math.abs(userNum - expectedNum) <= tol;
  }

  if (q.type === "MSQ") {
    const chosen = Array.isArray(userAnswer) ? userAnswer.map(Number) : [];
    const expected = Array.isArray(q.correctOptions)
      ? q.correctOptions.map(Number)
      : [Number(q.correctAnswer)];
    if (chosen.length === 0 || chosen.length !== expected.length) return false;
    const sa = [...chosen].sort((a, b) => a - b);
    const sb = [...expected].sort((a, b) => a - b);
    return sa.every((v, idx) => v === sb[idx]);
  }

  // MCQ: supports matching either option string or numeric option index
  if (typeof userAnswer === "number" && q.options) {
    return q.options[userAnswer] === String(q.correctAnswer) || String(userAnswer) === String(q.correctAnswer);
  }
  return String(userAnswer) === String(q.correctAnswer);
}

export interface EvaluatedTestStats {
  totalQuestions: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  score: number;
  maxScore: number;
  accuracy: number;
  timeCorrectSec: number;
  timeIncorrectSec: number;
  timeUnattemptedSec: number;
}

export function evaluateTestResults(
  questions: Question[],
  answers: Record<string, string | number | number[]>,
  markedForReview: string[] = [],
  questionTimes: Record<string, number> = {},
  defaultMarksPerQ = 4,
  defaultNegMarks = 1
): EvaluatedTestStats {
  let attempted = 0;
  let correct = 0;
  let incorrect = 0;
  let score = 0;
  let maxScore = 0;
  let timeCorrectSec = 0;
  let timeIncorrectSec = 0;
  let timeUnattemptedSec = 0;

  for (const q of questions) {
    const qMarks = q.points ?? defaultMarksPerQ;
    const qNeg =
      q.negativePoints !== undefined
        ? q.negativePoints
        : q.type === "Numerical" || q.type === "MSQ"
          ? 0
          : defaultNegMarks;

    maxScore += qMarks;

    const ans = answers[q.id];
    const hasAnswer = isAnswerProvided(ans);
    const isMarkedOnly = markedForReview.includes(q.id) && !hasAnswer;
    const qSec = questionTimes[q.id] || 0;

    if (!hasAnswer || isMarkedOnly) {
      timeUnattemptedSec += qSec;
      continue;
    }

    attempted += 1;
    if (isQuestionCorrect(q, ans)) {
      correct += 1;
      score += qMarks;
      timeCorrectSec += qSec;
    } else {
      incorrect += 1;
      score -= qNeg;
      timeIncorrectSec += qSec;
    }
  }

  score = Math.round(score * 100) / 100;
  maxScore = Math.round(maxScore * 100) / 100;

  return {
    totalQuestions: questions.length,
    attempted,
    correct,
    incorrect,
    unattempted: questions.length - attempted,
    score,
    maxScore,
    accuracy: attempted > 0 ? Math.round((correct / attempted) * 100) : 0,
    timeCorrectSec,
    timeIncorrectSec,
    timeUnattemptedSec,
  };
}
