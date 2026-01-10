import React from 'react';
import { Trophy, Calendar, Target } from 'lucide-react';

export const GamesSummaryContent = () => {
  return (
    <div className="space-y-4">
       {/* Game Types */}
       <div>
          <h3 className="text-sm font-bold text-primary mb-2 flex items-center gap-1">
             <Calendar size={14} /> Game Types
          </h3>
          <div className="grid gap-2">
             <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                <div className="flex justify-between items-baseline mb-1">
                   <span className="text-sm font-bold">2v2 Matches</span>
                   <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Points</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                   1 point available for each pairing. The pair with the lowest combined score wins a point for their team.
                   <br/><span className="font-medium text-foreground">Win: 1pt | Tie: 0.5pts</span>
                </p>
             </div>
             <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                <div className="flex justify-between items-baseline mb-1">
                   <span className="text-sm font-bold">Two Ball</span>
                   <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Points</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                   Best score of the pair counts against the best score of the opposing pair.
                   <br/><span className="font-medium text-foreground">Win: 1pt | Tie: 0.5pts</span>
                </p>
             </div>
             <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                <div className="flex justify-between items-baseline mb-1">
                   <span className="text-sm font-bold">Singles</span>
                   <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Points</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                   Head-to-head 1v1 matches. Lowest score wins the match.
                   <br/><span className="font-medium text-foreground">Win: 1pt | Tie: 0.5pts</span>
                </p>
             </div>
             <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                <div className="flex justify-between items-baseline mb-1">
                   <span className="text-sm font-bold">Captains Choice</span>
                   <span className="text-[10px] bg-orange-500/10 text-orange-600 px-1.5 py-0.5 rounded-full font-bold">Scramble</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                   4-player Scramble. All players tee off, pick best shot, play from there.
                   <br/><span className="font-medium text-foreground">Win: 1pt (Lowest Team Score) | Tie: 0.5pts</span>
                </p>
             </div>
             <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                <div className="flex justify-between items-baseline mb-1">
                   <span className="text-sm font-bold">Stroke Play</span>
                   <span className="text-[10px] bg-purple-500/10 text-purple-600 px-1.5 py-0.5 rounded-full font-bold">Individual</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                   Standard individual play. Every shot counts.
                   <br/><span className="font-medium text-foreground">No Team Points Awarded</span>
                </p>
             </div>
          </div>
       </div>

       {/* Mini Games */}
       <div>
          <h3 className="text-sm font-bold text-accent-foreground mb-2 flex items-center gap-1">
             <Target size={14} /> Mini Games Breakdown
          </h3>
          <div className="grid grid-cols-2 gap-2">
             <div className="bg-secondary/30 p-2 rounded-md border border-border/50 flex flex-col justify-between">
                <span className="text-xs font-bold text-foreground">Longest Drive</span>
                <div className="flex justify-between items-end mt-1">
                   <span className="text-[10px] text-muted-foreground">Par 5s Only</span>
                   <span className="text-sm font-bold text-green-600">+1.0</span>
                </div>
             </div>
             <div className="bg-secondary/30 p-2 rounded-md border border-border/50 flex flex-col justify-between">
                <span className="text-xs font-bold text-foreground">Closest to Pin</span>
                <div className="flex justify-between items-end mt-1">
                   <span className="text-[10px] text-muted-foreground">Par 3s Only</span>
                   <span className="text-sm font-bold text-green-600">+3.0</span>
                </div>
             </div>
             <div className="bg-red-50 p-2 rounded-md border border-red-100 flex flex-col justify-between">
                <div className="flex justify-between items-start">
                   <span className="text-xs font-bold text-red-900">Lost Ball</span>
                   <span className="text-sm font-bold text-red-600">-0.25</span>
                </div>
                <span className="text-[10px] text-red-700/70 mt-0.5">Penalty per ball</span>
             </div>
             <div className="bg-green-50 p-2 rounded-md border border-green-100 flex flex-col justify-between">
                <div className="flex justify-between items-start">
                   <span className="text-xs font-bold text-green-900">Betting</span>
                   <span className="text-sm font-bold text-green-600">Custom</span>
                </div>
                <span className="text-[10px] text-green-700/70 mt-0.5">Per match won/lost</span>
             </div>
          </div>
       </div>
    </div>
  );
};
