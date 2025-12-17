import React, { useState, useMemo, useEffect } from 'react';
import Layout from '@/components/layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MOCK_PLAYERS, MOCK_SCORES, MOCK_COURSE, MOCK_COURSES } from '@/lib/mockData';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronUp, Minus, Users, Trophy, TrendingUp, PlayCircle, Crown, Target, Calendar } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { Card, CardContent } from '@/components/ui/card';
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

// Import components from Games page for summary
import { 
    GameRulesContent, 
    SideBetRulesContent, 
    MiniGameRulesContent 
} from '@/pages/games';

// Import MatchupWizard to reuse
import { MatchupWizard } from '@/components/matchup-wizard';

// Helper to get player image or fallback
const getPlayerImage = (player: typeof MOCK_PLAYERS[0]) => {
    // 1. Use uploaded image if available
    if (player.image) return player.image;
    
    // 2. Fallback to null (will use Initials)
    return null;
};

// Shared helper for match status
const calculateMatchStatus = (match: any, activeRound: any, scores: Record<string, number>) => {
    if (!activeRound || !match) return { status: 'tied', text: 'VS', holesPlayed: 0, diff: 0, t1Wins: 0, t2Wins: 0 };

    let holesPlayed = 0;
    // Track Cumulative Stroke Difference (Net Score)
    // Positive = T1 Leading (T1 Total < T2 Total) -> wait, lower is better in golf.
    // If T1 Total (3) < T2 Total (5), T1 is leading by 2.
    // Let's use: netStrokeDiff = T2_Total - T1_Total.
    // If Positive: T1 is winning (T2 has more strokes).
    // If Negative: T2 is winning (T1 has more strokes).
    let netStrokeDiff = 0;

    for (let i = 1; i <= 18; i++) {
        // Check if ALL players in the match have a score for this hole
        const allPlayers = [...match.team1PlayerIds, ...match.team2PlayerIds];
        const allHaveScores = allPlayers.every(pid => scores[`${activeRound.id}-${pid}-${i}`] !== undefined);

        if (!allHaveScores) break; // Stop checking holes if not everyone has finished this one

        let t1Score: number | null = null;
        let t2Score: number | null = null;
        
        if (activeRound.gameType === '2v2') {
             // Aggregate (Sum)
             const t1Vals = match.team1PlayerIds.map((pid: string) => scores[`${activeRound.id}-${pid}-${i}`]).filter((s: number) => s !== undefined);
             const t2Vals = match.team2PlayerIds.map((pid: string) => scores[`${activeRound.id}-${pid}-${i}`]).filter((s: number) => s !== undefined);
             if (t1Vals.length === 2) t1Score = t1Vals.reduce((a: number, b: number) => a + b, 0);
             if (t2Vals.length === 2) t2Score = t2Vals.reduce((a: number, b: number) => a + b, 0);
        } else {
             // Best Ball (Two Ball) or Default
             const t1Vals = match.team1PlayerIds.map((pid: string) => scores[`${activeRound.id}-${pid}-${i}`]).filter((s: number) => s !== undefined);
             const t2Vals = match.team2PlayerIds.map((pid: string) => scores[`${activeRound.id}-${pid}-${i}`]).filter((s: number) => s !== undefined);
             if (t1Vals.length > 0) t1Score = Math.min(...t1Vals);
             if (t2Vals.length > 0) t2Score = Math.min(...t2Vals);
        }

        if (t1Score !== null && t2Score !== null) {
            holesPlayed++;
            // Add difference to net total
            // If T1=3, T2=5 -> T2 - T1 = 2. Positive means T1 is ahead by 2 strokes.
            netStrokeDiff += (t2Score - t1Score);
        }
    }

    const diff = Math.abs(netStrokeDiff);
    let status = 'tied';
    let text = holesPlayed > 0 ? `THRU ${holesPlayed}` : 'VS';

    if (netStrokeDiff > 0) {
        status = 't1';
        text = `THRU ${holesPlayed}`;
    } else if (netStrokeDiff < 0) {
        status = 't2';
        text = `THRU ${holesPlayed}`;
    }

    return { status, text, holesPlayed, diff, t1Wins: 0, t2Wins: 0 }; // Wins not used for status anymore
};

