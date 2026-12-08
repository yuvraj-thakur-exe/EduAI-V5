import mongoose, { Schema, Document } from "mongoose";

export interface IMistakeNotebook extends Document {
  studentId: string;
  questionId: string;
  attemptId?: string;
  examTitle?: string;
  questionText?: string;
  options?: string[];
  solution?: string;
  subject: string;
  chapter: string;
  topic: string;
  errorCategory:
    | "Conceptual Gap"
    | "Calculation Error"
    | "Silly Mistake"
    | "Time Pressure"
    | "Formula Forgotten"
    | "Guessed Wrong";
  userAnswer?: string;
  correctAnswer?: string;
  personalNotes?: string;
  boxStage: 1 | 2 | 3;
  nextReviewDate: string; // YYYY-MM-DD
  revisionCount: number;
  isMastered: boolean;
  lastReviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const MistakeNotebookSchema = new Schema<IMistakeNotebook>(
  {
    studentId: { type: String, required: true, index: true },
    questionId: { type: String, required: true },
    attemptId: { type: String },
    examTitle: { type: String },
    questionText: { type: String },
    options: [{ type: String }],
    solution: { type: String },
    subject: { type: String, required: true, index: true },
    chapter: { type: String, required: true, index: true },
    topic: { type: String, required: true },
    errorCategory: {
      type: String,
      enum: [
        "Conceptual Gap",
        "Calculation Error",
        "Silly Mistake",
        "Time Pressure",
        "Formula Forgotten",
        "Guessed Wrong",
      ],
      default: "Conceptual Gap",
    },
    userAnswer: { type: String },
    correctAnswer: { type: String },
    personalNotes: { type: String },
    boxStage: { type: Number, enum: [1, 2, 3], default: 1 },
    nextReviewDate: { type: String, index: true },
    revisionCount: { type: Number, default: 0 },
    isMastered: { type: Boolean, default: false, index: true },
    lastReviewedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

MistakeNotebookSchema.index({ studentId: 1, isMastered: 1, subject: 1 });

export const MistakeNotebook = mongoose.model<IMistakeNotebook>(
  "MistakeNotebook",
  MistakeNotebookSchema
);
