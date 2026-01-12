import React, { useState, useMemo, useEffect } from 'react';
import Layout from '@/components/layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { MOCK_PLAYERS, MOCK_SCORES, MOCK_COURSE, MOCK_COURSES } from '@/lib/mockData';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronUp, Minus, Users, Trophy, TrendingUp, PlayCircle, Crown, Target, Calendar, Info, ChevronRight, FileSpreadsheet, Flag, SearchX } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { Card, CardContent } from '@/components/ui/card';
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { GamesSummaryContent } from '@/components/games-summary-content';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@/lib/userContext';

// Import MatchupWizard to reuse
import { MatchupWizard } from '@/components/matchup-wizard';

type Player = {
  id: string;
  name: string;
  handicap?: number;
  image?: string | null;
  avatar?: string;
  email?: string;
};

// Helper to get player image or fallback
const getPlayerImage = (player: Player | null | undefined) => {
    if (!player) return null;
    // 1. Use uploaded image if available
    if (player.image) return player.image;
    
    // 2. Fallback to null (will use Initials)
    return null;
};

// Shared helper for match status - uses NET scores (adjusted for strokes given)
const calculateMatchStatus = (
    match: any, 
    activeRound: any, 
    scores: Record<string, number>,
    getAdjustedScore?: (roundId: string, playerId: string, holeNumber: number, actualScore: number) => number
) => {
    if (!activeRound || !match) return { status: 'tied', text: 'VS', holesPlayed: 0, diff: 0, t1Wins: 0, t2Wins: 0 };

    let holesPlayed = 0;
    // Track Cumulative Stroke Difference (Net Score)
    // Positive = T1 Leading (T1 Total < T2 Total) -> wait, lower is better in golf.
    // If T1 Total (3) < T2 Total (5), T1 is leading by 2.
    // Let's use: netStrokeDiff = T2_Total - T1_Total.
    // If Positive: T1 is winning (T2 has more strokes).
    // If Negative: T2 is winning (T1 has more strokes).
    let netStrokeDiff = 0;

    // Helper to get score (NET if getAdjustedScore provided, otherwise actual)
    const getScore = (playerId: string, holeNum: number): number | undefined => {
        const actualScore = scores[`${activeRound.id}-${playerId}-${holeNum}`];
        if (actualScore === undefined) return undefined;
        if (getAdjustedScore) {
            return getAdjustedScore(activeRound.id, playerId, holeNum, actualScore);
        }
        return actualScore;
    };

    for (let i = 1; i <= 18; i++) {
        // Check if ALL players in the match have a score for this hole
        const allPlayers = [...match.team1PlayerIds, ...match.team2PlayerIds];
        const allHaveScores = allPlayers.every(pid => scores[`${activeRound.id}-${pid}-${i}`] !== undefined);

        if (!allHaveScores) break; // Stop checking holes if not everyone has finished this one

        let t1Score: number | null = null;
        let t2Score: number | null = null;
        
        if (activeRound.gameType === '2v2') {
             // Aggregate (Sum) - use NET scores
             const t1Vals = match.team1PlayerIds.map((pid: string) => getScore(pid, i)).filter((s): s is number => s !== undefined);
             const t2Vals = match.team2PlayerIds.map((pid: string) => getScore(pid, i)).filter((s): s is number => s !== undefined);
             if (t1Vals.length === 2) t1Score = t1Vals.reduce((a: number, b: number) => a + b, 0);
             if (t2Vals.length === 2) t2Score = t2Vals.reduce((a: number, b: number) => a + b, 0);
        } else {
             // Best Ball (Two Ball) or Default - use NET scores
             const t1Vals = match.team1PlayerIds.map((pid: string) => getScore(pid, i)).filter((s): s is number => s !== undefined);
             const t2Vals = match.team2PlayerIds.map((pid: string) => getScore(pid, i)).filter((s): s is number => s !== undefined);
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

const PairingsBox = ({ matches, activeRound, scores, getAdjustedScore, allPlayers }: { matches: any[], activeRound: any, scores: Record<string, number>, getAdjustedScore?: (roundId: string, playerId: string, holeNumber: number, actualScore: number) => number, allPlayers: Player[] }) => {
    const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

    // Default to first match selected if available
    useEffect(() => {
        if (matches.length > 0 && !selectedMatchId) {
            setSelectedMatchId(matches[0].id);
        }
    }, [matches]);

    const activeMatch = matches.find(m => m.id === selectedMatchId) || matches[0];

    const getPlayer = (id: string) => allPlayers.find(p => p.id === id);

    return (
        <div className="w-full rounded-xl overflow-hidden shadow-sm border border-border mt-6 bg-card">
            <div className="p-4">
                {/* Pairings List */}
                <div className="space-y-3">
                    {matches
                        .map(match => {
                            const statusData = calculateMatchStatus(match, activeRound, scores, getAdjustedScore);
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
    lostBalls,
    getAdjustedScore,
    getStrokesForHole
  } = useData();

  const { currentUser } = useUser();

  const { data: dbPlayers = [] } = useQuery<Player[]>({
    queryKey: ['/api/players'],
    queryFn: async () => {
      const res = await fetch('/api/players');
      if (!res.ok) return [];
      return res.json();
    },
  });

  const allPlayers = useMemo(() => {
    const dbPlayerIds = new Set(dbPlayers.map(p => p.id));
    const mockPlayersNotInDb = MOCK_PLAYERS.filter(p => !dbPlayerIds.has(p.id));
    return [...dbPlayers, ...mockPlayersNotInDb];
  }, [dbPlayers]);

  const [expandedPlayerIds, setExpandedPlayerIds] = useState<Set<string>>(new Set());
  const [selectedPlayerRound, setSelectedPlayerRound] = useState<Record<string, string | null>>({});
  const [selectedMiniGamePlayerId, setSelectedMiniGamePlayerId] = useState<string | null>(null);

  // Helper to get detailed stats for a player
  const getPlayerMiniGameStats = (playerId: string) => {
    let ldWins = 0;
    let cpWins = 0;
    let lbCount = 0;
    
    // We iterate through rounds similar to how points are calculated, but focused on counts
    roundsToCalc.forEach(round => {
        const course = MOCK_COURSES.find(c => c.id === round.courseId);
        if (!course) return;

        // Longest Drive Wins
        course.holes.forEach(hole => {
            if (hole.par === 5) {
                let maxDist = 0;
                allPlayers.forEach(p => {
                    const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                    if (dist > maxDist) maxDist = dist;
                });
                if (maxDist > 0) {
                     const pDist = driveDistances[`${round.id}-${playerId}-${hole.number}`] || 0;
                     if (pDist === maxDist) ldWins++;
                }
            }
        });

        // Closest Pin Wins
        course.holes.forEach(hole => {
            if (hole.par === 3) {
                 let minDist = Infinity;
                 let hasValidEntry = false;
                 allPlayers.forEach(p => {
                      const dist = closestPinDistances[`${round.id}-${p.id}-${hole.number}`];
                      if (dist !== undefined && dist !== null) {
                          hasValidEntry = true;
                          if (dist < minDist) minDist = dist;
                      }
                 });
                 if (hasValidEntry) {
                     const pDist = closestPinDistances[`${round.id}-${playerId}-${hole.number}`];
                     if (pDist !== undefined && pDist !== null && pDist === minDist) {
                         cpWins++;
                     }
                 }
            }
        });

        // Lost Balls Count
        course.holes.forEach(hole => {
            const count = lostBalls[`${round.id}-${playerId}-${hole.number}`] || 0;
            lbCount += count;
        });
    });

    return { ldWins, cpWins, lbCount };
  };

  // Matchups Tab State
  const [matchupsRoundId, setMatchupsRoundId] = useState<string>('');

  // Initialize matchups round selection
  useEffect(() => {
    if (!matchupsRoundId && activeRoundId) {
        setMatchupsRoundId(activeRoundId);
    } else if (!matchupsRoundId && rounds.length > 0) {
        setMatchupsRoundId(rounds[0].id);
    }
  }, [activeRoundId, rounds, matchupsRoundId]);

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

  const togglePlayerRound = (playerId: string, roundId: string) => {
      setSelectedPlayerRound(prev => ({
          ...prev,
          [playerId]: prev[playerId] === roundId ? null : roundId
      }));
  };

  const [activeTab, setActiveTab] = useState("overall");

  // --- Determine Mode ---
  const isTournamentMode = tournamentSetup.status === 'active';
  const isRoundActive = activeRoundId && roundStatus[activeRoundId] === 'active';
  
  // --- Filter Players ---
  const activePlayers = useMemo(() => {
    if (isTournamentMode) {
      const teamPlayerIds = new Set(teams.flatMap(t => t.playerIds));
      if (teamPlayerIds.size === 0) return allPlayers; 
      return allPlayers.filter(p => teamPlayerIds.has(p.id));
    } else {
      const currentRoundId = activeRoundId || rounds[0]?.id;
      const roundInvites = invitations[currentRoundId] || {};
      const acceptedIds = Object.keys(roundInvites).filter(pid => roundInvites[pid] === 'accepted');
      
      if (acceptedIds.length === 0) {
          return allPlayers; 
      }
      
      return allPlayers.filter(p => acceptedIds.includes(p.id));
    }
  }, [isTournamentMode, teams, invitations, activeRoundId, rounds, allPlayers]);

  const currentMiniGameSettings = miniGameSettings[activeRoundId] || { master: false, games: {} };
  // Show mini games tab if ANY round has them enabled (for tournament context) or if the active round has them
  // Or if the tournament setup indicates mini games are enabled
  const showMiniGames = Object.values(miniGameSettings).some(s => s.master) || 
                        Object.values(tournamentSetup.activeMiniGames).some(enabled => enabled) ||
                        Object.values(tournamentSetup.miniGameConfigs).some(enabled => enabled);

  // --- Mini Games Leaderboard Logic ---
  const miniGamePoints: Record<string, number> = {};
  
  // Calculate participant IDs (players involved in at least one mini game)
  const participantIds = new Set<string>();

  // Helper to add participants
  const addParticipants = (participants?: string[]) => {
     if (participants && participants.length > 0) {
         participants.forEach(pid => participantIds.add(pid));
     } else {
         // If "Open to All", add all active players in the tournament/round
         activePlayers.forEach(p => participantIds.add(p.id));
     }
  };

  // Calculate scores only if we have active round or tournament
  const roundsToCalc = isTournamentMode ? rounds : (activeRoundId ? [rounds.find(r => r.id === activeRoundId)].filter(Boolean) as typeof rounds : []);

  roundsToCalc.forEach((round, idx) => {
      const course = MOCK_COURSES.find(c => c.id === round.courseId);
      if (!course) return;

      // Helper to resolve settings (Local vs Tournament)
      const getSettings = (gameId: string) => {
          // 1. Try local state (Standard Play / Scorecard Override)
          const local = miniGameSettings[round.id]?.games[gameId];
          if (local?.enabled) return local;

          // 2. Try tournament setup
          if (isTournamentMode) {
              // Find index of this round in the tournament rounds list
              const rIndex = rounds.findIndex(r => r.id === round.id);
              if (rIndex === -1) return null;

              const key = `${rIndex}-${gameId}`;
              
              // Check specific activation first
              const specificActive = tournamentSetup.activeMiniGames?.[key];
              
              // Check global activation for round (if specific not set)
              const globalActive = tournamentSetup.miniGameConfigs?.[rIndex]; 

              // If specific is explicitly false, it's disabled.
              // If specific is true, enabled.
              // If specific is undefined, fall back to globalActive.
              const isEnabled = specificActive === true || (specificActive === undefined && globalActive === true);

              if (isEnabled) {
                  // Get participants
                  const participants = tournamentSetup.selectedParticipants?.[key];
                  
                  return {
                      enabled: true,
                      participants: participants && participants.length > 0 ? participants : undefined
                  };
              }
          }
          return null;
      };

      // Longest Drive
      const ldSettings = getSettings('longest-drive');
      if (ldSettings?.enabled) {
          addParticipants(ldSettings.participants);
          const participants = ldSettings.participants;
          course.holes.forEach(hole => {
              if (hole.par === 5) {
                  let maxDist = 0;
                  allPlayers.forEach(p => {
                      if (participants && !participants.includes(p.id)) return;
                      const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                      if (dist > maxDist) maxDist = dist;
                  });
                  if (maxDist > 0) {
                      allPlayers.forEach(p => {
                          if (participants && !participants.includes(p.id)) return;
                          const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                          if (dist === maxDist) miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) + 1;
                      });
                  }
              }
          });
      }

      // Closest Pin
      const cpSettings = getSettings('closest-pin');
      if (cpSettings?.enabled) {
          addParticipants(cpSettings.participants);
          const participants = cpSettings.participants;
          course.holes.forEach(hole => {
              if (hole.par === 3) {
                  let minDist = Infinity;
                  let hasValidEntry = false;
                  allPlayers.forEach(p => {
                      if (participants && !participants.includes(p.id)) return;
                      const dist = closestPinDistances[`${round.id}-${p.id}-${hole.number}`];
                      if (dist !== undefined && dist !== null) {
                          hasValidEntry = true;
                          if (dist < minDist) minDist = dist;
                      }
                  });
                  if (hasValidEntry) {
                      allPlayers.forEach(p => {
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
      const lbSettings = getSettings('lost-balls');
      if (lbSettings?.enabled) {
          addParticipants(lbSettings.participants);
          const participants = lbSettings.participants;
          course.holes.forEach(hole => {
               allPlayers.forEach(p => {
                   if (participants && !participants.includes(p.id)) return;
                   const count = lostBalls[`${round.id}-${p.id}-${hole.number}`] || 0;
                   if (count > 0) {
                       miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) - (count * 0.25);
                   }
               });
          });
      }
  });
  
  // If no specific participants were found but games are enabled, assume everyone?
  // But we handle "empty participants list" inside addParticipants by using activePlayers.
  // If no games enabled, participantIds is empty.
  // If games enabled but filtered out (e.g. strict participant list), we respect that.
  
  // Initialize points for all participants (even if 0)
  participantIds.forEach(pid => {
      if (miniGamePoints[pid] === undefined) miniGamePoints[pid] = 0;
  });

  const sortedMiniGameLeaders = Array.from(participantIds)
      .map(playerId => ({
          player: allPlayers.find(p => p.id === playerId)!,
          score: miniGamePoints[playerId] || 0
      }))
      .filter(item => item.player) // Safety check
      .sort((a, b) => b.score - a.score);
  
  const headerTitle = isTournamentMode ? "Tournament Leaderboard" : "Round Leaderboard";
  
  // --- Match Logic (for Round Mode) ---
  const activeRoundMatches = useMemo(() => pairings[activeRoundId] || [], [pairings, activeRoundId]);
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

      const matchPlayers = [...activeMatch.team1PlayerIds, ...activeMatch.team2PlayerIds];
      
      // Calculate status hole by hole
      const dataPoints = [{ hole: 1, t1: 50, t2: 50, label: 'Start' }];
      let currentT1Prob = 50;
      let holesPlayed = 0;

      // Iterate 1-18
      for (let i = 1; i <= 18; i++) {
          // Check if hole is "completed" - Require ALL players to have a score
          // Consistent with PairingsBox logic
          const allHaveScores = matchPlayers.every(pid => scores[`${activeRoundId}-${pid}-${i}`] !== undefined);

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

  // If neither is active, show empty state
  if (!isTournamentMode && !isRoundActive) {
      return (
        <Layout>
          <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
             <Trophy size={48} className="text-muted-foreground/30 mb-4" />
             <h2 className="text-xl font-bold mb-2">No Active Leaderboard</h2>
             <p className="text-muted-foreground mb-6 max-w-md">Start a round or create a tournament to see the leaderboard.</p>
             <Link href="/">
                <Button>Go to Home</Button>
             </Link>
          </div>
        </Layout>
      );
  }

  // Calculate sorted rankings with stats
  const sortedPlayers = useMemo(() => {
    return activePlayers.map(player => {
        let totalStrokes = 0;
        let scoreToPar = 0;
        let adjustedTotalStrokes = 0;
        let adjustedScoreToPar = 0;
        let eagles = 0;
        let birdies = 0;
        let pars = 0;
        let holesCompleted = 0;

        // Iterate all rounds or active rounds
        const roundsToUse = isTournamentMode ? rounds : (activeRoundId ? [rounds.find(r => r.id === activeRoundId)].filter(Boolean) as typeof rounds : []);

        roundsToUse.forEach(round => {
            const course = MOCK_COURSES.find(c => c.id === round.courseId);
            if (!course) return;

            course.holes.forEach(h => {
                const score = scores[`${round.id}-${player.id}-${h.number}`];
                if (score) {
                    totalStrokes += score;
                    scoreToPar += (score - h.par);
                    
                    // Use adjusted score for tournament scoring
                    const adjustedScore = getAdjustedScore(round.id, player.id, h.number, score);
                    adjustedTotalStrokes += adjustedScore;
                    adjustedScoreToPar += (adjustedScore - h.par);
                    
                    // Track birdies/eagles based on ACTUAL scores (true performance stats)
                    if (score <= h.par - 2) eagles++;
                    else if (score === h.par - 1) birdies++;
                    else if (score === h.par) pars++;
                    holesCompleted++;
                }
            });
        });

        return {
            ...player,
            totalStrokes,
            scoreToPar,
            adjustedTotalStrokes,
            adjustedScoreToPar,
            eagles,
            birdies,
            pars,
            holesCompleted
        };
    }).sort((a, b) => {
        // Sort by adjusted scores for tournament ranking
        if (a.adjustedTotalStrokes !== b.adjustedTotalStrokes) {
            if (a.adjustedTotalStrokes === 0) return 1;
            if (b.adjustedTotalStrokes === 0) return -1;
            return a.adjustedTotalStrokes - b.adjustedTotalStrokes;
        }
        return a.adjustedScoreToPar - b.adjustedScoreToPar;
    });
  }, [activePlayers, scores, rounds, isTournamentMode, activeRoundId, getAdjustedScore]);

  // Derived current probabilities
  const currentT1Prob = winProbData.length > 0 ? winProbData[winProbData.length - 1].t1 : 50;
  const currentT2Prob = winProbData.length > 0 ? winProbData[winProbData.length - 1].t2 : 50;

  // Calculate Team Standings if in Tournament Mode
  const activeGameStandings = useMemo(() => {
      if (!isTournamentMode) return [];
      
      const teamScores = teams.map(team => {
          let score = 0;
          
          // Calculate score based on tournament rules (e.g. 1 point per match win)
          // For now, let's look at completed/active rounds and award points
          
          if (isTournamentMode) {
             // Iterate rounds
             rounds.forEach(round => {
                 const roundMatches = pairings[round.id] || [];
                 // Find match involving this team
                 const match = roundMatches.find(m => 
                     m.team1PlayerIds.some((id: string) => team.playerIds.includes(id)) || 
                     m.team2PlayerIds.some((id: string) => team.playerIds.includes(id))
                 );
                 
                 if (!match) return;
                 
                 const activeRound = rounds.find(r => r.id === activeRoundId);
                 if (!activeRound && round.id !== activeRoundId) {
                    // For past rounds, we should ideally have stored results. 
                    // But for mockup, we can recalc if scores persist.
                 }
                 
                 const t1Ids = match.team1PlayerIds;
                 const t2Ids = match.team2PlayerIds;
                 
                 const isTeam1 = t1Ids.some((id: string) => team.playerIds.includes(id));
                 const isTeam2 = t2Ids.some((id: string) => team.playerIds.includes(id));
                 
                 if (!isTeam1 && !isTeam2) return;
                 
                 const statusData = calculateMatchStatus(match, round, scores, getAdjustedScore);
                 
                 if (statusData.status === 't1' && isTeam1) score += 1; 
                 else if (statusData.status === 't2' && isTeam2) score += 1; 
                 else if (statusData.status === 'tied' && statusData.holesPlayed > 0) score += 0.5; 
             });
          }
          
          return { ...team, score };
      });
      
      return teamScores.sort((a, b) => b.score - a.score);
  }, [teams, activeRoundId, pairings, scores, isTournamentMode, rounds]);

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
          <div className="flex items-center gap-2">
            <Dialog>
                <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-2 bg-white border-primary/20 text-primary hover:bg-primary/5">
                        <Info size={16} />
                        Games Summary
                    </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <Trophy size={18} className="text-accent-foreground" />
                            <h2 className="text-lg font-serif font-semibold">Games Summary</h2>
                        </div>
                    </div>
                    <GamesSummaryContent />
                </DialogContent>
            </Dialog>
          </div>
        </div>

        <Tabs defaultValue={isTournamentMode || hasMatch ? "match" : "overall"} className="w-full" onValueChange={setActiveTab}>
          <TabsList className="w-full flex overflow-x-auto bg-secondary/50 p-1 mb-6 rounded-xl no-scrollbar">
            {(isTournamentMode || hasMatch) && (
                <TabsTrigger 
                  value="match" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
                >
                  Tournament
                </TabsTrigger>
            )}

            <TabsTrigger 
              value="overall" 
              className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
            >
              Individual
            </TabsTrigger>

            {showMiniGames && (
                <TabsTrigger 
                  value="mini-games" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium whitespace-nowrap"
                >
                  Mini Games
                </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="mini-games" className="mt-0 space-y-3">
             <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
               <div className="col-span-2 text-center">Rank</div>
               <div className="col-span-7">Player</div>
               <div className="col-span-3 text-right">Points</div>
             </div>
             
             {sortedMiniGameLeaders.length > 0 ? (
                 <>
                 {sortedMiniGameLeaders.map((item, index) => (
                   <div 
                     key={item.player.id} 
                     onClick={() => setSelectedMiniGamePlayerId(item.player.id)}
                     className={`
                       grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border
                       transform transition-all hover:scale-[1.01] hover:shadow-md cursor-pointer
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
                        <span className="text-lg font-bold text-foreground">{item.score > 0 ? `+${item.score}` : item.score}</span>
                        <span className="text-xs text-muted-foreground ml-1">pts</span>
                     </div>
                   </div>
                 ))}
                 
                 <Dialog open={!!selectedMiniGamePlayerId} onOpenChange={(open) => !open && setSelectedMiniGamePlayerId(null)}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                {(() => {
                                    const p = allPlayers.find(p => p.id === selectedMiniGamePlayerId);
                                    if (!p) return 'Player Stats';
                                    return (
                                        <>
                                            <Avatar className="h-8 w-8">
                                                <AvatarImage src={p.image} />
                                                <AvatarFallback>{p.avatar}</AvatarFallback>
                                            </Avatar>
                                            {p.name}
                                        </>
                                    );
                                })()}
                            </DialogTitle>
                            <DialogDescription>
                                Mini Game Performance Summary
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid grid-cols-3 gap-4 py-4">
                            {(() => {
                                if (!selectedMiniGamePlayerId) return null;
                                const stats = getPlayerMiniGameStats(selectedMiniGamePlayerId);
                                return (
                                    <>
                                        <div className="flex flex-col items-center justify-center p-3 bg-secondary/20 rounded-lg border border-border">
                                            <div className="bg-primary/10 p-2 rounded-full mb-2">
                                                <Target size={20} className="text-primary" />
                                            </div>
                                            <span className="text-2xl font-bold">{stats.ldWins}</span>
                                            <span className="text-[10px] text-muted-foreground uppercase font-bold text-center mt-1">Longest Drives</span>
                                        </div>
                                        <div className="flex flex-col items-center justify-center p-3 bg-secondary/20 rounded-lg border border-border">
                                            <div className="bg-green-500/10 p-2 rounded-full mb-2">
                                                <Flag size={20} className="text-green-600" />
                                            </div>
                                            <span className="text-2xl font-bold">{stats.cpWins}</span>
                                            <span className="text-[10px] text-muted-foreground uppercase font-bold text-center mt-1">Closest to Pins</span>
                                        </div>
                                        <div className="flex flex-col items-center justify-center p-3 bg-secondary/20 rounded-lg border border-border">
                                            <div className="bg-red-500/10 p-2 rounded-full mb-2">
                                                <SearchX size={20} className="text-red-600" />
                                            </div>
                                            <span className="text-2xl font-bold">{stats.lbCount}</span>
                                            <span className="text-[10px] text-muted-foreground uppercase font-bold text-center mt-1">Lost Balls</span>
                                        </div>
                                    </>
                                );
                            })()}
                        </div>
                    </DialogContent>
                 </Dialog>
                 </>
             ) : (
                 <div className="text-center py-12 text-muted-foreground">
                    No active players found for this event.
                 </div>
             )}
          </TabsContent>

        <TabsContent value="overall" className="mt-0 space-y-3">
            <div className="grid grid-cols-12 gap-1 px-4 py-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              <div className="col-span-1 text-center">#</div>
              <div className="col-span-7 pl-1">Player</div>
              <div className="col-span-2 text-center">Tot</div>
              <div className="col-span-2 text-right">Par</div>
            </div>

            {sortedPlayers.length > 0 ? (
                sortedPlayers.map((player, index) => (
                  <div 
                    key={player.id} 
                    className={`
                      flex flex-col gap-2 p-3 bg-card rounded-xl shadow-sm border border-border
                      transform transition-all cursor-pointer
                      ${index === 0 ? 'border-accent border-l-4' : ''}
                      ${expandedPlayerIds.has(player.id) ? 'bg-secondary/10 ring-1 ring-primary' : 'hover:bg-secondary/5 active:scale-[0.99]'}
                    `}
                    onClick={(e) => togglePlayer(player.id, e)}
                  >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="font-bold text-muted-foreground w-4 text-center text-xs shrink-0">
                                {index + 1}
                            </div>
                            <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-primary ring-2 ring-white shrink-0">
                                {player.avatar}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                    <p className="font-bold text-foreground text-sm truncate">{player.name}</p>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] text-muted-foreground truncate">
                                  <span className="text-amber-600 font-medium whitespace-nowrap">{player.eagles} 🦅</span>
                                  <span>•</span>
                                  <span className="text-green-600 font-medium whitespace-nowrap">{player.birdies} 🐦</span>
                                  <span>•</span>
                                  <span className="text-blue-600 font-medium whitespace-nowrap">{player.pars} Pars</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0 pl-2">
                            <div className="text-center w-8">
                                <span className="text-[10px] text-muted-foreground uppercase font-bold block">Thru</span>
                                <span className="text-xs font-bold text-foreground block">
                                    {player.holesCompleted > 0 ? player.holesCompleted : '-'}
                                </span>
                            </div>
                            <div className="text-center w-8">
                                <span className="text-[10px] text-muted-foreground uppercase font-bold block">Tot</span>
                                <span className="text-xs font-bold text-foreground block">
                                    {player.totalStrokes > 0 ? player.totalStrokes : '-'}
                                </span>
                            </div>
                            <div className={`text-right font-bold w-8 ${player.holesCompleted === 0 ? 'text-muted-foreground' : player.scoreToPar < 0 ? 'text-red-500' : player.scoreToPar > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                                {player.holesCompleted === 0 ? 'E' : (player.scoreToPar === 0 ? 'E' : player.scoreToPar > 0 ? `+${player.scoreToPar}` : player.scoreToPar)}
                            </div>
                        </div>
                    </div>

                    {/* Expanded Scorecard View - All Rounds Shown */}
                    {expandedPlayerIds.has(player.id) && (
                        <div className="col-span-12 mt-2 pt-2 animate-in slide-in-from-top-2 duration-200 border-t border-border/50" onClick={(e) => e.stopPropagation()}>
                             <div className="space-y-3">
                                {rounds.slice(0, parseInt(tournamentSetup.rounds || "1")).map(round => {
                                    const course = MOCK_COURSES.find(c => c.id === round.courseId);
                                    let roundTotal = 0;
                                    let roundNetTotal = 0;
                                    let roundScoreToPar = 0;
                                    let holesPlayedInRound = 0;
                                    let hasStrokes = false;
                                    
                                    if (course) {
                                        course.holes.forEach(h => {
                                            const score = scores[`${round.id}-${player.id}-${h.number}`];
                                            const strokesGiven = getStrokesForHole(round.id, player.id, h.number);
                                            if (strokesGiven > 0) hasStrokes = true;
                                            if (score) {
                                                roundTotal += score;
                                                roundNetTotal += getAdjustedScore(round.id, player.id, h.number, score);
                                                roundScoreToPar += (score - h.par);
                                                holesPlayedInRound++;
                                            }
                                        });
                                    }

                                    const coursePar = course ? course.holes.reduce((sum, h) => sum + h.par, 0) : 72;
                                    const scoreToParDisplay = holesPlayedInRound === 0 ? 'E' : (roundScoreToPar === 0 ? 'E' : (roundScoreToPar > 0 ? `+${roundScoreToPar}` : roundScoreToPar));

                                    return (
                                        <div key={round.id} className="space-y-2">
                                            <div className="flex items-center justify-between px-1">
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-bold text-muted-foreground">{round.name}</span>
                                                    <span className="text-[10px] text-muted-foreground/70">
                                                        {course?.name || 'Unknown Course'} • Par {coursePar}
                                                    </span>
                                                </div>
                                                <span className={`text-xs font-bold ${holesPlayedInRound === 0 ? 'text-muted-foreground' : roundScoreToPar < 0 ? 'text-red-500' : roundScoreToPar > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                                                    {scoreToParDisplay}
                                                </span>
                                            </div>
                                            
                                            {course && (
                                                <div className="flex items-center bg-green-50 border border-green-200 p-2 overflow-hidden rounded-lg">
                                                    {/* Score Stat - TOT/NET when strokes given */}
                                                    <div className="flex flex-col justify-center items-center px-4 border-r border-green-200 shrink-0 min-w-[80px]">
                                                        {hasStrokes ? (
                                                            <>
                                                                <span className="text-[10px] text-green-800 font-semibold uppercase tracking-wider">TOT/NET</span>
                                                                <span className="text-lg font-bold text-foreground">
                                                                    {roundTotal > 0 ? `${roundTotal}/${roundNetTotal}` : '-'}
                                                                </span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <span className="text-xs text-green-800 font-semibold uppercase tracking-wider">Score</span>
                                                                <span className="text-xl font-bold text-foreground">
                                                                    {roundTotal > 0 ? roundTotal : '-'}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>

                                                    {/* Scrollable Holes */}
                                                    <div className="flex-1 overflow-x-auto overflow-y-hidden no-scrollbar items-center flex h-full pl-3 py-1">
                                                        <div className="flex gap-2 pr-2 py-1">
                                                        {course.holes.map((h) => {
                                                            const scoreKey = `${round.id}-${player.id}-${h.number}`;
                                                            const score = scores[scoreKey];
                                                            const strokesGiven = getStrokesForHole(round.id, player.id, h.number);
                                                            const adjustedScore = score ? getAdjustedScore(round.id, player.id, h.number, score) : null;
                                                            
                                                            let bgClass = "bg-white/60 border-transparent";
                                                            let textClass = "text-muted-foreground";
                                                            let borderClass = "";
                                                            
                                                            if (score) {
                                                                const diff = score - h.par;
                                                                if (diff < 0) { bgClass = "bg-red-100"; borderClass = "border-red-200"; textClass = "text-red-700 font-bold"; }
                                                                else if (diff > 0) { bgClass = "bg-slate-100"; borderClass = "border-slate-200"; textClass = "text-slate-700 font-bold"; }
                                                                else { bgClass = "bg-white"; borderClass = "border-border"; textClass = "text-foreground font-bold"; }
                                                                
                                                                // Yellow border for holes with strokes
                                                                if (strokesGiven > 0) {
                                                                    borderClass = "border-yellow-400 border-2";
                                                                }
                                                            }

                                                            return (
                                                                <div 
                                                                    key={h.number} 
                                                                    className={`
                                                                        flex flex-col items-center justify-center w-8 rounded border text-xs transition-all
                                                                        ${strokesGiven > 0 && score ? "h-12" : "h-10"}
                                                                        ${bgClass}
                                                                        ${borderClass || "border-transparent"}
                                                                    `}
                                                                >
                                                                    <span className="text-[8px] text-muted-foreground uppercase opacity-70">{h.number}</span>
                                                                    {score && strokesGiven > 0 ? (
                                                                        <div className="flex flex-col items-center leading-tight italic">
                                                                            <span className={`${textClass} text-[10px]`}>{score}</span>
                                                                            <span className="text-[8px] text-muted-foreground border-t border-muted-foreground/30 w-full text-center">{adjustedScore}</span>
                                                                        </div>
                                                                    ) : (
                                                                        <span className={textClass}>{score || '-'}</span>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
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


          <TabsContent value="match" className="space-y-6 mt-0">
                {/* Team Leaderboard (Points) - Only show if Teams are Setup */}
                {teams.length > 0 && isTournamentMode && (
                <div className="space-y-2 mb-6">
                  <div className="flex justify-between items-center px-1">
                    <div className="flex items-center gap-2">
                       <Users size={16} className="text-accent-foreground" />
                       <h2 className="text-base font-serif font-bold">Team Standings</h2>
                    </div>
                  </div>
                  <Card className="border-border shadow-sm bg-white/80 backdrop-blur-sm">
                    <CardContent className="p-0 divide-y divide-border">
                      {activeGameStandings.map((team, index) => {
                        const leaderScore = activeGameStandings[0]?.score || 0;
                        const pointsBehind = leaderScore - team.score;
                        return (
                          <div key={team.id} className="flex items-center justify-between p-3">
                            <div className="flex items-center gap-3">
                              <div className="font-mono text-xs font-bold text-muted-foreground w-4 text-center">{index + 1}</div>
                              <div>
                                <span className="text-sm font-bold text-foreground block">{team.name}</span>
                                <div className="flex -space-x-1.5 mt-1">
                                   {team.playerIds.map(pid => {
                                      const p = allPlayers.find(pl => pl.id === pid);
                                      return p ? (
                                        <div key={pid} className="h-5 w-5 rounded-full bg-secondary border-2 border-white flex items-center justify-center text-[8px] font-bold text-primary shadow-sm" title={p.name}>
                                           {p.avatar || p.name?.split(' ').map(n => n[0]).join('').substring(0, 2)}
                                        </div>
                                      ) : null;
                                   })}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 text-sm">
                              <span className="font-bold text-foreground">{team.score}</span>
                              <span className="text-muted-foreground text-xs w-8 text-right">
                                 {index === 0 ? 'pts' : `(-${pointsBehind})`}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                  <p className="text-[10px] text-muted-foreground text-right px-2">
                    Points: Match Wins (1pt/win, 0.5pts/tie)
                  </p>
                </div>
                )}

                {/* Matchups Section */}
                <div className="mb-6">
                    <div className="flex justify-between items-center px-1 mb-2">
                        <div className="flex items-center gap-2">
                            <Users size={18} className="text-accent-foreground" />
                            <h2 className="text-lg font-serif font-semibold">Matchups</h2>
                        </div>
                        <div className="flex items-center gap-2">
                             {matchupsRoundId && (
                                <Badge variant="secondary" className="text-xs font-normal hidden sm:inline-flex">
                                    {(() => {
                                        const rIdx = rounds.findIndex(r => r.id === matchupsRoundId);
                                        return tournamentSetup.roundConfigs[rIdx] || rounds.find(r => r.id === matchupsRoundId)?.gameType;
                                    })()}
                                </Badge>
                             )}
                             <Select value={matchupsRoundId} onValueChange={setMatchupsRoundId}>
                                <SelectTrigger className="w-[120px] h-8 text-xs bg-card">
                                    <SelectValue placeholder="Select Round" />
                                </SelectTrigger>
                                <SelectContent align="end">
                                    {rounds.slice(0, parseInt(tournamentSetup.rounds || "1")).map(r => (
                                        <SelectItem key={r.id} value={r.id} className="text-xs">
                                            {r.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                             </Select>
                        </div>
                    </div>

                    {/* Pairings Box Component - Filtered by Selected Round */}
                    {(() => {
                        const selectedRound = rounds.find(r => r.id === matchupsRoundId);
                        const rIdx = rounds.findIndex(r => r.id === matchupsRoundId);
                        const gameType = tournamentSetup.roundConfigs[rIdx] || selectedRound?.gameType;
                        const isCaptainsChoice = gameType === 'Captains Choice';
                        
                        if (isCaptainsChoice && matchupsRoundId && teams.length >= 2) {
                            // Calculate team vs team status for Captains Choice
                            const course = MOCK_COURSES.find(c => c.id === selectedRound?.courseId);
                            let t1Total = 0, t2Total = 0, holesPlayed = 0;
                            
                            if (course && selectedRound) {
                                for (let i = 1; i <= 18; i++) {
                                    // Check if all players have scores for this hole
                                    const allPlayerIds = [...teams[0].playerIds, ...teams[1].playerIds];
                                    const allHaveScores = allPlayerIds.every(pid => 
                                        scores[`${selectedRound.id}-${pid}-${i}`] !== undefined
                                    );
                                    
                                    if (!allHaveScores) break;
                                    holesPlayed++;
                                    
                                    // Best score of each team (scramble style)
                                    const t1Scores = teams[0].playerIds.map(pid => 
                                        scores[`${selectedRound.id}-${pid}-${i}`] || 99
                                    );
                                    const t2Scores = teams[1].playerIds.map(pid => 
                                        scores[`${selectedRound.id}-${pid}-${i}`] || 99
                                    );
                                    t1Total += Math.min(...t1Scores);
                                    t2Total += Math.min(...t2Scores);
                                }
                            }
                            
                            const strokeDiff = t2Total - t1Total;
                            const status = strokeDiff > 0 ? 't1' : strokeDiff < 0 ? 't2' : 'tied';
                            const diff = Math.abs(strokeDiff);
                            
                            return (
                                <div className="rounded-xl overflow-hidden shadow-sm border border-border bg-card">
                                    <div className="bg-primary p-3 flex justify-between items-center text-primary-foreground">
                                        <span className="font-bold flex items-center gap-2 text-sm">
                                            <FileSpreadsheet size={16} />
                                            {selectedRound?.name} Match
                                        </span>
                                        <span className="text-xs opacity-80 font-mono uppercase">
                                            {gameType}
                                        </span>
                                    </div>
                                    <div className="flex flex-col bg-card">
                                        <div className="flex items-stretch min-h-[80px]">
                                            {/* Team 1 Side */}
                                            <div className={`flex-1 p-4 flex flex-col justify-center border-r border-border ${status === 't1' ? 'bg-blue-50/50' : ''}`}>
                                                <span className={`text-sm font-bold mb-2 text-right ${status === 't1' ? 'text-blue-700' : 'text-foreground'}`}>
                                                    {teams[0].name}
                                                </span>
                                                <div className="flex flex-wrap justify-end gap-1">
                                                    {teams[0].playerIds.map((pid: string) => {
                                                        const p = allPlayers.find(pl => pl.id === pid);
                                                        if (!p) return null;
                                                        return (
                                                            <div key={pid} className="flex items-center gap-1 bg-secondary/30 px-2 py-1 rounded-full">
                                                                <span className="text-[10px] text-muted-foreground">{p.name}</span>
                                                                <Avatar className="h-5 w-5 border border-border">
                                                                    {p.image ? <AvatarImage src={p.image} /> : null}
                                                                    <AvatarFallback className="text-[8px]">{p.avatar || p.name?.split(' ').map(n => n[0]).join('').substring(0, 2)}</AvatarFallback>
                                                                </Avatar>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                            
                                            {/* Status Center */}
                                            <div className="w-[80px] flex flex-col items-center justify-center bg-secondary/10 shrink-0">
                                                <div className={`text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap border ${
                                                    status === 't1' ? 'bg-blue-100 text-blue-700 border-blue-200' : 
                                                    status === 't2' ? 'bg-red-100 text-red-700 border-red-200' : 
                                                    'bg-secondary text-muted-foreground border-border'
                                                }`}>
                                                    {status === 'tied' ? 'TIED' : `${diff} UP`}
                                                </div>
                                                <span className="text-[9px] text-muted-foreground mt-1">
                                                    {holesPlayed > 0 ? `THRU ${holesPlayed}` : 'VS'}
                                                </span>
                                            </div>

                                            {/* Team 2 Side */}
                                            <div className={`flex-1 p-4 flex flex-col justify-center border-l border-border ${status === 't2' ? 'bg-red-50/50' : ''}`}>
                                                <span className={`text-sm font-bold mb-2 text-left ${status === 't2' ? 'text-red-700' : 'text-foreground'}`}>
                                                    {teams[1].name}
                                                </span>
                                                <div className="flex flex-wrap justify-start gap-1">
                                                    {teams[1].playerIds.map((pid: string) => {
                                                        const p = allPlayers.find(pl => pl.id === pid);
                                                        if (!p) return null;
                                                        return (
                                                            <div key={pid} className="flex items-center gap-1 bg-secondary/30 px-2 py-1 rounded-full">
                                                                <Avatar className="h-5 w-5 border border-border">
                                                                    {p.image ? <AvatarImage src={p.image} /> : null}
                                                                    <AvatarFallback className="text-[8px]">{p.avatar || p.name?.split(' ').map(n => n[0]).join('').substring(0, 2)}</AvatarFallback>
                                                                </Avatar>
                                                                <span className="text-[10px] text-muted-foreground">{p.name}</span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        }
                        
                        return null;
                    })()}
                    
                    {matchupsRoundId && pairings[matchupsRoundId]?.length > 0 && (() => {
                        const selectedRound = rounds.find(r => r.id === matchupsRoundId);
                        const rIdx = rounds.findIndex(r => r.id === matchupsRoundId);
                        const gameType = tournamentSetup.roundConfigs[rIdx] || selectedRound?.gameType;
                        return gameType !== 'Captains Choice';
                    })() ? (
                        <div className="rounded-xl overflow-hidden shadow-sm border border-border bg-card">
                             <div className="bg-primary p-3 flex justify-between items-center text-primary-foreground">
                                <span className="font-bold flex items-center gap-2 text-sm">
                                    <FileSpreadsheet size={16} />
                                    {rounds.find(r => r.id === matchupsRoundId)?.name} Matches
                                </span>
                                <span className="text-xs opacity-80 font-mono uppercase">
                                    {(() => {
                                        const rIdx = rounds.findIndex(r => r.id === matchupsRoundId);
                                        return tournamentSetup.roundConfigs[rIdx] || rounds.find(r => r.id === matchupsRoundId)?.gameType;
                                    })()}
                                </span>
                            </div>
                             
                            {/* We reuse the internal logic of PairingsBox but render custom to fit style request if needed, 
                                but user said "Give it the same style as the active match box below".
                                Wait, "active match box below" refers to "Match Prediction" box styling?
                                Or the previous "Active Match" card? 
                                User said: "Give it the same style as the active match box below".
                                The "Active Match" box below (lines 933-1007 in old code) is what I am replacing/modifying here essentially.
                                
                                Let's render the PairingsBox contents here manually to ensure it matches the style requested.
                                Actually, the user asked for a "Matchups" header and a dropdown. 
                                AND "Give it the same style as the active match box below". 
                                The active match box below (lines 1019 in old code was "Match Prediction"). 
                                BUT lines 933 was "Active Match".
                                
                                I think the user means the box that shows the matches (PairingsBox). 
                                I will use the PairingsBox component which has the card style.
                            */}
                            
                            <div className=""> 
                                {/* PairingsBox adds its own margin-top, so we negate it or adjust component. 
                                    Better to inline the pairing list logic here to control header/style completely.
                                */}
                                <div className="p-0">
                                    {/* Using PairingsBox logic directly inside for full control */}
                                    <div className="space-y-0 divide-y divide-border">
                                        {pairings[matchupsRoundId].map(match => {
                                             const round = rounds.find(r => r.id === matchupsRoundId);
                                             const statusData = calculateMatchStatus(match, round, scores, getAdjustedScore);
                                             
                                             // Determine status text
                                             let statusText = statusData.text;
                                             if (statusData.status === 't1') {
                                                 const diff = statusData.diff;
                                                 statusText = `T1 UP ${diff}`;
                                             } else if (statusData.status === 't2') {
                                                 const diff = statusData.diff;
                                                 statusText = `T2 UP ${diff}`;
                                             }

                                             return (
                                                <div key={match.id} className="flex flex-col bg-card">
                                                     <div className="flex items-stretch min-h-[60px]">
                                                         {/* Team 1 Side */}
                                                         <div className={`flex-1 p-3 flex flex-col justify-center border-r border-border ${statusData.status === 't1' ? 'bg-blue-50/50' : ''}`}>
                                                              {match.team1PlayerIds.map((pid: string) => {
                                                                  const p = allPlayers.find(pl => pl.id === pid);
                                                                  if (!p) return null;
                                                                  return (
                                                                      <div key={pid} className="flex items-center justify-end gap-2 mb-1 last:mb-0">
                                                                          <span className={`text-xs font-bold ${statusData.status === 't1' ? 'text-blue-700' : 'text-foreground'}`}>{p.name}</span>
                                                                          <Avatar className="h-6 w-6 border border-border">
                                                                              {p.image ? <AvatarImage src={p.image} /> : null}
                                                                              <AvatarFallback className="text-[8px]">{p.avatar || p.name?.split(' ').map(n => n[0]).join('').substring(0, 2)}</AvatarFallback>
                                                                          </Avatar>
                                                                      </div>
                                                                  );
                                                              })}
                                                         </div>
                                                         
                                                         {/* Status Center */}
                                                         <div className="w-[80px] flex items-center justify-center bg-secondary/10 shrink-0">
                                                             <div className={`text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap border ${
                                                                 statusData.status === 't1' ? 'bg-blue-100 text-blue-700 border-blue-200' : 
                                                                 statusData.status === 't2' ? 'bg-red-100 text-red-700 border-red-200' : 
                                                                 'bg-secondary text-muted-foreground border-border'
                                                             }`}>
                                                                 {statusData.status === 'tied' ? 'TIED' : 
                                                                  statusData.status === 't1' ? `${statusData.diff} UP` : 
                                                                  `${statusData.diff} UP`}
                                                             </div>
                                                         </div>

                                                         {/* Team 2 Side */}
                                                         <div className={`flex-1 p-3 flex flex-col justify-center border-l border-border ${statusData.status === 't2' ? 'bg-red-50/50' : ''}`}>
                                                              {match.team2PlayerIds.map((pid: string) => {
                                                                  const p = allPlayers.find(pl => pl.id === pid);
                                                                  if (!p) return null;
                                                                  return (
                                                                      <div key={pid} className="flex items-center justify-start gap-2 mb-1 last:mb-0">
                                                                          <Avatar className="h-6 w-6 border border-border">
                                                                              {p.image ? <AvatarImage src={p.image} /> : null}
                                                                              <AvatarFallback className="text-[8px]">{p.avatar || p.name?.split(' ').map(n => n[0]).join('').substring(0, 2)}</AvatarFallback>
                                                                          </Avatar>
                                                                          <span className={`text-xs font-bold ${statusData.status === 't2' ? 'text-red-700' : 'text-foreground'}`}>{p.name}</span>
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
                        </div>
                    ) : (() => {
                        const selectedRound = rounds.find(r => r.id === matchupsRoundId);
                        const rIdx = rounds.findIndex(r => r.id === matchupsRoundId);
                        const gameType = tournamentSetup.roundConfigs[rIdx] || selectedRound?.gameType;
                        if (gameType === 'Captains Choice') return null;
                        return (
                            <div className="text-center py-8 border-2 border-dashed border-border rounded-xl text-muted-foreground text-sm">
                                No matchups found for this round.
                            </div>
                        );
                    })()}
                </div>

                {/* Match Prediction Chart */}
                <div className="space-y-2">
                    <div className="flex justify-between items-center px-1">
                        <div className="flex items-center gap-2">
                            <TrendingUp size={18} className="text-accent-foreground" />
                            <h2 className="text-lg font-serif font-semibold">Current Match Prediction</h2>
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
                            </div>
                        </CardContent>
                    </Card>
                </div>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