const PairingsBox = ({ matches, activeRound, scores }: { matches: any[], activeRound: any, scores: Record<string, number> }) => {
    const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

    // Default to first match selected if available
    useEffect(() => {
        if (matches.length > 0 && !selectedMatchId) {
            setSelectedMatchId(matches[0].id);
        }
    }, [matches]);

    const activeMatch = matches.find(m => m.id === selectedMatchId) || matches[0];

    const getPlayer = (id: string) => MOCK_PLAYERS.find(p => p.id === id);

    return (
        <div className="w-full rounded-xl overflow-hidden shadow-sm border border-border mt-6 bg-card">
            <div className="bg-emerald-700 p-3 text-center">
                <span className="font-serif font-bold tracking-widest text-sm uppercase text-white">Matchup Scoreboard</span>
            </div>

            <div className="p-4">
                {/* Pairings List */}
                <div className="space-y-3">
                    {matches
                        .map(match => {
                            const statusData = calculateMatchStatus(match, activeRound, scores);
                            return { match, ...statusData };
                        })
                        .sort((a, b) => {
                            // Sort by status: Decided (T1/T2) > Tied
                            // Then by magnitude of lead
                            
                            const getScore = (item: any) => {
                                if (item.status === 'tied') return 0;
                                return item.diff;
                            };
                            
                            // If one is tied and other is not, the non-tied one comes first
                            if (a.status === 'tied' && b.status !== 'tied') return 1;
                            if (a.status !== 'tied' && b.status === 'tied') return -1;
                            
                            // Both decided or both tied. Sort by diff (descending)
                            return getScore(b) - getScore(a);
                        })
                        .map(({ match, status, text, diff }) => {
                        const isSelected = selectedMatchId === match.id;
                        
                        // Sorting Logic for Display:
                        // If Team 2 is winning (status === 't2'), we want them on the LEFT (First position).
                        // If Team 1 is winning (status === 't1') or tied, Team 1 stays on LEFT.
                        
                        const isT2Winning = status === 't2';
                        
                        // Determine which team goes in Left vs Right slot
                        const leftTeamIds = isT2Winning ? match.team2PlayerIds : match.team1PlayerIds;
                        const rightTeamIds = isT2Winning ? match.team1PlayerIds : match.team2PlayerIds;
                        
                        // Determine styling for Left vs Right slot
                        // If T2 is winning (and is on Left), Left slot gets Red styling.
                        // If T1 is winning (and is on Left), Left slot gets Blue styling.
                        // If Tied (T1 on Left), Left slot is neutral (or we can keep T1 default).
                        
                        let leftStyle = 'bg-card border-border';
                        let rightStyle = 'bg-card border-border';
                        let leftBadge = null;
                        
                        if (status === 't1') {
                            leftStyle = 'bg-blue-50 border-blue-200';
                            leftBadge = { color: 'blue', text: `${diff} UP` };
                        } else if (status === 't2') {
                            // T2 is winning and is on Left
                            leftStyle = 'bg-red-50 border-red-200';
                            leftBadge = { color: 'red', text: `${diff} UP` };
                        }
                        
                        return (
                            <div 
                                key={match.id}
                                onClick={() => setSelectedMatchId(match.id)}
                                className={`
                                    grid grid-cols-12 items-center bg-white shadow-sm border border-border rounded-lg cursor-pointer transition-all duration-300
                                    ${isSelected ? 'ring-2 ring-primary' : 'hover:shadow-md'}
                                `}
                            >
                                {/* LEFT SLOT (Winner or T1) */}
                                <div className={`col-span-5 py-2 pr-2 text-right border-r relative rounded-l-lg overflow-hidden h-full flex flex-col justify-center ${leftStyle}`}>
                                    <div className="flex flex-col justify-center gap-1 relative z-10 pr-2">
                                        {leftTeamIds.map((pid: string) => {
                                            const player = getPlayer(pid);
                                            if (!player) return null;
                                            const img = getPlayerImage(player);
                                            return (
                                                <div key={pid} className="flex items-center justify-end gap-2">
                                                    <span className="font-bold text-slate-800 text-xs sm:text-sm uppercase tracking-wider truncate">
                                                        {player.name}
                                                    </span>
                                                    <Avatar className="h-6 w-6 sm:h-8 sm:w-8 border border-border">
                                                        {img ? (
                                                            <AvatarImage src={img} alt={player.name} />
                                                        ) : null}
                                                        <AvatarFallback className="text-[10px] bg-secondary text-primary font-bold">
                                                            {player.avatar || player.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    
                                    {/* Score Indicator for Left Slot */}
                                    {leftBadge && (
                                        <div className={`absolute top-0 bottom-0 right-0 w-16 flex items-center justify-center border-l z-0 
                                            ${leftBadge.color === 'blue' ? 'bg-blue-100/50 border-blue-200' : 'bg-red-100/50 border-red-200'}`}>
                                            <span className={`font-bold text-xs sm:text-sm whitespace-nowrap transform -translate-x-8
                                                ${leftBadge.color === 'blue' ? 'text-blue-700' : 'text-red-700'}`}>
                                                {leftBadge.text}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Center Badge (VS or THRU) */}
                                <div className="col-span-2 flex justify-center items-center h-full bg-card border-x border-dashed border-border py-2">
                                    <div className="font-bold text-slate-800 text-[10px] bg-secondary/50 px-2 py-1 rounded-full whitespace-nowrap">
                                        {text}
                                    </div>
                                </div>

                                {/* RIGHT SLOT (Loser or T2) */}
                                <div className={`col-span-5 py-2 pl-2 text-left border-l relative rounded-r-lg overflow-hidden h-full flex flex-col justify-center ${rightStyle}`}>
                                    <div className="flex flex-col justify-center gap-1 relative z-10 pl-2"> 
                                        {rightTeamIds.map((pid: string) => {
                                            const player = getPlayer(pid);
                                            if (!player) return null;
                                            const img = getPlayerImage(player);
                                            return (
                                                <div key={pid} className="flex items-center justify-start gap-2">
                                                    <Avatar className="h-6 w-6 sm:h-8 sm:w-8 border border-border">
                                                        {img ? (
                                                            <AvatarImage src={img} alt={player.name} />
                                                        ) : null}
                                                        <AvatarFallback className="text-[10px] bg-secondary text-primary font-bold">
                                                            {player.avatar || player.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <span className="font-bold text-slate-800 text-xs sm:text-sm uppercase tracking-wider truncate">
                                                        {player.name}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default function Leaderboard() {
  const { 
    rounds, 
    teams, 
    scores, 
    tournamentSetup, 
    activeRoundId, 
    invitations, 
    pairings, 
    roundStatus,
    miniGameSettings,
    driveDistances,
    closestPinDistances,
    lostBalls
  } = useData();

  const [expandedPlayerIds, setExpandedPlayerIds] = useState<Set<string>>(new Set());

  const togglePlayer = (id: string, e?: React.MouseEvent) => {
      e?.stopPropagation();
      setExpandedPlayerIds(prev => {
          const newSet = new Set(prev);
          if (newSet.has(id)) {
              newSet.delete(id);
          } else {
              newSet.add(id);
          }
          return newSet;
      });
  };

  const expandPlayer = (id: string) => {
      setExpandedPlayerIds(prev => {
          const newSet = new Set(prev);
          if (!newSet.has(id)) {
              newSet.add(id);
          }
          return newSet;
      });
  };

  const [activeTab, setActiveTab] = useState("overall");

  // --- Determine Mode ---
  const isTournamentMode = tournamentSetup.status === 'active';
  const isRoundActive = activeRoundId && roundStatus[activeRoundId] === 'active';
  
  const currentMiniGameSettings = miniGameSettings[activeRoundId] || { master: false, games: {} };
  const showMiniGames = currentMiniGameSettings.master;

  // --- Mini Games Leaderboard Logic ---
  const miniGamePoints: Record<string, number> = {};
  MOCK_PLAYERS.forEach(p => miniGamePoints[p.id] = 0);

  // Calculate scores only if we have active round or tournament
  const roundsToCalc = isTournamentMode ? rounds : (activeRoundId ? [rounds.find(r => r.id === activeRoundId)].filter(Boolean) as typeof rounds : []);

  roundsToCalc.forEach(round => {
      const course = MOCK_COURSES.find(c => c.id === round.courseId);
      if (!course) return;

      // Longest Drive
      const ldSettings = miniGameSettings[round.id]?.games['longest-drive'];
      if (ldSettings?.enabled) {
          const participants = ldSettings.participants;
          course.holes.forEach(hole => {
              if (hole.par === 5) {
                  let maxDist = 0;
                  MOCK_PLAYERS.forEach(p => {
                      if (participants && !participants.includes(p.id)) return;
                      const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                      if (dist > maxDist) maxDist = dist;
                  });
                  if (maxDist > 0) {
                      MOCK_PLAYERS.forEach(p => {
                          if (participants && !participants.includes(p.id)) return;
                          const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                          if (dist === maxDist) miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) + 1;
                      });
                  }
              }
          });
      }

      // Closest Pin
      const cpSettings = miniGameSettings[round.id]?.games['closest-pin'];
      if (cpSettings?.enabled) {
          const participants = cpSettings.participants;
          course.holes.forEach(hole => {
              if (hole.par === 3) {
                  let minDist = Infinity;
                  let hasValidEntry = false;
                  MOCK_PLAYERS.forEach(p => {
                      if (participants && !participants.includes(p.id)) return;
                      const dist = closestPinDistances[`${round.id}-${p.id}-${hole.number}`];
                      if (dist !== undefined && dist !== null) {
                          hasValidEntry = true;
                          if (dist < minDist) minDist = dist;
                      }
                  });
                  if (hasValidEntry) {
                      MOCK_PLAYERS.forEach(p => {
                          if (participants && !participants.includes(p.id)) return;
                          const dist = closestPinDistances[`${round.id}-${p.id}-${hole.number}`];
                          if (dist !== undefined && dist !== null && dist === minDist) {
                              miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) + 3;
                          }
                      });
                  }
              }
          });
      }

      // Lost Balls
      const lbSettings = miniGameSettings[round.id]?.games['lost-balls'];
      if (lbSettings?.enabled) {
          const participants = lbSettings.participants;
          course.holes.forEach(hole => {
               MOCK_PLAYERS.forEach(p => {
                   if (participants && !participants.includes(p.id)) return;
                   const count = lostBalls[`${round.id}-${p.id}-${hole.number}`] || 0;
                   if (count > 0) {
                       miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) - (count * 0.25);
                   }
               });
          });
      }
  });

  const sortedMiniGameLeaders = Object.entries(miniGamePoints)
      .map(([playerId, score]) => ({
          player: MOCK_PLAYERS.find(p => p.id === playerId)!,
          score
      }))
      .filter(item => item.score !== 0) // Only show players with points? Or all? Let's show all involved or non-zero.
      .sort((a, b) => b.score - a.score);
  
  // If neither is active, show empty state
  if (!isTournamentMode && !isRoundActive) {
      return (
        <Layout>
            <div className="p-6 pt-8 pb-24 flex flex-col items-center justify-center min-h-[80vh] text-center space-y-6">
                <div className="bg-secondary/30 p-6 rounded-full">
                    <Trophy size={48} className="text-muted-foreground opacity-50" />
                </div>
                <div className="space-y-2 max-w-xs mx-auto">
                    <h1 className="text-2xl font-serif font-bold text-foreground">No Active Event</h1>
                    <p className="text-muted-foreground text-sm">
                        There is currently no active round or tournament in progress. Start a game to see the leaderboard.
                    </p>
                </div>
                
                <Link href="/play">
                    <Button size="lg" className="gap-2 font-bold shadow-lg hover:shadow-xl transition-all">
                        <PlayCircle size={20} />
                        Start a Round or Tournament
                    </Button>
                </Link>
            </div>
        </Layout>
      );
  }

  const headerTitle = isTournamentMode ? "Tournament Leaderboard" : "Round Leaderboard";
  
  // --- Filter Players ---
  const activePlayers = useMemo(() => {
    if (isTournamentMode) {
      const teamPlayerIds = new Set(teams.flatMap(t => t.playerIds));
      if (teamPlayerIds.size === 0) return MOCK_PLAYERS; 
      return MOCK_PLAYERS.filter(p => teamPlayerIds.has(p.id));
    } else {
      const currentRoundId = activeRoundId || rounds[0]?.id;
      const roundInvites = invitations[currentRoundId] || {};
      const acceptedIds = Object.keys(roundInvites).filter(pid => roundInvites[pid] === 'accepted');
      
      if (acceptedIds.length === 0) {
          return MOCK_PLAYERS; 
      }
      
      return MOCK_PLAYERS.filter(p => acceptedIds.includes(p.id));
    }
  }, [isTournamentMode, teams, invitations, activeRoundId, rounds]);

  // --- Match Logic (for Round Mode) ---
  const activeRoundMatches = pairings[activeRoundId] || [];
  const hasMatch = activeRoundMatches.length > 0;
  
  // Dynamic Match Prediction Data based on active scores
  const [winProbData, setWinProbData] = useState<any[]>([]);

  useEffect(() => {
      // Logic to generate graph data based on actual scores
      // 1. Check if any scores exist for the active match
      // If no scores, return flat line at start
      
      const activeMatch = activeRoundMatches[0]; // Assuming one match for now or just taking first
      if (!activeMatch) {
          // No match, default placeholder
          setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
          return;
      }

      // Check for scores
      const activeRound = rounds.find(r => r.id === activeRoundId);
      const course = MOCK_COURSES.find(c => c.id === activeRound?.courseId);
      
      if (!activeRound || !course) {
           setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
           return;
      }

      const allPlayers = [...activeMatch.team1PlayerIds, ...activeMatch.team2PlayerIds];
      
      // Calculate status hole by hole
      const dataPoints = [{ hole: 1, t1: 50, t2: 50, label: 'Start' }];
      let currentT1Prob = 50;
      let holesPlayed = 0;

      // Iterate 1-18
      for (let i = 1; i <= 18; i++) {
          // Check if hole is "completed" - Require ALL players to have a score
          // Consistent with PairingsBox logic
          const allPlayers = [...activeMatch.team1PlayerIds, ...activeMatch.team2PlayerIds];
          const allHaveScores = allPlayers.every(pid => scores[`${activeRoundId}-${pid}-${i}`] !== undefined);

          if (!allHaveScores) break; // Stop processing if not everyone has finished this hole

          let t1Score: number | null = null;
          let t2Score: number | null = null;
          
          // Get best score for T1
          const t1Scores = activeMatch.team1PlayerIds.map(pid => scores[`${activeRoundId}-${pid}-${i}`]).filter(s => s !== undefined);
          if (t1Scores.length > 0) t1Score = Math.min(...t1Scores);

          // Get best score for T2
          const t2Scores = activeMatch.team2PlayerIds.map(pid => scores[`${activeRoundId}-${pid}-${i}`]).filter(s => s !== undefined);
          if (t2Scores.length > 0) t2Score = Math.min(...t2Scores);

          if (t1Score !== null && t2Score !== null) {
              holesPlayed++;
              // Hole finished
              if (t1Score < t2Score) {
                  // T1 Win
                  currentT1Prob = Math.min(95, currentT1Prob + 5);
              } else if (t2Score < t1Score) {
                  // T2 Win
                  currentT1Prob = Math.max(5, currentT1Prob - 5);
              }
              // Tie = no change (or maintain momentum?) - let's keep it flat on ties

              dataPoints.push({
                  hole: i + 1, // Point is for the NEXT hole start or end of this one
                  t1: currentT1Prob,
                  t2: 100 - currentT1Prob,
                  label: `Hole ${i}`
              });
          } else {
              // Hole not played yet
              break;
          }
      }
      
      if (holesPlayed === 0) {
          // If no holes played, just show flat line at 50% for hole 1
          setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
      } else {
          setWinProbData(dataPoints);
      }

  }, [activeRoundMatches, scores, activeRoundId, rounds]);

  const currentT1Prob = winProbData[winProbData.length - 1]?.t1 || 50;
  const currentT2Prob = winProbData[winProbData.length - 1]?.t2 || 50;

  // --- Helper to calculate total score and score to par ---
  const getPlayerStats = (playerId: string) => {
    let totalStrokes = 0;
    let currentTotalPar = 0;
    let pars = 0;
    let birdies = 0;

    const roundsToCount = isTournamentMode 
        ? rounds.filter(r => r.gameType !== 'Captains Choice') 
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
            
            {isTournamentMode && (
                <TabsTrigger 
                  value="team" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
                >
                  Team
                </TabsTrigger>
            )}

            {!isTournamentMode && hasMatch && (
                <TabsTrigger 
                  value="match" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
                >
                  Match
                </TabsTrigger>
            )}

            {isTournamentMode && rounds.map((round) => (
              <TabsTrigger 
                key={round.id} 
                value={round.id}
                className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium whitespace-nowrap"
              >
                {round.name}
              </TabsTrigger>
            ))}

            {showMiniGames && (
                <TabsTrigger 
                  value="mini-games" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium whitespace-nowrap"
                >
                  Mini Games
                </TabsTrigger>
            )}

            <TabsTrigger 
              value="games-summary" 
              className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium whitespace-nowrap"
            >
              Games Summary
            </TabsTrigger>
          </TabsList>

          <TabsContent value="mini-games" className="mt-0 space-y-3">
             <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
               <div className="col-span-2 text-center">Rank</div>
               <div className="col-span-7">Player</div>
               <div className="col-span-3 text-right">Points</div>
             </div>
             
             {sortedMiniGameLeaders.length > 0 ? (
                 sortedMiniGameLeaders.map((item, index) => (
                   <div 
                     key={item.player.id} 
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
                     <div className="col-span-7 flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-primary ring-2 ring-white">
                           {item.player.avatar}
                        </div>
                        <p className="font-bold text-foreground text-sm">{item.player.name}</p>
                     </div>
                     <div className="col-span-3 text-right">
                        <span className="text-lg font-bold text-foreground">{item.score.toFixed(2)}</span>
                        <span className="text-xs text-muted-foreground ml-1">pts</span>
                     </div>
                   </div>
                 ))
             ) : (
                 <div className="text-center py-12 text-muted-foreground">
                    No mini game activity yet.
                 </div>
             )}
          </TabsContent>

          <TabsContent value="games-summary" className="mt-0">
             <Card>
                <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <Trophy size={18} className="text-accent-foreground" />
                            <h2 className="text-lg font-serif font-semibold">Games Summary</h2>
                        </div>
                    </div>
                    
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
                </CardContent>
             </Card>
          </TabsContent>

          <TabsContent value="overall" className="space-y-3 mt-0">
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
                    onClick={() => expandPlayer(player.id)}
                    className={`
                      grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border cursor-pointer
                      transform transition-all hover:scale-[1.01] hover:shadow-md
                      ${index === 0 ? 'border-accent border-2' : ''}
                      ${expandedPlayerIds.has(player.id) ? 'bg-secondary/10 ring-1 ring-primary' : ''}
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
                        <div className="flex items-center gap-2">
                            <p className="font-bold text-foreground text-sm">{player.name}</p>
                            <div onClick={(e) => togglePlayer(player.id, e)} className="p-1 -m-1 hover:bg-black/5 rounded-full transition-colors cursor-pointer">
                                {expandedPlayerIds.has(player.id) ? <ChevronUp size={14} className="text-muted-foreground"/> : <ChevronDown size={14} className="text-muted-foreground"/>}
                            </div>
                        </div>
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

                    {/* Expanded Scorecard View */}
                    {expandedPlayerIds.has(player.id) && (
                        <div className="col-span-12 mt-2 pt-2 animate-in slide-in-from-top-2 duration-200">
                             {/* Green Strip: Score & Holes - Replicated from Scorecard Tab */}
                             <div className="flex items-center bg-green-50/80 border-y border-green-100 p-2 overflow-hidden rounded-lg">
                                {/* Score Stat */}
                                <div className="flex flex-col justify-center items-center px-4 border-r border-green-200/50 shrink-0 min-w-[80px]">
                                    <span className="text-xs text-green-800 font-semibold uppercase tracking-wider">Score</span>
                                    <span className="text-xl font-bold text-foreground">
                                        {player.totalStrokes > 0 ? player.totalStrokes : '-'}
                                    </span>
                                </div>

                                {/* Scrollable Holes */}
                                <div className="flex-1 overflow-x-auto no-scrollbar items-center flex h-full pl-3">
                                    <div className="flex gap-2 pr-2">
                                    {(() => {
                                        // Get course for active round
                                        const activeRound = rounds.find(r => r.id === activeRoundId);
                                        const course = MOCK_COURSES.find(c => c.id === activeRound?.courseId);
                                        
                                        if (!course) return <div className="text-xs text-muted-foreground">No course data</div>;

                                        return course.holes.map((h, idx) => {
                                            const scoreKey = `${activeRoundId}-${player.id}-${h.number}`;
                                            const score = scores[scoreKey];
                                            
                                            let bgClass = "bg-white";
                                            let textClass = "text-muted-foreground";
                                            
                                            if (score) {
                                                const diff = score - h.par;
                                                if (diff < 0) { bgClass = "bg-red-100 border-red-200"; textClass = "text-red-700 font-bold"; }
                                                else if (diff > 0) { bgClass = "bg-slate-100 border-slate-200"; textClass = "text-slate-700 font-bold"; }
                                                else { bgClass = "bg-white border-border"; textClass = "text-foreground font-bold"; }
                                            } else {
                                                bgClass = "bg-white/60 border-transparent";
                                            }

                                            return (
                                                <div 
                                                    key={h.number} 
                                                    className={`
                                                        flex flex-col items-center justify-center w-8 h-10 rounded border text-xs transition-all
                                                        ${bgClass}
                                                    `}
                                                >
                                                    <span className="text-[8px] text-muted-foreground uppercase opacity-70">{h.number}</span>
                                                    <span className={textClass}>{score || '-'}</span>
                                                </div>
                                            );
                                        });
                                    })()}
                                    </div>
                                </div>
                             </div>
                        </div>
                    )}
                  </div>
                ))
            ) : (
                <div className="text-center py-12 text-muted-foreground">
                    No active players found for this event.
                </div>
            )}
          </TabsContent>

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

          <TabsContent value="match" className="space-y-6 mt-0">
                {/* Active Match Card - Now using EXACT scoring logic from PairingsBox */}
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
                             {teams
                                 .sort((a, b) => {
                                     // Calculate status to sort
                                     // NOTE: sorting inside map is inefficient but fine for mockup size
                                     const activeRound = rounds.find(r => r.id === activeRoundId);
                                     if (!activeRoundMatches[0]) return 0;
                                     const { status } = calculateMatchStatus(activeRoundMatches[0], activeRound, scores);
                                     
                                     // If T1 (index 0) winning, T1 on top.
                                     // If T2 (index 1) winning, T2 on top.
                                     // Sort: -1 puts a first.
                                     
                                     // Find sorting logic:
                                     const aIdx = teams.findIndex(t => t.id === a.id);
                                     // const bIdx = teams.findIndex(t => t.id === b.id);
                                     
                                     // If T1 winning (status 't1'), T1 (idx 0) should be first.
                                     if (status === 't1') {
                                         return aIdx === 0 ? -1 : 1;
                                     }
                                     // If T2 winning (status 't2'), T2 (idx 1) should be first.
                                     if (status === 't2') {
                                         return aIdx === 1 ? -1 : 1;
                                     }
                                     // Tie, keep order
                                     return 0;
                                 })
                                 .map((team) => {
                                    // Use shared logic for display
                                    const activeRound = rounds.find(r => r.id === activeRoundId);
                                    const matchStatus = activeRoundMatches[0] ? calculateMatchStatus(activeRoundMatches[0], activeRound, scores) : null;
                                    const originalIdx = teams.findIndex(t => t.id === team.id);
                                    
                                    let statusText = '-';
                                    if (matchStatus) {
                                        if (matchStatus.status === 'tied') {
                                            statusText = 'TIED';
                                        } else if (matchStatus.status === 't1' && originalIdx === 0) {
                                            statusText = `${matchStatus.diff} UP`;
                                        } else if (matchStatus.status === 't2' && originalIdx === 1) {
                                            statusText = `${matchStatus.diff} UP`;
                                        }
                                    }

                                    return (
                                        <div key={team.id} className="flex justify-between items-center p-3 text-sm bg-card">
                                           <div className="flex items-center gap-3">
                                              <div className={`font-mono text-xs font-bold w-4 text-center ${originalIdx === 0 ? 'text-blue-600' : 'text-red-600'}`}>
                                                {originalIdx === 0 ? 'T1' : 'T2'}
                                              </div>
                                              <div>
                                                 <span className="font-bold text-foreground">{team.name}</span>
                                              </div>
                                           </div>
                                           <div className="font-bold text-foreground">
                                              {statusText}
                                           </div>
                                        </div>
                                    );
                                 })}
                        </div>
                    </CardContent>
                </Card>

                {/* New Pairings Box Component */}
                {activeRoundMatches.length > 0 && (
                    <PairingsBox matches={activeRoundMatches} activeRound={rounds.find(r => r.id === activeRoundId)} scores={scores} />
                )}

                <div className="space-y-2">
                    <div className="flex justify-between items-center px-1">
                        <div className="flex items-center gap-2">
                            <TrendingUp size={18} className="text-accent-foreground" />
                            <h2 className="text-lg font-serif font-semibold">Match Prediction</h2>
                        </div>
                    </div>
                    <Card className="border-border shadow-sm overflow-hidden bg-white">
                        <div className="bg-emerald-700 p-3 text-center">
                            <span className="font-serif font-bold tracking-widest text-sm uppercase text-white">Match Forecast</span>
                        </div>
                        <CardContent className="p-4">
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                        <span className="font-bold text-blue-600 text-xs">T1</span>
                                   </div>
                                   <div>
                                        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest mb-0.5">Team 1</p>
                                        <h3 className="text-2xl font-bold text-foreground">{currentT1Prob.toFixed(0)}%</h3>
                                   </div>
                                </div>
                                <div className="flex items-center gap-3 text-right">
                                    <div>
                                        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest mb-0.5">Team 2</p>
                                        <h3 className="text-2xl font-bold text-foreground">{currentT2Prob.toFixed(0)}%</h3>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                        <span className="font-bold text-red-600 text-xs">T2</span>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="h-[200px] w-full mt-2 relative">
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
            {/* --- NEW TAB: GAMES SUMMARY --- */}
            <TabsContent value="games-summary" className="mt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Game Rules Card */}
                    <Card className="shadow-sm border-border overflow-hidden">
                        <div className="bg-primary/5 border-b border-primary/10 p-4 flex items-center gap-2">
                            <Trophy className="w-5 h-5 text-primary" />
                            <span className="font-serif font-bold text-primary">Game Rules</span>
                        </div>
                        <CardContent className="p-6">
                            <GameRulesContent />
                        </CardContent>
                    </Card>

                    {/* Side Bets Card */}
                    <Card className="shadow-sm border-border overflow-hidden">
                        <div className="bg-blue-50 border-b border-blue-100 p-4 flex items-center gap-2">
                            <Users className="w-5 h-5 text-blue-700" />
                            <span className="font-serif font-bold text-blue-700">Side Bets</span>
                        </div>
                        <CardContent className="p-6">
                            <SideBetRulesContent />
                        </CardContent>
                    </Card>

                    {/* Mini Games Card */}
                    <Card className="shadow-sm border-border overflow-hidden md:col-span-2">
                        <div className="bg-orange-50 border-b border-orange-100 p-4 flex items-center gap-2">
                            <Target className="w-5 h-5 text-orange-700" />
                            <span className="font-serif font-bold text-orange-700">Mini Games</span>
                        </div>
                        <CardContent className="p-6">
                            <MiniGameRulesContent />
                        </CardContent>
                    </Card>
                </div>
            </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
