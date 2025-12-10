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

import holeMapImage from '@assets/generated_images/2d_golf_hole_layout_map.png';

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
  const [isBettingDialogOpen, setIsBettingDialogOpen] = useState(false);
  const [isCreatingBet, setIsCreatingBet] = useState(false);

  const handlePlaceBet = () => {
      if (selectedTargets.length === 0) {
          toast.error("Select at least one opponent");
          return;
      }
      const amount = parseFloat(betAmount);
      
      selectedTargets.forEach(targetId => {
          placeBet(activeRoundId, currentHole.number, currentUser.id, targetId, amount, selectedBetType);
      });
      
      setIsCreatingBet(false);
      setSelectedTargets([]);
      toast.success("Bets placed successfully!");
  };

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

  // Calculate Current User Round Score
  const currentUserRoundScore = currentHoles.reduce((acc, h) => {
    const key = `${currentRound.id}-${currentUser.id}-${h.number}`;
    const score = scores[key];
    if (score !== undefined) {
        return acc + (score - h.par);
    }
    return acc;
  }, 0);

  const roundScoreText = currentUserRoundScore === 0 ? 'E' : currentUserRoundScore > 0 ? `+${currentUserRoundScore}` : `${currentUserRoundScore}`;
  
  // Current User Hole Data
  const currentUserScoreKey = `${currentRound.id}-${currentUser.id}-${currentHole.number}`;
  const currentUserHoleScore = scores[currentUserScoreKey];
  const currentUserDriveKey = `${currentRound.id}-${currentUser.id}-${currentHole.number}`;
  const currentUserDriveDist = driveDistances[currentUserDriveKey];
  const currentUserPinDist = closestPinDistances[currentUserDriveKey]; // Key is same format
  const currentUserLostBalls = lostBalls[currentUserDriveKey]; // Key is same format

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
        {/* Expanded Header Area - "Current Hole" Section */}
        <div className="bg-primary text-primary-foreground rounded-b-[2.5rem] shadow-xl relative z-10 pb-8 transition-all duration-300">
          
          {/* Top Controls: Round & Tee (Compact Row) */}
          <div className="px-6 pt-6 pb-2 flex justify-between items-center opacity-90">
             <div className="flex gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild disabled={!isAdmin}>
                    <Button variant="ghost" size="sm" className="text-primary-foreground hover:bg-white/10 h-8 px-2 text-sm font-medium">
                      {currentRound.name} {isAdmin && <ChevronDown size={12} className="ml-1" />}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start"><DropdownMenuLabel>Select Round</DropdownMenuLabel>{rounds.map(r => <DropdownMenuItem key={r.id} onClick={()=>setActiveRoundId(r.id)}>{r.name}</DropdownMenuItem>)}</DropdownMenuContent>
                </DropdownMenu>
                
                <DropdownMenu>
                   <DropdownMenuTrigger asChild disabled={!isAdmin}>
                    <Button variant="ghost" size="sm" className="text-primary-foreground/80 hover:bg-white/10 h-8 px-2 text-xs">
                      {currentCourse.name}
                    </Button>
                   </DropdownMenuTrigger>
                   <DropdownMenuContent align="start">{MOCK_COURSES.map(c => <DropdownMenuItem key={c.id} onClick={()=>setActiveCourseId(c.id)}>{c.name}</DropdownMenuItem>)}</DropdownMenuContent>
                </DropdownMenu>
             </div>
             
             <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20 h-6 text-[10px] gap-1.5 px-2">
                    <div className={`w-1.5 h-1.5 rounded-full ${teeColors[currentTee]}`}></div>
                    {currentTee}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">{tees.map(t=><DropdownMenuItem key={t} onClick={()=>setCurrentTee(t)}><div className={`w-2 h-2 rounded-full ${teeColors[t]} mr-2`}/>{t}</DropdownMenuItem>)}</DropdownMenuContent>
             </DropdownMenu>
          </div>

          {/* Current Hole Main Info */}
          <div className="px-6 mt-2 mb-6">
             <div className="flex flex-col items-center mb-6">
                 {/* Navigation & Hole Number */}
                 <div className="flex items-center justify-between w-full mb-6">
                     <Button 
                        variant="ghost" 
                        onClick={handlePrevHole}
                        disabled={currentHoleIndex === 0}
                        className="text-white/70 hover:text-white hover:bg-white/10 h-14 px-4 flex flex-col gap-1 rounded-xl"
                     >
                        <ChevronLeft size={32} />
                        {currentHoleIndex > 0 && (
                            <span className="text-xs font-medium uppercase tracking-wider">Hole {currentHole.number - 1}</span>
                        )}
                     </Button>

                     <div className="flex flex-col items-center">
                         <h2 className="text-sm uppercase tracking-widest text-white/60 font-bold mb-1">Current Hole</h2>
                         <span className="text-3xl font-bold leading-none mb-2">{currentHole.number}</span>
                         
                         {/* Hole Map Image */}
                         <div className="w-32 h-32 bg-white/10 rounded-lg overflow-hidden border border-white/20 mb-2 flex items-center justify-center relative group cursor-pointer shadow-lg">
                             <img 
                                 src={holeMapImage} 
                                 alt={`Hole ${currentHole.number} Map`} 
                                 className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-all duration-500 hover:scale-110"
                             />
                             <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                                  <span className="text-[10px] font-bold text-white uppercase tracking-wider border border-white/50 px-2 py-1 rounded backdrop-blur-sm">View Map</span>
                             </div>
                         </div>
                     </div>

                     <Button 
                        variant="ghost" 
                        onClick={handleNextHole}
                        disabled={currentHoleIndex === 17}
                        className="text-white/70 hover:text-white hover:bg-white/10 h-14 px-4 flex flex-col gap-1 rounded-xl"
                     >
                        <ChevronRight size={32} />
                        {currentHoleIndex < 17 && (
                            <span className="text-xs font-medium uppercase tracking-wider">Hole {currentHole.number + 1}</span>
                        )}
                     </Button>
                 </div>

                 {/* Stats Row */}
                 <div className="grid grid-cols-3 gap-8 w-full px-4">
                    <div className="flex flex-col items-center">
                        <span className="text-3xl font-bold">{currentHole.par}</span>
                        <span className="text-xs uppercase tracking-wider opacity-70 font-medium mt-1">Par</span>
                    </div>
                    <div className="flex flex-col items-center border-x border-white/10">
                        <span className="text-3xl font-bold">{currentHole.yardage}</span>
                        <span className="text-xs uppercase tracking-wider opacity-70 font-medium mt-1">Yards</span>
                    </div>
                    <div className="flex flex-col items-center">
                        <span className="text-3xl font-bold">{currentHole.handicap}</span>
                        <span className="text-xs uppercase tracking-wider opacity-70 font-medium mt-1">HCP</span>
                    </div>
                 </div>
             </div>
          </div>

          {/* Active Player Controls (My Score) */}
          <div className="mx-6 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20 shadow-inner">
              <div className="flex justify-between items-center mb-5">
                  <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold border border-white/30">
                          {currentUser.avatar}
                      </div>
                      <span className="font-bold text-lg">My Score</span>
                  </div>
                  
                  <div className="flex items-center gap-3 bg-black/20 rounded-full p-1 pl-1 pr-1">
                      <Button 
                        onClick={() => updateScore(currentUser.id, -1)}
                        className="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-white border-0"
                        variant="ghost"
                      >
                        <span className="text-xl font-bold">-</span>
                      </Button>
                      <span className="text-3xl font-bold w-12 text-center font-mono">
                          {currentUserHoleScore || '-'}
                      </span>
                      <Button 
                        onClick={() => updateScore(currentUser.id, 1)}
                        className="h-10 w-10 rounded-full bg-white hover:bg-white/90 text-primary font-bold shadow-md"
                      >
                        <span className="text-xl">+</span>
                      </Button>
                  </div>
              </div>
              
              {/* Betting - Restored */}
              <div className="mt-4 bg-black/20 rounded-xl p-2.5 flex items-center justify-between border border-white/5">
                   <div className="flex items-center gap-2">
                       <div className="bg-green-500/20 p-1 rounded-full text-green-400">
                           <span className="text-xs font-bold">$</span>
                       </div>
                       <span className="text-xs font-bold uppercase opacity-80">Active Bets</span>
                   </div>
                   
                   {isMiniGamesMasterEnabled && isBettingParticipating ? (
                       <Dialog open={isBettingDialogOpen} onOpenChange={(open) => {
                           setIsBettingDialogOpen(open);
                           if (!open) setIsCreatingBet(false);
                       }}>
                           <DialogTrigger asChild>
                               <Button size="sm" variant="ghost" className="h-7 bg-green-600/20 text-green-300 hover:bg-green-600/30 hover:text-green-200 text-xs px-3 border border-green-500/30">
                                   {activeBets.length > 0 ? `${activeBets.length} Active` : 'Place Bet'}
                               </Button>
                           </DialogTrigger>
                           <DialogContent className="max-w-sm">
                               {isCreatingBet ? (
                                   <div className="space-y-4">
                                       <div className="flex items-center justify-between border-b border-border pb-2">
                                           <h3 className="font-bold text-lg">New Bet</h3>
                                           <Button variant="ghost" size="sm" onClick={() => setIsCreatingBet(false)}>Cancel</Button>
                                       </div>
                                       
                                       <div className="space-y-3">
                                           <div className="space-y-1">
                                               <Label>Bet Type</Label>
                                               <RadioGroup value={selectedBetType} onValueChange={(v) => setSelectedBetType(v as BetType)} className="flex gap-2">
                                                   <div className="flex items-center space-x-2 border rounded p-2 flex-1 cursor-pointer hover:bg-accent">
                                                       <RadioGroupItem value="hole_score" id="type-score" />
                                                       <Label htmlFor="type-score" className="cursor-pointer">Score</Label>
                                                   </div>
                                                   <div className="flex items-center space-x-2 border rounded p-2 flex-1 cursor-pointer hover:bg-accent">
                                                       <RadioGroupItem value="drive" id="type-drive" />
                                                       <Label htmlFor="type-drive" className="cursor-pointer">Drive</Label>
                                                   </div>
                                               </RadioGroup>
                                           </div>

                                           <div className="space-y-1">
                                               <Label>Amount ($)</Label>
                                               <div className="flex gap-2">
                                                   {['1', '5', '10', '20'].map(amt => (
                                                       <Button 
                                                           key={amt} 
                                                           variant={betAmount === amt ? "default" : "outline"} 
                                                           size="sm"
                                                           onClick={() => setBetAmount(amt)}
                                                           className="flex-1"
                                                       >
                                                           ${amt}
                                                       </Button>
                                                   ))}
                                               </div>
                                           </div>

                                           <div className="space-y-1">
                                               <Label>Opponents</Label>
                                               <ScrollArea className="h-32 border rounded p-2">
                                                   <div className="space-y-2">
                                                       {MOCK_PLAYERS.filter(p => p.id !== currentUser.id).map(player => (
                                                           <div key={player.id} className="flex items-center space-x-2">
                                                               <Checkbox 
                                                                   id={`target-${player.id}`} 
                                                                   checked={selectedTargets.includes(player.id)}
                                                                   onCheckedChange={(checked) => {
                                                                       if (checked) setSelectedTargets([...selectedTargets, player.id]);
                                                                       else setSelectedTargets(selectedTargets.filter(id => id !== player.id));
                                                                   }}
                                                               />
                                                               <Label htmlFor={`target-${player.id}`} className="flex items-center gap-2 cursor-pointer">
                                                                   <span>{player.avatar}</span>
                                                                   <span>{player.name}</span>
                                                               </Label>
                                                           </div>
                                                       ))}
                                                   </div>
                                               </ScrollArea>
                                           </div>

                                           <Button className="w-full mt-2" onClick={handlePlaceBet}>
                                               Confirm Bet (${betAmount} x {selectedTargets.length})
                                           </Button>
                                       </div>
                                   </div>
                               ) : (
                                   <div className="space-y-4">
                                       <h3 className="font-bold text-lg">Hole {currentHole.number} Betting</h3>
                                       {activeBets.length === 0 ? (
                                           <div className="text-center py-6 text-muted-foreground">
                                               No active bets for this hole.
                                               <Button className="mt-4 w-full" onClick={() => setIsCreatingBet(true)}>Start New Bet</Button>
                                           </div>
                                       ) : (
                                           <div className="space-y-2">
                                               {activeBets.map(bet => (
                                                   <div key={bet.id} className="p-3 bg-secondary rounded text-sm flex justify-between items-center">
                                                       <span>{bet.type === 'hole_score' ? 'Score' : bet.type} - ${bet.amount}</span>
                                                       <span className={cn(
                                                           "text-xs px-2 py-0.5 rounded-full capitalize",
                                                           bet.status === 'pending' ? "bg-yellow-100 text-yellow-700" :
                                                           bet.status === 'accepted' ? "bg-green-100 text-green-700" :
                                                           "bg-gray-100 text-gray-700"
                                                       )}>{bet.status}</span>
                                                   </div>
                                               ))}
                                               <Button className="mt-4 w-full" onClick={() => setIsCreatingBet(true)}>Place Another Bet</Button>
                                           </div>
                                       )}
                                   </div>
                               )}
                           </DialogContent>
                       </Dialog>
                   ) : (
                       <span className="text-xs opacity-50 italic">Betting Locked</span>
                   )}
              </div>
          </div>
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
              // Only show Current User scorecard
              const playersToShow = [currentUser];

              return playersToShow.map(player => {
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
            if (!score) scoreColor = "bg-secondary/30 text-muted-foreground border-dashed border-border"; // Empty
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
                                    min={200}
                                    max={350}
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
                            <NumberPickerDialog 
                                title="Lost Balls"
                                value={lostBallCount}
                                onChange={(val) => handleLostBallsChange(player.id, val.toString())}
                                min={1}
                                max={12}
                                unit="balls"
                                disabled={!canEdit}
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
  disabled,
  className
}: { 
  title: string; 
  value: number | undefined; 
  onChange: (val: number) => void; 
  min: number; 
  max: number; 
  unit: string;
  disabled?: boolean;
  className?: string; // Added className prop
}) {
  const [open, setOpen] = useState(false);
  
  // Create array of numbers (reversed: High to Low)
  const options = Array.from({ length: max - min + 1 }, (_, i) => max - i);
  
  // Scroll to value on open, or bottom (min) if no value
  useEffect(() => {
      if (open) {
          // Simple timeout to allow render
          setTimeout(() => {
             const targetValue = value !== undefined ? value : min;
             const selectedEl = document.getElementById(`option-${targetValue}-${unit}`);
             if (selectedEl) {
                 selectedEl.scrollIntoView({ block: 'center' });
             }
          }, 100);
      }
  }, [open, value, unit, min]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
            variant="outline" 
            size="sm" 
            className={cn("h-7 min-w-[5rem] justify-between text-xs px-2 bg-background", className)}
            disabled={disabled}
        >
            <span className="font-medium">{value ? value : '-'}</span>
            <span className="opacity-70 ml-1">{unit}</span>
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
