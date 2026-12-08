export type ExamType =
  | "GATE CS"
  | "GATE EC"
  | "GATE EE"
  | "GATE ME"
  | "GATE DA"
  | "JEE Main"
  | "JEE Advanced"
  | "BITSAT"
  | "MHT-CET"
  | "NDA"
  | "VITEEE"
  | "NEST"
  | "COMEDK"
  | "NEET"
  | "AIIMS"
  | "JIPMER"
  | "NEET NTA"
  | "INI-CET"
  | "MHT-CET (PCB)"
  | "KCET (Med)"
  | "AP EAMCET";

export type SubjectType =
  | "Physics"
  | "Chemistry"
  | "Mathematics"
  | "Biology"
  | "Algorithms"
  | "Data Structures"
  | "Operating Systems"
  | "DBMS"
  | "Computer Networks"
  | "Theory of Computation"
  | "Compiler Design"
  | "Digital Logic"
  | "Computer Organization"
  | "Engineering Mathematics"
  | "General Aptitude"
  | "Signals & Systems"
  | "Control Systems"
  | "Network Theory"
  | "Analog & Digital Electronics"
  | "Thermodynamics"
  | "Fluid Mechanics"
  | "Machine Learning & AI"
  | "English Proficiency"
  | "Logical Reasoning"
  | "English"
  | "General Ability Test"
  | "Aptitude"
  | "General Knowledge"
  | "All MBBS Subjects";

export interface Chapter {
  id: string;
  name: string;
  subject: SubjectType;
  unit?: string;
  isReduced?: boolean;
  isRemoved?: boolean;
}

export interface CustomTest {
  id: string;
  name: string;
  exam: ExamType;
  subjects: SubjectType[];
  chapters: string[];
  questionCount: number;
  duration: number;
  createdAt: string;
  status: "Not Attempted" | "Attempted" | "In Progress";
  score?: number;
  totalMarks?: number;
  yearFilter?: string;
  specificYears?: number[];
}

export interface Question {
  id: string;
  type: "MCQ" | "MSQ" | "Numerical";
  subject: SubjectType;
  chapter?: string;
  topic?: string;
  text: string;
  options?: string[];
  correctAnswer: string | number;
  correctOptions?: number[];
  tolerance?: number;
  explanation: string;
  hints?: string[];
  points: number;
  negativePoints?: number;
  imageUrl?: string;
}

export interface TestSession {
  testId: string;
  startTime: number;
  answers: Record<string, string | number | number[]>;
  markedForReview: string[];
  status: "In Progress" | "Completed";
}

export interface PYQPaper {
  id: string;
  name: string;
  year: number;
  exam: "JEE Main" | "NEET" | "GATE CS" | "GATE EC";
  status: "Not Started" | "Attempted" | "In Progress";
  attemptDate?: string;
}
