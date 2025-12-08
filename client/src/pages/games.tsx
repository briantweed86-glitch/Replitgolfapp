import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { GameType, MOCK_PLAYERS, Player, Match, MOCK_COURSES, MOCK_ROUNDS } from '@/lib/mockData';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Trophy, Calendar, Lock, Info, ChevronDown, Users, Save, Trash2, Shuffle, X, Target, MoveRight, CircleDashed, ChevronUp, Ruler, AlertOctagon, Play, CheckCircle, RotateCcw, Plus } from 'lucide-react';
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { useUser } from '@/lib/userContext';
import { useData } from '@/lib/dataContext';
import { Link } from 'wouter';

import { Switch } from "@/components/ui/switch";

// Helper to get player object
const getPlayer = (id: string) => MOCK_PLAYERS.find(p => p.id === id);

function PairingSetup({ roundId }: { roundId: string }) {
  const { teams, pairings, setPairings } = useData();
  const { isAdmin } = useUser();
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Local state for the 4 pairings (2v2)
  // Each pairing has t1: [p1, p2] and t2: [p1, p2]
  const [matches, setMatches] = useState<Array<{
    t1: [string | undefined, string | undefined], 
    t2: [string | undefined, string | undefined]
  }>>([
    { t1: [undefined, undefined], t2: [undefined, undefined] },
    { t1: [undefined, undefined], t2: [undefined, undefined] },
    { t1: [undefined, undefined], t2: [undefined, undefined] },
    { t1: [undefined, undefined], t2: [undefined, undefined] },
  ]);

  // Load existing pairings
  useEffect(() => {
    const roundPairings = pairings[roundId];
    if (roundPairings && roundPairings.length > 0) {
      const newMatches = [...matches];
      roundPairings.forEach((p, idx) => {
        if (idx < 4) {
          newMatches[idx] = {
            t1: [p.team1PlayerIds[0], p.team1PlayerIds[1]],
            t2: [p.team2PlayerIds[0], p.team2PlayerIds[1]]
          };
        }
      });
      setMatches(newMatches);
    }
  }, [pairings, roundId]);

  const handleSelect = (matchIndex: number, team: 't1' | 't2', playerIndex: 0 | 1, playerId: string | undefined) => {
    setMatches(prev => {
      const newMatches = [...prev];
      
      // If clearing a player (playerId is undefined)
      if (!playerId) {
          const currentTeamPlayers = [...newMatches[matchIndex][team]];
          currentTeamPlayers[playerIndex] = undefined;
          newMatches[matchIndex] = {
            ...newMatches[matchIndex],
            [team]: currentTeamPlayers as [string | undefined, string | undefined]
          };
          return newMatches;
      }

      // 1. Check if player is already assigned elsewhere and remove them (swap logic)
      let previousMatchIndex = -1;
      let previousTeam: 't1' | 't2' | null = null;
      let previousPlayerIndex = -1;

      prev.forEach((m, mIdx) => {
         if (m.t1[0] === playerId) { previousMatchIndex = mIdx; previousTeam = 't1'; previousPlayerIndex = 0; }
         if (m.t1[1] === playerId) { previousMatchIndex = mIdx; previousTeam = 't1'; previousPlayerIndex = 1; }
         if (m.t2[0] === playerId) { previousMatchIndex = mIdx; previousTeam = 't2'; previousPlayerIndex = 0; }
         if (m.t2[1] === playerId) { previousMatchIndex = mIdx; previousTeam = 't2'; previousPlayerIndex = 1; }
      });

      // The player currently in the target slot
      const targetPlayerId = newMatches[matchIndex][team][playerIndex];

      // Perform assignment
      const currentTeamPlayers = [...newMatches[matchIndex][team]];
      currentTeamPlayers[playerIndex] = playerId;
      newMatches[matchIndex] = {
        ...newMatches[matchIndex],
        [team]: currentTeamPlayers as [string | undefined, string | undefined]
      };

      // If the new player was somewhere else, put the displaced player there (Swap)
      if (previousMatchIndex !== -1 && previousTeam !== null && previousPlayerIndex !== -1) {
         const teamKey = previousTeam as 't1' | 't2';
         // Explicitly cast to the tuple type to avoid inference issues
         const prevTeamPlayers = [...newMatches[previousMatchIndex][teamKey]] as [string | undefined, string | undefined];
         prevTeamPlayers[previousPlayerIndex] = targetPlayerId;
         
         newMatches[previousMatchIndex] = {
            ...newMatches[previousMatchIndex],
            [teamKey]: prevTeamPlayers
         };
      }
      
      return newMatches;
    });
  };

  const handleRandomize = () => {
    if (!t1 || !t2) return;

    // Helper to shuffle array
    const shuffle = (array: string[]) => {
      const newArray = [...array];
      for (let i = newArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
      }
      return newArray;
    };

    const t1Shuffled = shuffle(t1.playerIds);
    const t2Shuffled = shuffle(t2.playerIds);

    setMatches([
      {
        t1: [t1Shuffled[0], t1Shuffled[1]],
        t2: [t2Shuffled[0], t2Shuffled[1]]
      },
      {
        t1: [t1Shuffled[2], t1Shuffled[3]],
        t2: [t2Shuffled[2], t2Shuffled[3]]
      },
      {
        t1: [t1Shuffled[0], t1Shuffled[2]],
        t2: [t2Shuffled[0], t2Shuffled[2]]
      },
      {
        t1: [t1Shuffled[1], t1Shuffled[3]],
        t2: [t2Shuffled[1], t2Shuffled[3]]
      }
    ]);
  };

  const handleSave = () => {
    const newPairings: Match[] = matches
      .filter(m => m.t1[0] && m.t1[1] && m.t2[0] && m.t2[1]) // Only save complete matches
      .map((m, idx) => ({
        id: `${roundId}-m${idx + 1}`,
        roundId,
        team1PlayerIds: [m.t1[0]!, m.t1[1]!],
        team2PlayerIds: [m.t2[0]!, m.t2[1]!]
      }));

    setPairings(roundId, newPairings);
    setIsExpanded(false);
  };

  const t1 = teams.find(t => t.id === 't1');
  const t2 = teams.find(t => t.id === 't2');

  if (!t1 || !t2) return null;

  // Helper to check if player is assigned elsewhere
  const isPlayerAssigned = (playerId: string, currentMatchIndex: number, currentTeam: 't1' | 't2', currentPlayerIndex: 0 | 1) => {
    return matches.some((m, idx) => {
        // Check other match
        if (idx !== currentMatchIndex) {
            return m.t1.includes(playerId) || m.t2.includes(playerId);
        }
        // Check same match, other team
        if (m[currentTeam === 't1' ? 't2' : 't1'].includes(playerId)) return true;
        
        // Check same match, same team, other slot
        const otherSlotIndex = currentPlayerIndex === 0 ? 1 : 0;
        return m[currentTeam][otherSlotIndex] === playerId;
    });
  };

  const assignedCount = matches.filter(m => m.t1[0] && m.t1[1] && m.t2[0] && m.t2[1]).length;

  return (
    <div className="mt-4 border-t border-border pt-4">
       <div className="flex justify-between items-center mb-2">
         <div className="flex items-center gap-2">
            <Users size={16} className="text-primary" />
            <span className="font-bold text-sm">Pairings ({assignedCount}/4 Set)</span>
         </div>
         <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-8 text-xs"
            disabled={!isAdmin}
         >
            {isExpanded ? "Hide" : "Edit"}
         </Button>
       </div>

       {!isExpanded ? (
          <div className="space-y-1 pl-6">
             {matches.map((m, idx) => {
                if (!m.t1[0] || !m.t1[1] || !m.t2[0] || !m.t2[1]) return null;
                return (
                    <div key={idx} className="text-sm flex items-center gap-2 mb-1">
                        <div className="flex gap-1">
                            <span className="text-blue-600 font-semibold">{getPlayer(m.t1[0])?.name}</span>
                            <span className="text-blue-600 font-semibold">& {getPlayer(m.t1[1])?.name}</span>
                        </div>
                        <span className="text-muted-foreground text-xs mx-1">vs</span>
                        <div className="flex gap-1">
                            <span className="text-red-600 font-semibold">{getPlayer(m.t2[0])?.name}</span>
                            <span className="text-red-600 font-semibold">& {getPlayer(m.t2[1])?.name}</span>
                        </div>
                    </div>
                );
             })}
             {assignedCount === 0 && <p className="text-sm text-muted-foreground italic">No pairings configured</p>}
          </div>
       ) : (
          <div className="bg-muted/30 p-4 rounded-lg space-y-6">
             <div className="flex justify-end gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleRandomize} 
                  className="h-8 text-xs gap-2"
                  disabled={!isAdmin}
                >
                  <Shuffle size={12} /> Randomize Pairings
                </Button>
             </div>

             {matches.map((match, idx) => (
                <div key={idx} className="bg-card p-4 rounded border border-border shadow-sm">
                   <div className="text-xs font-bold uppercase text-muted-foreground mb-3 border-b pb-1">Pairing {idx + 1}</div>
                   
                   {/* Grid Layout for 2v2 */}
                   <div className="grid grid-cols-1 md:grid-cols-[1fr,auto,1fr] gap-4 items-start">
                      
                      {/* Team 1 Column (Blue) */}
                      <div className="space-y-2">
                          <div className="text-xs font-semibold text-blue-700 mb-1">{t1.name}</div>
                          
                          {/* Player 1 */}
                          <div className="flex items-center gap-1">
                            <Select 
                                value={match.t1[0]} 
                                onValueChange={(val) => handleSelect(idx, 't1', 0, val)}
                                disabled={!isAdmin}
                            >
                                <SelectTrigger className={cn("h-8 text-xs border-blue-200 bg-blue-50/50 flex-1", match.t1[0] && "text-blue-700 font-medium")}>
                                <SelectValue placeholder="Select Player 1" />
                                </SelectTrigger>
                                <SelectContent>
                                    {t1.playerIds.map(pid => {
                                        const p = getPlayer(pid);
                                        if (!p) return null;
                                        const isDisabled = isPlayerAssigned(pid, idx, 't1', 0);
                                        return (
                                            <SelectItem 
                                                key={pid} 
                                                value={pid} 
                                                disabled={isDisabled}
                                                className="text-blue-700 focus:text-blue-800 focus:bg-blue-50"
                                            >
                                                {p.name}
                                            </SelectItem>
                                        );
                                    })}
                                </SelectContent>
                            </Select>
                            {match.t1[0] && isAdmin && (
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                    onClick={() => handleSelect(idx, 't1', 0, undefined)}
                                >
                                    <X size={12} />
                                </Button>
                            )}
                          </div>

                          {/* Player 2 */}
                          <div className="flex items-center gap-1">
                            <Select 
                                value={match.t1[1]} 
                                onValueChange={(val) => handleSelect(idx, 't1', 1, val)}
                                disabled={!isAdmin}
                            >
                                <SelectTrigger className={cn("h-8 text-xs border-blue-200 bg-blue-50/50 flex-1", match.t1[1] && "text-blue-700 font-medium")}>
                                <SelectValue placeholder="Select Player 2" />
                                </SelectTrigger>
                                <SelectContent>
                                    {t1.playerIds.map(pid => {
                                        const p = getPlayer(pid);
                                        if (!p) return null;
                                        const isDisabled = isPlayerAssigned(pid, idx, 't1', 1);
                                        return (
                                            <SelectItem 
                                                key={pid} 
                                                value={pid} 
                                                disabled={isDisabled}
                                                className="text-blue-700 focus:text-blue-800 focus:bg-blue-50"
                                            >
                                                {p.name}
                                            </SelectItem>
                                        );
                                    })}
                                </SelectContent>
                            </Select>
                            {match.t1[1] && isAdmin && (
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                    onClick={() => handleSelect(idx, 't1', 1, undefined)}
                                >
                                    <X size={12} />
                                </Button>
                            )}
                          </div>
                      </div>

                      {/* VS Separator */}
                      <div className="flex flex-col items-center justify-center h-full py-2 md:py-0">
                        <span className="text-xs font-bold text-muted-foreground bg-muted px-2 py-1 rounded-full">VS</span>
                      </div>

                      {/* Team 2 Column (Red) */}
                      <div className="space-y-2">
                          <div className="text-xs font-semibold text-red-700 mb-1">{t2.name}</div>
                          
                          {/* Player 1 */}
                          <div className="flex items-center gap-1">
                            <Select 
                                value={match.t2[0]} 
                                onValueChange={(val) => handleSelect(idx, 't2', 0, val)}
                                disabled={!isAdmin}
                            >
                                <SelectTrigger className={cn("h-8 text-xs border-red-200 bg-red-50/50 flex-1", match.t2[0] && "text-red-700 font-medium")}>
                                <SelectValue placeholder="Select Player 1" />
                                </SelectTrigger>
                                <SelectContent>
                                    {t2.playerIds.map(pid => {
                                        const p = getPlayer(pid);
                                        if (!p) return null;
                                        const isDisabled = isPlayerAssigned(pid, idx, 't2', 0);
                                        return (
                                            <SelectItem 
                                                key={pid} 
                                                value={pid} 
                                                disabled={isDisabled}
                                                className="text-red-700 focus:text-red-800 focus:bg-red-50"
                                            >
                                                {p.name}
                                            </SelectItem>
                                        );
                                    })}
                                </SelectContent>
                            </Select>
                            {match.t2[0] && isAdmin && (
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                    onClick={() => handleSelect(idx, 't2', 0, undefined)}
                                >
                                    <X size={12} />
                                </Button>
                            )}
                          </div>

                          {/* Player 2 */}
                          <div className="flex items-center gap-1">
                            <Select 
                                value={match.t2[1]} 
                                onValueChange={(val) => handleSelect(idx, 't2', 1, val)}
                                disabled={!isAdmin}
                            >
                                <SelectTrigger className={cn("h-8 text-xs border-red-200 bg-red-50/50 flex-1", match.t2[1] && "text-red-700 font-medium")}>
                                <SelectValue placeholder="Select Player 2" />
                                </SelectTrigger>
                                <SelectContent>
                                    {t2.playerIds.map(pid => {
                                        const p = getPlayer(pid);
                                        if (!p) return null;
                                        const isDisabled = isPlayerAssigned(pid, idx, 't2', 1);
                                        return (
                                            <SelectItem 
                                                key={pid} 
                                                value={pid} 
                                                disabled={isDisabled}
                                                className="text-red-700 focus:text-red-800 focus:bg-red-50"
                                            >
                                                {p.name}
                                            </SelectItem>
                                        );
                                    })}
                                </SelectContent>
                            </Select>
                            {match.t2[1] && isAdmin && (
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                    onClick={() => handleSelect(idx, 't2', 1, undefined)}
                                >
                                    <X size={12} />
                                </Button>
                            )}
                          </div>
                      </div>

                   </div>
                </div>
             ))}
             
             <Button className="w-full" size="sm" onClick={handleSave}>
                <Save size={14} className="mr-2" /> Save All Pairings
             </Button>
          </div>
       )}
    </div>
  );
}


