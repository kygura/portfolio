import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { DIM, SyntaxHighlighter, tokenTheme } from "@/lib/highlight";

interface CodeBlockProps {
  language?: string;
  value: string;
  className?: string;
}

const CodeBlock = ({ language, value, className }: CodeBlockProps) => {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
      toast.success("Code copied to clipboard");
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      toast.error("Failed to copy code");
    }
  };

  return (
    <div className={cn("codeblock", className)}>
      <div className="codeblock__bar">
        <span>{language || "text"}</span>
        <button type="button" onClick={handleCopy} className="sq" aria-label="Copy code">
          {isCopied ? <Check strokeWidth={3} aria-hidden="true" /> : <Copy strokeWidth={2.5} aria-hidden="true" />}
        </button>
      </div>
      <SyntaxHighlighter
        language={language || "text"}
        style={tokenTheme}
        PreTag="div"
        className="codeblock__code"
        codeTagProps={{ style: { fontFamily: "inherit", background: "transparent", whiteSpace: "pre" } }}
        customStyle={{}}
        showLineNumbers={true}
        lineNumberStyle={{ minWidth: "2.5em", paddingRight: "1em", color: DIM, textAlign: "right", userSelect: "none" }}
        wrapLines={true}
      >
        {value}
      </SyntaxHighlighter>
    </div>
  );
};

export default CodeBlock;
