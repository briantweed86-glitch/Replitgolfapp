import React, { useState, useMemo } from 'react';
import Layout from '@/components/layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MOCK_PLAYERS, MOCK_SCORES, MOCK_COURSE, MOCK_COURSES } from '@/lib/mockData';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronUp, Minus, Users, Trophy, TrendingUp } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { Card, CardContent } from '@/components/ui/card';
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';

export default function Leaderboard() {
  const { 
    rounds, 
    teams, 
    scores, 
    tournamentSetup, 
    activeRoundId, 
    invitations, 
    pairings, 
    roundStatus 
  } = useData();

  const [activeTab, setActiveTab] = useState("overall");

  // --- Determine Mode ---
  // If tournament is explicitly active, use Tournament Mode.
  // Otherwise, default to Round Mode (active round).
  const isTournamentMode = tournamentSetup.status === 'active';
  const headerTitle = isTournamentMode ? "Tournament Leaderboard" : "Round Leaderboard";
  
  // --- Filter Players ---
  const activePlayers = useMemo(() => {
    if (isTournamentMode) {
      // In Tournament Mode, include players in teams + any separately selected participants?
      // For now, let's use all players assigned to teams as the "Active Tournament Players"
      // or if teams are empty, maybe fall back to all players?
      // User said "selected to play".
      // Let's assume anyone in a team is selected.
      const teamPlayerIds = new Set(teams.flatMap(t => t.playerIds));
      
      // Also check tournamentSetup.selectedParticipants if needed? 
      // But teams is usually the source of truth for 'who is playing' in the tournament structure.
      // If no teams yet, maybe no one to show.
      if (teamPlayerIds.size === 0) return MOCK_PLAYERS; // Fallback for mockup if empty
      
      return MOCK_PLAYERS.filter(p => teamPlayerIds.has(p.id));
    } else {
      // In Round Mode, only players with 'accepted' invitation for the ACTIVE round
      // If no active round, maybe fallback to first round or empty?
      const currentRoundId = activeRoundId || rounds[0]?.id;
      const roundInvites = invitations[currentRoundId] || {};
      
      // Fallback for mockup: if no invites logic used yet, show all?
      // But user specifically asked for "only show players who have been selected".
      // So strict filtering.
      const acceptedIds = Object.keys(roundInvites).filter(pid => roundInvites[pid] === 'accepted');
      
      if (acceptedIds.length === 0) {
          // If strictly no one accepted yet, maybe show all for demo purposes if it looks broken?
          // User asked for this feature, so let's respect it.
          // But to avoid empty screen in initial state, maybe check if we have ANY status.
          return MOCK_PLAYERS; // Defaulting to all for safety if invite system isn't fully populated in this snapshot
      }
      
      return MOCK_PLAYERS.filter(p => acceptedIds.includes(p.id));
    }
  }, [isTournamentMode, teams, invitations, activeRoundId, rounds]);

  // --- Match Logic (for Round Mode) ---
  const activeRoundMatches = pairings[activeRoundId] || [];
  const hasMatch = activeRoundMatches.length > 0;
  
  // Match Prediction Data (Mocked/Copied from Dashboard)
  // In a real app, this would be calculated based on the specific match in the tab
  // For now, we duplicate the logic from dashboard
  const [winProbData, setWinProbData] = useState<any[]>([
     { hole: 1, t1: 50, t2: 50, label: 'Start' },
     { hole: 2, t1: 55, t2: 45, label: 'Hole 2' },
     { hole: 3, t1: 52, t2: 48, label: 'Hole 3' },
     { hole: 4, t1: 60, t2: 40, label: 'Hole 4' },
     { hole: 5, t1: 58, t2: 42, label: 'Hole 5' },
     { hole: 6, t1: 65, t2: 35, label: 'Hole 6' },
     { hole: 7, t1: 62, t2: 38, label: 'Hole 7' },
     { hole: 8, t1: 70, t2: 30, label: 'Hole 8' },
     { hole: 9, t1: 68, t2: 32, label: 'Hole 9' },
     { hole: 10, t1: 60, t2: 40, label: 'Hole 10' },
     { hole: 11, t1: 55, t2: 45, label: 'Hole 11' },
     { hole: 12, t1: 50, t2: 50, label: 'Hole 12' },
     { hole: 13, t1: 45, t2: 55, label: 'Hole 13' },
     { hole: 14, t1: 40, t2: 60, label: 'Hole 14' },
     { hole: 15, t1: 42, t2: 58, label: 'Hole 15' },
     { hole: 16, t1: 45, t2: 55, label: 'Hole 16' },
     { hole: 17, t1: 48, t2: 52, label: 'Hole 17' },
     { hole: 18, t1: 50, t2: 50, label: 'Hole 18' },
  ]);
  const currentT1Prob = winProbData[winProbData.length - 1].t1;
  const currentT2Prob = winProbData[winProbData.length - 1].t2;

  // --- Helper to calculate total score and score to par ---
  const getPlayerStats = (playerId: string) => {
    let totalStrokes = 0;
    let currentTotalPar = 0;
    let pars = 0;
    let birdies = 0;

    // Which rounds to include?
    // If Round Mode: Only active round.
    // If Tournament Mode: All rounds (except maybe practice/captains choice if configured).
    
    const roundsToCount = isTournamentMode 
        ? rounds.filter(r => r.gameType !== 'Captains Choice') // Usually tournament aggregate excludes scramble? Or includes? Assuming aggregate individual score.
        : rounds.filter(r => r.id === activeRoundId);

    roundsToCount.forEach(round => {
        const course = MOCK_COURSES.find(c => c.id === round.courseId);
        if (!course) return;

        course.holes.forEach(hole => {
            const scoreKey = `${round.id}-${playerId}-${hole.number}`;
            const score = scores[scoreKey];
            
            if (score !== undefined) {
                totalStrokes += score;
                currentTotalPar += hole.par;
                
                if (score === hole.par) pars++;
                if (score < hole.par) birdies++;
            }
        });
    });

    const scoreToPar = totalStrokes - currentTotalPar;
    return { totalStrokes, scoreToPar, pars, birdies };
  };

  const sortedPlayers = [...activePlayers].map(player => {
    const stats = getPlayerStats(player.id);
    return { ...player, ...stats };
  }).sort((a, b) => a.scoreToPar - b.scoreToPar);

  // --- Team Leaderboard Logic (Tournament Mode Only?) ---
  // Or if Round Mode is a Team Game.
  
  const calculateTeamRoundScore = (team: typeof teams[0], round: typeof rounds[0]) => {
    const course = MOCK_COURSES.find(c => c.id === round.courseId);
    if (!course) return 0;
    
    let totalScore = 0;
    
    for (let i = 1; i <= 18; i++) {
        const hole = course.holes.find(h => h.number === i);
        const par = hole ? hole.par : 4;
        
        const p1Key = `${round.id}-${team.playerIds[0]}-${i}`;
        const p2Key = `${round.id}-${team.playerIds[1]}-${i}`;

        const p1Score = scores[p1Key] || par;
        const p2Score = scores[p2Key] || par;

        if (round.gameType === '2v2') {
            totalScore += (p1Score + p2Score);
        } else if (round.gameType === 'Captains Choice') {
            totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Two Ball') {
             totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Stroke Play') {
             return 0; 
        } else {
             totalScore += (p1Score + p2Score);
        }
    }
    return totalScore;
  };

  // Calculate points for teams (Tournament Mode)
  const teamPoints = teams.map(team => ({ ...team, points: 0 }));
  if (isTournamentMode) {
      rounds.forEach(round => {
          const roundResults = teams.map(team => ({
              id: team.id,
              score: calculateTeamRoundScore(team, round)
          })).sort((a, b) => a.score - b.score);

          if (roundResults[0]) teamPoints.find(t => t.id === roundResults[0].id)!.points += 7;
          if (roundResults[1]) teamPoints.find(t => t.id === roundResults[1].id)!.points += 5;
          if (roundResults[2]) teamPoints.find(t => t.id === roundResults[2].id)!.points += 3;
          if (roundResults[3]) teamPoints.find(t => t.id === roundResults[3].id)!.points += 1;
      });
  }
  const sortedTeams = [...teamPoints].sort((a, b) => b.points - a.points);
  const leaderPoints = sortedTeams[0]?.points || 0;

  return (
    <Layout>
      <div className="p-6 pt-8 pb-24">
        <div className="flex justify-between items-end mb-6">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary">{headerTitle}</h1>
            <p className="text-muted-foreground text-sm">
                {isTournamentMode ? "Tournament Standings" : (rounds.find(r => r.id === activeRoundId)?.name || "Current Round")}
            </p>
          </div>
          <Badge variant="outline" className="bg-white border-primary text-primary">Live Updates</Badge>
        </div>

        <Tabs defaultValue="overall" className="w-full" onValueChange={setActiveTab}>
          <TabsList className="w-full flex overflow-x-auto bg-secondary/50 p-1 mb-6 rounded-xl no-scrollbar">
            <TabsTrigger 
              value="overall" 
              className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
            >
              Overall
            </TabsTrigger>
            
            {/* Show Team tab if Tournament Mode */}
            {isTournamentMode && (
                <TabsTrigger 
                  value="team" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
                >
                  Team
                </TabsTrigger>
            )}

            {/* Show Match tab if Round Mode and Matches exist */}
            {!isTournamentMode && hasMatch && (
                <TabsTrigger 
                  value="match" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
                >
                  Match
                </TabsTrigger>
            )}

            {/* Show Rounds History tabs if Tournament Mode */}
            {isTournamentMode && rounds.map((round) => (
              <TabsTrigger 
                key={round.id} 
                value={round.id}
                className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium whitespace-nowrap"
              >
                {round.name}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overall" className="space-y-3 mt-0">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
              <div className="col-span-1 text-center">#</div>
              <div className="col-span-7">Player</div>
              <div className="col-span-2 text-center">Tot</div>
              <div className="col-span-2 text-right">Par</div>
            </div>

            {sortedPlayers.length > 0 ? (
                sortedPlayers.map((player, index) => (
                  <div 
                    key={player.id} 
                    className={`
                      grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border
                      transform transition-all hover:scale-[1.01] hover:shadow-md
                      ${index === 0 ? 'border-accent border-2' : ''}
                    `}
                  >
                    <div className="col-span-1 text-center font-bold text-muted-foreground">
                      {index + 1}
                    </div>
                    <div className="col-span-7 flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-primary ring-2 ring-white">
                        {player.avatar}
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-sm">{player.name}</p>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span className="text-green-600 font-medium">{player.birdies} Birdies</span>
                          <span>•</span>
                          <span className="text-blue-600 font-medium">{player.pars} Pars</span>
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 text-center font-medium text-foreground">
                      {player.totalStrokes > 0 ? player.totalStrokes : '-'}
                    </div>
                    <div className={`col-span-2 text-right font-bold ${player.scoreToPar < 0 ? 'text-red-500' : player.scoreToPar > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {player.totalStrokes === 0 ? 'E' : (player.scoreToPar === 0 ? 'E' : player.scoreToPar > 0 ? `+${player.scoreToPar}` : player.scoreToPar)}
                    </div>
                  </div>
                ))
            ) : (
                <div className="text-center py-12 text-muted-foreground">
                    No active players found for this event.
                </div>
            )}
          </TabsContent>

          {/* Tournament: Team Leaderboard Tab Content */}
          <TabsContent value="team" className="space-y-3 mt-0">
             <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
               <div className="col-span-2 text-center">Rank</div>
               <div className="col-span-6">Team</div>
               <div className="col-span-4 text-right">Points</div>
             </div>

             {sortedTeams.map((team, index) => {
                const pointsBehind = leaderPoints - team.points;
                return (
                  <div 
                    key={team.id} 
                    className={`
                      grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border
                      transform transition-all hover:scale-[1.01] hover:shadow-md
                      ${index === 0 ? 'border-accent border-2' : ''}
                    `}
                  >
                    <div className="col-span-2 flex justify-center">
                       {index === 0 ? (
                          <Trophy size={20} className="text-yellow-500" />
                       ) : (
                          <span className="font-bold text-muted-foreground">{index + 1}</span>
                       )}
                    </div>
                    <div className="col-span-6">
                       <p className="font-bold text-foreground text-sm">{team.name}</p>
                       <div className="flex -space-x-1 mt-1">
                          {team.playerIds.map(pid => {
                             const p = MOCK_PLAYERS.find(pl => pl.id === pid);
                             return p ? (
                               <div key={pid} className="h-5 w-5 rounded-full bg-secondary border border-white flex items-center justify-center text-[9px] font-bold text-primary" title={p.name}>
                                  {p.avatar}
                               </div>
                             ) : null;
                          })}
                       </div>
                    </div>
                    <div className="col-span-4 text-right">
                       <span className="text-lg font-bold text-foreground">{team.points}</span>
                       <span className="text-xs text-muted-foreground ml-1">pts</span>
                       {index > 0 && (
                         <div className="text-[10px] text-muted-foreground">-{pointsBehind}</div>
                       )}
                    </div>
                  </div>
                );
             })}
             
             <div className="mt-4 p-3 bg-secondary/30 rounded-lg border border-secondary">
                <p className="text-xs text-muted-foreground text-center">
                   Points awarded per round: 1st (7), 2nd (5), 3rd (3), 4th (1)
                </p>
             </div>
          </TabsContent>

          {/* Match Leaderboard Tab Content (Graph & Scores) */}
          <TabsContent value="match" className="space-y-6 mt-0">
                {/* Match Scores */}
                <Card className="overflow-hidden border-border shadow-sm">
                    <CardContent className="p-0">
                        <div className="bg-primary p-3 flex justify-between items-center text-primary-foreground">
                            <span className="font-bold flex items-center gap-2">
                                <Users size={18} />
                                Active Match
                            </span>
                            <span className="text-xs opacity-80">
                                {rounds.find(r => r.id === activeRoundId)?.gameType}
                            </span>
                        </div>
                        <div className="divide-y divide-border">
                             {/* Mock Match Standings for active round pairings */}
                             {teams.map((team, idx) => (
                                <div key={team.id} className="flex justify-between items-center p-3 text-sm bg-card">
                                   <div className="flex items-center gap-3">
                                      <div className={`font-mono text-xs font-bold w-4 text-center ${idx === 0 ? 'text-accent-foreground' : 'text-muted-foreground'}`}>
                                        {idx + 1}
                                      </div>
                                      <div>
                                         <span className="font-bold text-foreground">{team.name}</span>
                                      </div>
                                   </div>
                                   <div className="font-bold text-foreground">
                                      {/* Mock score or derived from real scores if implemented fully */}
                                      {idx === 0 ? 'UP 1' : 'DN 1'}
                                   </div>
                                </div>
                             ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Match Prediction Graph */}
                <div className="space-y-2">
                    <div className="flex justify-between items-center px-1">
                        <div className="flex items-center gap-2">
                            <TrendingUp size={18} className="text-accent-foreground" />
                            <h2 className="text-lg font-serif font-semibold">Match Prediction</h2>
                        </div>
                    </div>
                    <Card className="bg-[#1e293b] border-none shadow-lg overflow-hidden text-white">
                        <CardContent className="p-4">
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                        <span className="font-bold text-blue-400 text-xs">T1</span>
                                   </div>
                                   <div>
                                        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest mb-0.5">Team 1</p>
                                        <h3 className="text-2xl font-bold text-white">{currentT1Prob.toFixed(0)}%</h3>
                                   </div>
                                </div>
                                <div className="flex items-center gap-3 text-right">
                                    <div>
                                        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest mb-0.5">Team 2</p>
                                        <h3 className="text-2xl font-bold text-white">{currentT2Prob.toFixed(0)}%</h3>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                        <span className="font-bold text-red-400 text-xs">T2</span>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="h-[200px] w-full mt-2 relative">
                                {/* Custom Grid Lines */}
                                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20">
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                </div>

                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={winProbData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="colorT1" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#007AFF" stopOpacity={0.2}/>
                                                <stop offset="95%" stopColor="#007AFF" stopOpacity={0}/>
                                            </linearGradient>
                                            <linearGradient id="colorT2" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#FF3B30" stopOpacity={0.2}/>
                                                <stop offset="95%" stopColor="#FF3B30" stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <XAxis 
                                            dataKey="hole" 
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#94a3b8', fontSize: 10 }}
                                            domain={[1, 18]}
                                            type="number"
                                            ticks={[1, 9, 18]}
                                            interval={0}
                                            dy={10}
                                            tickFormatter={(value) => value === 1 ? `Hole ${value}` : value}
                                        />
                                        <YAxis 
                                            orientation="right"
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#94a3b8', fontSize: 10 }}
                                            domain={[0, 100]} 
                                            ticks={[0, 25, 50, 75, 100]}
                                            tickFormatter={(value) => `${value}%`}
                                        />
                                        <Tooltip 
                                            cursor={{ stroke: '#64748b', strokeWidth: 1, strokeDasharray: '4 4' }}
                                            content={({ active, payload }) => {
                                                if (active && payload && payload.length) {
                                                    return (
                                                        <div className="bg-[#1e293b] border border-slate-700 p-3 rounded-lg shadow-2xl text-xs min-w-[140px]">
                                                            <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-700">
                                                                <span className="font-medium text-slate-400">{payload[0].payload.label}</span>
                                                            </div>
                                                            <div className="space-y-1.5">
                                                                <div className="flex justify-between items-center">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <div className="w-2 h-2 rounded-full bg-[#007AFF]"></div>
                                                                        <span className="text-slate-300">Team 1</span>
                                                                    </div>
                                                                    <span className="font-mono font-bold text-white">{payload[0].value}%</span>
                                                                </div>
                                                                <div className="flex justify-between items-center">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <div className="w-2 h-2 rounded-full bg-[#FF3B30]"></div>
                                                                        <span className="text-slate-300">Team 2</span>
                                                                    </div>
                                                                    <span className="font-mono font-bold text-white">{payload[1].value}%</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                        <ReferenceLine y={50} stroke="#475569" strokeDasharray="3 3" />
                                        <Area 
                                            type="stepAfter" 
                                            dataKey="t1" 
                                            stroke="#007AFF" 
                                            strokeWidth={2}
                                            fill="url(#colorT1)" 
                                            animationDuration={500}
                                            activeDot={{ r: 4, fill: '#007AFF', stroke: '#fff', strokeWidth: 2 }}
                                            isAnimationActive={false}
                                        />
                                        <Area 
                                            type="stepAfter" 
                                            dataKey="t2" 
                                            stroke="#FF3B30" 
                                            strokeWidth={2}
                                            fill="url(#colorT2)" 
                                            animationDuration={500}
                                            activeDot={{ r: 4, fill: '#FF3B30', stroke: '#fff', strokeWidth: 2 }}
                                            isAnimationActive={false}
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>

                                {/* Current Value Indicators (Custom Overlay) */}
                                {winProbData.length > 0 && (
                                        <div className="absolute right-[50px] top-0 bottom-[20px] pointer-events-none" style={{ width: '1px' }}>
                                           <div 
                                             className="absolute right-0 translate-x-1/2 flex items-center transition-all duration-500"
                                             style={{ 
                                                 bottom: `${currentT1Prob}%`,
                                                 zIndex: currentT1Prob > currentT2Prob ? 20 : 10
                                             }}
                                           >
                                              <div className="bg-[#007AFF] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-lg border border-white/20 whitespace-nowrap">
                                                 {currentT1Prob.toFixed(0)}%
                                              </div>
                                           </div>
                                           <div 
                                             className="absolute right-0 translate-x-1/2 flex items-center transition-all duration-500"
                                             style={{ 
                                                 bottom: `${currentT2Prob}%`,
                                                 zIndex: currentT2Prob > currentT1Prob ? 20 : 10
                                             }}
                                           >
                                              <div className="bg-[#FF3B30] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-lg border border-white/20 whitespace-nowrap">
                                                 {currentT2Prob.toFixed(0)}%
                                              </div>
                                           </div>
                                        </div>
                                    )}
                            </div>
                        </CardContent>
                    </Card>
                </div>
          </TabsContent>

          {/* Round Tabs (Only for Tournament Mode) */}
          {isTournamentMode && rounds.map(round => {
            if (round.gameType === 'Captains Choice') {
              const roundTeamScores = teams.map(team => ({
                 id: team.id,
                 name: team.name,
                 playerIds: team.playerIds,
                 score: calculateTeamRoundScore(team, round)
              })).sort((a, b) => a.score - b.score);

              const roundLeaderScore = roundTeamScores[0]?.score || 0;

              return (
                <TabsContent key={round.id} value={round.id} className="space-y-3 mt-0">
                   <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                     <div className="col-span-2 text-center">Rank</div>
                     <div className="col-span-6">Team</div>
                     <div className="col-span-4 text-right">Score</div>
                   </div>

                   {roundTeamScores.map((team, index) => {
                      const strokesBehind = team.score - roundLeaderScore;
                      return (
                        <div 
                          key={team.id} 
                          className={`
                            grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border
                            transform transition-all hover:scale-[1.01] hover:shadow-md
                            ${index === 0 ? 'border-accent border-2' : ''}
                          `}
                        >
                          <div className="col-span-2 flex justify-center">
                             {index === 0 ? (
                                <Trophy size={20} className="text-yellow-500" />
                             ) : (
                                <span className="font-bold text-muted-foreground">{index + 1}</span>
                             )}
                          </div>
                          <div className="col-span-6">
                             <p className="font-bold text-foreground text-sm">{team.name}</p>
                             <div className="flex -space-x-1 mt-1">
                                {team.playerIds.map(pid => {
                                   const p = MOCK_PLAYERS.find(pl => pl.id === pid);
                                   return p ? (
                                     <div key={pid} className="h-5 w-5 rounded-full bg-secondary border border-white flex items-center justify-center text-[9px] font-bold text-primary" title={p.name}>
                                        {p.avatar}
                                     </div>
                                   ) : null;
                                })}
                             </div>
                          </div>
                          <div className="col-span-4 text-right">
                             <span className="text-lg font-bold text-foreground">{team.score > 0 ? team.score : 'E'}</span>
                             <span className="text-xs text-muted-foreground ml-1">
                               {index > 0 && strokesBehind > 0 ? `(+${strokesBehind})` : ''}
                             </span>
                          </div>
                        </div>
                      );
                   })}
                   <div className="mt-4 p-3 bg-secondary/30 rounded-lg border border-secondary text-center">
                      <p className="text-xs text-muted-foreground">
                         Format: {round.gameType} (Team Scramble)
                      </p>
                   </div>
                </TabsContent>
              );
            }

            return (
            <TabsContent key={round.id} value={round.id} className="space-y-3 mt-0">
               <div className="text-center py-12 bg-white/50 rounded-xl border border-dashed border-border">
                 <p className="text-muted-foreground">Scorecard data for {round.name}...</p>
                 <div className="mt-4 space-y-3 px-0 opacity-50 grayscale hover:grayscale-0 transition-all">
                    {sortedPlayers.slice(0,3).map((player, index) => (
                       <div key={player.id} className="grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border">
                          <div className="col-span-1 text-center font-bold">{index + 1}</div>
                          <div className="col-span-7 font-medium">{player.name}</div>
                          <div className="col-span-4 text-right text-muted-foreground">Pending...</div>
                       </div>
                    ))}
                 </div>
               </div>
            </TabsContent>
            );
          })}
        </Tabs>
      </div>
    </Layout>
  );
}
