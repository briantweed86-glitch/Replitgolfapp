import React, { useState } from 'react';
import Layout from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Calendar, Flag, Trophy, TrendingUp, Clock, Award, ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'wouter';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { cn } from '@/lib/utils';

function RoundHistoryItem({ round }: { round: any }) {
    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <Card className="overflow-hidden border-border shadow-sm hover:shadow-md transition-all duration-300 group cursor-pointer" onClick={() => setIsExpanded(!isExpanded)}>
            <CardContent className="p-0">
                <div className="flex flex-col">
                    {/* Header Strip */}
                    <div className={cn(
                        "bg-muted/50 p-4 flex items-center justify-between border-border/50 transition-colors hover:bg-muted/80",
                        isExpanded ? "border-b" : "border-b-0"
                    )}>
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black border border-primary/20 shadow-sm">
                                {round.roundNumber}
                            </div>
                            <div>
                                <div className="text-sm font-bold text-foreground flex items-center gap-2">
                                    {round.courseName}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-xs text-muted-foreground flex items-center gap-1 bg-background px-1.5 py-0.5 rounded border border-border/50">
                                        <Calendar size={10} />
                                        {new Date(round.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                    </span>
                                    <span className="text-xs text-muted-foreground flex items-center gap-1 bg-background px-1.5 py-0.5 rounded border border-border/50">
                                        <Clock size={10} />
                                        {new Date(round.date).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="text-right flex items-center gap-3">
                            <div>
                                <div className="flex items-baseline justify-end gap-1">
                                    <span className="text-3xl font-black text-foreground leading-none tracking-tight">{round.totalScore}</span>
                                </div>
                                <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Total Score</span>
                            </div>
                            <ChevronDown className={cn("text-muted-foreground transition-transform duration-300", isExpanded ? "rotate-180" : "")} size={20} />
                        </div>
                    </div>

                    {/* Scorecard Preview Grid */}
                    <div className={cn(
                        "bg-card overflow-hidden transition-all duration-300 ease-in-out",
                        isExpanded ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"
                    )}>
                        <div className="p-3">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Scorecard</span>
                            </div>
                            
                            <div className="grid grid-cols-9 gap-1 mb-1">
                                {[1,2,3,4,5,6,7,8,9].map(h => {
                                    const score = round.scores[h];
                                    return (
                                        <div key={h} className="flex flex-col items-center">
                                            <span className="text-[7px] text-muted-foreground/60 mb-px">{h}</span>
                                            <div className={`
                                                w-full aspect-[3/4] rounded flex items-center justify-center text-[10px] font-bold border
                                                ${score ? 'bg-muted/30 border-border text-foreground' : 'bg-muted/10 border-transparent text-muted-foreground/30'}
                                            `}>
                                                {score || '-'}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="grid grid-cols-9 gap-1">
                                {[10,11,12,13,14,15,16,17,18].map(h => {
                                        const score = round.scores[h];
                                        return (
                                        <div key={h} className="flex flex-col items-center">
                                            <span className="text-[7px] text-muted-foreground/60 mb-px">{h}</span>
                                            <div className={`
                                                w-full aspect-[3/4] rounded flex items-center justify-center text-[10px] font-bold border
                                                ${score ? 'bg-muted/30 border-border text-foreground' : 'bg-muted/10 border-transparent text-muted-foreground/30'}
                                            `}>
                                                {score || '-'}
                                            </div>
                                        </div>
                                        );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

export default function RoundHistory() {
  const { roundHistory } = useData();
  const { currentUser } = useUser();
  
  const myHistory = roundHistory[currentUser.id] || [];
  
  // Sort by date descending
  const sortedHistory = [...myHistory].sort((a, b) => b.date - a.date);

  const averageScore = myHistory.length > 0 
    ? Math.round(myHistory.reduce((acc, curr) => acc + curr.totalScore, 0) / myHistory.length) 
    : 0;

  const bestScore = myHistory.length > 0
    ? Math.min(...myHistory.map(r => r.totalScore))
    : 0;

  return (
    <Layout>
      <div className="min-h-screen pb-20 bg-background">
        {/* Header with gradient background */}
        <div className="bg-primary pt-24 pb-12 px-6 rounded-b-[2.5rem] shadow-xl mb-6">
          <div className="flex items-center mb-6">
            <Button 
              variant="ghost" 
              size="icon" 
              className="mr-2 text-white/80 hover:text-white hover:bg-white/10 rounded-full"
              onClick={() => window.history.back()}
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <h1 className="text-2xl font-black text-white tracking-tight">Round History</h1>
          </div>

          {/* Stats Summary Cards */}
          <div className="grid grid-cols-3 gap-3">
             <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10 flex flex-col items-center justify-center text-center">
                <div className="bg-white/20 p-2 rounded-full mb-2">
                    <Trophy size={16} className="text-yellow-400" />
                </div>
                <span className="text-2xl font-black text-white leading-none mb-1">{myHistory.length}</span>
                <span className="text-white/60 text-[10px] uppercase tracking-wider font-bold">Rounds</span>
             </div>
             
             <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10 flex flex-col items-center justify-center text-center">
                <div className="bg-white/20 p-2 rounded-full mb-2">
                    <TrendingUp size={16} className="text-emerald-400" />
                </div>
                <span className="text-2xl font-black text-white leading-none mb-1">{averageScore || '-'}</span>
                <span className="text-white/60 text-[10px] uppercase tracking-wider font-bold">Avg Score</span>
             </div>

             <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10 flex flex-col items-center justify-center text-center">
                <div className="bg-white/20 p-2 rounded-full mb-2">
                    <Award size={16} className="text-purple-400" />
                </div>
                <span className="text-2xl font-black text-white leading-none mb-1">{bestScore || '-'}</span>
                <span className="text-white/60 text-[10px] uppercase tracking-wider font-bold">Best</span>
             </div>
          </div>
        </div>

        {/* History List */}
        <div className="px-4 space-y-4">
            {sortedHistory.length === 0 ? (
                <div className="text-center py-16 px-6 bg-card rounded-3xl border border-border/50 mx-2">
                    <div className="bg-muted w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Calendar className="h-8 w-8 text-muted-foreground/50" />
                    </div>
                    <h3 className="text-lg font-bold text-foreground mb-1">No Rounds Yet</h3>
                    <p className="text-muted-foreground text-sm mb-6">Complete a round to see your history and stats here.</p>
                    <Link href="/scorecard">
                        <Button className="font-bold rounded-full">Start Playing</Button>
                    </Link>
                </div>
            ) : (
                <>
                <div className="flex items-center justify-between px-2 mb-2">
                    <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Recent Rounds</h2>
                    <span className="text-xs text-muted-foreground">{sortedHistory.length} Total</span>
                </div>
                
                {sortedHistory.map((round) => (
                    <RoundHistoryItem key={`${round.roundId}-${round.date}`} round={round} />
                ))}
                </>
            )}
        </div>
      </div>
    </Layout>
  );
}