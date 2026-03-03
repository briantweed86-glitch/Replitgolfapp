import React, { useState, useMemo, useEffect } from 'react';
import Layout from '@/components/layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { MOCK_SCORES, MOCK_COURSE, MOCK_COURSES } from '@/lib/mockData';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronUp, Minus, Users, Trophy, TrendingUp, PlayCircle, Crown, Target, Calendar, Info, ChevronRight, FileSpreadsheet, Flag, SearchX } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { Card, CardContent } from '@/components/ui/card';
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import PlayerAvatar from '@/components/player-avatar';
import { ScoreSymbol } from '@/components/score-symbol';
import { GamesSummaryContent } from '@/components/games-summary-content';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Import MatchupWizard to reuse
import { MatchupWizard } from '@/components/matchup-wizard';

// Helper to get player image or fallback
const getPlayerImage = (player: { id: string; name: string; image?: string; avatar?: string }) => {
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
             const t1Vals = match.team1PlayerIds.map((pid: string) => getScore(pid, i)).filter((s: number | undefined): s is number => s !== undefined);
             const t2Vals = match.team2PlayerIds.map((pid: string) => getScore(pid, i)).filter((s: number | undefined): s is number => s !== undefined);
             if (t1Vals.length === 2) t1Score = t1Vals.reduce((a: number, b: number) => a + b, 0);
             if (t2Vals.length === 2) t2Score = t2Vals.reduce((a: number, b: number) => a + b, 0);
        } else {
             // Best Ball (Two Ball) or Default - use NET scores
             const t1Vals = match.team1PlayerIds.map((pid: string) => getScore(pid, i)).filter((s: number | undefined): s is number => s !== undefined);
             const t2Vals = match.team2PlayerIds.map((pid: string) => getScore(pid, i)).filter((s: number | undefined): s is number => s !== undefined);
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

const PairingsBox = ({ matches, activeRound, scores, getAdjustedScore }: { matches: any[], activeRound: any, scores: Record<string, number>, getAdjustedScore?: (roundId: string, playerId: string, holeNumber: number, actualScore: number) => number }) => {
    const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
    const { getMergedPlayerData } = useData();

    // Default to first match selected if available
    useEffect(() => {
        if (matches.length > 0 && !selectedMatchId) {
            setSelectedMatchId(matches[0].id);
        }
    }, [matches]);

    const activeMatch = matches.find(m => m.id === selectedMatchId) || matches[0];

    const getPlayer = (id: string) => getMergedPlayerData(id);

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
                                                    <PlayerAvatar playerId={pid} name={player.name} avatar={player.avatar} image={img} size="sm" className="sm:h-8 sm:w-8 border border-border" />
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
                                                    <PlayerAvatar playerId={pid} name={player.name} avatar={player.avatar} image={img} size="sm" className="sm:h-8 sm:w-8 border border-border" />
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
    getStrokesForHole,
    getMergedPlayerData,
    players,
    roundHoleModes,
    getCourseById
  } = useData();
  
  // Helper to get player with synced profile data
  const getPlayer = (id: string) => getMergedPlayerData(id);

  const [expandedPlayerIds, setExpandedPlayerIds] = useState<Set<string>>(new Set());
  const [selectedPlayerRound, setSelectedPlayerRound] = useState<Record<string, string | null>>({});
  const [selectedMiniGamePlayerId, setSelectedMiniGamePlayerId] = useState<string | null>(null);
  const [miniGameDetailView, setMiniGameDetailView] = useState<'summary' | 'ld' | 'ctp'>('summary');

  // Helper to get detailed stats for a player
  const getPlayerMiniGameStats = (playerId: string) => {
    let ldWins = 0;
    let cpWins = 0;
    let lbCount = 0;
    let bestDrive: { distance: number; courseName: string; holeNumber: number } | null = null;
    let bestCtp: { distance: number; courseName: string; holeNumber: number } | null = null;
    
    roundsToCalc.forEach(round => {
        const course = MOCK_COURSES.find(c => c.id === round.courseId);
        if (!course) return;

        course.holes.forEach(hole => {
            if (hole.par === 5) {
                let maxDist = 0;
                players.forEach(p => {
                    const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                    if (dist > maxDist) maxDist = dist;
                });
                if (maxDist > 0) {
                     const pDist = driveDistances[`${round.id}-${playerId}-${hole.number}`] || 0;
                     if (pDist === maxDist) ldWins++;
                }
                const pDist = driveDistances[`${round.id}-${playerId}-${hole.number}`] || 0;
                if (pDist > 0 && (!bestDrive || pDist > bestDrive.distance)) {
                    bestDrive = { distance: pDist, courseName: course.name, holeNumber: hole.number };
                }
            }
        });

        course.holes.forEach(hole => {
            if (hole.par === 3) {
                 let minDist = Infinity;
                 let hasValidEntry = false;
                 players.forEach(p => {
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
                 const pDist = closestPinDistances[`${round.id}-${playerId}-${hole.number}`];
                 if (pDist !== undefined && pDist !== null && (!bestCtp || pDist < bestCtp.distance)) {
                     bestCtp = { distance: pDist, courseName: course.name, holeNumber: hole.number };
                 }
            }
        });

        course.holes.forEach(hole => {
            const count = lostBalls[`${round.id}-${playerId}-${hole.number}`] || 0;
            lbCount += count;
        });
    });

    return { ldWins, cpWins, lbCount, bestDrive, bestCtp };
  };

  // Matchups Tab State
  const [matchupsRoundId, setMatchupsRoundId] = useState<string>(() => activeRoundId || (rounds.length > 0 ? rounds[0].id : ''));
  const [selectedTournamentMatchId, setSelectedTournamentMatchId] = useState<string | null>(null);

  useEffect(() => {
    if (!matchupsRoundId) {
      if (activeRoundId) setMatchupsRoundId(activeRoundId);
      else if (rounds.length > 0) setMatchupsRoundId(rounds[0].id);
    }
  }, [activeRoundId, rounds, matchupsRoundId]);

  // Reset match selection when round changes (null = show overall match prediction)
  useEffect(() => {
    const roundPairings = pairings[matchupsRoundId];
    if (selectedTournamentMatchId && roundPairings && !roundPairings.find(m => m.id === selectedTournamentMatchId)) {
      setSelectedTournamentMatchId(null);
    }
  }, [matchupsRoundId, pairings, selectedTournamentMatchId]);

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
      if (teamPlayerIds.size === 0) return []; 
      return players.filter(p => teamPlayerIds.has(p.id));
    } else {
      // Get the current round
      const currentRound = rounds.find(r => r.id === activeRoundId) || rounds[0];
      
      // Use round.playerIds as the primary source (from database)
      if (currentRound?.playerIds && currentRound.playerIds.length > 0) {
        return players.filter(p => currentRound.playerIds!.includes(p.id));
      }
      
      // Fallback to invitations if playerIds not available
      const currentRoundId = activeRoundId || rounds[0]?.id;
      const roundInvites = invitations[currentRoundId] || {};
      const acceptedIds = Object.keys(roundInvites).filter(pid => roundInvites[pid] === 'accepted');
      
      if (acceptedIds.length === 0) {
          return []; // No players in this round
      }
      
      return players.filter(p => acceptedIds.includes(p.id));
    }
  }, [isTournamentMode, teams, invitations, activeRoundId, rounds]);

  const currentMiniGameSettings = miniGameSettings[activeRoundId] || { master: false, games: {} };
  // Show mini games tab if ANY round has them enabled (for tournament context) or if the active round has them
  // Or if the tournament setup indicates mini games are enabled
  const showMiniGames = Object.values(miniGameSettings || {}).some(s => s.master) || 
                        Object.values(tournamentSetup.activeMiniGames || {}).some(enabled => enabled) ||
                        Object.values(tournamentSetup.miniGameConfigs || {}).some(enabled => enabled);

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
      const course = getCourseById(round.courseId) || MOCK_COURSES.find(c => c.id === round.courseId);
      if (!course) return;

      // Helper to resolve settings (Local vs Tournament)
      const getSettings = (gameId: string) => {
          // 1. Try local state (Standard Play / Scorecard Override)
          const local = miniGameSettings[round.id]?.games[gameId];
          if (local?.enabled) return local;

          // 2. Try tournament setup
          if (isTournamentMode) {
              const rMatch = round.id.match(/^r(\d+)$/);
              const rIndex = rMatch ? parseInt(rMatch[1]) - 1 : rounds.findIndex(r => r.id === round.id);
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
                  players.forEach(p => {
                      if (participants && !participants.includes(p.id)) return;
                      const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                      if (dist > maxDist) maxDist = dist;
                  });
                  if (maxDist > 0) {
                      players.forEach(p => {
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
                  players.forEach(p => {
                      if (participants && !participants.includes(p.id)) return;
                      const dist = closestPinDistances[`${round.id}-${p.id}-${hole.number}`];
                      if (dist !== undefined && dist !== null) {
                          hasValidEntry = true;
                          if (dist < minDist) minDist = dist;
                      }
                  });
                  if (hasValidEntry) {
                      players.forEach(p => {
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
               players.forEach(p => {
                   if (participants && !participants.includes(p.id)) return;
                   const count = lostBalls[`${round.id}-${p.id}-${hole.number}`] || 0;
                   if (count > 0) {
                       miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) - (count * 0.25);
                   }
               });
          });
      }
  });
  
  // If mini games are enabled but no participants were found through game settings,
  // populate from active players (ensures leaderboard always shows when games are on)
  if (showMiniGames && participantIds.size === 0 && activePlayers.length > 0) {
      activePlayers.forEach(p => participantIds.add(p.id));
  }
  
  // Initialize points for all participants (even if 0)
  participantIds.forEach(pid => {
      if (miniGamePoints[pid] === undefined) miniGamePoints[pid] = 0;
  });

  const sortedMiniGameLeaders = Array.from(participantIds)
      .map(playerId => ({
          player: getPlayer(playerId),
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

  // Use selected tournament match for the prediction chart, falling back to round mode match
  // null chartMatchId in tournament mode = show overall match across all matchups
  const chartRoundId = isTournamentMode ? matchupsRoundId : activeRoundId;
  const chartMatchId = isTournamentMode ? selectedTournamentMatchId : (activeRoundMatches[0]?.id || null);
  const chartMatches = useMemo(() => isTournamentMode ? (pairings[matchupsRoundId] || []) : activeRoundMatches, [isTournamentMode, pairings, matchupsRoundId, activeRoundMatches]);
  const isOverallMode = isTournamentMode && chartMatchId === null && chartMatches.length > 0;

  useEffect(() => {
      if (chartMatches.length === 0) {
          setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
          return;
      }

      const roundForChart = rounds.find(r => r.id === chartRoundId);
      if (!roundForChart) {
           setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
           return;
      }

      // In overall mode, aggregate across all matchups
      const matchesToChart = isOverallMode ? chartMatches : [chartMatches.find(m => m.id === chartMatchId) || chartMatches[0]].filter(Boolean);
      
      if (matchesToChart.length === 0) {
          setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
          return;
      }

      const dataPoints = [{ hole: 1, t1: 50, t2: 50, label: 'Start' }];
      let currentT1Prob = 50;
      let holesPlayed = 0;

      for (let i = 1; i <= 18; i++) {
          let anyMatchHasData = false;
          let holeT1Wins = 0;
          let holeT2Wins = 0;
          let holeTies = 0;

          for (const match of matchesToChart) {
              const allPlayers = [...match.team1PlayerIds, ...match.team2PlayerIds];
              const allHaveScores = allPlayers.every((pid: string) => scores[`${chartRoundId}-${pid}-${i}`] !== undefined);
              if (!allHaveScores) continue;

              const t1Scores = match.team1PlayerIds.map((pid: string) => scores[`${chartRoundId}-${pid}-${i}`]).filter((s: any) => s !== undefined);
              const t2Scores = match.team2PlayerIds.map((pid: string) => scores[`${chartRoundId}-${pid}-${i}`]).filter((s: any) => s !== undefined);
              const t1Score = t1Scores.length > 0 ? Math.min(...t1Scores) : null;
              const t2Score = t2Scores.length > 0 ? Math.min(...t2Scores) : null;

              if (t1Score !== null && t2Score !== null) {
                  anyMatchHasData = true;
                  if (t1Score < t2Score) holeT1Wins++;
                  else if (t2Score < t1Score) holeT2Wins++;
                  else holeTies++;
              }
          }

          if (!anyMatchHasData) break;
          holesPlayed++;

          const shift = isOverallMode ? 3 : 5;
          if (holeT1Wins > holeT2Wins) {
              currentT1Prob = Math.min(95, currentT1Prob + shift * (holeT1Wins - holeT2Wins));
          } else if (holeT2Wins > holeT1Wins) {
              currentT1Prob = Math.max(5, currentT1Prob - shift * (holeT2Wins - holeT1Wins));
          }

          dataPoints.push({
              hole: i + 1,
              t1: currentT1Prob,
              t2: 100 - currentT1Prob,
              label: `Hole ${i}`
          });
      }
      
      if (holesPlayed === 0) {
          setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
      } else {
          // When all 18 holes are completed, determine the winner and set 100/0
          if (holesPlayed >= 18) {
              let totalT1Wins = 0;
              let totalT2Wins = 0;
              for (let h = 1; h <= 18; h++) {
                  let holeT1W = 0, holeT2W = 0;
                  for (const match of matchesToChart) {
                      const t1S = match.team1PlayerIds.map((pid: string) => scores[`${chartRoundId}-${pid}-${h}`]).filter((s: any) => s !== undefined);
                      const t2S = match.team2PlayerIds.map((pid: string) => scores[`${chartRoundId}-${pid}-${h}`]).filter((s: any) => s !== undefined);
                      const best1 = t1S.length > 0 ? Math.min(...t1S) : null;
                      const best2 = t2S.length > 0 ? Math.min(...t2S) : null;
                      if (best1 !== null && best2 !== null) {
                          if (best1 < best2) holeT1W++;
                          else if (best2 < best1) holeT2W++;
                      }
                  }
                  totalT1Wins += holeT1W;
                  totalT2Wins += holeT2W;
              }
              const lastPoint = dataPoints[dataPoints.length - 1];
              if (totalT1Wins > totalT2Wins) {
                  lastPoint.t1 = 100;
                  lastPoint.t2 = 0;
              } else if (totalT2Wins > totalT1Wins) {
                  lastPoint.t1 = 0;
                  lastPoint.t2 = 100;
              } else {
                  lastPoint.t1 = 50;
                  lastPoint.t2 = 50;
              }
          }
          setWinProbData(dataPoints);
      }

  }, [chartMatches, chartMatchId, chartRoundId, scores, rounds, isOverallMode]);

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

            const mode = roundHoleModes[round.id] || '18';
            const filteredHoles = mode === 'front9' 
              ? course.holes.filter(h => h.number <= 9)
              : mode === 'back9'
              ? course.holes.filter(h => h.number > 9)
              : course.holes;
            filteredHoles.forEach(h => {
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
      
      const teamPoints = teams.map(team => ({ ...team, score: 0 }));

      rounds.forEach(round => {
          const course = MOCK_COURSES.find(c => c.id === round.courseId);
          if (!course) return;

          const roundPairings = pairings[round.id] || [];

          if (round.gameType === '2v2' || round.gameType === 'Two Ball') {
              roundPairings.forEach(match => {
                  const statusData = calculateMatchStatus(match, round, scores, getAdjustedScore);
                  if (statusData.holesPlayed > 0) {
                      const t1Team = teams.find(t =>
                          match.team1PlayerIds.some((id: string) => t.playerIds.includes(id))
                      );
                      const t2Team = teams.find(t =>
                          match.team2PlayerIds.some((id: string) => t.playerIds.includes(id))
                      );
                      if (statusData.status === 't1' && t1Team) {
                          const tp = teamPoints.find(t => t.id === t1Team.id);
                          if (tp) tp.score += 1;
                      } else if (statusData.status === 't2' && t2Team) {
                          const tp = teamPoints.find(t => t.id === t2Team.id);
                          if (tp) tp.score += 1;
                      } else if (statusData.status === 'tied') {
                          if (t1Team) { const tp = teamPoints.find(t => t.id === t1Team.id); if (tp) tp.score += 0.5; }
                          if (t2Team) { const tp = teamPoints.find(t => t.id === t2Team.id); if (tp) tp.score += 0.5; }
                      }
                  }
              });
          } else if (round.gameType === 'Captains Choice') {
              let hasScores = false;
              for (const team of teams) {
                  for (const pid of team.playerIds) {
                      if (scores[`${round.id}-${pid}-1`] !== undefined) { hasScores = true; break; }
                  }
                  if (hasScores) break;
              }
              if (hasScores && teams.length >= 2) {
                  const team1 = teams[0];
                  const team2 = teams[1];
                  let t1Total = 0, t2Total = 0, t1Any = false, t2Any = false;
                  for (let i = 1; i <= 18; i++) {
                      const t1Scores = team1.playerIds.map((pid: string) => scores[`${round.id}-${pid}-${i}`]).filter((s: any) => s !== undefined);
                      const t2Scores = team2.playerIds.map((pid: string) => scores[`${round.id}-${pid}-${i}`]).filter((s: any) => s !== undefined);
                      if (t1Scores.length > 0) { t1Any = true; t1Total += Math.min(...t1Scores); }
                      if (t2Scores.length > 0) { t2Any = true; t2Total += Math.min(...t2Scores); }
                  }
                  if (t1Any && t2Any) {
                      if (t1Total < t2Total) {
                          const tp = teamPoints.find(t => t.id === team1.id); if (tp) tp.score += 1;
                      } else if (t2Total < t1Total) {
                          const tp = teamPoints.find(t => t.id === team2.id); if (tp) tp.score += 1;
                      } else {
                          const tp1 = teamPoints.find(t => t.id === team1.id); if (tp1) tp1.score += 0.5;
                          const tp2 = teamPoints.find(t => t.id === team2.id); if (tp2) tp2.score += 0.5;
                      }
                  }
              }
          }
      });
      
      return [...teamPoints].sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          const aNum = parseInt(a.name.replace(/[^0-9]/g, '')) || 0;
          const bNum = parseInt(b.name.replace(/[^0-9]/g, '')) || 0;
          return aNum - bNum;
      });
  }, [teams, activeRoundId, pairings, scores, isTournamentMode, rounds]);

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
                     key={item.player?.id || index} 
                     onClick={() => setSelectedMiniGamePlayerId(item.player?.id || '')}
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
                           {item.player?.avatar || item.player?.name?.substring(0, 2).toUpperCase() || ''}
                        </div>
                        <p className="font-bold text-foreground text-sm">{item.player?.name || 'Unknown'}</p>
                     </div>
                     <div className="col-span-3 text-right">
                        <span className="text-lg font-bold text-foreground">{item.score > 0 ? `+${item.score}` : item.score}</span>
                        <span className="text-xs text-muted-foreground ml-1">pts</span>
                     </div>
                   </div>
                 ))}
                 
                 <Dialog open={!!selectedMiniGamePlayerId} onOpenChange={(open) => { if (!open) { setSelectedMiniGamePlayerId(null); setMiniGameDetailView('summary'); } }}>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                {(() => {
                                    const p = selectedMiniGamePlayerId ? getPlayer(selectedMiniGamePlayerId) : null;
                                    if (!p) return 'Player Stats';
                                    return (
                                        <>
                                            <PlayerAvatar playerId={selectedMiniGamePlayerId!} name={p.name} avatar={p.avatar} image={p.image} size="md" />
                                            {p.name}
                                        </>
                                    );
                                })()}
                            </DialogTitle>
                            <DialogDescription>
                                {miniGameDetailView === 'summary' ? 'Mini Game Performance Summary' : miniGameDetailView === 'ld' ? 'Best Long Drive' : 'Best Closest to Pin'}
                            </DialogDescription>
                        </DialogHeader>
                        {(() => {
                            if (!selectedMiniGamePlayerId) return null;
                            const stats = getPlayerMiniGameStats(selectedMiniGamePlayerId);

                            if (miniGameDetailView === 'ld' && stats.bestDrive) {
                                return (
                                    <div className="py-4">
                                        <button onClick={() => setMiniGameDetailView('summary')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4 hover:text-foreground" data-testid="button-back-summary">
                                            <ChevronDown size={14} className="rotate-90" /> Back
                                        </button>
                                        <div className="flex flex-col items-center p-6 bg-primary/5 rounded-xl border border-primary/20">
                                            <div className="bg-primary/10 p-3 rounded-full mb-3">
                                                <Target size={28} className="text-primary" />
                                            </div>
                                            <span className="text-4xl font-bold text-primary">{stats.bestDrive.distance} yds</span>
                                            <span className="text-sm text-muted-foreground mt-2">{stats.bestDrive.courseName}</span>
                                            <span className="text-sm font-semibold mt-1">Hole {stats.bestDrive.holeNumber}</span>
                                        </div>
                                    </div>
                                );
                            }

                            if (miniGameDetailView === 'ctp' && stats.bestCtp) {
                                return (
                                    <div className="py-4">
                                        <button onClick={() => setMiniGameDetailView('summary')} className="flex items-center gap-1 text-sm text-muted-foreground mb-4 hover:text-foreground" data-testid="button-back-summary-ctp">
                                            <ChevronDown size={14} className="rotate-90" /> Back
                                        </button>
                                        <div className="flex flex-col items-center p-6 bg-green-500/5 rounded-xl border border-green-500/20">
                                            <div className="bg-green-500/10 p-3 rounded-full mb-3">
                                                <Flag size={28} className="text-green-600" />
                                            </div>
                                            <span className="text-4xl font-bold text-green-600">{stats.bestCtp.distance} ft</span>
                                            <span className="text-sm text-muted-foreground mt-2">{stats.bestCtp.courseName}</span>
                                            <span className="text-sm font-semibold mt-1">Hole {stats.bestCtp.holeNumber}</span>
                                        </div>
                                    </div>
                                );
                            }

                            return (
                                <div className="grid grid-cols-3 gap-4 py-4">
                                    <div
                                        className="flex flex-col items-center justify-center p-3 bg-secondary/20 rounded-lg border border-border cursor-pointer hover:bg-secondary/40 transition-colors"
                                        onClick={() => stats.bestDrive && setMiniGameDetailView('ld')}
                                        data-testid="button-ld-detail"
                                    >
                                        <div className="bg-primary/10 p-2 rounded-full mb-2">
                                            <Target size={20} className="text-primary" />
                                        </div>
                                        <span className="text-2xl font-bold">{stats.ldWins}</span>
                                        <span className="text-[10px] text-muted-foreground uppercase font-bold text-center mt-1">Longest Drives</span>
                                    </div>
                                    <div
                                        className="flex flex-col items-center justify-center p-3 bg-secondary/20 rounded-lg border border-border cursor-pointer hover:bg-secondary/40 transition-colors"
                                        onClick={() => stats.bestCtp && setMiniGameDetailView('ctp')}
                                        data-testid="button-ctp-detail"
                                    >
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
                                </div>
                            );
                        })()}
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
                            <PlayerAvatar playerId={player.id} name={player.name} avatar={player.avatar} size="md" className="ring-2 ring-white shrink-0" />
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
                                    
                                    const rMode = roundHoleModes[round.id] || '18';
                                    const roundFilteredHoles = course 
                                      ? (rMode === 'front9' ? course.holes.filter(h => h.number <= 9) : rMode === 'back9' ? course.holes.filter(h => h.number > 9) : course.holes)
                                      : [];
                                    if (course) {
                                        roundFilteredHoles.forEach(h => {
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

                                    const coursePar = roundFilteredHoles.reduce((sum, h) => sum + h.par, 0) || 72;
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
                                                        {roundFilteredHoles.map((h) => {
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
                                                                            <ScoreSymbol score={score} par={h.par} textClassName={`${textClass} text-[10px]`} />
                                                                            <span className="text-[8px] text-muted-foreground border-t border-muted-foreground/30 w-full text-center">{adjustedScore}</span>
                                                                        </div>
                                                                    ) : score ? (
                                                                        <ScoreSymbol score={score} par={h.par} textClassName={textClass} />
                                                                    ) : (
                                                                        <span className={textClass}>-</span>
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
                                      const p = getPlayer(pid);
                                      return p ? (
                                        <PlayerAvatar key={pid} playerId={pid} name={p.name} avatar={p.avatar} size="xs" className="border-2 border-white shadow-sm" />
                                      ) : null;
                                   })}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 text-sm">
                              <span className="font-bold text-foreground">{team.score}</span>
                              <span className="text-muted-foreground text-xs w-8 text-right">
                                 pts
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
                                        return tournamentSetup.roundConfigs?.[rIdx] || rounds.find(r => r.id === matchupsRoundId)?.gameType;
                                    })()}
                                </Badge>
                             )}
                             <Select value={matchupsRoundId || undefined} onValueChange={(val) => { setMatchupsRoundId(val); setSelectedTournamentMatchId(null); }}>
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
                        const gameType = tournamentSetup.roundConfigs?.[rIdx] || selectedRound?.gameType;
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
                                                        const p = getPlayer(pid);
                                                        if (!p) return null;
                                                        return (
                                                            <div key={pid} className="flex items-center gap-1 bg-secondary/30 px-2 py-1 rounded-full">
                                                                <span className="text-[10px] text-muted-foreground">{p.name}</span>
                                                                <PlayerAvatar playerId={pid} name={p.name} avatar={p.avatar} image={p.image} size="xs" className="border border-border" />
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
                                                        const p = getPlayer(pid);
                                                        if (!p) return null;
                                                        return (
                                                            <div key={pid} className="flex items-center gap-1 bg-secondary/30 px-2 py-1 rounded-full">
                                                                <PlayerAvatar playerId={pid} name={p.name} avatar={p.avatar} image={p.image} size="xs" className="border border-border" />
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
                    
                    {(() => {
                        if (!matchupsRoundId) return null;
                        const selectedRound = rounds.find(r => r.id === matchupsRoundId);
                        const rIdx = rounds.findIndex(r => r.id === matchupsRoundId);
                        const gameType = tournamentSetup.roundConfigs?.[rIdx] || selectedRound?.gameType;
                        if (gameType === 'Captains Choice') return null;
                        const roundPairings = pairings[matchupsRoundId];
                        if (!roundPairings || roundPairings.length === 0) {
                            return (
                                <div className="text-center py-8 border-2 border-dashed border-border rounded-xl text-muted-foreground text-sm">
                                    No matchups found for this round.
                                </div>
                            );
                        }
                        const roundName = selectedRound?.name || `Round`;
                        return (
                            <div className="rounded-xl overflow-hidden shadow-sm border border-border bg-card">
                                 <div className="bg-primary p-3 flex justify-between items-center text-primary-foreground">
                                    <span className="font-bold flex items-center gap-2 text-sm">
                                        <FileSpreadsheet size={16} />
                                        {roundName} Matches
                                    </span>
                                    <span className="text-xs opacity-80 font-mono uppercase">
                                        {gameType}
                                    </span>
                                </div>
                                <div className="p-0">
                                    <div className="space-y-0 divide-y divide-border">
                                        {roundPairings.map(match => {
                                             const statusData = calculateMatchStatus(match, selectedRound, scores, getAdjustedScore);
                                             const isSelected = selectedTournamentMatchId === match.id;

                                             const t1Team = teams.find(t => match.team1PlayerIds.some((id: string) => t.playerIds.includes(id)));
                                             const t2Team = teams.find(t => match.team2PlayerIds.some((id: string) => t.playerIds.includes(id)));
                                             const team1Ref = teams.find(t => t.name === 'Team 1') || teams.find(t => t.id === 't1') || teams[0];
                                             const isSwapped = teams.length >= 2 && t1Team && team1Ref && t1Team.id !== team1Ref.id;

                                             const leftPlayerIds = isSwapped ? match.team2PlayerIds : match.team1PlayerIds;
                                             const rightPlayerIds = isSwapped ? match.team1PlayerIds : match.team2PlayerIds;
                                             const leftTeamName = isSwapped ? (t2Team?.name || '') : (t1Team?.name || '');
                                             const rightTeamName = isSwapped ? (t1Team?.name || '') : (t2Team?.name || '');
                                             const leftStatus = isSwapped ? 't2' : 't1';
                                             const rightStatus = isSwapped ? 't1' : 't2';
                                             const leftWinning = statusData.status === leftStatus;
                                             const rightWinning = statusData.status === rightStatus;

                                             return (
                                                <div 
                                                    key={match.id} 
                                                    className={`flex flex-col cursor-pointer transition-colors ${isSelected ? 'bg-emerald-50 border-l-2 border-l-emerald-500' : 'bg-card hover:bg-secondary/20'}`}
                                                    onClick={() => setSelectedTournamentMatchId(prev => prev === match.id ? null : match.id)}
                                                    data-testid={`matchup-${match.id}`}
                                                >
                                                     <div className="flex items-stretch min-h-[60px]">
                                                         <div className={`flex-1 p-3 flex flex-col justify-center border-r border-border ${leftWinning ? 'bg-blue-50/50' : ''}`}>
                                                              <div className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-wider text-right mb-1">
                                                                  {leftTeamName}
                                                              </div>
                                                              {leftPlayerIds.map((pid: string) => {
                                                                  const p = getPlayer(pid);
                                                                  if (!p) return null;
                                                                  return (
                                                                      <div key={pid} className="flex items-center justify-end gap-2 mb-1 last:mb-0">
                                                                          <span className={`text-xs font-bold ${leftWinning ? 'text-blue-700' : 'text-foreground'}`}>{p.name}</span>
                                                                          <PlayerAvatar playerId={pid} name={p.name} avatar={p.avatar} image={p.image} size="sm" className="border border-border" />
                                                                      </div>
                                                                  );
                                                              })}
                                                         </div>
                                                         
                                                         <div className="w-[80px] flex flex-col items-center justify-center bg-secondary/10 shrink-0 gap-1">
                                                             {statusData.holesPlayed > 0 && (
                                                                 <span className="text-[8px] font-bold text-muted-foreground/70 uppercase tracking-wider">THRU {statusData.holesPlayed}</span>
                                                             )}
                                                             <div className={`text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap border ${
                                                                 leftWinning ? 'bg-blue-100 text-blue-700 border-blue-200' : 
                                                                 rightWinning ? 'bg-red-100 text-red-700 border-red-200' : 
                                                                 'bg-secondary text-muted-foreground border-border'
                                                             }`}>
                                                                 {statusData.status === 'tied' ? 'TIED' : `${statusData.diff} UP`}
                                                             </div>
                                                         </div>

                                                         <div className={`flex-1 p-3 flex flex-col justify-center border-l border-border ${rightWinning ? 'bg-red-50/50' : ''}`}>
                                                              <div className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-wider text-left mb-1">
                                                                  {rightTeamName}
                                                              </div>
                                                              {rightPlayerIds.map((pid: string) => {
                                                                  const p = getPlayer(pid);
                                                                  if (!p) return null;
                                                                  return (
                                                                      <div key={pid} className="flex items-center justify-start gap-2 mb-1 last:mb-0">
                                                                          <PlayerAvatar playerId={pid} name={p.name} avatar={p.avatar} image={p.image} size="sm" className="border border-border" />
                                                                          <span className={`text-xs font-bold ${rightWinning ? 'text-red-700' : 'text-foreground'}`}>{p.name}</span>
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
                    })()}
                </div>

                {/* Match Prediction Chart */}
                {(() => {
                    const selectedMatch = chartMatchId ? chartMatches.find(m => m.id === chartMatchId) : null;
                    let t1Names: string, t2Names: string, t1Initials: string, t2Initials: string;
                    
                    const chartHolesPlayed = winProbData.length > 1 ? winProbData.length - 1 : 0;

                    if (isOverallMode || !selectedMatch) {
                        t1Names = teams[0]?.name || 'Team 1';
                        t2Names = teams[1]?.name || 'Team 2';
                        t1Initials = 'T1';
                        t2Initials = 'T2';
                    } else {
                        t1Names = selectedMatch.team1PlayerIds?.map((pid: string) => {
                            const name = getPlayer(pid)?.name || 'Unknown';
                            return name.split(' ')[0];
                        }).join(' & ') || 'Team 1';
                        t2Names = selectedMatch.team2PlayerIds?.map((pid: string) => {
                            const name = getPlayer(pid)?.name || 'Unknown';
                            return name.split(' ')[0];
                        }).join(' & ') || 'Team 2';
                        t1Initials = selectedMatch.team1PlayerIds?.map((pid: string) => {
                            const name = getPlayer(pid)?.name || '?';
                            return name.split(' ').map(w => w[0]).join('');
                        }).join('/') || 'T1';
                        t2Initials = selectedMatch.team2PlayerIds?.map((pid: string) => {
                            const name = getPlayer(pid)?.name || '?';
                            return name.split(' ').map(w => w[0]).join('');
                        }).join('/') || 'T2';
                    }

                    return (
                <div className="space-y-2">
                    <div className="flex justify-between items-center px-1">
                        <div className="flex items-center gap-2">
                            <TrendingUp size={18} className="text-accent-foreground" />
                            <h2 className="text-lg font-serif font-semibold">Match Prediction</h2>
                        </div>
                        {isOverallMode && (
                            <Badge variant="secondary" className="text-[10px]">Overall</Badge>
                        )}
                    </div>
                    <Card className="border-border shadow-sm overflow-hidden bg-white">
                        <div className="bg-emerald-700 p-3 text-center">
                            <span className="font-serif font-bold tracking-widest text-sm uppercase text-white">
                                {isOverallMode ? 'Overall Match Forecast' : 'Match Forecast'}
                            </span>
                        </div>
                        <CardContent className="p-4">
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                        <span className="font-bold text-blue-600 text-[10px]">{t1Initials}</span>
                                   </div>
                                   <div>
                                        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest mb-0.5 max-w-[120px] truncate">{t1Names}</p>
                                        <h3 className="text-2xl font-bold text-foreground">{currentT1Prob.toFixed(0)}%</h3>
                                   </div>
                                </div>
                                {chartHolesPlayed > 0 && (
                                    <div className="flex flex-col items-center justify-center">
                                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{chartHolesPlayed >= 18 ? 'FINAL' : `THRU ${chartHolesPlayed}`}</span>
                                    </div>
                                )}
                                <div className="flex items-center gap-3 text-right">
                                    <div>
                                        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest mb-0.5 max-w-[120px] truncate text-right">{t2Names}</p>
                                        <h3 className="text-2xl font-bold text-foreground">{currentT2Prob.toFixed(0)}%</h3>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                        <span className="font-bold text-red-600 text-[10px]">{t2Initials}</span>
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
                                            tick={(props: any) => {
                                                const { x, y, payload } = props;
                                                const numberHoles = [1, 5, 9, 10, 14, 18];
                                                if (numberHoles.includes(payload.value)) {
                                                    if (payload.value === 1) {
                                                        return (
                                                            <g transform={`translate(${x},${y + 5})`}>
                                                                <text x={0} y={0} textAnchor="end" fill="#94a3b8" fontSize={10}>
                                                                    <tspan fontWeight="bold">Hole</tspan>
                                                                </text>
                                                                <text x={4} y={0} textAnchor="start" fill="#94a3b8" fontSize={10}>
                                                                    1
                                                                </text>
                                                            </g>
                                                        );
                                                    }
                                                    return (
                                                        <g transform={`translate(${x},${y + 5})`}>
                                                            <text x={0} y={0} textAnchor="middle" fill="#94a3b8" fontSize={10}>
                                                                {payload.value}
                                                            </text>
                                                        </g>
                                                    );
                                                }
                                                return (
                                                    <g transform={`translate(${x},${y + 5})`}>
                                                        <line x1={0} y1={-4} x2={0} y2={2} stroke="#cbd5e1" strokeWidth={1} />
                                                    </g>
                                                );
                                            }}
                                            domain={[1, 18]}
                                            type="number"
                                            ticks={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]}
                                            interval={0}
                                            padding={{ left: 15, right: 5 }}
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
                                                                        <span className="text-slate-300 truncate max-w-[80px]">{t1Names}</span>
                                                                    </div>
                                                                    <span className="font-mono font-bold text-white">{payload[0].value}%</span>
                                                                </div>
                                                                <div className="flex justify-between items-center">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <div className="w-2 h-2 rounded-full bg-[#FF3B30]"></div>
                                                                        <span className="text-slate-300 truncate max-w-[80px]">{t2Names}</span>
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
                    );
                  })()}
              </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
