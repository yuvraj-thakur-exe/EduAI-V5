import React, { useState } from "react";
import { X, Delete, Calculator } from "lucide-react";

interface ScientificCalculatorProps {
  onClose: () => void;
  onInsertResult?: (val: string) => void;
}

// Safe recursive-descent math evaluator (no eval / new Function)
function evaluateExpression(raw: string, isDeg: boolean): number {
  const expr = raw
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/π/g, String(Math.PI))
    .replace(/\be\b/g, String(Math.E))
    .replace(/\s+/g, "");

  let pos = 0;

  const peek = () => expr[pos];
  const consume = () => expr[pos++];

  function parseExpr(): number {
    let val = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const rhs = parseTerm();
      val = op === "+" ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === "*" || peek() === "/") {
      const op = consume();
      const rhs = parsePower();
      if (op === "/") {
        if (rhs === 0) throw new Error("Division by zero");
        val /= rhs;
      } else {
        val *= rhs;
      }
    }
    return val;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek() === "^") {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === "+") {
      consume();
      return parseUnary();
    }
    if (peek() === "-") {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === "(") {
      consume();
      const val = parseExpr();
      if (peek() === ")") consume();
      return val;
    }

    // Function names
    const fnMatch = expr.slice(pos).match(/^(sin|cos|tan|asin|acos|atan|sqrt|log|ln|abs)\(/);
    if (fnMatch) {
      const fn = fnMatch[1];
      pos += fn.length + 1;
      const arg = parseExpr();
      if (peek() === ")") consume();
      const rad = isDeg ? (arg * Math.PI) / 180 : arg;
      switch (fn) {
        case "sin":
          return Math.sin(rad);
        case "cos":
          return Math.cos(rad);
        case "tan":
          return Math.tan(rad);
        case "asin":
          return isDeg ? (Math.asin(arg) * 180) / Math.PI : Math.asin(arg);
        case "acos":
          return isDeg ? (Math.acos(arg) * 180) / Math.PI : Math.acos(arg);
        case "atan":
          return isDeg ? (Math.atan(arg) * 180) / Math.PI : Math.atan(arg);
        case "sqrt":
          return Math.sqrt(arg);
        case "log":
          return Math.log10(arg);
        case "ln":
          return Math.log(arg);
        case "abs":
          return Math.abs(arg);
      }
    }

    const numMatch = expr.slice(pos).match(/^(\d+(\.\d+)?|\.\d+)/);
    if (numMatch) {
      pos += numMatch[0].length;
      return parseFloat(numMatch[0]);
    }

    throw new Error("Invalid syntax");
  }

  const result = parseExpr();
  if (pos < expr.length || Number.isNaN(result)) {
    throw new Error("Invalid expression");
  }
  return result;
}

const ScientificCalculator: React.FC<ScientificCalculatorProps> = ({
  onClose,
  onInsertResult,
}) => {
  const [display, setDisplay] = useState("0");
  const [isDeg, setIsDeg] = useState(true);
  const [memory, setMemory] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const append = (token: string) => {
    setErrorMsg(null);
    setDisplay((prev) => (prev === "0" && !["+", "-", "*", "/", "^", "."].includes(token) ? token : prev + token));
  };

  const calculate = () => {
    try {
      const res = evaluateExpression(display, isDeg);
      const formatted = Number.isInteger(res)
        ? String(res)
        : String(Math.round(res * 1e6) / 1e6);
      setDisplay(formatted);
      setErrorMsg(null);
    } catch (e: any) {
      setErrorMsg(e.message || "Error");
    }
  };

  const backspace = () => {
    setErrorMsg(null);
    setDisplay((prev) => (prev.length <= 1 ? "0" : prev.slice(0, -1)));
  };

  const buttons = [
    ["sin(", "cos(", "tan(", "π", "e"],
    ["ln(", "log(", "sqrt(", "^", "("],
    ["7", "8", "9", "/", ")"],
    ["4", "5", "6", "*", "1/x"],
    ["1", "2", "3", "-", "x²"],
    ["0", ".", "C", "+", "="],
  ];

  const handleBtn = (label: string) => {
    if (label === "C") {
      setDisplay("0");
      setErrorMsg(null);
    } else if (label === "=") {
      calculate();
    } else if (label === "x²") {
      append("^2");
    } else if (label === "1/x") {
      setDisplay((prev) => `1/(${prev})`);
    } else {
      append(label);
    }
  };

  return (
    <div className="fixed bottom-24 right-4 sm:right-8 z-[90] w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-2xl shadow-2xl overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 flex items-center justify-between border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
          <Calculator size={14} className="text-brand" />
          <span>GATE Scientific Calculator</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsDeg((d) => !d)}
            className="px-2 py-0.5 text-[11px] font-bold rounded bg-brand/15 text-brand"
          >
            {isDeg ? "DEG" : "RAD"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="p-3 space-y-2.5">
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl p-3 text-right">
          <div className="font-mono text-lg font-bold text-slate-900 dark:text-white truncate">
            {display}
          </div>
          {errorMsg && <div className="text-xs text-rose-500 font-medium">{errorMsg}</div>}
        </div>

        {/* Memory & Backspace row */}
        <div className="grid grid-cols-5 gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setMemory(0)}
            className="py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold"
          >
            MC
          </button>
          <button
            type="button"
            onClick={() => setDisplay(String(memory))}
            className="py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold"
          >
            MR
          </button>
          <button
            type="button"
            onClick={() => {
              const val = parseFloat(display);
              if (!Number.isNaN(val)) setMemory((m) => m + val);
            }}
            className="py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold"
          >
            M+
          </button>
          <button
            type="button"
            onClick={backspace}
            className="py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold flex items-center justify-center"
            title="Backspace"
          >
            <Delete size={13} />
          </button>
          {onInsertResult ? (
            <button
              type="button"
              onClick={() => {
                calculate();
                const val = parseFloat(display);
                if (!Number.isNaN(val)) onInsertResult(String(val));
              }}
              className="py-1.5 rounded-lg bg-brand/15 text-brand font-bold"
              title="Paste value into NAT answer"
            >
              Use
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setDisplay("0")}
              className="py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold"
            >
              AC
            </button>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {buttons.flat().map((btn) => (
            <button
              key={btn}
              type="button"
              onClick={() => handleBtn(btn)}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                btn === "="
                  ? "bg-brand text-slate-900 hover:bg-brand/90"
                  : btn === "C"
                    ? "bg-rose-500/15 text-rose-500 hover:bg-rose-500/25"
                    : ["+", "-", "*", "/", "^"].includes(btn)
                      ? "bg-indigo-500/10 text-indigo-500 dark:text-indigo-400"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {btn}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ScientificCalculator;
