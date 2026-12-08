import mongoose, { Schema, Document } from "mongoose";

export interface IOption {
  text: string;
  image?: string;
}

export interface IQuestion extends Document {
  externalId?: string | number;
  text: string;
  options: IOption[];
  correctAnswer: number; // 0-3 for single MCQ, or numerical value for NAT
  correctOptions?: number[]; // For MSQ (multiple correct)
  tolerance?: number; // Numerical tolerance
  type: "single" | "multiple" | "numerical" | "assertion_reason";
  subject: string;
  chapter: string;
  topic: string;
  difficulty: "Easy" | "Medium" | "Hard";
  exam: string; // JEE_MAIN, JEE_ADV, NEET, GATE_CS, GATE_EC, GATE_EE, GATE_ME, BITSAT, BOARDS
  year?: number;
  shift?: string;
  marks?: number;
  negativeMarks?: number;
  solution: string;
  hints?: string[];
  tags: string[];
  status: "active" | "pending" | "flagged" | "rejected";
  uploadedBy?: string;
  uploadedByName?: string;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionSchema = new Schema<IQuestion>(
  {
    externalId: { type: Schema.Types.Mixed, index: true },
    text: { type: String, required: true },
    options: [
      {
        text: { type: String, required: true },
        image: { type: String },
      },
    ],
    correctAnswer: { type: Number, required: true },
    correctOptions: [{ type: Number }],
    tolerance: { type: Number, default: 0.01 },
    type: {
      type: String,
      enum: ["single", "multiple", "numerical", "assertion_reason"],
      default: "single",
    },
    subject: {
      type: String,
      required: true,
      index: true,
    },
    chapter: { type: String, required: true, index: true },
    topic: { type: String, required: true },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Medium",
      index: true,
    },
    exam: {
      type: String,
      required: true,
      index: true,
    },
    year: { type: Number, index: true },
    shift: { type: String },
    marks: { type: Number, default: 4 },
    negativeMarks: { type: Number, default: 1 },
    solution: { type: String, required: true },
    hints: [{ type: String }],
    tags: [{ type: String, index: true }],
    status: {
      type: String,
      enum: ["active", "pending", "flagged", "rejected"],
      default: "active",
      index: true,
    },
    uploadedBy: { type: String },
    uploadedByName: { type: String },
  },
  {
    timestamps: true,
  }
);

QuestionSchema.index({ subject: 1, chapter: 1, difficulty: 1 });
QuestionSchema.index({ exam: 1, year: -1 });

export const Question = mongoose.model<IQuestion>("Question", QuestionSchema);