function ParticipantsDialog({ 
  gameName, 
  participants, 
  allPlayers, 
  onSave 
}: { 
  gameName: string, 
  participants: string[], 
  allPlayers: Player[], 
  onSave: (ids: string[]) => void 
}) {
  const [selected, setSelected] = useState<string[]>(participants);
  const [open, setOpen] = useState(false);

  // Sync with props when opened or changed
  useEffect(() => {
    setSelected(participants);
  }, [participants]);

  const toggle = (id: string) => {
    if (selected.includes(id)) {
      setSelected(selected.filter(p => p !== id));
    } else {
      setSelected([...selected, id]);
    }
  };

  const handleSave = () => {
    onSave(selected);
    // Ideally close dialog here, but it's uncontrolled in parent. 
    // Usually we'd control open state. 
    // But Trigger asChild handles opening. Closing needs `DialogClose` or controlled state.
    // Let's use controlled state in parent or just use a close button inside.
    // Actually, radix Dialog content doesn't auto close on save.
    // Let's make this component accept `setOpen`? 
    // Or just simple inline component.
    // Let's wrap it properly.
  };

  return (
    <DialogContent>
      <div className="mb-4">
        <h3 className="font-bold text-lg">{gameName} Participants</h3>
        <p className="text-sm text-muted-foreground">Select players competing in this game.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        {allPlayers.map(p => (
           <div 
             key={p.id} 
             className={`flex items-center gap-2 p-2 rounded border cursor-pointer ${selected.includes(p.id) ? 'bg-primary/10 border-primary' : 'bg-card border-border'}`}
             onClick={() => toggle(p.id)}
           >
             <div className={`h-4 w-4 rounded-full border flex items-center justify-center ${selected.includes(p.id) ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                {selected.includes(p.id) && <div className="h-2 w-2 bg-white rounded-full" />}
             </div>
             <span className="text-sm font-medium">{p.name}</span>
           </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
         <Button onClick={handleSave} className="w-full">Save Participants</Button>
      </div>
    </DialogContent>
  );
}


function RoundMiniGames({ round }: { round: typeof MOCK_ROUNDS[0] }) {
  const { driveDistances, closestPinDistances, lostBalls, miniGameSettings, updateMiniGameSetting, playerHoles, bettingState, toggleBettingParticipant, placeBet, respondToBet, funds, scores } = useData();
  const { currentUser } = useUser();
  const [expandedGame, setExpandedGame] = useState<string | null>(null);
  
  // Local state for betting
  const [betTarget, setBetTarget] = useState<string>('');
  const [betAmount, setBetAmount] = useState<string>('1');
  const [betHole, setBetHole] = useState<number>(1);

  // Initialize bet hole to current hole
  useEffect(() => {
    const currentHoleIndex = playerHoles[currentUser.id] || 0;
    setBetHole(currentHoleIndex + 1);
  }, [playerHoles, currentUser.id]);

  // Get settings for this round
  const currentSettings = miniGameSettings[round.id] || { master: false, games: {} };
  const isMasterEnabled = currentSettings.master;
  
  // Betting Settings
  const roundBettingState = bettingState[round.id] || { participants: {}, bets: [] };

  // Filter for pending bets involving me
  const myPendingBets = roundBettingState.bets.filter(b => 
    (b.targetId === currentUser.id && b.status === 'pending') ||
    (b.initiatorId === currentUser.id && b.status === 'pending')
  );

  const handlePlaceBet = () => {
      const amount = parseFloat(betAmount);
      if (isNaN(amount) || amount <= 0) {
          toast("Please enter a valid amount.");
          return;
      }
      
      const myFunds = funds[currentUser.id] || 0;
      if (myFunds < amount) {
          toast("Insufficient funds! Please add funds to your wallet in Profile.");
          return;
      }
      
      if (!betTarget) {
          toast("Please select a player to bet against.");
          return;
      }

      placeBet(round.id, betHole, currentUser.id, betTarget, amount);
      toast(`Bet request sent to ${getPlayer(betTarget)?.name} for $${amount}`);
      setBetTarget('');
  };

  const checkExpiration = (timestamp: number) => {
      const diff = Date.now() - timestamp;
      return diff > 2 * 60 * 1000; // 2 minutes
  };

  // Force re-render every second to update timers
  const [tick, setTick] = useState(0);
  useEffect(() => {
      const timer = setInterval(() => setTick(t => t + 1), 1000);
      return () => clearInterval(timer);
  }, []);

  const handleToggleGame = (gameId: string, isEnabled: boolean) => {
      const currentHoleIndex = playerHoles[currentUser.id] || 0;
      const startHole = currentHoleIndex + 1;
      
      const existingGame = currentSettings.games[gameId];
      const participants = existingGame?.participants || MOCK_PLAYERS.map(p => p.id);
      
      updateMiniGameSetting(round.id, gameId, isEnabled, startHole, participants);
  };
  
  const handleUpdateParticipants = (gameId: string, newParticipants: string[]) => {
      const game = currentSettings.games[gameId];
      if (!game) return;
      updateMiniGameSetting(round.id, gameId, game.enabled, game.startHole, newParticipants);
  };

  const handleToggleParticipant = (gameId: string, playerId: string, isParticipating: boolean) => {
      const game = currentSettings.games[gameId];
      if (!game) return;
      
      let newParticipants = game.participants || [];
      if (isParticipating) {
          if (!newParticipants.includes(playerId)) {
              newParticipants = [...newParticipants, playerId];
          }
      } else {
          newParticipants = newParticipants.filter(id => id !== playerId);
      }
      
      handleUpdateParticipants(gameId, newParticipants);
  };
  
  const handleToggleBettingPlayer = (playerId: string, isParticipating: boolean) => {
      const currentHoleIndex = playerHoles[currentUser.id] || 0;
      const startHole = currentHoleIndex + 1;
      toggleBettingParticipant(round.id, playerId, isParticipating, startHole);
  };

  // Calculate Leaderboards (Global cumulative)
  const calculateLeaderboard = (gameId: string) => {
    const points: Record<string, number> = {};
    MOCK_PLAYERS.forEach(p => points[p.id] = 0);

    if (gameId === 'longest-drive') {
        MOCK_ROUNDS.forEach(r => {
            const course = MOCK_COURSES.find(c => c.id === r.courseId);
            if (!course) return;

            course.holes.forEach(hole => {
                if (hole.par === 5) {
                    let maxDist = 0;
                    let winnerId = null;
                    MOCK_PLAYERS.forEach(p => {
                        const dist = driveDistances[`${r.id}-${p.id}-${hole.number}`] || 0;
                        if (dist > maxDist) {
                            maxDist = dist;
                            winnerId = p.id;
                        }
                    });
                    if (winnerId) points[winnerId] = (points[winnerId] || 0) + 1;
                }
            });
        });
    } else if (gameId === 'closest-pin') {
        MOCK_ROUNDS.forEach(r => {
            const course = MOCK_COURSES.find(c => c.id === r.courseId);
            if (!course) return;

            course.holes.forEach(hole => {
                if (hole.par === 3) {
                    let minDist = Infinity;
                    let winnerId = null;
                    MOCK_PLAYERS.forEach(p => {
                        const dist = closestPinDistances[`${r.id}-${p.id}-${hole.number}`];
                        if (dist !== undefined && dist !== null && dist < minDist) {
                            minDist = dist;
                            winnerId = p.id;
                        }
                    });
                    if (winnerId) points[winnerId] = (points[winnerId] || 0) + 1;
                }
            });
        });
    } else if (gameId === 'lost-balls') {
        MOCK_PLAYERS.forEach(p => {
            let totalLost = 0;
            MOCK_ROUNDS.forEach(r => {
                const course = MOCK_COURSES.find(c => c.id === r.courseId);
                if (!course) return;
                course.holes.forEach(hole => {
                    const count = lostBalls[`${r.id}-${p.id}-${hole.number}`] || 0;
                    totalLost += count;
                });
            });
            points[p.id] = totalLost;
        });
        return Object.entries(points)
            .map(([playerId, score]) => ({
                player: MOCK_PLAYERS.find(p => p.id === playerId)!,
                score
            }))
            .sort((a, b) => b.score - a.score);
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
      id: 'lost-balls',
      title: 'Lost Balls',
      description: 'Track how many balls each player loses.',
      icon: <AlertOctagon className="h-8 w-8 text-amber-500" />,
      color: 'bg-amber-500/10 text-amber-600',
      holes: 'Any Hole',
      unit: 'balls'
    }
  ];

  return (
    <Card className={`border-border shadow-sm mb-4 transition-all duration-300 ${isMasterEnabled ? 'ring-1 ring-primary/20' : ''}`}>
        <div className="p-4 flex items-center justify-between bg-card rounded-xl">
          <div className="flex items-center gap-3">
             <div className={`h-10 w-10 rounded-full flex items-center justify-center ${isMasterEnabled ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                <Trophy size={18} />
             </div>
             <div>
               <h3 className="font-bold text-lg">{round.name}</h3>
               <p className="text-xs text-muted-foreground">{isMasterEnabled ? 'Mini games active' : 'Mini games disabled'}</p>
             </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground hidden sm:inline-block">Enable All</span>
            <Switch 
                checked={isMasterEnabled}
                onCheckedChange={(val) => updateMiniGameSetting(round.id, 'master', val)}
            />
          </div>
        </div>

        {isMasterEnabled && (
        <div className="px-4 pb-4 pt-2 border-t border-border bg-muted/10 animate-in slide-in-from-top-2 duration-300">
          <div className="grid gap-4 mt-4">
          {/* Betting Game Card - Special Case */}
          <Card className="overflow-hidden border-green-200 shadow-sm">
            <div 
                className="p-4 flex items-center justify-between cursor-pointer bg-green-50/50 hover:bg-green-50 transition-colors"
                onClick={() => setExpandedGame(expandedGame === 'betting' ? null : 'betting')}
            >
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-700">
                        <span className="font-bold text-lg">$</span>
                    </div>
                    <div>
                        <div className="font-bold text-foreground">Betting</div>
                        <div className="text-xs text-muted-foreground">Peer-to-peer bets</div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="text-right mr-2 hidden sm:block">
                        <div className="text-xs font-bold text-green-600">
                            Wallet: ${(funds[currentUser.id] || 0).toFixed(2)}
                        </div>
                    </div>
                    {expandedGame === 'betting' ? <ChevronUp size={20} className="text-muted-foreground" /> : <ChevronDown size={20} className="text-muted-foreground" />}
                </div>
            </div>
            
            {expandedGame === 'betting' && (
                <div className="px-4 pb-4 pt-2 border-t border-border bg-white animate-in slide-in-from-top-2 duration-200">
                    
                    {/* Active/Pending Bets List */}
                    {myPendingBets.length > 0 && (
                        <div className="mb-4 space-y-2">
                            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Pending Bets</h4>
                            {myPendingBets.map(bet => {
                                const isInitiator = bet.initiatorId === currentUser.id;
                                const opponentId = isInitiator ? bet.targetId : bet.initiatorId;
                                const opponent = getPlayer(opponentId);
                                const isExpired = checkExpiration(bet.createdAt);
                                const timeLeft = Math.max(0, 120 - Math.floor((Date.now() - bet.createdAt) / 1000));
                                
                                return (
                                    <div key={bet.id} className="bg-yellow-50 border border-yellow-200 rounded p-3 flex flex-col gap-2">
                                        <div className="flex justify-between items-center">
                                            <div className="text-sm">
                                                <span className="font-bold">{isInitiator ? 'You' : opponent?.name}</span> bet <span className="font-bold">${bet.amount}</span> on Hole {bet.holeNumber}
                                            </div>
                                            <div className="text-xs font-mono bg-white px-2 py-1 rounded border border-yellow-100">
                                                {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                                            </div>
                                        </div>
                                        
                                        {!isInitiator && !isExpired && (
                                            <div className="flex gap-2 mt-1">
                                                <Button 
                                                    size="sm" 
                                                    className="flex-1 bg-green-600 hover:bg-green-700 h-8 text-xs"
                                                    onClick={() => respondToBet(bet.id, 'accepted')}
                                                >
                                                    Accept (${bet.amount})
                                                </Button>
                                                <Button 
                                                    size="sm" 
                                                    variant="outline" 
                                                    className="flex-1 h-8 text-xs border-red-200 text-red-600 hover:bg-red-50"
                                                    onClick={() => respondToBet(bet.id, 'rejected')}
                                                >
                                                    Reject
                                                </Button>
                                            </div>
                                        )}
                                        {isInitiator && !isExpired && (
                                            <div className="text-xs text-muted-foreground italic text-center">Waiting for opponent...</div>
                                        )}
                                        {isExpired && (
                                            <div className="text-xs text-red-500 font-bold text-center bg-red-50 p-1 rounded">Expired / Void</div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Place New Bet Form */}
                    <div className="bg-muted/30 p-4 rounded-lg border border-border">
                        <h4 className="text-sm font-bold mb-3 flex items-center gap-2">
                            <Plus size={14} /> Place New Bet
                        </h4>
                        
                        <div className="grid grid-cols-2 gap-3 mb-3">
                            <div className="space-y-1">
                                <label className="text-xs text-muted-foreground">Opponent</label>
                                <Select value={betTarget} onValueChange={setBetTarget}>
                                    <SelectTrigger className="h-9 text-xs">
                                        <SelectValue placeholder="Select player" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {MOCK_PLAYERS.filter(p => p.id !== currentUser.id).map(p => (
                                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs text-muted-foreground">Hole</label>
                                <Select value={betHole.toString()} onValueChange={(v) => setBetHole(parseInt(v))}>
                                    <SelectTrigger className="h-9 text-xs">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {Array.from({ length: 18 }, (_, i) => i + 1).map(h => (
                                            <SelectItem key={h} value={h.toString()}>Hole {h}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        
                        <div className="space-y-1 mb-4">
                            <label className="text-xs text-muted-foreground flex justify-between">
                                <span>Amount ($)</span>
                                <span className="text-[10px] text-primary">Max: ${(funds[currentUser.id] || 0).toFixed(2)}</span>
                            </label>
                            <div className="flex gap-2">
                                <Input 
                                    type="number" 
                                    value={betAmount} 
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setBetAmount(e.target.value)}
                                    className="h-9"
                                    min="1"
                                />
                                {[1, 5, 10, 20].map(amt => (
                                    <Button 
                                        key={amt} 
                                        variant="outline" 
                                        size="sm" 
                                        className={`h-9 w-9 p-0 ${betAmount === amt.toString() ? 'border-primary bg-primary/5' : ''}`}
                                        onClick={() => setBetAmount(amt.toString())}
                                    >
                                        ${amt}
                                    </Button>
                                ))}
                            </div>
                        </div>
                        
                        <Button className="w-full bg-green-600 hover:bg-green-700" onClick={handlePlaceBet}>
                            Send Bet Request
                        </Button>
                    </div>
                    
                </div>
            )}
          </Card>

          {games.map((game) => {
            const leaderboard = calculateLeaderboard(game.id);
            const isExpanded = expandedGame === game.id;
            const gameSetting = currentSettings.games[game.id];
            const isGameEnabled = gameSetting?.enabled || false;
            
            const showLeaderboard = game.id === 'longest-drive' || game.id === 'closest-pin' || game.id === 'lost-balls';

            return (
            <Card 
                key={game.id} 
                className={`border-border shadow-sm transition-all overflow-hidden group ${isExpanded ? 'ring-2 ring-primary ring-offset-2' : 'hover:shadow-md'}`}
            >
              <CardContent className="p-0">
                <div className="flex items-stretch">
                    {/* Icon Section */}
                    <div 
                        className={`w-24 flex items-center justify-center ${game.color} shrink-0 cursor-pointer`}
                        onClick={() => setExpandedGame(isExpanded ? null : game.id)}
                    >
                        {game.icon}
                    </div>

                    {/* Content Section */}
                    <div className="flex-1 p-4 flex flex-col justify-center min-w-0 border-r border-border/50">
                        <div 
                            className="cursor-pointer"
                            onClick={() => setExpandedGame(isExpanded ? null : game.id)}
                        >
                            <div className="flex justify-between items-start">
                                <h3 className="font-bold text-lg text-foreground mb-1 truncate">{game.title}</h3>
                            </div>
                            <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{game.description}</p>
                            <div className="flex items-center justify-between mt-auto">
                                <span className="text-[10px] font-bold uppercase tracking-wider bg-secondary px-2 py-1 rounded text-secondary-foreground">
                                {game.holes}
                                </span>
                                {isExpanded ? <ChevronUp size={16} className="text-primary" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                            </div>
                        </div>
                    </div>

                    {/* Toggle Section */}
                    <div className="w-16 flex items-center justify-center bg-secondary/10 flex-col gap-1">
                        <Switch 
                            checked={isGameEnabled}
                            onCheckedChange={(val) => handleToggleGame(game.id, val)}
                        />
                        {isGameEnabled && (
                            <div className="flex flex-col items-center gap-1 mt-1">
                                <div className="text-[10px] text-muted-foreground flex items-center">
                                    <Users size={10} className="mr-1" />
                                    {gameSetting?.participants?.length || MOCK_PLAYERS.length}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Expansion Area */}
                {isExpanded && (
                    <div className="bg-secondary/20 border-t border-border p-4 animate-in slide-in-from-top-2 duration-200">
                        
                        {/* Participants Section */}
                        {isGameEnabled && (
                            <div className="mb-6">
                                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Participants</h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {MOCK_PLAYERS.map(player => {
                                        const participants = gameSetting?.participants || MOCK_PLAYERS.map(p => p.id);
                                        const isParticipating = participants.includes(player.id);
                                        
                                        return (
                                            <div key={player.id} className="flex items-center justify-between p-2 rounded border border-border bg-card">
                                                <div className="flex items-center gap-2">
                                                    <div className="h-6 w-6 rounded-full bg-secondary flex items-center justify-center text-xs font-bold shrink-0 border border-border">
                                                        {player.avatar}
                                                    </div>
                                                    <span className="font-medium text-sm">{player.name}</span>
                                                </div>
                                                <Switch 
                                                    checked={isParticipating}
                                                    onCheckedChange={(checked) => handleToggleParticipant(game.id, player.id, checked)}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Leaderboard Section (if applicable) */}
                        {showLeaderboard && (
                            <div>
                                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Current Standings (Overall)</h4>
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
                        
                        {!isGameEnabled && (
                            <p className="text-center text-sm text-muted-foreground italic py-4">Enable this game to configure participants.</p>
                        )}
                    </div>
                )}
              </CardContent>
            </Card>
            );
          })}
          </div>
        </div>
        )}
    </Card>
  );
}

function MiniGamesSection() {
  const { rounds } = useData();

  return (
    <div className="mt-12">
        <div className="mb-6">
            <h2 className="text-2xl font-serif font-bold text-primary mb-2">Mini Games</h2>
            <p className="text-muted-foreground">Configure side challenges for each round.</p>
        </div>

        <div className="space-y-4">
            {rounds.map(round => (
                <RoundMiniGames key={round.id} round={round} />
            ))}
        </div>
    </div>
  );
}

export default function Games() {
  const { isAdmin } = useUser();
  const { rounds, updateRoundGameType, roundStatus, startRound, finishRound, restartRound, scores } = useData();

  // Update game type for selected round
  const handleUpdateGameType = (roundId: string, gameType: string) => {
    if (!isAdmin) return;
    updateRoundGameType(roundId, gameType);
  };
  
  const checkRoundCompletion = (roundId: string) => {
      // Find round and course
      const round = rounds.find(r => r.id === roundId);
      if (!round) return false;
      const course = MOCK_COURSES.find(c => c.id === round.courseId);
      if (!course) return false;
      
      // Check every player, every hole
      for (const player of MOCK_PLAYERS) {
          for (const hole of course.holes) {
              const scoreKey = `${roundId}-${player.id}-${hole.number}`;
              if (scores[scoreKey] === undefined) {
                  return false;
              }
          }
      }
      return true;
  };
  
  const handleFinishRound = (roundId: string) => {
      if (!checkRoundCompletion(roundId)) {
          toast.error("Cannot finish round. One or more scores are missing.");
          return;
      }
      finishRound(roundId);
      toast.success("Round completed successfully!");
  };

  const handleRestartRound = (roundId: string) => {
      restartRound(roundId);
      toast.success("Round restarted. Scores have been cleared.");
  };

  const gameOptions: GameType[] = ['Two Ball', '2v2', 'Captains Choice', 'Stroke Play'];

  return (
    <Layout>
      <div className="p-6 pt-8 min-h-screen bg-muted/30">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary mb-2">Game Setup</h1>
            <p className="text-muted-foreground">Configure formats and pairings for each round.</p>
          </div>
          {!isAdmin && (
             <Badge variant="outline" className="gap-1 text-muted-foreground">
                <Lock size={10} /> Read Only
             </Badge>
          )}
        </div>

        {/* Rounds List */}
        <div className="space-y-4 mb-8">
          {rounds.map(round => {
            const status = roundStatus[round.id] || 'pending';
            const isActive = status === 'active';
            const isCompleted = status === 'completed';
            const isRoundComplete = checkRoundCompletion(round.id);
            
            return (
             <div key={round.id} className="bg-card p-4 rounded-xl border border-border shadow-sm">
               <div className="flex justify-between items-center mb-3">
                  <div className="flex items-center gap-3">
                     <div>
                         <h2 className="font-bold text-lg">{round.name}</h2>
                         <p className="text-xs text-muted-foreground">{round.gameType}</p>
                     </div>
                     {isActive && <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200">Active</Badge>}
                     {isCompleted && <Badge variant="outline">Completed</Badge>}
                  </div>
                  <div className="flex gap-2">
                    {!isActive && !isCompleted && (
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button 
                                    size="sm" 
                                    className="gap-2 bg-primary hover:bg-primary/90"
                                    disabled={!isAdmin}
                                >
                                    <Play size={14} fill="currentColor" />
                                    Start Round
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Start Round?</DialogTitle>
                                    <DialogDescription>
                                        Are you sure you want to start this round? If you have a previous round active, it will remain active until completed.
                                    </DialogDescription>
                                </DialogHeader>
                                <DialogFooter className="gap-2 sm:gap-0">
                                    <DialogClose asChild>
                                        <Button variant="outline">Cancel</Button>
                                    </DialogClose>
                                    <DialogClose asChild>
                                        <Button onClick={() => startRound(round.id)}>Yes, Start Round</Button>
                                    </DialogClose>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    )}
                    
                    {isActive && (
                        <div className="flex items-center gap-2">
                            {/* Restart Round Button with Confirmation */}
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button 
                                        size="sm" 
                                        variant="outline"
                                        className="gap-2 text-destructive border-destructive/20 hover:bg-destructive/10"
                                        disabled={!isAdmin}
                                    >
                                        <RotateCcw size={14} />
                                        Restart Round
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Restart Round?</DialogTitle>
                                        <DialogDescription>
                                            Are you sure you want to restart this round? This will clear all scores and mini-game progress for this round. This action cannot be undone.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <DialogFooter className="gap-2 sm:gap-0">
                                        <DialogClose asChild>
                                            <Button variant="outline">No, Continue Round</Button>
                                        </DialogClose>
                                        <DialogClose asChild>
                                            <Button variant="destructive" onClick={() => handleRestartRound(round.id)}>Yes, Restart Round</Button>
                                        </DialogClose>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>

                            {!isRoundComplete && (
                                <span className="text-xs text-muted-foreground italic hidden sm:inline-block">
                                    Scores incomplete
                                </span>
                            )}
                            <Button 
                                size="sm" 
                                className={cn(
                                    "gap-2 transition-colors",
                                    isRoundComplete 
                                        ? "bg-green-700 hover:bg-green-800 text-white" 
                                        : "bg-green-100 text-green-700 hover:bg-green-100 opacity-80 cursor-not-allowed"
                                )}
                                onClick={() => isRoundComplete && handleFinishRound(round.id)}
                                disabled={!isAdmin || !isRoundComplete}
                                title={!isRoundComplete ? "All scores must be entered to finish round" : "Finish Round"}
                            >
                                <CheckCircle size={14} />
                                Finish Round
                            </Button>
                        </div>
                    )}
                    
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild disabled={!isAdmin || isActive || isCompleted}>
                        <Button variant="outline" className="gap-2" disabled={!isAdmin || isActive || isCompleted}>
                            {round.gameType || 'Select Game'} 
                            {isAdmin ? <ChevronDown size={14} /> : <Lock size={12} className="opacity-50" />}
                        </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                        {gameOptions.map(opt => (
                            <DropdownMenuItem key={opt} onClick={() => handleUpdateGameType(round.id, opt)}>
                            {opt}
                            </DropdownMenuItem>
                        ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
               </div>
               
               {/* Game Description Mock */}
               <div className="bg-secondary/30 p-3 rounded-lg text-sm text-muted-foreground flex gap-2 items-start mb-2">
                  <Trophy size={16} className="mt-0.5 text-primary shrink-0" />
                  <div>
                    {round.gameType === 'Two Ball' && "Best score of the pair counts for the team score on each hole."}
                    {round.gameType === '2v2' && "Both scores for the team will be added together for each hole. The lowest team total for the round will win."}
                    {round.gameType === 'Captains Choice' && "Scramble format (Stroke Play): The best score by the team is the taken score. Lowest total score at the end wins."}
                    {round.gameType === 'Stroke Play' && "Individual Stroke Play. Normal scoring for all players. Team standings are NOT updated for this round."}
                  </div>
               </div>

               {/* Pairing Setup Component */}
               {round.gameType !== 'Stroke Play' && (
                  <PairingSetup roundId={round.id} />
               )}
             </div>
          )})}
        </div>

        <MiniGamesSection />

        {/* Info Card about Teams */}
        <Card className="border-dashed border-border bg-transparent shadow-none">
           <CardContent className="p-6 flex flex-col items-center text-center text-muted-foreground">
              <Info size={32} className="mb-2 opacity-50" />
              <p className="text-sm">To manage team rosters and names, please visit the <Link href="/teams"><a className="text-primary font-bold hover:underline">Teams</a></Link> tab.</p>
           </CardContent>
        </Card>

      </div>
    </Layout>
  );
}