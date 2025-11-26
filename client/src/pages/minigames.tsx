import React, { useState } from 'react';
import Layout from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Target, MoveRight, CircleDashed, Trophy, Ruler, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MOCK_PLAYERS, MOCK_COURSES, MOCK_ROUNDS } from '@/lib/mockData';
import { useData } from '@/lib/dataContext';

export default function MiniGames() {
  const { driveDistances, closestPinDistances } = useData();
  const [expandedGame, setExpandedGame] = useState<string | null>(null);

  // Calculate Leaderboards
  const calculateLeaderboard = (gameId: string) => {
    const points: Record<string, number> = {};
    MOCK_PLAYERS.forEach(p => points[p.id] = 0);

    if (gameId === 'longest-drive') {
        // Iterate through all rounds and holes
        MOCK_ROUNDS.forEach(round => {
            const course = MOCK_COURSES.find(c => c.id === round.courseId);
            if (!course) return;

            course.holes.forEach(hole => {
                if (hole.par === 5) {
                    // Find max drive for this hole in this round
                    let maxDist = 0;
                    let winnerId = null;
                    
                    MOCK_PLAYERS.forEach(p => {
                        const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                        if (dist > maxDist) {
                            maxDist = dist;
                            winnerId = p.id;
                        }
                    });

                    if (winnerId) {
                        points[winnerId] = (points[winnerId] || 0) + 1;
                    }
                }
            });
        });
    } else if (gameId === 'closest-pin') {
        MOCK_ROUNDS.forEach(round => {
            const course = MOCK_COURSES.find(c => c.id === round.courseId);
            if (!course) return;

            course.holes.forEach(hole => {
                if (hole.par === 3) {
                    // Find min distance (>0) for this hole
                    let minDist = Infinity;
                    let winnerId = null;
                    
                    MOCK_PLAYERS.forEach(p => {
                        const dist = closestPinDistances[`${round.id}-${p.id}-${hole.number}`];
                        // Assuming dist is in feet/inches, lower is better. Must be defined.
                        if (dist !== undefined && dist !== null && dist < minDist) {
                            minDist = dist;
                            winnerId = p.id;
                        }
                    });

                    if (winnerId) {
                         points[winnerId] = (points[winnerId] || 0) + 1;
                    }
                }
            });
        });
    }

    return Object.entries(points)
        .map(([playerId, score]) => ({
            player: MOCK_PLAYERS.find(p => p.id === playerId)!,
            score
        }))
        .sort((a, b) => b.score - a.score);
  };

  const games = [
    {
      id: 'longest-drive',
      title: 'Longest Drive',
      description: 'Track who hits the furthest drive on all Par 5s.',
      icon: <MoveRight className="h-8 w-8 text-blue-500" />,
      color: 'bg-blue-500/10 text-blue-600',
      holes: 'All Par 5s',
      unit: 'points'
    },
    {
      id: 'closest-pin',
      title: 'Closest to Pin',
      description: 'Measure distance to the hole on all Par 3s.',
      icon: <Target className="h-8 w-8 text-red-500" />,
      color: 'bg-red-500/10 text-red-600',
      holes: 'All Par 3s',
      unit: 'points'
    },
    {
      id: 'putting',
      title: 'Putting Contest',
      description: 'Post-round putting challenge on the practice green.',
      icon: <CircleDashed className="h-8 w-8 text-green-500" />,
      color: 'bg-green-500/10 text-green-600',
      holes: 'Practice Green',
      unit: 'pts'
    }
  ];

  return (
    <Layout>
      <div className="p-6 pt-8 min-h-screen bg-muted/30 pb-24">
        <div className="mb-6">
          <h1 className="text-3xl font-serif font-bold text-primary mb-2">Mini Games</h1>
          <p className="text-muted-foreground">Side challenges and extra competitions.</p>
        </div>

        <div className="grid gap-4">
          {games.map((game) => {
            const leaderboard = calculateLeaderboard(game.id);
            const isExpanded = expandedGame === game.id;
            
            // For static games like Putting, we might mock the leaderboard or hide it if no logic yet
            const showLeaderboard = game.id === 'longest-drive' || game.id === 'closest-pin';

            return (
            <Card 
                key={game.id} 
                className={`border-border shadow-sm transition-all overflow-hidden group ${isExpanded ? 'ring-2 ring-primary ring-offset-2' : 'hover:shadow-md'}`}
            >
              <CardContent className="p-0">
                <div 
                    className="flex cursor-pointer"
                    onClick={() => showLeaderboard && setExpandedGame(isExpanded ? null : game.id)}
                >
                    <div className={`w-24 flex items-center justify-center ${game.color} shrink-0`}>
                        {game.icon}
                    </div>
                    <div className="flex-1 p-4 flex flex-col justify-center min-w-0">
                        <div className="flex justify-between items-start">
                            <h3 className="font-bold text-lg text-foreground mb-1 truncate">{game.title}</h3>
                        </div>
                        <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{game.description}</p>
                        <div className="flex items-center justify-between mt-auto">
                            <span className="text-[10px] font-bold uppercase tracking-wider bg-secondary px-2 py-1 rounded text-secondary-foreground">
                            {game.holes}
                            </span>
                            {showLeaderboard && (
                                isExpanded ? <ChevronUp size={16} className="text-primary" /> : <ChevronDown size={16} className="text-muted-foreground" />
                            )}
                        </div>
                    </div>
                </div>

                {/* Leaderboard Expansion */}
                {showLeaderboard && isExpanded && (
                    <div className="bg-secondary/20 border-t border-border p-4 animate-in slide-in-from-top-2 duration-200">
                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Current Standings</h4>
                        <div className="space-y-2">
                            {leaderboard.map((entry, idx) => (
                                <div key={entry.player.id} className="flex items-center justify-between bg-card p-2 rounded-lg border border-border/50 shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className={`font-mono text-xs font-bold w-5 text-center ${idx === 0 ? 'text-yellow-600' : 'text-muted-foreground'}`}>
                                            {idx + 1}
                                        </div>
                                        <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-primary shrink-0 border border-border">
                                            {entry.player.avatar}
                                        </div>
                                        <span className="text-sm font-medium">{entry.player.name}</span>
                                    </div>
                                    <div className="text-sm font-bold">
                                        {entry.score} <span className="text-[10px] font-normal text-muted-foreground uppercase">{game.unit}</span>
                                    </div>
                                </div>
                            ))}
                            {leaderboard.length === 0 && (
                                <p className="text-center text-xs text-muted-foreground py-2">No records yet.</p>
                            )}
                        </div>
                    </div>
                )}
              </CardContent>
            </Card>
            );
          })}
        </div>
        
        <div className="mt-8 text-center">
            <p className="text-xs text-muted-foreground mb-4">Want to add a custom challenge?</p>
            <Button variant="outline" className="w-full border-dashed border-2">Create Custom Game</Button>
        </div>
      </div>
    </Layout>
  );
}
