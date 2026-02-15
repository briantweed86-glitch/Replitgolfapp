import Layout from "@/components/layout";

function ScoreSymbol({ score, par, size = "lg" }: { score: number; par: number; size?: "sm" | "lg" }) {
  const diff = score - par;
  const isSmall = size === "sm";
  const boxSize = isSmall ? "w-8 h-8" : "w-14 h-14";
  const textSize = isSmall ? "text-sm" : "text-2xl";

  if (diff <= -2) {
    return (
      <div className={`${boxSize} relative flex items-center justify-center`}>
        <div className="absolute inset-0 rounded-full border-2 border-red-600" />
        <div className="absolute inset-[3px] rounded-full border-2 border-red-600" />
        <span className={`${textSize} font-bold text-red-700 relative z-10`}>{score}</span>
      </div>
    );
  }

  if (diff === -1) {
    return (
      <div className={`${boxSize} relative flex items-center justify-center`}>
        <div className="absolute inset-0 rounded-full border-2 border-red-600" />
        <span className={`${textSize} font-bold text-red-700 relative z-10`}>{score}</span>
      </div>
    );
  }

  if (diff === 0) {
    return (
      <div className={`${boxSize} flex items-center justify-center`}>
        <span className={`${textSize} font-bold text-foreground`}>{score}</span>
      </div>
    );
  }

  if (diff === 1) {
    return (
      <div className={`${boxSize} relative flex items-center justify-center`}>
        <div className="absolute inset-0 border-2 border-blue-600 rounded-sm" />
        <span className={`${textSize} font-bold text-blue-700 relative z-10`}>{score}</span>
      </div>
    );
  }

  if (diff === 2) {
    return (
      <div className={`${boxSize} relative flex items-center justify-center`}>
        <div className="absolute inset-0 border-2 border-blue-600 rounded-sm" />
        <div className="absolute inset-[3px] border-2 border-blue-600 rounded-sm" />
        <span className={`${textSize} font-bold text-blue-700 relative z-10`}>{score}</span>
      </div>
    );
  }

  return (
    <div className={`${boxSize} relative flex items-center justify-center overflow-hidden`}>
      <div className="absolute inset-0 border-2 border-slate-600 rounded-sm" />
      <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id={`hash-${score}-${par}-${size}`} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(100,116,139,0.35)" strokeWidth="1.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#hash-${score}-${par}-${size})`} />
      </svg>
      <span className={`${textSize} font-bold text-slate-700 relative z-10`}>{score}</span>
    </div>
  );
}

export default function ScorePreview() {
  const par = 4;
  const examples = [
    { score: 2, label: "Eagle (2 under)", desc: "Double circle" },
    { score: 3, label: "Birdie (1 under)", desc: "Single circle" },
    { score: 4, label: "Par", desc: "Plain number" },
    { score: 5, label: "Bogey (1 over)", desc: "Single square" },
    { score: 6, label: "Double Bogey (2 over)", desc: "Double square" },
    { score: 7, label: "Triple Bogey+ (3+ over)", desc: "Hatched square" },
  ];

  return (
    <Layout>
      <div className="p-6 max-w-md mx-auto">
        <h1 className="text-2xl font-bold mb-1">Score Notation Preview</h1>
        <p className="text-muted-foreground text-sm mb-6">Par 4 hole example</p>

        <div className="space-y-3 mb-8">
          {examples.map((ex) => (
            <div key={ex.score} className="flex items-center gap-4 bg-card border border-border rounded-xl p-4">
              <ScoreSymbol score={ex.score} par={par} size="lg" />
              <div>
                <div className="font-bold text-foreground">{ex.label}</div>
                <div className="text-sm text-muted-foreground">{ex.desc}</div>
              </div>
            </div>
          ))}
        </div>

        <h2 className="text-lg font-bold mb-3">How it looks on the scorecard</h2>
        <div className="bg-primary text-primary-foreground rounded-2xl p-4">
          <p className="text-xs text-white/70 mb-3 font-medium">Hole-by-hole (small size):</p>
          <div className="flex gap-2 flex-wrap">
            {examples.map((ex) => (
              <div key={ex.score} className="flex flex-col items-center gap-1">
                <div className="bg-white rounded-lg p-1 flex items-center justify-center">
                  <ScoreSymbol score={ex.score} par={par} size="sm" />
                </div>
                <span className="text-[9px] text-white/60">{ex.score > par ? `+${ex.score - par}` : ex.score < par ? ex.score - par : 'E'}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 bg-green-50 border border-green-200 rounded-xl p-4">
          <h2 className="text-lg font-bold mb-3 text-green-900">Leaderboard style</h2>
          <div className="flex gap-2 flex-wrap">
            {examples.map((ex) => (
              <div key={ex.score} className="flex flex-col items-center gap-1">
                <div className="bg-white rounded-md border border-border p-0.5 flex items-center justify-center">
                  <ScoreSymbol score={ex.score} par={par} size="sm" />
                </div>
                <span className="text-[9px] text-green-800/60">H{ex.score - 1}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
