import React, { useState } from 'react';
import Layout from '@/components/layout';
import { MOCK_COURSE, MOCK_PLAYERS } from '@/lib/mockData';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Save } from 'lucide-react';
import { Card } from '@/components/ui/card';

export default function Scorecard() {
  const [currentHoleIndex, setCurrentHoleIndex] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});

  const currentHole = MOCK_COURSE.holes[currentHoleIndex];

  const handleNextHole = () => {
    if (currentHoleIndex < 17) setCurrentHoleIndex(prev => prev + 1);
  };

  const handlePrevHole = () => {
    if (currentHoleIndex > 0) setCurrentHoleIndex(prev => prev - 1);
  };

  const updateScore = (playerId: string, delta: number) => {
    const key = `${playerId}-${currentHole.number}`;
    const currentScore = scores[key] || currentHole.par;
    const newScore = Math.max(1, currentScore + delta);
    setScores(prev => ({ ...prev, [key]: newScore }));
  };

  return (
    <Layout>
      <div className="flex flex-col h-[calc(100vh-80px)]">
        {/* Header */}
        <div className="bg-primary text-primary-foreground p-6 pt-8 pb-12 rounded-b-[2rem] shadow-lg relative z-10">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-xl font-serif font-bold">{MOCK_COURSE.name}</h1>
            <div className="text-sm font-medium bg-white/10 px-3 py-1 rounded-full">Hole {currentHole.number}</div>
          </div>
          
          <div className="flex justify-between items-end mb-6">
            <div>
              <div className="text-4xl font-bold mb-1">{currentHole.par}</div>
              <div className="text-xs uppercase tracking-wider opacity-70">Par</div>
            </div>
            <div className="flex flex-col items-center">
              <div className="text-4xl font-bold mb-1">{currentHole.yardage}</div>
              <div className="text-xs uppercase tracking-wider opacity-70">Yards</div>
            </div>
            <div className="flex flex-col items-end">
              <div className="text-4xl font-bold mb-1">{currentHole.handicap}</div>
              <div className="text-xs uppercase tracking-wider opacity-70">HCP</div>
            </div>
          </div>

          {/* Current Round Stats Summary */}
          <div className="bg-white/10 rounded-xl p-3 flex justify-between items-center backdrop-blur-sm">
            <div className="text-center flex-1 border-r border-white/20">
              <p className="text-[10px] uppercase tracking-wider opacity-70 mb-0.5">Current</p>
              <p className="text-xl font-bold">+2</p>
            </div>
            <div className="text-center flex-1 border-r border-white/20">
              <p className="text-[10px] uppercase tracking-wider opacity-70 mb-0.5">Thru</p>
              <p className="text-xl font-bold">7</p>
            </div>
            <div className="text-center flex-1">
              <p className="text-[10px] uppercase tracking-wider opacity-70 mb-0.5">Proj</p>
              <p className="text-xl font-bold text-accent">74</p>
            </div>
          </div>
        </div>

        {/* Navigation Controls */}
        <div className="bg-card border-b border-border px-4 py-3 flex justify-between items-center -mt-6 pt-8 rounded-t-[2rem] relative z-0">
           <Button 
            variant="ghost" 
            onClick={handlePrevHole}
            disabled={currentHoleIndex === 0}
            className="text-muted-foreground hover:text-primary"
           >
             <ChevronLeft className="mr-1" size={20} /> Prev
           </Button>
           <span className="font-bold text-foreground">Hole {currentHole.number} of 18</span>
           <Button 
            variant="ghost" 
            onClick={handleNextHole}
            disabled={currentHoleIndex === 17}
            className="text-muted-foreground hover:text-primary"
           >
             Next <ChevronRight className="ml-1" size={20} />
           </Button>
        </div>

        {/* Scoring List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {MOCK_PLAYERS.slice(0, 4).map(player => {
            const scoreKey = `${player.id}-${currentHole.number}`;
            const score = scores[scoreKey] || currentHole.par;
            const scoreDiff = score - currentHole.par;
            
            let scoreColor = "bg-secondary text-primary"; // Par
            if (scoreDiff < 0) scoreColor = "bg-red-100 text-red-700 border-red-200"; // Birdie+
            if (scoreDiff > 0) scoreColor = "bg-slate-100 text-slate-700 border-slate-200"; // Bogey+
            if (scoreDiff === 0) scoreColor = "bg-white border-border text-foreground";

            return (
              <Card key={player.id} className="shadow-sm border-border overflow-hidden">
                <div className="flex items-center p-2 pr-4">
                  <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center text-sm font-bold text-primary mr-4 shrink-0">
                    {player.avatar}
                  </div>
                  <div className="flex-1 min-w-0 mr-4">
                    <div className="flex justify-between items-center mb-1">
                      <h3 className="font-bold text-foreground truncate">{player.name}</h3>
                      <div className="flex gap-3 text-xs">
                        <span className="font-bold text-primary whitespace-nowrap">
                          Score: <span className="text-foreground">{player.id === '1' ? '+2' : '+4'}</span>
                        </span>
                        <span className="font-bold text-accent-foreground whitespace-nowrap">
                          Proj: <span className="text-foreground">{player.id === '1' ? '74' : '76'}</span>
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">Net: {score - Math.floor(player.handicap / 18)}</p>
                  </div>
                  
                  <div className="flex items-center gap-3 shrink-0">
                    <button 
                      onClick={() => updateScore(player.id, -1)}
                      className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors text-xl font-medium"
                    >
                      -
                    </button>
                    
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center text-xl font-bold border ${scoreColor}`}>
                      {score}
                    </div>

                    <button 
                      onClick={() => updateScore(player.id, 1)}
                      className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors text-xl font-medium"
                    >
                      +
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Save Button */}
        <div className="p-4 bg-white/80 backdrop-blur-sm border-t border-border">
          <Button className="w-full h-12 text-lg font-bold shadow-lg shadow-primary/20">
            <Save className="mr-2" size={20} /> Save Hole {currentHole.number}
          </Button>
        </div>
      </div>
    </Layout>
  );
}
