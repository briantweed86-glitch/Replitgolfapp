import { cn } from "@/lib/utils";

interface ScoreSymbolProps {
  score: number;
  par: number;
  className?: string;
  textClassName?: string;
}

export function ScoreSymbol({ score, par, className, textClassName }: ScoreSymbolProps) {
  const diff = score - par;

  if (diff <= -2) {
    return (
      <span className={cn("relative inline-flex items-center justify-center w-5 h-5", className)}>
        <span className="absolute inset-0 rounded-full border-[1.5px] border-red-600" />
        <span className="absolute inset-[2px] rounded-full border-[1.5px] border-red-600" />
        <span className={cn("relative z-10 text-[11px] font-bold leading-none", textClassName)}>{score}</span>
      </span>
    );
  }

  if (diff === -1) {
    return (
      <span className={cn("relative inline-flex items-center justify-center w-5 h-5", className)}>
        <span className="absolute inset-0 rounded-full border-[1.5px] border-red-600" />
        <span className={cn("relative z-10 text-[11px] font-bold leading-none", textClassName)}>{score}</span>
      </span>
    );
  }

  if (diff === 0) {
    return (
      <span className={cn("inline-flex items-center justify-center w-5 h-5", className)}>
        <span className={cn("text-[11px] font-bold leading-none", textClassName)}>{score}</span>
      </span>
    );
  }

  if (diff === 1) {
    return (
      <span className={cn("relative inline-flex items-center justify-center w-5 h-5", className)}>
        <span className="absolute inset-0 border-[1.5px] border-blue-600 rounded-[2px]" />
        <span className={cn("relative z-10 text-[11px] font-bold leading-none", textClassName)}>{score}</span>
      </span>
    );
  }

  if (diff === 2) {
    return (
      <span className={cn("relative inline-flex items-center justify-center w-5 h-5", className)}>
        <span className="absolute inset-0 border-[1.5px] border-blue-600 rounded-[2px]" />
        <span className="absolute inset-[2px] border-[1.5px] border-blue-600 rounded-[1px]" />
        <span className={cn("relative z-10 text-[11px] font-bold leading-none", textClassName)}>{score}</span>
      </span>
    );
  }

  return (
    <span className={cn("relative inline-flex items-center justify-center w-5 h-5 overflow-hidden", className)}>
      <span className="absolute inset-0 border-[1.5px] border-slate-500 rounded-[2px]" />
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id={`hash-${score}-${par}`} patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="4" stroke="rgba(100,116,139,0.3)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#hash-${score}-${par})`} />
      </svg>
      <span className={cn("relative z-10 text-[11px] font-bold leading-none", textClassName)}>{score}</span>
    </span>
  );
}
