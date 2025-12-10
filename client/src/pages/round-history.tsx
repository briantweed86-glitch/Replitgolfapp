import React from 'react';
import Layout from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Calendar, Flag, Trophy, TrendingUp } from 'lucide-react';
import { Link } from 'wouter';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';

export default function RoundHistory() {
  const { roundHistory } = useData();
  const { currentUser } = useUser();
  
  const myHistory = roundHistory[currentUser.id] || [];
  
  // Sort by date descending
  const sortedHistory = [...myHistory].sort((a, b) => b.date - a.date);

  return (
    <Layout>
      <div className="pt-24 pb-20 px-4 max-w-md mx-auto min-h-screen">
        {/* Header */}
        <div className="flex items-center mb-6">
          <Link href="/">
            <Button variant="ghost" size="icon" className="mr-2 text-white/80 hover:text-white hover:bg-white/10">
              <ChevronLeft className="h-6 w-6" />
            </Button>
          </Link>
          <h1 className="text-2xl font-bold text-white">Round History</h1>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-2 gap-4 mb-8">
           <Card className="bg-white/10 border-white/10 backdrop-blur-md">
             <CardContent className="p-4 flex flex-col items-center justify-center text-center">
                <span className="text-white/60 text-xs uppercase tracking-wider font-bold mb-1">Rounds Played</span>
                <span className="text-3xl font-black text-white">{myHistory.length}</span>
             </CardContent>
           </Card>
           <Card className="bg-white/10 border-white/10 backdrop-blur-md">
             <CardContent className="p-4 flex flex-col items-center justify-center text-center">
                <span className="text-white/60 text-xs uppercase tracking-wider font-bold mb-1">Avg Score</span>
                <span className="text-3xl font-black text-emerald-400">
                    {myHistory.length > 0 
                        ? Math.round(myHistory.reduce((acc, curr) => acc + curr.totalScore, 0) / myHistory.length) 
                        : '-'}
                </span>
             </CardContent>
           </Card>
        </div>

        {/* History List */}
        <div className="space-y-4">
            {sortedHistory.length === 0 ? (
                <div className="text-center py-12 bg-white/5 rounded-2xl border border-white/10">
                    <Calendar className="h-12 w-12 text-white/20 mx-auto mb-3" />
                    <p className="text-white/50 font-medium">No rounds in history yet.</p>
                </div>
            ) : (
                sortedHistory.map((round) => (
                    <Card key={`${round.roundId}-${round.date}`} className="bg-[#1e2330] border-white/5 overflow-hidden">
                        <CardHeader className="bg-white/5 pb-3 pt-4 px-4 border-b border-white/5 flex flex-row items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold border border-emerald-500/30">
                                    {round.roundNumber}
                                </div>
                                <div>
                                    <CardTitle className="text-white text-base">Round {round.roundNumber}</CardTitle>
                                    <p className="text-white/50 text-xs flex items-center gap-1 mt-0.5">
                                        <Calendar size={10} />
                                        {new Date(round.date).toLocaleDateString()}
                                    </p>
                                </div>
                            </div>
                            <div className="text-right">
                                <span className="block text-2xl font-black text-white leading-none">{round.totalScore}</span>
                                <span className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Score</span>
                            </div>
                        </CardHeader>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-2 text-white/80">
                                    <Flag size={14} className="text-emerald-400" />
                                    <span className="text-sm font-medium">{round.courseName}</span>
                                </div>
                            </div>
                            
                            {/* Mini Scorecard Preview (First 9 or generic breakdown) */}
                            <div className="grid grid-cols-9 gap-1 mb-2">
                                {[1,2,3,4,5,6,7,8,9].map(h => (
                                    <div key={h} className="text-center">
                                        <div className="text-[9px] text-white/30 mb-0.5">{h}</div>
                                        <div className={`text-xs font-bold ${round.scores[h] ? 'text-white' : 'text-white/20'}`}>
                                            {round.scores[h] || '-'}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="grid grid-cols-9 gap-1">
                                {[10,11,12,13,14,15,16,17,18].map(h => (
                                    <div key={h} className="text-center">
                                        <div className="text-[9px] text-white/30 mb-0.5">{h}</div>
                                        <div className={`text-xs font-bold ${round.scores[h] ? 'text-white' : 'text-white/20'}`}>
                                            {round.scores[h] || '-'}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                ))
            )}
        </div>
      </div>
    </Layout>
  );
}
