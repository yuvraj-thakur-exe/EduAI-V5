import React from "react";
import { motion } from "motion/react";
import { ArrowLeft, FileText, ChevronRight, CheckCircle2 } from "lucide-react";

type PYQExamOption = "GATE CS" | "GATE EC" | "JEE Main" | "NEET";

interface PYQHomeProps {
  onBack: () => void;
  onSelectExam: (exam: PYQExamOption) => void;
}

const PYQHome: React.FC<PYQHomeProps> = ({ onBack, onSelectExam }) => {
  const exams: Array<{ id: string; name: PYQExamOption; range: string; badge: string }> = [
    {
      id: "gate-cs",
      name: "GATE CS",
      range: "2010 - 2026 · MCQ, MSQ & NAT",
      badge: "GATE",
    },
    {
      id: "gate-ec",
      name: "GATE EC",
      range: "2010 - 2026 · Core + Math + Aptitude",
      badge: "GATE",
    },
    {
      id: "jee",
      name: "JEE Main",
      range: "2019 - 2026 · All NTA Shifts",
      badge: "NTA",
    },
    {
      id: "neet",
      name: "NEET",
      range: "2002 - 2025 · Physics, Chem, Bio",
      badge: "UG",
    },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 text-slate-900 dark:text-white pb-20">
      <div className="relative h-64 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#ff6b00]/30" />
        <div className="absolute -right-20 -top-20 w-64 h-64 bg-brand/15 rounded-full blur-3xl" />

        <header className="relative z-10 px-6 pt-8 flex items-center justify-between">
          <button
            onClick={onBack}
            className="p-2 -ml-2 hover:bg-white/10 rounded-full transition-colors text-white"
          >
            <ArrowLeft size={24} />
          </button>
          <div className="w-10 h-10 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/10">
            <FileText size={20} className="text-white" />
          </div>
        </header>

        <div className="relative z-10 px-8 pt-10 text-white max-w-4xl mx-auto">
          <div className="flex items-center gap-2 mb-2">
            <h1 className="text-4xl font-black tracking-tight">PYQ</h1>
            <span className="px-2.5 py-0.5 bg-brand text-slate-900 text-xs font-bold rounded-full uppercase tracking-wider">
              GATE & JEE
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white/90">
            Previous Year Mock Papers & Chapters
          </h2>
        </div>
      </div>

      <main className="px-6 -mt-10 relative z-20 space-y-4 max-w-4xl mx-auto">
        {exams.map((exam) => (
          <motion.div
            key={exam.id}
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectExam(exam.name)}
            className="bg-slate-50 dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-white/10 flex items-center justify-between cursor-pointer group shadow-lg hover:border-brand/40 transition-all"
          >
            <div className="flex items-center gap-5">
              <div className="w-14 h-14 bg-brand/15 rounded-2xl flex items-center justify-center relative overflow-hidden">
                <CheckCircle2 size={24} className="text-brand" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-xl font-bold">{exam.name}</h3>
                  <span className="px-2 py-0.5 rounded-md bg-brand/10 text-brand text-xs font-bold">
                    {exam.badge}
                  </span>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                  {exam.range}
                </p>
              </div>
            </div>
            <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center text-slate-500 dark:text-slate-400 group-hover:bg-brand group-hover:text-slate-900 transition-all">
              <ChevronRight size={20} />
            </div>
          </motion.div>
        ))}
      </main>
    </div>
  );
};

export default PYQHome;
