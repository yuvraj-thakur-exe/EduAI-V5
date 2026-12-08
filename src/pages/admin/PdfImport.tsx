import { useState, useRef } from "react";
import { useUser } from "../../context/UserContext";
import { commitRows } from "../../utils/csvImport";
import { apiClient } from "../../services/apiClient";
import type { Question } from "../../utils/questionBank";
import { toast } from "sonner";
import {
  FileUp,
  Loader2,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  AlertTriangle,
  FileText,
} from "lucide-react";
import { Link } from "react-router-dom";
import MathText from "../../components/MathText";

type Stage = "idle" | "parsing" | "preview" | "importing" | "done" | "error";

interface ParsedQ {
  text: string;
  options: string[];
  correctAnswer: number | number[] | string | string[];
  solution: string;
  subject: string;
  chapter: string;
  exam?: string;
  type?: "MCQ" | "MSQ" | "NAT";
  difficulty: "Easy" | "Medium" | "Hard";
  approved: boolean;
}

export default function PdfImport() {
  const { user } = useUser();
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"pdf" | "text">("pdf");
  const [rawPaperText, setRawPaperText] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [parsed, setParsed] = useState<ParsedQ[]>([]);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        const commaIdx = res.indexOf(",");
        resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
      };
      reader.onerror = () => reject(new Error("Could not read PDF file"));
      reader.readAsDataURL(file);
    });

  const handleFile = async (file: File) => {
    if (!file || file.type !== "application/pdf") {
      toast.error("Please upload a valid PDF file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("PDF exceeds 10MB limit.");
      return;
    }
    setFileName(file.name);
    setStage("parsing");
    setProgress(35);

    try {
      const pdfBase64 = await fileToBase64(file);
      setProgress(65);
      const data = await apiClient.parseQuestionsFromPaper({
        pdfBase64,
        fileName: file.name,
      });
      const questions: ParsedQ[] = (data.questions || []).map((q: any) => ({
        text: q.text || "",
        options: Array.isArray(q.options) ? q.options : [],
        correctAnswer: q.correctAnswer ?? 0,
        solution: q.solution || "Detailed explanation pending review.",
        subject: q.subject || "General",
        chapter: q.chapter || "General",
        exam: q.exam || "GATE CS",
        type: q.type || (Array.isArray(q.options) && q.options.length > 0 ? "MCQ" : "NAT"),
        difficulty: q.difficulty || "Medium",
        approved: true,
      }));
      if (questions.length === 0) {
        throw new Error(
          "No structured questions extracted. Try pasting formatted question blocks in Raw Text Mode."
        );
      }
      setParsed(questions);
      setProgress(100);
      setStage("preview");
      toast.success(`Extracted ${questions.length} question(s) via backend parser.`);
    } catch (e: any) {
      setError(e?.message || "Failed to parse PDF document.");
      setStage("error");
    }
  };

  const handleParseText = async () => {
    if (!rawPaperText.trim()) {
      toast.error("Paste question paper text first.");
      return;
    }
    setFileName("Raw Text Snippet");
    setStage("parsing");
    setProgress(50);

    try {
      const data = await apiClient.parseQuestionsFromPaper({
        rawText: rawPaperText.trim(),
        fileName: "pasted-paper.txt",
      });
      const questions: ParsedQ[] = (data.questions || []).map((q: any) => ({
        text: q.text || "",
        options: Array.isArray(q.options) ? q.options : [],
        correctAnswer: q.correctAnswer ?? 0,
        solution: q.solution || "Detailed explanation pending review.",
        subject: q.subject || "General",
        chapter: q.chapter || "General",
        exam: q.exam || "GATE CS",
        type: q.type || (Array.isArray(q.options) && q.options.length > 0 ? "MCQ" : "NAT"),
        difficulty: q.difficulty || "Medium",
        approved: true,
      }));
      if (questions.length === 0) {
        throw new Error("Could not detect numbered questions (e.g., Q1. ... A) ... Answer: A).");
      }
      setParsed(questions);
      setProgress(100);
      setStage("preview");
      toast.success(`Parsed ${questions.length} question(s).`);
    } catch (e: any) {
      setError(e?.message || "Text parsing failed.");
      setStage("error");
    }
  };

  const importAll = async () => {
    const toImport = parsed.filter((q) => q.approved);
    if (toImport.length === 0) {
      toast.error("Select at least 1 question.");
      return;
    }
    setStage("importing");

    const rows = toImport.map((q, i) => {
      const mappedType: Question["type"] =
        q.type === "MSQ" ? "Multiple Correct" : q.type === "NAT" ? "Numerical" : "Single Correct";
      const parsedOptions = Array.isArray(q.options) ? q.options : [];
      const correctOpts = Array.isArray(q.correctAnswer)
        ? q.correctAnswer.map((val) =>
            typeof val === "number" ? val : String(val).trim().toUpperCase().charCodeAt(0) - 65
          )
        : undefined;
      const numericCorrect =
        typeof q.correctAnswer === "number"
          ? q.correctAnswer
          : Array.isArray(q.correctAnswer)
            ? correctOpts?.[0] ?? 0
            : Number(q.correctAnswer) || 0;

      return {
        row: i + 1,
        data: {
          id: Date.now() + i,
          text: q.text,
          options: parsedOptions,
          correctAnswer: numericCorrect,
          correctOptions: correctOpts,
          solution: q.solution,
          subject: q.subject,
          chapter: q.chapter,
          exam: q.exam || "GATE CS",
          type: mappedType,
          difficulty: q.difficulty,
          communitySolutions: [],
          uploadedBy: user?.uid || "admin",
          uploadedByName: user?.name || "Admin",
          status: "active" as const,
        } as Question & { status: string; uploadedBy: string; uploadedByName: string },
        errors: [],
      };
    });

    try {
      await commitRows(rows as any, (done, total) =>
        setProgress(Math.round((done / total) * 100))
      );
      setStage("done");
      toast.success(`${rows.length} questions imported to repository.`);
    } catch (e: any) {
      setError(e?.message || "Import failed");
      setStage("error");
    }
  };

  const toggleApprove = (i: number) =>
    setParsed((prev) =>
      prev.map((q, idx) => (idx === i ? { ...q, approved: !q.approved } : q))
    );

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <FileText className="text-brand" size={20} />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Paper &amp; PDF Question Extractor
          </h1>
        </div>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Upload an exam PDF or paste formatted paper text. Extracted questions are verified in the backend parser before committing to the Question Bank.
        </p>
      </div>

      {stage === "idle" && (
        <div className="space-y-4">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-white/10 p-1 bg-slate-100/60 dark:bg-slate-800/60">
            <button
              onClick={() => setMode("pdf")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                mode === "pdf"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <FileUp size={14} /> Upload PDF
            </button>
            <button
              onClick={() => setMode("text")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                mode === "text"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500"
              }`}
            >
              <FileText size={14} /> Paste Raw Text
            </button>
          </div>

          {mode === "pdf" ? (
            <div
              onClick={() => inputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 dark:border-white/10 rounded-2xl p-12 text-center cursor-pointer hover:border-brand transition-colors"
            >
              <FileUp className="mx-auto text-slate-400 mb-3" size={32} />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Click to choose a text-selectable PDF question paper
              </p>
              <p className="text-xs text-slate-400 mt-1">Max 10MB · Processed via Entrance Arena API</p>
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={9}
                value={rawPaperText}
                onChange={(e) => setRawPaperText(e.target.value)}
                placeholder={`Paste questions in standard format:\nQ1. Which sorting algorithm has O(n log n) worst-case time?\nA) Quick Sort\nB) Merge Sort\nC) Insertion Sort\nD) Bubble Sort\nAnswer: B`}
                className="w-full rounded-2xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 p-4 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand/40"
              />
              <button
                onClick={handleParseText}
                className="px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-bold shadow-md shadow-brand/20 hover:opacity-90"
              >
                Extract Questions
              </button>
            </div>
          )}
        </div>
      )}

      {(stage === "parsing" || stage === "importing") && (
        <div className="text-center py-16">
          <Loader2 className="mx-auto text-brand animate-spin mb-3" size={28} />
          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
            {stage === "parsing" && "Extracting structured questions from paper..."}
            {stage === "importing" && "Saving approved questions to backend & database..."}
          </p>
          <div className="mt-4 h-2 bg-slate-100 dark:bg-white/10 rounded-full max-w-xs mx-auto overflow-hidden">
            <div
              className="h-full bg-brand rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 mt-2">{progress}%</p>
        </div>
      )}

      {stage === "error" && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20">
          <div className="flex items-start gap-2">
            <AlertTriangle className="text-red-500 shrink-0 mt-0.5" size={16} />
            <div>
              <p className="text-sm font-medium text-red-600 dark:text-red-400">Import failed</p>
              <p className="text-xs text-red-500 mt-1">{error}</p>
            </div>
          </div>
          <button
            onClick={() => {
              setStage("idle");
              setError("");
            }}
            className="mt-3 text-sm text-brand hover:underline font-semibold"
          >
            Try again
          </button>
        </div>
      )}

      {stage === "done" && (
        <div className="text-center py-12">
          <CheckCircle2 className="mx-auto text-emerald-500 mb-3" size={32} />
          <p className="font-semibold text-slate-900 dark:text-white">Import complete!</p>
          <Link
            to="/admin/questions"
            className="mt-3 inline-block text-sm text-brand hover:underline font-semibold"
          >
            View question bank
          </Link>
        </div>
      )}

      {stage === "preview" && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Extracted{" "}
              <span className="font-bold text-slate-900 dark:text-white">{parsed.length}</span>{" "}
              questions from <span className="font-medium">{fileName}</span>. Uncheck any to skip.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setParsed((p) => p.map((q) => ({ ...q, approved: true })))}
                className="text-xs text-brand hover:underline font-semibold"
              >
                Select all
              </button>
              <button
                onClick={() => setParsed((p) => p.map((q) => ({ ...q, approved: false })))}
                className="text-xs text-slate-400 hover:underline font-semibold"
              >
                Deselect all
              </button>
            </div>
          </div>

          <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1 mb-4">
            {parsed.map((q, i) => (
              <div
                key={i}
                onClick={() => toggleApprove(i)}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  q.approved
                    ? "bg-brand/5 border-brand/30"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 opacity-50"
                }`}
              >
                <CheckCircle2
                  size={16}
                  className={`mt-0.5 shrink-0 ${q.approved ? "text-brand" : "text-slate-300"}`}
                />
                <div className="flex-1 space-y-1">
                  <div className="text-sm text-slate-800 dark:text-slate-100 font-medium">
                    <MathText text={q.text} />
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 mt-1.5">
                    {q.options.map((o, oi) => (
                      <p
                        key={oi}
                        className={`text-xs ${
                          oi === q.correctAnswer
                            ? "text-emerald-600 font-semibold"
                            : "text-slate-500"
                        }`}
                      >
                        {String.fromCharCode(65 + oi)}. <MathText text={o} />
                      </p>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 pt-1">
                    {q.exam || "GATE"} · {q.subject} · {q.chapter} · {q.difficulty}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setStage("idle")}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-sm font-semibold"
            >
              <ArrowLeft size={14} /> Reset
            </button>
            <button
              onClick={importAll}
              className="flex-1 px-4 py-2.5 rounded-lg bg-brand text-white text-sm font-semibold shadow-md shadow-brand/20"
            >
              Import {parsed.filter((q) => q.approved).length} approved questions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
