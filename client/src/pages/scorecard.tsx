import React, { useState, useEffect, useRef } from 'react';
import Layout from '@/components/layout';
import { MOCK_COURSES, MOCK_PLAYERS, TeeColor } from '@/lib/mockData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronLeft, ChevronRight, Save, ChevronDown, Lock, X, Trophy, Target, AlertOctagon } from 'lucide-react';
import { toast } from "sonner";
import { Card } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { cn } from '@/lib/utils';
import { useUser } from '@/lib/userContext';
import { useData, BetType } from '@/lib/dataContext';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export default function Scorecard() {
  const { isAdmin, currentUser } = useUser();
  const { 
    rounds, 
    scores, 
    driveDistances,
    closestPinDistances,
    lostBalls,
    updateScore: updateGlobalScore, 
    updateDriveDistance,
    updateClosestPinDistance,
    updateLostBalls,
    playerHoles, 
    updatePlayerHole,
    activeRoundId,
    setActiveRoundId,
    activeCourseId,
    setActiveCourseId,
    teams,
    miniGameSettings,
    bettingState,
    placeBet,
    respondToBet,
    settleBet,
    roundStatus,
    funds
  } = useData();

  const [betAmount, setBetAmount] = useState('5');
  const [selectedBetType, setSelectedBetType] = useState<BetType>('hole_score');
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);

  // Round Status Check
  const isRoundStarted = roundStatus[activeRoundId] === 'active' || roundStatus[activeRoundId] === 'completed';

  // Mini Game Settings for current round
  const currentMiniGameSettings = miniGameSettings[activeRoundId] || { master: false, games: {} };
  const isMiniGamesMasterEnabled = currentMiniGameSettings.master;
  
  // Helper to check if a specific game is enabled for the current hole
  const isGameEnabledForHole = (gameId: string) => {
      if (!isMiniGamesMasterEnabled) return false;
      const gameSetting = currentMiniGameSettings.games[gameId];
      if (!gameSetting || !gameSetting.enabled) return false;
      
      // Check if current hole is eligible based on startHole
      // currentHole.number is 1-18
      return currentHole.number >= gameSetting.startHole;
  };

  // Use global active round/course
  const currentRound = rounds.find(r => r.id === activeRoundId) || rounds[0];
  const currentCourse = MOCK_COURSES.find(c => c.id === activeCourseId) || MOCK_COURSES[0];

  // Initialize hole index from user's saved progress or default to 0
  const [currentHoleIndex, setCurrentHoleIndex] = useState(() => {
    return playerHoles[currentUser.id] || 0;
  });
  
  const [currentTee, setCurrentTee] = useState<TeeColor>('Black');
  // Track expanded player for scorecard details
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  
  // Get holes for the selected tee
  const currentHoles = currentCourse.tees[currentTee];
  const currentHole = currentHoles[currentHoleIndex];

  // Betting State for current round (Moved here to access currentHole)
  const roundBettingState = bettingState[activeRoundId] || { participants: {}, bets: [] };
  const isBettingParticipating = !!roundBettingState.participants[currentUser.id];
  const activeBets = roundBettingState.bets.filter(b => b.holeNumber === currentHole.number);

  // Calculate Betting Balances (Only for Active Round)
  const bettingBalances: Record<string, number> = {};
  const rState = bettingState[activeRoundId];
  
  if (rState) {
      // Initialize with 0 for this round (Funds are separate)
      Object.keys(rState.participants).forEach((pid) => {
          bettingBalances[pid] = 0;
      });
      
      // Process bets for this round
      rState.bets.forEach(bet => {
          if (bet.status === 'rejected') {
              bettingBalances[bet.initiatorId] = (bettingBalances[bet.initiatorId] || 0) + 0.5;
              bettingBalances[bet.targetId] = (bettingBalances[bet.targetId] || 0) - 0.5;
          } else if (bet.status === 'accepted') {
              const initiatorScore = scores[`${bet.roundId}-${bet.initiatorId}-${bet.holeNumber}`];
              const targetScore = scores[`${bet.roundId}-${bet.targetId}-${bet.holeNumber}`];
              
              if (initiatorScore !== undefined && targetScore !== undefined) {
                  const amount = bet.amount || 1;
                  if (initiatorScore < targetScore) {
                      bettingBalances[bet.initiatorId] = (bettingBalances[bet.initiatorId] || 0) + amount;
                      bettingBalances[bet.targetId] = (bettingBalances[bet.targetId] || 0) - amount;
                  } else if (initiatorScore > targetScore) {
                      bettingBalances[bet.targetId] = (bettingBalances[bet.targetId] || 0) + amount;
                      bettingBalances[bet.initiatorId] = (bettingBalances[bet.initiatorId] || 0) - amount;
                  } else {
                      // Tie
                       bettingBalances[bet.targetId] = (bettingBalances[bet.targetId] || 0) + amount;
                       bettingBalances[bet.initiatorId] = (bettingBalances[bet.initiatorId] || 0) - amount;
                  }
              }
          }
      });
  }

  // Update global player hole tracking
  useEffect(() => {
    updatePlayerHole(currentUser.id, currentHoleIndex);
  }, [currentHoleIndex, currentUser.id]);

  // Reset hole index when changing rounds ONLY if the user hasn't played this round yet
  // Or simplistically, just reset to 0 if we switch rounds to avoid out-of-bounds
  // But since we init from playerHoles, we should just respect that.
  // However, if activeRoundId changes, we might want to look up if we have a saved hole for *that* round?
  // The current playerHoles map is just { playerId: holeIndex }, it doesn't distinguish rounds.
  // For this mock, let's assume playerHoles tracks the "current active hole" regardless of round, 
  // OR we should reset to 0 if the round changes. 
  // Let's reset to 0 on round change to be safe, unless we want complex per-round tracking.
  useEffect(() => {
     setCurrentHoleIndex(0);
  }, [activeRoundId]);

  // Auto-scroll to current hole in the banner
  useEffect(() => {
    if (scrollRef.current) {
      const button = scrollRef.current.querySelector(`[data-hole="${currentHoleIndex}"]`);
      if (button) {
        button.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [currentHoleIndex]);

  const handleNextHole = () => {
    if (currentHoleIndex < 17) {
        setCurrentHoleIndex(prev => prev + 1);
    } else {
        // Last hole check
        // Check if there are missing scores for the current round
        // We can do a quick check for the current user or all players? 
        // User request: "Send an alert to the player that they are missing "One or more scores" if they get to the last hole and have not filled in all their scores."
        // This implies checking specifically when they are on the last hole (maybe trying to go "next" which doesn't exist, or just being there).
        // Let's assume checking *all* scores for the current round when they are on the 18th hole.
        
        let missingScores = false;
        // Check all holes for current user? Or all players? Assuming current user context primarily or global depending on interpretation.
        // "alert to the player" -> likely current user.
        // Let's check if the *current user* has filled all their scores.
        
        for (const h of currentHoles) {
             const key = `${currentRound.id}-${currentUser.id}-${h.number}`;
             if (scores[key] === undefined) {
                 missingScores = true;
                 break;
             }
        }
        
        if (missingScores) {
             toast.warning("You have one or more missing scores for this round!", {
                 description: "Please review your scorecard before finishing."
             });
        }
    }
  };

  const handlePrevHole = () => {
    if (currentHoleIndex > 0) setCurrentHoleIndex(prev => prev - 1);
  };

  const updateScore = (playerId: string, delta: number) => {
    const key = `${currentRound.id}-${playerId}-${currentHole.number}`;
    const currentScore = scores[key] || currentHole.par;
    // If undefined, start from par + delta (e.g. Par + 1 for +, Par - 1 for -)
    // If defined, just add delta
    let newScore = currentScore + delta;
    
    // If it was undefined, adjust logic:
    if (scores[key] === undefined) {
       // If clicking +, make it Bogey (Par + 1)
       // If clicking -, make it Birdie (Par - 1)
       // currentScore defaults to Par above, so delta works perfectly.
    }
    
    // Limit max score to double par
    newScore = Math.min(newScore, currentHole.par * 2);
    
    newScore = Math.max(1, newScore);
    updateGlobalScore(key, newScore);
  };

  const updateTeamScore = (teamId: string, delta: number) => {
    const team = teams.find(t => t.id === teamId);
    if (!team) return;

    const firstPlayerId = team.playerIds[0];
    const key = `${currentRound.id}-${firstPlayerId}-${currentHole.number}`;
    const currentScore = scores[key] || currentHole.par;
    let newScore = currentScore + delta;

    if (scores[key] === undefined) {
       // logic for undefined start
    }
    
    // Limit max score to double par
    newScore = Math.min(newScore, currentHole.par * 2);
    
    newScore = Math.max(1, newScore);

    // Update for ALL players in the team
    team.playerIds.forEach(pid => {
        const pKey = `${currentRound.id}-${pid}-${currentHole.number}`;
        updateGlobalScore(pKey, newScore);
    });
  };

  const setTeamScore = (teamId: string, val: number) => {
      const team = teams.find(t => t.id === teamId);
      if (!team) return;
      team.playerIds.forEach(pid => {
          const pKey = `${currentRound.id}-${pid}-${currentHole.number}`;
          updateGlobalScore(pKey, val);
      });
  };

  const clearTeamScore = (teamId: string) => {
      const team = teams.find(t => t.id === teamId);
      if (!team) return;
      team.playerIds.forEach(pid => {
          const pKey = `${currentRound.id}-${pid}-${currentHole.number}`;
          updateGlobalScore(pKey, undefined);
      });
  };

  const handleDriveDistanceChange = (playerId: string, value: string) => {
    const key = `${currentRound.id}-${playerId}-${currentHole.number}`;
    if (value === '') {
        updateDriveDistance(key, undefined);
    } else {
        const numValue = parseInt(value, 10);
        if (!isNaN(numValue)) {
            updateDriveDistance(key, numValue);
        }
    }
  };

  const handleClosestPinDistanceChange = (playerId: string, value: string) => {
    const key = `${currentRound.id}-${playerId}-${currentHole.number}`;
    if (value === '') {
        updateClosestPinDistance(key, undefined);
    } else {
        // For closest to pin, allow decimals (e.g. feet.inches or just total inches/feet)
        // Let's stick to integer for simplicity (e.g. inches or feet)
        const numValue = parseInt(value, 10);
        if (!isNaN(numValue)) {
            updateClosestPinDistance(key, numValue);
        }
    }
  };

  const handleLostBallsChange = (playerId: string, value: string) => {
    const key = `${currentRound.id}-${playerId}-${currentHole.number}`;
    if (value === '') {
        updateLostBalls(key, undefined);
    } else {
        const numValue = parseInt(value, 10);
        if (!isNaN(numValue)) {
            updateLostBalls(key, numValue);
        }
    }
  };

  const tees: TeeColor[] = ['Platinum', 'Black', 'White', 'Green', 'Gold'];
  const teeColors = {
    'Platinum': 'bg-slate-400',
    'Black': 'bg-black',
    'White': 'bg-white border border-gray-300',
    'Green': 'bg-green-600',
    'Gold': 'bg-yellow-500'
  };

  return (
    <Layout>
      <div className="flex flex-col h-[calc(100vh-80px)]">
        {/* Header Area */}
        <div className="bg-primary text-primary-foreground rounded-b-[2rem] shadow-lg relative z-10">
          
          {/* Top Controls: Round & Tee */}
          <div className="p-4 pb-2 pt-4">
            <div className="flex justify-between items-center mb-4 gap-2">
              <div className="flex gap-2">
                {/* Round Selector */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild disabled={!isAdmin}>
                    <Button 
                      variant="ghost" 
                      disabled={!isAdmin}
                      className="text-primary-foreground hover:bg-white/10 text-lg font-serif font-bold flex items-center gap-1 px-2 disabled:opacity-100"
                    >
                      {currentRound.name} 
                      {isAdmin ? <ChevronDown size={16} /> : <Lock size={12} className="opacity-50 ml-1" />}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-40 bg-card border-border">
                    <DropdownMenuLabel>Select Round</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {rounds.map((round) => (
                       <DropdownMenuItem 
                         key={round.id} 
                         onClick={() => setActiveRoundId(round.id)}
                         className="cursor-pointer"
                       >
                         <span className="font-medium">{round.name}</span>
                       </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Course Selector */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild disabled={!isAdmin}>
                    <Button 
                      variant="ghost" 
                      disabled={!isAdmin}
                      className="text-primary-foreground/80 hover:bg-white/10 text-sm font-normal flex items-center gap-1 px-2 disabled:opacity-80"
                    >
                      {currentCourse.name} 
                      {isAdmin ? <ChevronDown size={14} /> : null}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-48 bg-card border-border">
                    <DropdownMenuLabel>Select Course</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {MOCK_COURSES.map((course) => (
                       <DropdownMenuItem 
                         key={course.id} 
                         onClick={() => setActiveCourseId(course.id)}
                         className="cursor-pointer"
                       >
                         <span className="font-medium">{course.name}</span>
                       </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="bg-white/10 border-white/20 text-white hover:bg-white/20 h-8 text-xs gap-2 shrink-0"
                  >
                    <div className={`w-2 h-2 rounded-full ${teeColors[currentTee]}`}></div>
                    {currentTee}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-card border-border">
                  {tees.map(tee => (
                    <DropdownMenuItem key={tee} onClick={() => setCurrentTee(tee)} className="cursor-pointer gap-2">
                       <div className={`w-3 h-3 rounded-full ${teeColors[tee]}`}></div>
                       {tee}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Hole Summary Strip Banner - REMOVED per request */}
          </div>

          {/* Current Hole Detail (Expanded) */}
          <div className="px-6 pb-4 pt-2 flex justify-between items-end">
             <div>
                <div className="text-4xl font-bold leading-none mb-1">{currentHole.par}</div>
                <div className="text-[10px] uppercase tracking-wider opacity-70 font-medium">Par</div>
             </div>
             <div className="flex flex-col items-center pb-1">
                <div className="text-2xl font-bold leading-none mb-1">{currentHole.yardage}</div>
                <div className="text-[10px] uppercase tracking-wider opacity-70 font-medium">Yards</div>
             </div>
             <div className="flex flex-col items-end pb-1">
                <div className="text-2xl font-bold leading-none mb-1">{currentHole.handicap}</div>
                <div className="text-[10px] uppercase tracking-wider opacity-70 font-medium">HCP</div>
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
           
           <div className="flex flex-col items-center">
               <span className="font-bold text-foreground">Hole {currentHole.number}</span>
               
               {/* Betting Indicator / Trigger */}
               {isMiniGamesMasterEnabled && isBettingParticipating && (
                   <Dialog>
                       <DialogTrigger asChild>
                           <Button variant="ghost" size="sm" className="h-6 text-[10px] text-green-600 bg-green-50 hover:bg-green-100 hover:text-green-700 px-2 rounded-full mt-1 border border-green-200">
                               <span className="mr-1">$</span>
                               {(() => {
                                   if (activeBets.length === 0) return 'Place Bet';
                                   
                                   // Check if I have a pending bet targeting me
                                   const pendingIncomingBet = activeBets.find(b => b.targetId === currentUser.id && b.status === 'pending');
                                   if (pendingIncomingBet) return 'Pending Bet';
                                   
                                   // Check if there are accepted bets
                                   if (activeBets.some(b => b.status === 'accepted')) return 'Settle Bet';
                                   
                                   return `${activeBets.length} Bets`;
                               })()}
                           </Button>
                       </DialogTrigger>
                       <DialogContent className="max-w-sm">
                           <div className="space-y-4">
                            {activeBets.some(b => b.targetId === currentUser.id && b.status === 'pending') ? (
                                <h3 className="font-bold text-lg flex items-center gap-2 text-red-600 animate-pulse">
                                    <span className="bg-red-100 text-red-600 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">!</span>
                                    Pending Bet
                                </h3>
                            ) : (
                                <h3 className="font-bold text-lg flex items-center gap-2">
                                    <span className="bg-green-100 text-green-700 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">$</span>
                                    Hole {currentHole.number} Betting
                                </h3>
                            )}
                               
                               <div className="space-y-2">
                                   <div className="text-sm font-medium text-muted-foreground">Your Active Bets</div>
                                   {activeBets.filter(b => b.initiatorId === currentUser.id || b.targetId === currentUser.id).length === 0 && (
                                       <p className="text-sm text-muted-foreground italic">No bets active for this hole.</p>
                                   )}
                                   {activeBets.map(bet => {
                                       const isInitiator = bet.initiatorId === currentUser.id;
                                       const otherPlayerId = isInitiator ? bet.targetId : bet.initiatorId;
                                       const otherPlayer = MOCK_PLAYERS.find(p => p.id === otherPlayerId);
                                       
                                       return (
                                           <div key={bet.id} className="flex flex-col gap-2 p-3 bg-secondary/30 rounded border border-border">
                                               <div className="flex items-center justify-between">
                                                   <div className="flex items-center gap-2">
                                                       <span className="font-bold text-sm">vs {otherPlayer?.name}</span>
                                                       <span className="text-[10px] text-muted-foreground uppercase bg-secondary px-1 rounded border border-border/50">
                                                            {bet.type?.replace('_', ' ') || 'hole score'}
                                                       </span>
                                                   </div>
                                                   <span className={cn(
                                                       "text-[10px] px-1.5 py-0.5 rounded font-medium uppercase",
                                                       bet.status === 'pending' ? "bg-red-100 text-red-700" :
                                                       bet.status === 'accepted' ? "bg-green-100 text-green-700" :
                                                       bet.status === 'completed' ? "bg-blue-100 text-blue-700" :
                                                       "bg-gray-100 text-gray-700"
                                                   )}>
                                                       {bet.status}
                                                   </span>
                                               </div>
                                               
                                               <div className="flex items-center justify-between">
                                                   <span className="text-xs font-bold text-green-600">
                                                       ${bet.amount?.toFixed(2) || '1.00'}
                                                   </span>

                                                   {bet.status === 'pending' && !isInitiator && (
                                                       <div className="flex gap-1">
                                                           <Button size="sm" variant="outline" className="h-6 px-2 text-red-600 hover:bg-red-50 hover:text-red-700 text-xs" onClick={() => respondToBet(bet.id, 'rejected')}>Reject</Button>
                                                           <Button size="sm" className="h-6 px-2 bg-green-600 hover:bg-green-700 text-white text-xs" onClick={() => respondToBet(bet.id, 'accepted')}>Accept</Button>
                                                       </div>
                                                   )}

                                                   {bet.status === 'accepted' && (
                                                       <div className="flex gap-1">
                                                           <Button 
                                                               size="sm" 
                                                               variant="outline" 
                                                               className="h-6 px-2 text-green-600 border-green-200 hover:bg-green-50 text-xs" 
                                                               onClick={() => settleBet(bet.id, currentUser.id)}
                                                            >
                                                                Won
                                                            </Button>
                                                           <Button 
                                                                size="sm" 
                                                                variant="outline" 
                                                                className="h-6 px-2 text-red-600 border-red-200 hover:bg-red-50 text-xs" 
                                                                onClick={() => settleBet(bet.id, otherPlayerId!)}
                                                            >
                                                                Lost
                                                            </Button>
                                                       </div>
                                                   )}
                                                   
                                                   {bet.status === 'completed' && bet.winnerId && (
                                                       <span className="text-xs text-muted-foreground">
                                                           Winner: {bet.winnerId === currentUser.id ? 'You' : otherPlayer?.name}
                                                       </span>
                                                   )}
                                               </div>
                                           </div>
                                       );
                                   })}
                               </div>
                               
                               <div className="pt-4 border-t border-border">
                                   <div className="flex items-center justify-between mb-2">
                                        <div className="text-sm font-medium">Place New Bet</div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-muted-foreground">Amount:</span>
                                            <Input 
                                                type="number" 
                                                value={betAmount} 
                                                onChange={(e) => setBetAmount(e.target.value)}
                                                className="h-7 w-16 text-right px-2 py-0"
                                            />
                                        </div>
                                   </div>
                                   
                                   <div className="space-y-3 mb-4">
                                       <div>
                                           <Label className="text-xs mb-1.5 block text-muted-foreground">Bet Type</Label>
                                           <RadioGroup 
                                                defaultValue="hole_score" 
                                                value={selectedBetType} 
                                                onValueChange={(val) => setSelectedBetType(val as BetType)}
                                                className="grid grid-cols-2 gap-2"
                                            >
                                                <div className="flex items-center space-x-2 border border-border rounded p-2 hover:bg-secondary/20 cursor-pointer">
                                                    <RadioGroupItem value="hole_score" id="r1" />
                                                    <Label htmlFor="r1" className="text-xs cursor-pointer">Hole Score</Label>
                                                </div>
                                                <div className="flex items-center space-x-2 border border-border rounded p-2 hover:bg-secondary/20 cursor-pointer">
                                                    <RadioGroupItem value="drive" id="r2" />
                                                    <Label htmlFor="r2" className="text-xs cursor-pointer">Longest Drive</Label>
                                                </div>
                                                <div className="flex items-center space-x-2 border border-border rounded p-2 hover:bg-secondary/20 cursor-pointer">
                                                    <RadioGroupItem value="closest_pin" id="r3" />
                                                    <Label htmlFor="r3" className="text-xs cursor-pointer">Closest Pin</Label>
                                                </div>
                                                <div className="flex items-center space-x-2 border border-border rounded p-2 hover:bg-secondary/20 cursor-pointer">
                                                    <RadioGroupItem value="random" id="r4" />
                                                    <Label htmlFor="r4" className="text-xs cursor-pointer">Random</Label>
                                                </div>
                                           </RadioGroup>
                                       </div>

                                       <div>
                                            <Label className="text-xs mb-1.5 block text-muted-foreground">Select Opponents</Label>
                                            <div className="grid grid-cols-2 gap-2">
                                                {MOCK_PLAYERS.filter(p => p.id !== currentUser.id && roundBettingState.participants[p.id]).map(player => {
                                                    const isSelected = selectedTargets.includes(player.id);
                                                    const playerFunds = funds[player.id] || 0;
                                                    
                                                    // Check if I already have a bet with this person on this hole? 
                                                    // "Only allow a person to place 1 bet per hole" -> Wait, 1 bet per hole total?
                                                    // "If I bet Tyler and Hunter... I am playing Hunter separately".
                                                    // User said "Only allow a person to place 1 bet per hole".
                                                    // Let's interpret as: I can click "Place Bet" ONCE per hole.
                                                    // But in that one action I can select multiple people.
                                                    // So if I already have bets on this hole, maybe disable adding more?
                                                    // "Allow multiple people to bet the same person per hole"
                                                    
                                                    const hasActiveBetOnHole = activeBets.some(b => b.initiatorId === currentUser.id);
                                                    
                                                    return (
                                                        <div 
                                                            key={player.id} 
                                                            className={cn(
                                                                "flex items-center space-x-2 border rounded p-2 cursor-pointer transition-colors",
                                                                isSelected ? "border-primary bg-primary/5" : "border-border hover:bg-secondary/20",
                                                                hasActiveBetOnHole && !activeBets.some(b => b.targetId === player.id && b.initiatorId === currentUser.id) ? "opacity-50 cursor-not-allowed" : ""
                                                            )}
                                                            onClick={() => {
                                                                if (hasActiveBetOnHole) {
                                                                    // If I already placed a bet on this hole, I can't place another one?
                                                                    // "Only allow a person to place 1 bet per hole"
                                                                    if (!activeBets.some(b => b.targetId === player.id && b.initiatorId === currentUser.id)) {
                                                                         // toast.error("You can only place 1 bet per hole."); 
                                                                         // Actually, let's just disable interaction
                                                                         return;
                                                                    }
                                                                }
                                                                
                                                                if (isSelected) {
                                                                    setSelectedTargets(prev => prev.filter(id => id !== player.id));
                                                                } else {
                                                                    setSelectedTargets(prev => [...prev, player.id]);
                                                                }
                                                            }}
                                                        >
                                                            <Checkbox 
                                                                id={`p-${player.id}`} 
                                                                checked={isSelected}
                                                                onCheckedChange={(checked) => {
                                                                    // Handled by parent div click
                                                                }}
                                                                className="pointer-events-none"
                                                            />
                                                            <div className="flex flex-col">
                                                                <Label htmlFor={`p-${player.id}`} className="text-xs font-bold cursor-pointer pointer-events-none">{player.name}</Label>
                                                                <span className={`text-[10px] ${playerFunds < parseFloat(betAmount || '0') ? 'text-red-500' : 'text-green-600'}`}>
                                                                    ${playerFunds.toFixed(2)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                       </div>
                                   </div>
                                   
                                   <Button 
                                       className="w-full" 
                                       disabled={selectedTargets.length === 0 || !betAmount || parseFloat(betAmount) <= 0 || activeBets.some(b => b.initiatorId === currentUser.id)}
                                       onClick={() => {
                                           const amount = parseFloat(betAmount);
                                           if (isNaN(amount) || amount <= 0) return;
                                           
                                           // Check funds
                                           const myFunds = funds[currentUser.id] || 0;
                                           if (amount * selectedTargets.length > myFunds) {
                                               toast.error("Insufficient funds for all bets");
                                               return;
                                           }
                                           
                                           selectedTargets.forEach(targetId => {
                                               placeBet(activeRoundId, currentHole.number, currentUser.id, targetId, amount, selectedBetType);
                                           });
                                           
                                           toast.success(`Bets placed vs ${selectedTargets.length} opponents`);
                                           setSelectedTargets([]);
                                       }}
                                   >
                                       Place Bets ({selectedTargets.length})
                                   </Button>
                                   {activeBets.some(b => b.initiatorId === currentUser.id) && (
                                       <p className="text-[10px] text-red-500 text-center mt-2">
                                           You have already placed a bet on this hole.
                                       </p>
                                   )}
                               </div>
                           </div>
                       </DialogContent>
                   </Dialog>
               )}
           </div>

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
          {currentRound.gameType === 'Captains Choice' ? (
            teams.map(team => {
                const firstPlayerId = team.playerIds[0];
                const scoreKey = `${currentRound.id}-${firstPlayerId}-${currentHole.number}`;
                const score = scores[scoreKey];
                const scoreDiff = score ? score - currentHole.par : 0;
                
                let scoreColor = "bg-secondary text-primary"; 
                if (!score) scoreColor = "bg-secondary/30 text-muted-foreground border-dashed border-border"; 
                else if (scoreDiff < 0) scoreColor = "bg-red-100 text-red-700 border-red-200"; 
                else if (scoreDiff > 0) scoreColor = "bg-slate-100 text-slate-700 border-slate-200"; 
                else if (scoreDiff === 0) scoreColor = "bg-white border-border text-foreground";

                const canEdit = isAdmin || team.playerIds.includes(currentUser.id);
                
                // Always expanded logic
                const isExpanded = true; 

                return (
                  <Card key={team.id} className="shadow-sm border-border overflow-visible transition-all duration-200 relative">
                    {canEdit && score !== undefined && (
                       <button
                          onClick={(e) => {
                              e.stopPropagation();
                              clearTeamScore(team.id);
                          }}
                          className="absolute top-1 right-1 text-muted-foreground hover:text-destructive p-1 rounded-full z-20"
                          title="Clear Score"
                       >
                          <X size={14} />
                       </button>
                    )}

                    <div 
                      className="flex items-center p-2 pr-4 cursor-default hover:bg-secondary/5 transition-colors"
                    >
                      <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center text-sm font-bold text-primary mr-4 shrink-0 border border-border">
                         {team.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0 mr-4">
                        <div className="flex items-center mb-1">
                          <div className="flex flex-col">
                            <span className="font-bold text-foreground text-sm">{team.name}</span>
                            <span className="text-[10px] text-muted-foreground truncate">
                                {team.playerIds.map(pid => MOCK_PLAYERS.find(p => p.id === pid)?.name.split(' ')[0]).join(', ')}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                             <p className="text-xs text-muted-foreground">Score: {score || '-'}</p>
                        </div>
                      </div>
                      
                      {isRoundStarted ? (
                      <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => canEdit && updateTeamScore(team.id, -1)}
                          disabled={!canEdit}
                          className={cn(
                            "h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground transition-colors text-xl font-medium",
                            canEdit ? "hover:bg-accent hover:text-accent-foreground cursor-pointer" : "opacity-30 cursor-not-allowed"
                          )}
                        >
                          -
                        </button>
                        
                        <div 
                            className={cn(
                                "h-10 w-10 rounded-xl flex items-center justify-center text-lg font-bold border cursor-pointer relative",
                                scoreColor
                            )}
                            onClick={(e) => {
                               if (!canEdit) return;
                               e.stopPropagation();
                               if (score === undefined) setTeamScore(team.id, currentHole.par);
                            }}
                        >
                          {score !== undefined ? score : '-'}
                        </div>

                        <button 
                          onClick={() => canEdit && updateTeamScore(team.id, 1)}
                          disabled={!canEdit}
                          className={cn(
                            "h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground transition-colors text-xl font-medium",
                            canEdit ? "hover:bg-accent hover:text-accent-foreground cursor-pointer" : "opacity-30 cursor-not-allowed"
                          )}
                        >
                          +
                        </button>
                      </div>
                      ) : (
                          <div className="flex items-center shrink-0 pr-2">
                              <span className="text-xs text-muted-foreground italic">Pending Start</span>
                          </div>
                      )}
                    </div>
                    
                    <div className="bg-secondary/20 border-t border-border/50 p-3 overflow-x-auto">
                            <div className="flex gap-2 min-w-max">
                            {currentHoles.map((h, idx) => {
                            const hScoreKey = `${currentRound.id}-${firstPlayerId}-${h.number}`;
                            const hScore = scores[hScoreKey];
                            const isCurrent = idx === currentHoleIndex;
                            
                            let bgClass = "bg-white";
                            let textClass = "text-muted-foreground";
                            
                            if (hScore) {
                                const diff = hScore - h.par;
                                if (diff < 0) { bgClass = "bg-red-100 border-red-200"; textClass = "text-red-700 font-bold"; }
                                else if (diff > 0) { bgClass = "bg-slate-100 border-slate-200"; textClass = "text-slate-700 font-bold"; }
                                else { bgClass = "bg-white border-border"; textClass = "text-foreground font-bold"; }
                            } else {
                                bgClass = "bg-white/50 border-transparent";
                            }

                            return (
                                <div 
                                    key={h.number} 
                                    onClick={() => setCurrentHoleIndex(idx)}
                                    className={cn(
                                        "flex flex-col items-center justify-center w-8 h-10 rounded border text-xs cursor-pointer hover:bg-secondary/50 transition-colors",
                                        bgClass,
                                        isCurrent ? "ring-2 ring-primary ring-offset-1" : ""
                                    )}
                                >
                                    <span className="text-[8px] text-muted-foreground uppercase opacity-70">{h.number}</span>
                                    <span className={textClass}>{hScore || '-'}</span>
                                </div>
                            );
                            })}
                            </div>
                    </div>
                  </Card>
                );
            })
          ) : (
          (() => {
              // Sort players: Current User First, then others
              const sortedPlayers = [...MOCK_PLAYERS].sort((a, b) => {
                  if (a.id === currentUser.id) return -1;
                  if (b.id === currentUser.id) return 1;
                  return 0;
              });

              return sortedPlayers.map(player => {
            const scoreKey = `${currentRound.id}-${player.id}-${currentHole.number}`;
            const score = scores[scoreKey];
            const scoreDiff = score ? score - currentHole.par : 0;
            const driveKey = `${currentRound.id}-${player.id}-${currentHole.number}`;
            const driveDist = driveDistances[driveKey];
            const pinDist = closestPinDistances[driveKey]; // Reuse key logic since it's per hole/player
            const lostBallCount = lostBalls[driveKey];
            
            // Calculate Totals for Projected & Current Status
            let totalCurrentScore = 0;
            let totalPlayedPar = 0;
            let totalCoursePar = 0;

            currentHoles.forEach(h => {
                totalCoursePar += h.par;
                const sKey = `${currentRound.id}-${player.id}-${h.number}`;
                const s = scores[sKey];
                if (s) {
                    totalCurrentScore += s;
                    totalPlayedPar += h.par;
                }
            });

            const currentDiff = totalCurrentScore - totalPlayedPar;
            const projectedScore = totalCoursePar + currentDiff;
            
            const scoreDisplay = totalPlayedPar === 0 ? 'E' : (currentDiff === 0 ? 'E' : (currentDiff > 0 ? `+${currentDiff}` : `${currentDiff}`));
            const projectedDisplay = totalPlayedPar === 0 ? '-' : projectedScore;

            // Determine longest drive (Par 5)
            let isLongestDrive = false;
            if (currentHole.par === 5 && driveDist) {
                const allDrives = MOCK_PLAYERS.map(p => driveDistances[`${currentRound.id}-${p.id}-${currentHole.number}`] || 0);
                const maxDrive = Math.max(...allDrives);
                if (maxDrive > 0 && driveDist === maxDrive) {
                    isLongestDrive = true;
                }
            }

            // Determine closest to pin (Par 3)
            let isClosestPin = false;
            if (currentHole.par === 3 && pinDist) {
                // Get all valid distances (> 0)
                const allPins = MOCK_PLAYERS
                    .map(p => closestPinDistances[`${currentRound.id}-${p.id}-${currentHole.number}`])
                    .filter((d): d is number => d !== undefined && d !== null);
                
                if (allPins.length > 0) {
                    const minPin = Math.min(...allPins);
                    if (pinDist === minPin) {
                        isClosestPin = true;
                    }
                }
            }
            
            let scoreColor = "bg-secondary text-primary"; // Par
            if (!score) scoreColor = "bg-secondary/30 text-muted-foreground border-dashed border-red-500 ring-2 ring-red-500 ring-offset-2"; // Empty - Bold Box Red
            else if (isLongestDrive || isClosestPin) scoreColor = "bg-green-100 text-green-700 border-green-500 ring-2 ring-green-500 ring-offset-2"; // Winner Highlight
            else if (scoreDiff < 0) scoreColor = "bg-secondary/10 text-red-700 font-bold border-border"; // Birdie+ (Red Text only, normal bg)
            else if (scoreDiff > 0) scoreColor = "bg-slate-100 text-slate-700 border-slate-200"; // Bogey+
            else if (scoreDiff === 0) scoreColor = "bg-white border-border text-foreground";

            const canEdit = isAdmin || player.id === currentUser.id;
            
            // Helper to show which hole they are on
            const playerHoleIndex = playerHoles[player.id] || 0;
            const playerHoleNumber = currentHoles[playerHoleIndex]?.number || 1;
            
            // Always expanded logic
            const isExpanded = true; 
            
            const isParticipatingInBetting = !!roundBettingState.participants[player.id];
            const walletBalance = funds[player.id] || 0;
            const currentRoundWinnings = bettingBalances[player.id] || 0;
            const totalDisplayBalance = walletBalance + currentRoundWinnings;
            
            const isPositiveBalance = totalDisplayBalance >= 0;

            return (
              <Card key={player.id} className="shadow-sm border-border overflow-visible transition-all duration-200 relative">
                {/* Clear Button - Absolute positioned outside/edge */}
                {canEdit && score !== undefined && (
                   <button
                      onClick={(e) => {
                          e.stopPropagation();
                          updateGlobalScore(scoreKey, undefined);
                      }}
                      className="absolute top-1 right-1 text-muted-foreground hover:text-destructive p-1 rounded-full z-20"
                      title="Clear Score"
                   >
                      <X size={14} />
                   </button>
                )}

                <div 
                  className="flex items-center p-2 pr-4 cursor-default hover:bg-secondary/5 transition-colors"
                >
                  <div className="h-12 w-12 rounded-lg bg-secondary flex items-center justify-center text-sm font-bold text-primary mr-4 shrink-0">
                    {player.avatar}
                  </div>
                  <div className="flex-1 min-w-0 mr-4">
                    <div className="flex items-center mb-1">
                      <div className="flex gap-3 text-xs items-center">
                        <span className="font-bold text-primary whitespace-nowrap">
                          Score: <span className="text-foreground">{scoreDisplay}</span>
                        </span>
                        <span className="font-bold text-accent-foreground whitespace-nowrap">
                          Proj: <span className="text-foreground">{projectedDisplay}</span>
                        </span>
                        {isParticipatingInBetting && (
                          <span className={cn("ml-1 font-bold px-1.5 py-0.5 rounded bg-secondary whitespace-nowrap", isPositiveBalance ? "text-green-600" : "text-red-600")}>
                             ${Math.abs(totalDisplayBalance).toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs text-muted-foreground">Gross: {score ? score : '-'}</p>
                    </div>
                  </div>
                  
                  {isRoundStarted ? (
                  <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button 
                      onClick={() => canEdit && updateScore(player.id, -1)}
                      disabled={!canEdit}
                      className={cn(
                        "h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground transition-colors text-xl font-medium",
                        canEdit ? "hover:bg-accent hover:text-accent-foreground cursor-pointer" : "opacity-30 cursor-not-allowed"
                      )}
                    >
                      -
                    </button>
                    
                    <div 
                        className={cn(
                            "h-10 w-10 rounded-xl flex items-center justify-center text-lg font-bold border cursor-pointer relative",
                            scoreColor
                        )}
                        onClick={(e) => {
                           if (!canEdit) return;
                           e.stopPropagation();
                           // If empty, set to Par. If clicked again, do nothing (or maybe toggle clear? User asked to select par)
                           if (score === undefined) updateGlobalScore(scoreKey, currentHole.par);
                        }}
                    >
                      {(isLongestDrive || isClosestPin) && (
                          <div className="absolute -top-2 -right-2 bg-green-600 text-white rounded-full p-0.5 shadow-sm border border-white z-10">
                              <Trophy size={10} />
                          </div>
                      )}
                      {score !== undefined ? score : '-'}
                    </div>

                    <button 
                      onClick={() => canEdit && updateScore(player.id, 1)}
                      disabled={!canEdit}
                      className={cn(
                        "h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground transition-colors text-xl font-medium",
                        canEdit ? "hover:bg-accent hover:text-accent-foreground cursor-pointer" : "opacity-30 cursor-not-allowed"
                      )}
                    >
                      +
                    </button>
                  </div>
                  ) : (
                      <div className="flex items-center shrink-0 pr-2">
                          <span className="text-xs text-muted-foreground italic">Pending Start</span>
                      </div>
                  )}
                </div>

                {/* Expanded Hole-by-Hole Scores & Drive/Pin Distance Input */}
                {isRoundStarted && (
                <div className="bg-secondary/20 border-t border-border/50 p-3 space-y-3">
                     {/* Longest Drive Input for Par 5s */}
                     {currentHole.par === 5 && isGameEnabledForHole('longest-drive') && (
                        <div className="bg-white/50 rounded-lg p-2 flex items-center justify-between gap-3 border border-border/50">
                            <span className="text-xs font-bold text-muted-foreground uppercase whitespace-nowrap flex items-center gap-1">
                                <Trophy size={12} className="text-green-600" /> Drive Distance
                            </span>
                            <div className="flex items-center gap-2">
                                <NumberPickerDialog 
                                    title="Drive Distance"
                                    value={driveDist}
                                    onChange={(val) => handleDriveDistanceChange(player.id, val.toString())}
                                    min={1}
                                    max={400}
                                    unit="yds"
                                    disabled={!canEdit}
                                />
                            </div>
                        </div>
                     )}

                     {/* Closest to Pin Input for Par 3s */}
                     {currentHole.par === 3 && isGameEnabledForHole('closest-pin') && (
                        <div className="bg-white/50 rounded-lg p-2 flex items-center justify-between gap-3 border border-border/50">
                            <span className="text-xs font-bold text-muted-foreground uppercase whitespace-nowrap flex items-center gap-1">
                                <Target size={12} className="text-red-600" /> Pin Distance
                            </span>
                            <div className="flex items-center gap-2">
                                <NumberPickerDialog 
                                    title="Pin Distance"
                                    value={pinDist}
                                    onChange={(val) => handleClosestPinDistanceChange(player.id, val.toString())}
                                    min={1}
                                    max={50}
                                    unit="ft"
                                    disabled={!canEdit}
                                />
                            </div>
                        </div>
                     )}

                     {/* Lost Balls Input - Any Hole */}
                     {isGameEnabledForHole('lost-balls') && (
                     <div className="bg-white/50 rounded-lg p-2 flex items-center justify-between gap-3 border border-border/50">
                        <span className="text-xs font-bold text-muted-foreground uppercase whitespace-nowrap flex items-center gap-1">
                            <AlertOctagon size={12} className="text-amber-600" /> Lost Balls
                        </span>
                        <div className="flex items-center gap-2">
                            <Input 
                                type="number" 
                                placeholder="0" 
                                className="h-7 w-20 text-right text-xs"
                                value={lostBallCount || ''}
                                onChange={(e) => handleLostBallsChange(player.id, e.target.value)}
                                disabled={!canEdit}
                                min={0}
                            />
                        </div>
                     </div>
                     )}

                     <div className="overflow-x-auto">
                        <div className="flex gap-2 min-w-max">
                            {currentHoles.map((h, idx) => {
                            const hScoreKey = `${currentRound.id}-${player.id}-${h.number}`;
                            const hScore = scores[hScoreKey];
                            const isCurrent = idx === currentHoleIndex;
                            
                            let bgClass = "bg-white";
                            let textClass = "text-muted-foreground";
                            
                            if (hScore) {
                                const diff = hScore - h.par;
                                if (diff < 0) { bgClass = "bg-red-100 border-red-200"; textClass = "text-red-700 font-bold"; }
                                else if (diff > 0) { bgClass = "bg-slate-100 border-slate-200"; textClass = "text-slate-700 font-bold"; }
                                else { bgClass = "bg-white border-border"; textClass = "text-foreground font-bold"; }
                            } else {
                                bgClass = "bg-white/50 border-transparent";
                            }

                            return (
                                <div 
                                    key={h.number} 
                                    onClick={() => setCurrentHoleIndex(idx)}
                                    className={cn(
                                        "flex flex-col items-center justify-center w-8 h-10 rounded border text-xs cursor-pointer hover:bg-secondary/50 transition-colors",
                                        bgClass,
                                        isCurrent ? "ring-2 ring-primary ring-offset-1" : ""
                                    )}
                                >
                                    <span className="text-[8px] text-muted-foreground uppercase opacity-70">{h.number}</span>
                                    <span className={textClass}>{hScore || '-'}</span>
                                </div>
                            );
                            })}
                        </div>
                     </div>
                </div>
                )}
              </Card>
            );
          })
          })()
          )}
        </div>

        {/* Save Button Removed - Auto Save */}
      </div>
    </Layout>
  );
}

function NumberPickerDialog({ 
  title, 
  value, 
  onChange, 
  min, 
  max, 
  unit,
  disabled
}: { 
  title: string; 
  value: number | undefined; 
  onChange: (val: number) => void; 
  min: number; 
  max: number; 
  unit: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  
  // Create array of numbers (reversed for intuitive scrolling - High numbers at top if we want reverse)
  // User said "Change the scroll direction". 
  // Standard list: 1, 2, 3... (1 at top).
  // If they want to change direction, maybe they want max at top?
  const options = Array.from({ length: max - min + 1 }, (_, i) => max - i);
  
  // Scroll to value on open
  useEffect(() => {
      if (open && value) {
          // Simple timeout to allow render
          setTimeout(() => {
             const selectedEl = document.getElementById(`option-${value}-${unit}`);
             if (selectedEl) {
                 selectedEl.scrollIntoView({ block: 'center' });
             }
          }, 100);
      }
  }, [open, value, unit]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
            variant="outline" 
            size="sm" 
            className="h-7 min-w-[5rem] justify-between text-xs px-2 bg-background"
            disabled={disabled}
        >
            <span className="font-medium">{value ? value : '-'}</span>
            <span className="text-muted-foreground opacity-70 ml-1">{unit}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[300px] p-0 gap-0 overflow-hidden bg-card border-border">
          <div className="p-3 border-b border-border bg-muted/30 text-center">
              <h3 className="font-bold text-sm">{title}</h3>
          </div>
          <ScrollArea className="h-[300px] w-full">
              <div className="flex flex-col p-1">
                  {options.map(opt => (
                      <Button
                        key={opt}
                        id={`option-${opt}-${unit}`}
                        variant={value === opt ? "default" : "ghost"}
                        className={cn(
                            "w-full justify-center py-1.5 text-base h-auto", 
                            value === opt ? "font-bold" : "font-normal text-muted-foreground hover:text-foreground"
                        )}
                        onClick={() => {
                            onChange(opt);
                            setOpen(false);
                        }}
                      >
                          {opt} <span className="text-xs ml-1 opacity-50 font-normal">{unit}</span>
                      </Button>
                  ))}
              </div>
          </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
