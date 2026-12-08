import React from "react";
import "katex/dist/katex.min.css";
import { InlineMath, BlockMath } from "react-katex";

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders mixed prose and LaTeX ($...$ inline and $$...$$ display blocks)
 * with graceful fallback if any expression has syntax quirks.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className = "" }) => {
  if (!text) return null;

  // Split by $$...$$ first, then $...$
  const tokens = text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);

  return (
    <span className={className}>
      {tokens.map((part, idx) => {
        if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
          const expr = part.slice(2, -2).trim();
          return (
            <span key={idx} className="block my-2 overflow-x-auto">
              <BlockMath math={expr} renderError={() => <span>{part}</span>} />
            </span>
          );
        }
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const expr = part.slice(1, -1).trim();
          return (
            <InlineMath
              key={idx}
              math={expr}
              renderError={() => <span>{part}</span>}
            />
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
};

export default MathText;
