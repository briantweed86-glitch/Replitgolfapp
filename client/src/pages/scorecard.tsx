import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Layout from '@/components/layout';
import { MOCK_COURSES, TeeColor } from '@/lib/mockData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronLeft, ChevronRight, Save, ChevronDown, Lock, X, Trophy, Target, AlertOctagon, Mail, CheckCircle, XCircle, Clock, MapPin, LogOut } from 'lucide-react';
import { toast } from "sonner";
import PlayerAvatar from '@/components/player-avatar';
import { ScoreSymbol } from '@/components/score-symbol';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from '@/lib/utils';
import { Link } from 'wouter';
import { useUser } from '@/lib/userContext';
import { useData } from '@/lib/dataContext';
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
    greenInRegulation,
    lostBalls,
    updateScore: updateGlobalScore, 
    updateDriveDistance,
    updateClosestPinDistance,
    updateGreenInRegulation,
    updateLostBalls,
    playerHoles, 
    updatePlayerHole,
    activeRoundId,
    setActiveRoundId,
    activeCourseId,
    setActiveCourseId,
    teams,
    miniGameSettings,
    roundStatus,
    funds,
    tournamentSetup,
    updateRoundGameType,
    finishRound,
    startRound,
    archiveRound,
    playerRoundStatus,
    resumeRound,
    invitations,
    respondToInvitation,
    bettingState,
    getStrokesForHole,
    getAdjustedScore,
    leaveRound,
    deleteRound,
    getMergedPlayerData,
    getCourseById,
    roundHoleModes,
    respondToBet,
    maxScoreEnabled,
    pairings,
    showMatchScores
  } = useData();

  // Tournament logic for Round Dropdown
  const isTournamentActive = tournamentSetup.status === 'active';
  const tournamentRoundCount = parseInt(tournamentSetup.rounds || "1");
  const visibleRounds = isTournamentActive ? rounds.slice(0, tournamentRoundCount) : rounds.length > 0 ? [rounds[0]] : [];

  // Sync Course and Game Type when Round Changes (Tournament Mode)
  useEffect(() => {
    if (isTournamentActive && activeRoundId) {
      const roundIndex = parseInt(activeRoundId.replace(/[^0-9]/g, '')) - 1;
      
      const tournamentCourseId = tournamentSetup.roundCourses?.[roundIndex];
      
      const tournamentGameType = tournamentSetup.roundConfigs?.[roundIndex];

      // Update active course if it doesn't match
      if (tournamentCourseId && tournamentCourseId !== activeCourseId) {
          setActiveCourseId(tournamentCourseId);
      }
      
      // Update round game type if it differs from what's in the rounds array
      // This ensures we always have the correct game type even if we switch rounds
      if (tournamentGameType) {
          const currentRoundGameType = rounds.find(r => r.id === activeRoundId)?.gameType;
          if (currentRoundGameType !== tournamentGameType) {
              updateRoundGameType(activeRoundId, tournamentGameType);
          }
      }
    }
  }, [activeRoundId, isTournamentActive, tournamentSetup, activeCourseId, rounds, updateRoundGameType]);

  useEffect(() => {
    const systemActiveRoundId = Object.keys(roundStatus).find(id => roundStatus[id] === 'active');
    if (systemActiveRoundId && activeRoundId !== systemActiveRoundId && roundStatus[activeRoundId] !== 'active' && roundStatus[activeRoundId] !== 'completed') {
      setActiveRoundId(systemActiveRoundId);
    }
  }, [roundStatus, activeRoundId, setActiveRoundId]);

  // Round Status Check
  const isRoundStarted = roundStatus[activeRoundId] === 'active' || roundStatus[activeRoundId] === 'completed';

  // Mini Game Settings for current round - check both per-round settings AND tournament setup
  const currentMiniGameSettings = useMemo(() => {
      const local = miniGameSettings[activeRoundId];
      if (local?.master) return local;

      if (isTournamentActive && activeRoundId) {
          const roundIndex = parseInt(activeRoundId.replace(/[^0-9]/g, '')) - 1;
          const globalEnabled = tournamentSetup.miniGameConfigs?.[roundIndex];
          if (globalEnabled) {
              const GAME_IDS = ['longest-drive', 'closest-pin', 'lost-balls'];
              const games: Record<string, { enabled: boolean; startHole: number; participants?: string[]; selectedHoles?: number[]; mode?: 'all' | 'select' }> = {};
              GAME_IDS.forEach(gameId => {
                  const key = `${roundIndex}-${gameId}`;
                  const specificActive = tournamentSetup.activeMiniGames?.[key];
                  const isEnabled = specificActive === true || (specificActive === undefined && globalEnabled === true);
                  if (isEnabled) {
                      const participants = tournamentSetup.selectedParticipants?.[key];
                      const mode = (tournamentSetup.miniGameModes?.[key] as 'all' | 'select') || 'all';
                      const selectedHoles = tournamentSetup.selectedHoles?.[key];
                      games[gameId] = {
                          enabled: true,
                          startHole: 1,
                          participants: participants && participants.length > 0 ? participants : undefined,
                          selectedHoles,
                          mode
                      };
                  }
              });
              return { master: true, games };
          }
      }

      return local || { master: false, games: {} };
  }, [activeRoundId, miniGameSettings, isTournamentActive, tournamentSetup]);

  const isMiniGamesMasterEnabled = currentMiniGameSettings.master;
  
  const hasAcceptedBetForHole = (playerId: string, holeNumber: number, betType: string) => {
      const roundBets = bettingState[currentRound?.id]?.bets || [];
      return roundBets.some(b => 
          b.type === betType && 
          b.holeNumber === holeNumber &&
          b.status === 'accepted' &&
          (b.initiatorId === playerId || b.targetId === playerId)
      );
  };

  // Helper to check if a specific game is enabled for the current hole
  const isGameEnabledForHole = (gameId: string) => {
      if (!isMiniGamesMasterEnabled) return false;
      const gameSetting = currentMiniGameSettings.games[gameId];
      if (!gameSetting || !gameSetting.enabled) return false;
      if (gameSetting.mode === 'select' && gameSetting.selectedHoles) {
          return gameSetting.selectedHoles.includes(currentHole.number);
      }
      return currentHole.number >= gameSetting.startHole;
  };

  // Use global active round/course
  // For tournament rounds (r1, r2, etc.), create a fallback if not found
  const currentRound = rounds.find(r => r.id === activeRoundId) || rounds[0] || {
    id: activeRoundId || 'r1',
    name: activeRoundId ? `Round ${activeRoundId.replace('r', '')}` : 'Round 1',
    courseId: activeCourseId || 'norman',
    date: new Date().toISOString().split('T')[0],
    gameType: 'Stroke Play' as const,
  };
  const currentCourse = getCourseById(currentRound.courseId) || getCourseById(activeCourseId) || MOCK_COURSES[0];

  // Initialize hole index from user's saved progress or default to 0
  const [currentHoleIndex, setCurrentHoleIndex] = useState(() => {
    return playerHoles[currentUser?.id || ''] || 0;
  });
  
  const [currentTee, setCurrentTee] = useState<TeeColor>(() => 
    currentCourse.id === 'bryce' ? 'Blue' : 'Black'
  );
  // Track expanded player for scorecard details
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  
  // Leave round confirmation dialog
  const [showLeaveRoundDialog, setShowLeaveRoundDialog] = useState(false);
  
  // Update default tee when course changes
  useEffect(() => {
    if (currentCourse.id === 'bryce') {
      setCurrentTee('Blue');
    } else {
      setCurrentTee('Black');
    }
  }, [currentCourse.id]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mainScorecardScrollRef = useRef<HTMLDivElement>(null);
  const syncedScrollRefs = useRef<HTMLDivElement[]>([]);
  const isSyncingScroll = useRef(false);

  const handleMainScorecardScroll = useCallback(() => {
    if (isSyncingScroll.current) return;
    const main = mainScorecardScrollRef.current;
    if (!main) return;
    isSyncingScroll.current = true;
    syncedScrollRefs.current.forEach(el => {
      if (el) el.scrollLeft = main.scrollLeft;
    });
    requestAnimationFrame(() => { isSyncingScroll.current = false; });
  }, []);
  
  // Get holes for the selected tee, filtered by hole mode
  const allHolesForTee = currentCourse.tees[currentTee];
  const holeMode = roundHoleModes[currentRound.id] || '18';
  const currentHoles = holeMode === 'front9' 
    ? allHolesForTee.filter(h => h.number <= 9)
    : holeMode === 'back9'
    ? allHolesForTee.filter(h => h.number > 9)
    : allHolesForTee;
  useEffect(() => {
    if (currentHoleIndex >= currentHoles.length) {
      setCurrentHoleIndex(0);
    }
  }, [holeMode, currentHoles.length]);
  const safeHoleIndex = Math.min(currentHoleIndex, currentHoles.length - 1);
  const currentHole = currentHoles[safeHoleIndex];
  const totalYardage = currentHoles.reduce((acc, h) => acc + h.yardage, 0);

  // Calculate Current User Round Score
  const currentUserRoundScore = currentHoles.reduce((acc, h) => {
    const key = `${currentRound.id}-${currentUser?.id || ''}-${h.number}`;
    const score = scores[key];
    if (score !== undefined) {
        return acc + (score - h.par);
    }
    return acc;
  }, 0);

  const roundScoreText = currentUserRoundScore === 0 ? 'E' : currentUserRoundScore > 0 ? `+${currentUserRoundScore}` : `${currentUserRoundScore}`;
  
  // Current User Hole Data
  const currentUserScoreKey = `${currentRound.id}-${currentUser?.id || ''}-${currentHole.number}`;
  const currentUserHoleScore = scores[currentUserScoreKey];
  const currentUserDriveKey = `${currentRound.id}-${currentUser?.id || ''}-${currentHole.number}`;
  const currentUserDriveDist = driveDistances[currentUserDriveKey];
  const currentUserPinDist = closestPinDistances[currentUserDriveKey]; // Key is same format
  const currentUserLostBalls = lostBalls[currentUserDriveKey]; // Key is same format

  // Update global player hole tracking
  useEffect(() => {
    if (!currentUser?.id) return;
    updatePlayerHole(currentUser.id, currentHoleIndex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentHoleIndex, currentUser?.id]);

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
    const timer = setTimeout(() => {
      const main = mainScorecardScrollRef.current;
      if (main) {
        syncedScrollRefs.current.forEach(el => {
          if (el) el.scrollLeft = main.scrollLeft;
        });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [currentHoleIndex]);

  if (!currentUser) {
    return <Layout><div className="p-4 text-center text-muted-foreground">Please log in to view scorecard.</div></Layout>;
  }

  const handleNextHole = () => {
    if (currentHoleIndex < currentHoles.length - 1) {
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

  const getMaxScoreForHole = (par: number): number => {
    const mode = maxScoreEnabled[currentRound?.id];
    if (!mode) return par * 3;
    switch (mode) {
      case 'bogey': return par + 1;
      case 'double': return par + 2;
      case 'triple': return par + 3;
      case 'double_par': return par * 2;
      default: return par * 3;
    }
  };

  const updateScore = (playerId: string, delta: number) => {
    // Determine if it's Captains Choice
    if (currentRound.gameType === 'Captains Choice') {
        const team = teams.find(t => t.playerIds.includes(playerId));
        if (team) {
            updateTeamScore(team.id, delta);
            return;
        }
    }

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
    
    newScore = Math.min(newScore, getMaxScoreForHole(currentHole.par));
    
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
    
    newScore = Math.min(newScore, getMaxScoreForHole(currentHole.par));
    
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

  const handleGreenInRegulationChange = (playerId: string, checked: boolean) => {
    const key = `${currentRound.id}-${playerId}-${currentHole.number}`;
    updateGreenInRegulation(key, checked ? true : undefined);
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

  const allTees: TeeColor[] = ['Platinum', 'Black', 'Blue', 'White', 'Red', 'Green', 'Gold'];
  const teeColors: Record<TeeColor, string> = {
    'Platinum': 'bg-slate-400',
    'Black': 'bg-black',
    'Blue': 'bg-blue-600',
    'White': 'bg-white border border-gray-300',
    'Red': 'bg-red-600',
    'Green': 'bg-green-600',
    'Gold': 'bg-yellow-500'
  };
  
  // Filter tees based on course - Bryce shows Blue, White, Red, Green, Gold only
  const tees: TeeColor[] = currentCourse.id === 'bryce' 
    ? ['Blue', 'White', 'Red', 'Green', 'Gold']
    : allTees.filter(t => t !== 'Blue' && t !== 'Red');

  const roundAllScoredMap = React.useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const r of rounds) {
      let allScored = true;
      for (let h = 1; h <= 18; h++) {
        const key = `${r.id}-${currentUser.id}-${h}`;
        if (scores[key] === undefined) { allScored = false; break; }
      }
      map[r.id] = allScored;
    }
    return map;
  }, [rounds, scores, currentUser.id]);

  const roundEffectivelyCompleteMap = React.useMemo(() => {
    const map: Record<string, boolean> = {};
    for (let ri = 0; ri < rounds.length; ri++) {
      const r = rounds[ri];
      if (roundStatus[r.id] === 'completed') { map[r.id] = true; continue; }
      if (playerRoundStatus[r.id]?.[currentUser.id] === 'completed' || playerRoundStatus[r.id]?.[currentUser.id] === 'archived') { map[r.id] = true; continue; }
      if (!isTournamentActive) { map[r.id] = false; continue; }
      if (!roundAllScoredMap[r.id]) { map[r.id] = false; continue; }
      if (ri >= rounds.length - 1) { map[r.id] = false; continue; }
      let found = false;
      for (let i = ri + 1; i < rounds.length; i++) {
        if (Object.keys(scores).some(k => k.startsWith(`${rounds[i].id}-`))) { found = true; break; }
      }
      map[r.id] = found;
    }
    return map;
  }, [rounds, roundStatus, playerRoundStatus, currentUser.id, isTournamentActive, roundAllScoredMap, scores]);

  const isRoundEffectivelyComplete = (roundId: string) => !!roundEffectivelyCompleteMap[roundId];

  const previousRoundInProgressName = React.useMemo(() => {
    if (!isTournamentActive) return null;
    const currentRoundIndex = rounds.findIndex(r => r.id === activeRoundId);
    if (currentRoundIndex > 0) {
      const prevRound = rounds[currentRoundIndex - 1];
      if (!roundEffectivelyCompleteMap[prevRound.id]) {
        return prevRound.name;
      }
    }
    return null;
  }, [isTournamentActive, rounds, activeRoundId, roundEffectivelyCompleteMap]);

  const isCurrentRoundComplete = React.useMemo(() => {
     return !!roundAllScoredMap[currentRound.id];
  }, [roundAllScoredMap, currentRound.id]);

  // Calculate Total Gross Score (Strokes)
  const totalGrossScore = currentHoles.reduce((acc, h) => {
    const key = `${currentRound.id}-${currentUser.id}-${h.number}`;
    return acc + (scores[key] || 0);
  }, 0);

  const isCurrentRoundLocked = isRoundEffectivelyComplete(activeRoundId);
  const isRoundArchived = playerRoundStatus[activeRoundId]?.[currentUser.id] === 'archived';

  // Find the actual active round ID (the one that is currently 'active' in the system)
  const actualActiveRoundId = Object.keys(roundStatus).find(id => roundStatus[id] === 'active');
  const isViewingActiveRound = !actualActiveRoundId || activeRoundId === actualActiveRoundId;

  // Check Invitation Status
  const myInvitationStatus = invitations[activeRoundId]?.[currentUser.id];
  const isInvited = myInvitationStatus === 'pending';
  const isDeclined = myInvitationStatus === 'declined';
  // If undefined (e.g. legacy round or just created without invites), treat as accepted/active for now unless strict mode
  // But for the requested feature, we assume strict invitation flow.
  // Let's assume 'undefined' means accepted for legacy, but if invitations exist for the round, we check.
  
  const hasAnyInvitations = invitations[activeRoundId] && Object.keys(invitations[activeRoundId]).length > 0;
  const isRoundCreator = currentRound.createdBy === currentUser.id;
  const showInvitationScreen = isInvited && !isRoundCreator;
  
  if (isDeclined) {
      return (
          <Layout>
              <div className="flex flex-col items-center justify-center h-[80vh] px-6 text-center">
                  <XCircle className="h-16 w-16 text-destructive mb-4" />
                  <h2 className="text-2xl font-bold mb-2">Round Declined</h2>
                  <p className="text-muted-foreground mb-6">You have declined the invitation to this round.</p>
                  <Link href="/">
                      <Button variant="outline">Back to Home</Button>
                  </Link>
              </div>
          </Layout>
      );
  }

  if (showInvitationScreen) {
      return (
          <Layout>
              <div className="flex flex-col items-center justify-center h-[80vh] px-6 text-center max-w-md mx-auto">
                  <div className="bg-primary/10 p-4 rounded-full mb-6 relative">
                    <Mail className="h-12 w-12 text-primary" />
                    <span className="absolute top-0 right-0 h-4 w-4 bg-red-500 rounded-full border-2 border-background animate-pulse" />
                  </div>
                  
                  <h2 className="text-3xl font-black mb-2 tracking-tight">Game Invite</h2>
                  <p className="text-muted-foreground mb-1 text-lg">
                      You've been invited to play
                  </p>
                  <div className="bg-card border border-border/50 p-4 rounded-xl w-full my-6 shadow-sm">
                      <div className="font-serif font-bold text-xl text-primary mb-1">{currentCourse.name}</div>
                      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-3">
                          <span className="font-medium">{currentRound.gameType}</span>
                          <span>•</span>
                          <span>18 Holes</span>
                      </div>
                      <div className="flex -space-x-2 justify-center overflow-hidden py-1">
                           {/* Show other participants if known */}
                           {Object.keys(invitations[activeRoundId] || {}).map(pid => {
                               const p = getMergedPlayerData(pid);
                               if (!p) return null;
                               return (
                                   <PlayerAvatar key={pid} playerId={pid} name={p.name} avatar={p.avatar} image={p.image} size="md" className="inline-block ring-2 ring-background bg-muted" />
                               );
                           })}
                      </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 w-full">
                      <Button 
                        variant="outline" 
                        className="h-12 text-base font-bold border-destructive/30 text-destructive hover:bg-destructive/10"
                        onClick={() => respondToInvitation(activeRoundId, currentUser.id, 'declined')}
                      >
                          Decline
                      </Button>
                      <Button 
                        className="h-12 text-base font-bold bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg shadow-primary/20"
                        onClick={() => respondToInvitation(activeRoundId, currentUser.id, 'accepted')}
                      >
                          Accept & Play
                      </Button>
                  </div>
              </div>
          </Layout>
      );
  }

  return (
      <Layout>
          <div className="flex flex-col h-[calc(100vh-80px)]">
            {/* Active Round Return Banner */}
            {/* 
            {!isViewingActiveRound && actualActiveRoundId && (
                <div 
                    className="bg-amber-100 text-amber-900 px-4 py-2 text-center text-xs font-bold flex items-center justify-center gap-2 cursor-pointer border-b border-amber-200 animate-in slide-in-from-top-2 z-50 relative" 
                    onClick={() => setActiveRoundId(actualActiveRoundId)}
                >
                    <AlertOctagon size={14} className="text-amber-600" />
                    <span>You are viewing a past round.</span>
                    <span className="underline decoration-dotted hover:decoration-solid">Return to Active Round</span>
                </div>
            )}
            */}

            {/* Expanded Header Area - "Current Hole" Section */}
            {isRoundStarted ? (
            <div className="bg-primary text-primary-foreground rounded-b-[2.5rem] shadow-xl relative z-10 pb-8 transition-all duration-300">
              
              {/* Top Controls: Round & Tee (Compact Row) */}
              <div className="px-6 pt-6 pb-2 flex justify-between items-center opacity-90">
                 <div className="flex gap-2 items-center">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild disabled={!isTournamentActive}>
                        <Button size="sm" variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20 h-6 text-xs font-bold gap-1.5 px-2">
                          {currentRound.name}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                          {visibleRounds.map(r => (
                              <DropdownMenuItem key={r.id} onClick={()=>setActiveRoundId(r.id)} className="justify-between gap-4">
                                  <span>{r.name}</span>
                                  {isRoundEffectivelyComplete(r.id) && <span className="text-[10px] text-muted-foreground italic">Done</span>}
                                  {!isRoundEffectivelyComplete(r.id) && roundStatus[r.id] === 'active' && <span className="text-[10px] bg-green-500 text-white px-1.5 py-0.5 rounded-full font-bold">Active</span>}
                              </DropdownMenuItem>
                          ))}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    
                    <span className="flex items-center text-primary-foreground/80 h-6 px-2 text-xs font-black">
                      {currentCourse.name}
                    </span>
                 </div>
                 
                 <div className="flex gap-3 items-center">
                     <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20 h-6 text-xs font-bold gap-1.5 px-2">
                            <div className={`w-1.5 h-1.5 rounded-full ${teeColors[currentTee]}`}></div>
                            {currentTee}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">{tees.map(t=><DropdownMenuItem key={t} onClick={()=>setCurrentTee(t)}><div className={`w-2 h-2 rounded-full ${teeColors[t]} mr-2`}/>{t}</DropdownMenuItem>)}</DropdownMenuContent>
                     </DropdownMenu>
                     <span className="text-white/60 text-xs font-black tracking-wider italic">{totalYardage}</span>
                 </div>
              </div>

              {/* Current Hole Main Info */}
              <div className="px-6 mt-2 mb-6">
                 <div className="flex flex-col items-center mb-6">
                     {/* Navigation & Hole Number */}
                     <div className="grid grid-cols-3 w-full mb-6 items-center">
                         <Button 
                            variant="ghost" 
                            onClick={handlePrevHole}
                            disabled={currentHoleIndex === 0}
                            className="text-white/70 hover:text-white hover:bg-white/10 h-14 px-4 flex flex-col gap-1 rounded-xl justify-self-start"
                         >
                            <ChevronLeft size={32} />
                            {currentHoleIndex > 0 && (
                                <span className="text-xs uppercase tracking-wider font-extrabold">Prev</span>
                            )}
                         </Button>

                         <div className="flex flex-col items-center justify-self-center">
                             <h2 className="text-sm uppercase tracking-widest text-white/90 font-black mb-1">Hole</h2>
                             <span className="text-3xl font-bold leading-none">{currentHole.number}</span>
                         </div>

                         <Button 
                            variant="ghost" 
                            onClick={handleNextHole}
                            disabled={currentHoleIndex === currentHoles.length - 1}
                            className="text-white/70 hover:text-white hover:bg-white/10 h-14 px-4 flex flex-col gap-1 rounded-xl justify-self-end"
                         >
                            <ChevronRight size={32} />
                            {currentHoleIndex < currentHoles.length - 1 && (
                                <span className="text-xs uppercase tracking-wider font-extrabold">Next</span>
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
              <div className="mx-6 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20 shadow-inner flex flex-col items-center justify-center">
                  {previousRoundInProgressName ? (
                      <div className="text-center py-2">
                          <div className="font-bold text-lg text-white/90 mb-1">
                              {previousRoundInProgressName} still in progress
                          </div>
                          <p className="text-xs text-white/70">Complete and save previous round to unlock</p>
                      </div>
                  ) : isCurrentRoundLocked && !isRoundArchived ? (
                      <div className="text-center py-2 w-full">
                          <div className="font-bold text-lg text-white/90 mb-2">
                              Round Completed
                          </div>
                          <div className="flex gap-2">
                            <Button 
                                variant="outline"
                                onClick={() => resumeRound(activeRoundId, currentUser.id)}
                                className="flex-1 border-white/20 hover:bg-white/10 text-primary bg-white font-bold"
                            >
                                Edit Scores
                            </Button>
                            <Dialog>
                              <DialogTrigger asChild>
                                  <Button 
                                      variant="outline"
                                      className="flex-1 border-white/20 hover:bg-white/10 text-white bg-emerald-600 hover:bg-emerald-700 border-emerald-500 font-bold"
                                  >
                                      Save & Archive
                                  </Button>
                              </DialogTrigger>
                              <DialogContent className="bg-[#1e2330] border-white/10 text-white">
                                  <div className="py-4">
                                      <h3 className="text-xl font-bold mb-2">Confirm Move to History</h3>
                                      <p className="text-white/70 mb-4">
                                          Are you sure you want to archive this round? This will move the round data to your history and lock it from further editing.
                                      </p>
                                      <div className="bg-white/5 p-4 rounded-xl border border-white/10 mb-4">
                                          <div className="flex justify-between items-center mb-2">
                                              <span className="text-white/60 text-sm">Round</span>
                                              <span className="font-bold">{currentRound.name}</span>
                                          </div>
                                          <div className="flex justify-between items-center mb-2">
                                              <span className="text-white/60 text-sm">Course</span>
                                              <span className="font-bold">{currentCourse.name}</span>
                                          </div>
                                          <div className="flex justify-between items-center">
                                              <span className="text-white/60 text-sm">Total Score</span>
                                              <div className="text-right">
                                                  <span className="font-bold text-white text-lg block">{totalGrossScore}</span>
                                                  <span className={cn("text-xs font-bold", currentUserRoundScore > 0 ? "text-red-400" : "text-emerald-400")}>
                                                      {currentUserRoundScore === 0 ? 'E' : (currentUserRoundScore > 0 ? `+${currentUserRoundScore}` : currentUserRoundScore)}
                                                  </span>
                                              </div>
                                          </div>
                                      </div>
                                      <div className="flex gap-3 justify-end">
                                          <Button variant="ghost" className="text-white/70 hover:text-white">Cancel</Button>
                                          <Button 
                                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                              onClick={() => {
                                                  archiveRound(activeRoundId, currentUser.id);
                                                  toast.success("Round archived to history");
                                                  
                                                  // Logic to "refresh" to setup state for next round or empty state
                                                  if (isTournamentActive) {
                                                      // Find next pending round
                                                      const currentRoundIndex = visibleRounds.findIndex(r => r.id === activeRoundId);
                                                      if (currentRoundIndex !== -1 && currentRoundIndex < visibleRounds.length - 1) {
                                                          setActiveRoundId(visibleRounds[currentRoundIndex + 1].id);
                                                      }
                                                  } else {
                                                      // Single Round Mode: Resetting to a "setup" state means clearing context?
                                                      // For mockup purposes, let's switch to next round ID to simulate "fresh start"
                                                      if (activeRoundId === 'r1') setActiveRoundId('r2');
                                                      else if (activeRoundId === 'r2') setActiveRoundId('r3');
                                                      else if (activeRoundId === 'r3') setActiveRoundId('r4');
                                                      else setActiveRoundId('r1'); // Loop back
                                                  }
                                              }}
                                          >
                                              Confirm & Archive
                                          </Button>
                                      </div>
                                  </div>
                              </DialogContent>
                            </Dialog>
                          </div>
                      </div>
                  ) : isRoundArchived ? (
                      <div className="text-center py-2 w-full">
                          <div className="font-bold text-lg text-white/90 mb-2">
                              Round Archived
                          </div>
                          <Link href="/round-history">
                            <Button 
                                variant="outline"
                                className="w-full border-white/20 hover:bg-white/10 text-primary bg-white font-bold"
                            >
                                View in History
                            </Button>
                          </Link>
                      </div>
                  ) : (
                      <>
                      <div className="font-bold text-lg mb-2 text-white/90">Score</div>
                      
                      <div className="w-full relative flex justify-center items-center">
                          <div className="flex items-center gap-3 bg-black/20 rounded-full p-1 pl-1 pr-1">
                              <Button 
                                onClick={() => updateScore(currentUser.id, -1)}
                                className="h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-white border-0"
                                variant="ghost"
                                disabled={!isRoundStarted}
                              >
                                <span className="text-xl font-bold">-</span>
                              </Button>
                              <button 
                                onClick={() => updateGlobalScore(`${currentRound.id}-${currentUser.id}-${currentHole.number}`, currentHole.par)}
                                className={cn(
                                    "text-3xl font-bold w-12 text-center font-mono transition-transform text-white",
                                    isRoundStarted ? "cursor-pointer hover:scale-110 active:scale-95" : "cursor-default opacity-80"
                                )}
                                disabled={!isRoundStarted}
                              >
                                  {currentUserHoleScore || '-'}
                              </button>
                              <Button 
                                onClick={() => updateScore(currentUser.id, 1)}
                                className="h-10 w-10 rounded-full bg-white hover:bg-white/90 text-primary font-bold shadow-md"
                                disabled={!isRoundStarted}
                              >
                                <span className="text-xl">+</span>
                              </Button>
                          </div>

                          {/* Max Score Button - positioned to the right of the pill */}
                          {maxScoreEnabled[currentRound.id] && (
                            <div className="absolute" style={{ left: 'calc(50% + 82px)' }}>
                              <Button 
                                onClick={() => updateGlobalScore(`${currentRound.id}-${currentUser.id}-${currentHole.number}`, getMaxScoreForHole(currentHole.par))}
                                className="h-10 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold shadow-md px-4"
                                disabled={!isRoundStarted}
                                data-testid="button-max-score"
                              >
                                <span className="text-sm font-bold">Max</span>
                              </Button>
                            </div>
                          )}

                          {/* Clear Score X Button */}
                          <div className="absolute right-0">
                              <Button
                                onClick={() => updateGlobalScore(`${currentRound.id}-${currentUser.id}-${currentHole.number}`, undefined)}
                                className="h-8 w-8 rounded-full text-white/70 hover:text-white hover:bg-white/10"
                                variant="ghost"
                                size="icon"
                                disabled={!isRoundStarted}
                              >
                                <X size={16} />
                              </Button>
                          </div>
                      </div>
                      </>
                  )}
              </div>
            </div>
            ) : (
            <div className="bg-primary text-primary-foreground rounded-b-[2rem] shadow-xl relative z-10 pb-6 transition-all duration-300">
                 <div className="px-6 pt-6">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/20 shadow-inner flex flex-col items-center justify-center text-center">
                        <Trophy className="text-white/80 mb-3 h-10 w-10" />
                        <h2 className="text-xl font-bold mb-1">Setup a Round or Tournament</h2>
                        <p className="text-sm text-white/70">Go to the Starter to start your game</p>
                    </div>
                 </div>
            </div>
            )}

            {/* Scoring List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {currentRound.gameType === 'Captains Choice' ? (
                teams.filter(team => isAdmin || team.playerIds.includes(currentUser.id)).map(team => {
                    const firstPlayerId = team.playerIds[0];
                    const scoreKey = `${currentRound.id}-${firstPlayerId}-${currentHole.number}`;
                    const score = scores[scoreKey];
                    const scoreDiff = score ? score - currentHole.par : 0;
                    
                    let scoreColor = "bg-secondary text-primary"; 
                    if (!score) scoreColor = "bg-secondary/30 text-muted-foreground border-dashed border-border"; 
                    else if (scoreDiff < 0) scoreColor = "bg-red-100 text-red-700 border-red-200"; 
                    else if (scoreDiff > 0) scoreColor = "bg-slate-100 text-slate-700 border-slate-200"; 
                    else if (scoreDiff === 0) scoreColor = "bg-white border-border text-foreground";

                    // Allow any team member (or admin) to edit
                    const canEdit = isAdmin || team.playerIds.includes(currentUser.id);
                    
                    // Always expanded logic
                    const isExpanded = true; 

                    return (
                      <Card key={team.id} className="shadow-sm border-border overflow-visible transition-all duration-200 relative bg-card">
                        {/* Top Row: Name & Avatar */}
                        <div className="flex items-center p-3 pb-1">
                          <div className="h-10 w-10 rounded-lg bg-secondary flex items-center justify-center text-sm font-bold text-primary mr-3 shrink-0 border border-border">
                             {team.name.substring(0, 2).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                              <div className="font-bold text-foreground text-sm">{team.name}</div>
                              <div className="text-[10px] text-muted-foreground truncate">
                                  {team.playerIds.map(pid => getMergedPlayerData(pid)?.name.split(' ')[0]).join(', ')}
                              </div>
                          </div>
                          <div className="flex items-center shrink-0">
                              {!isRoundStarted && previousRoundInProgressName ? (
                                  <span className="text-xs text-muted-foreground italic">Pending Start</span>
                              ) : isCurrentRoundComplete && !isCurrentRoundLocked && roundStatus[activeRoundId] !== 'completed' && team.playerIds.includes(currentUser.id) ? (
                                  <Button 
                                    size="sm" 
                                    onClick={() => finishRound(activeRoundId)}
                                    className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white font-bold"
                                  >
                                    Save Round
                                  </Button>
                              ) : isCurrentRoundLocked && team.playerIds.includes(currentUser.id) ? (
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    onClick={() => startRound(activeRoundId)}
                                    className="h-7 text-xs border-primary text-primary hover:bg-primary/5"
                                  >
                                    Edit Scores
                                  </Button>
                              ) : null}
                          </div>
                        </div>
                        
                        {/* Green Strip: Score & Holes */}
                        <div className="flex items-center bg-green-50 border-y border-green-200 p-2 mt-2">
                            {/* Score Stat */}
                            <div className="flex flex-col justify-center items-center px-4 border-r border-green-200 shrink-0 min-w-[80px]">
                                <span className="text-xs text-green-800 font-semibold uppercase tracking-wider">Score</span>
                                <span className="text-xl font-bold text-foreground">{score !== undefined ? score : '-'}</span>
                            </div>

                            {/* Scrollable Holes - Horizontal only */}
                            <div className="flex-1 overflow-x-auto overflow-y-hidden no-scrollbar items-center flex h-full pl-3 py-1" style={{ WebkitOverflowScrolling: 'touch' }}>
                                <div className="flex gap-2 pr-2 py-1">
                                {currentHoles.map((h, idx) => {
                                const hScoreKey = `${currentRound.id}-${firstPlayerId}-${h.number}`;
                                const hScore = scores[hScoreKey];
                                const isCurrent = idx === currentHoleIndex;
                                
                                let bgClass = "bg-white";
                                let textClass = "text-muted-foreground";
                                let borderClass = "border-border";
                                
                                const strokesGiven = getStrokesForHole(currentRound.id, firstPlayerId, h.number);
                                
                                if (hScore) {
                                    const diff = hScore - h.par;
                                    if (diff < 0) { bgClass = "bg-red-100"; borderClass = "border-red-200"; textClass = "text-red-700 font-bold"; }
                                    else if (diff > 0) { bgClass = "bg-slate-100"; borderClass = "border-slate-200"; textClass = "text-slate-700 font-bold"; }
                                    else { bgClass = "bg-white"; borderClass = "border-border"; textClass = "text-foreground font-bold"; }
                                    
                                    if (strokesGiven > 0) {
                                        borderClass = "border-yellow-400 border-2";
                                    }
                                } else {
                                    bgClass = "bg-white/60";
                                    borderClass = "border-transparent";
                                }

                                const adjustedScore = hScore && strokesGiven > 0 ? getAdjustedScore(currentRound.id, firstPlayerId, h.number, hScore) : null;
                                
                                return (
                                    <div 
                                        key={h.number} 
                                        onClick={() => setCurrentHoleIndex(idx)}
                                        className={cn(
                                            "flex flex-col items-center justify-center w-8 rounded text-xs cursor-pointer transition-all",
                                            strokesGiven > 0 ? "h-12" : "h-10",
                                            bgClass,
                                            borderClass,
                                            isCurrent ? "ring-2 ring-primary ring-offset-1 shadow-sm scale-105 z-10" : "hover:bg-white/80 opacity-90 hover:opacity-100"
                                        )}
                                    >
                                        <span className="text-[8px] text-muted-foreground uppercase opacity-70">{h.number}</span>
                                        {hScore && strokesGiven > 0 ? (
                                            <div className="flex flex-col items-center leading-tight italic">
                                                <ScoreSymbol score={hScore} par={h.par} textClassName={cn(textClass, "text-[10px]")} />
                                                <span className="text-[8px] text-muted-foreground border-t border-muted-foreground/30 w-full text-center">{adjustedScore}</span>
                                            </div>
                                        ) : hScore ? (
                                            <ScoreSymbol score={hScore} par={h.par} textClassName={textClass} />
                                        ) : (
                                            <span className={textClass}>-</span>
                                        )}
                                    </div>
                                );
                                })}
                                </div>
                            </div>
                        </div>
                      </Card>
                    );
                })
              ) : (
              (() => {
                  const roundPairings = pairings[activeRoundId] || [];
                  const myMatch = roundPairings.find(m => 
                    m.team1PlayerIds.includes(currentUser.id) || m.team2PlayerIds.includes(currentUser.id)
                  );
                  
                  let playersToShow: Array<{id: string; name: string; avatar?: string; image?: string; isCurrentUser?: boolean; label?: string; teamName?: string}> = [];
                  
                  if (myMatch && showMatchScores[currentUser.id]) {
                    const isTeam1 = myMatch.team1PlayerIds.includes(currentUser.id);
                    const myTeamIds = isTeam1 ? myMatch.team1PlayerIds : myMatch.team2PlayerIds;
                    const oppTeamIds = isTeam1 ? myMatch.team2PlayerIds : myMatch.team1PlayerIds;
                    
                    myTeamIds.forEach(pid => {
                      const p = getMergedPlayerData(pid);
                      const playerTeam = teams.find(t => t.playerIds.includes(pid));
                      if (p) playersToShow.push({ ...p, isCurrentUser: pid === currentUser.id, label: 'teammate', teamName: playerTeam?.name });
                    });
                    oppTeamIds.forEach(pid => {
                      const p = getMergedPlayerData(pid);
                      const playerTeam = teams.find(t => t.playerIds.includes(pid));
                      if (p) playersToShow.push({ ...p, isCurrentUser: false, label: 'opponent', teamName: playerTeam?.name });
                    });
                  } else if (!myMatch && showMatchScores[currentUser.id] && currentRound.playerIds && currentRound.playerIds.length > 1) {
                    const currentPlayerTeam = teams.find(t => t.playerIds.includes(currentUser.id));
                    playersToShow.push({ ...currentUser, isCurrentUser: true, teamName: currentPlayerTeam?.name });
                    currentRound.playerIds.filter(pid => pid !== currentUser.id).forEach(pid => {
                      const p = getMergedPlayerData(pid);
                      const playerTeam = teams.find(t => t.playerIds.includes(pid));
                      if (p) playersToShow.push({ ...p, isCurrentUser: false, teamName: playerTeam?.name });
                    });
                  } else {
                    const playerTeam = teams.find(t => t.playerIds.includes(currentUser.id));
                    playersToShow = [{ ...currentUser, isCurrentUser: true, teamName: playerTeam?.name }];
                  }

                  syncedScrollRefs.current = [];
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
                    const allDrives = (currentRound.playerIds || []).map(pid => driveDistances[`${currentRound.id}-${pid}-${currentHole.number}`] || 0);
                    const maxDrive = Math.max(...allDrives);
                    if (maxDrive > 0 && driveDist === maxDrive) {
                        isLongestDrive = true;
                    }
                }

                // Determine closest to pin (Par 3)
                let isClosestPin = false;
                if (currentHole.par === 3 && pinDist) {
                    // Get all valid distances (> 0)
                    const allPins = (currentRound.playerIds || [])
                        .map(pid => closestPinDistances[`${currentRound.id}-${pid}-${currentHole.number}`])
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
                
                const isOpponent = (player as any).label === 'opponent';
                const isTeammate = (player as any).label === 'teammate';
                const playerTeamName = (player as any).teamName;
                const showSeparator = isOpponent && playersToShow.findIndex(p => (p as any).label === 'opponent') === playersToShow.indexOf(player);
                const oppTeamName = showSeparator ? playerTeamName : null;
                
                return (
                    <React.Fragment key={player.id}>
                    {showSeparator && (
                      <div className="flex items-center gap-2 py-1">
                        <div className="flex-1 border-t border-destructive/30" />
                        <span className="text-[10px] font-bold text-destructive/70 uppercase tracking-wider">{oppTeamName || 'Opponents'}</span>
                        <div className="flex-1 border-t border-destructive/30" />
                      </div>
                    )}
                    <Card className={cn("shadow-sm border-border overflow-visible transition-all duration-200 relative bg-card", isOpponent && "border-destructive/20")}>
                        {/* Top Row: Avatar + Name */}
                        <div className="flex items-center p-3 pb-1">
                          <PlayerAvatar playerId={player.id} name={player.name} avatar={player.avatar} image={player.image} size="lg" className="rounded-lg mr-3 shrink-0" />
                          <div className="flex-1 min-w-0">
                              <div className="font-bold text-foreground text-sm flex items-center gap-2">
                                {player.name}
                                {playerTeamName && isTeammate && <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded">{playerTeamName}</span>}
                                {playerTeamName && isOpponent && <span className="text-[10px] font-medium text-destructive bg-destructive/10 px-1.5 py-0.5 rounded">{playerTeamName}</span>}
                              </div>
                          </div>
                          <div className="flex items-center shrink-0">
                              {!isRoundStarted && previousRoundInProgressName ? (
                                  <span className="text-xs text-muted-foreground italic">Pending Start</span>
                              ) : isCurrentRoundComplete && !isCurrentRoundLocked && roundStatus[activeRoundId] !== 'completed' && player.id === currentUser.id ? (
                                  <Button 
                                    size="sm" 
                                    onClick={() => finishRound(activeRoundId, currentUser.id)}
                                    className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white font-bold"
                                  >
                                    Save Round
                                  </Button>
                              ) : isCurrentRoundLocked && player.id === currentUser.id ? (
                                 (<span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                                     <Lock size={12} />Saved
                                                              </span>)
                              ) : null}
                          </div>
                        </div>
                        {/* Green Strip: Stats + Scrollable Holes */}
                        <div className="flex items-center bg-green-50 border-y border-green-200 p-2 mt-2">
                           {/* Stats Block */}
                           <div className="flex flex-col justify-center gap-1 pr-4 mr-2 border-r border-green-200 shrink-0 min-w-[90px]">
                               <div className="flex justify-between items-center text-xs w-full">
                                   <span className="text-green-800 font-semibold uppercase tracking-wider text-[10px]">Score</span>
                                   <span className="font-bold text-foreground">{scoreDisplay}</span>
                               </div>
                               <div className="flex justify-between items-center text-xs w-full">
                                   <span className="text-green-800 font-semibold uppercase tracking-wider text-[10px]">Proj</span>
                                   <span className="font-bold text-foreground">{projectedDisplay}</span>
                               </div>
                               <div className="flex justify-between items-center text-xs w-full">
                                   <span className="text-green-800/70 font-medium uppercase tracking-wider text-[10px]">Total</span>
                                   <span className="text-muted-foreground font-medium text-[10px]">{totalPlayedPar === 0 ? '-' : totalCurrentScore}</span>
                               </div>
                           </div>

                           {/* Scrollable Holes - Horizontal only */}
                           <div
                               className="flex-1 overflow-x-auto overflow-y-hidden no-scrollbar items-center flex h-full py-1"
                               style={{ WebkitOverflowScrolling: 'touch' }}
                               ref={(el) => {
                                 if (!el) return;
                                 if ((player as any).isCurrentUser) {
                                   mainScorecardScrollRef.current = el;
                                 } else {
                                   syncedScrollRefs.current.push(el);
                                 }
                               }}
                               onScroll={(player as any).isCurrentUser ? handleMainScorecardScroll : undefined}
                           >
                               <div className="flex gap-2 px-1 py-1">
                                    {currentHoles.map((h, idx) => {
                                    const hScoreKey = `${currentRound.id}-${player.id}-${h.number}`;
                                    const hScore = scores[hScoreKey];
                                    const isCurrent = idx === currentHoleIndex;
                                    
                                    let bgClass = "bg-white";
                                    let textClass = "text-muted-foreground";
                                    let borderClass = "border-border";
                                    
                                    const strokesGiven = getStrokesForHole(currentRound.id, player.id, h.number);
                                    
                                    if (hScore) {
                                        const diff = hScore - h.par;
                                        if (diff < 0) { bgClass = "bg-red-100"; borderClass = "border-red-200"; textClass = "text-red-700 font-bold"; }
                                        else if (diff > 0) { bgClass = "bg-slate-100"; borderClass = "border-slate-200"; textClass = "text-slate-700 font-bold"; }
                                        else { bgClass = "bg-white"; borderClass = "border-border"; textClass = "text-foreground font-bold"; }
                                        
                                        if (strokesGiven > 0) {
                                            borderClass = "border-yellow-400 border-2";
                                        }
                                    } else {
                                        bgClass = "bg-white/60";
                                        borderClass = "border-transparent";
                                    }

                                    const adjustedScore = hScore && strokesGiven > 0 ? getAdjustedScore(currentRound.id, player.id, h.number, hScore) : null;

                                    const roundBetsForHole = (bettingState[currentRound.id]?.bets || []).filter(b =>
                                        (b.status === 'accepted' || b.status === 'pending') &&
                                        (b.initiatorId === player.id || b.targetId === player.id) &&
                                        (b.holeNumber === h.number || b.holeNumber === 0)
                                    );
                                    const hasActiveBet = roundBetsForHole.length > 0;
                                    
                                    return (
                                        <div 
                                            key={h.number} 
                                            onClick={() => setCurrentHoleIndex(idx)}
                                            className={cn(
                                                "flex flex-col items-center justify-center w-8 rounded text-xs cursor-pointer transition-all",
                                                strokesGiven > 0 ? "h-12" : "h-10",
                                                hasActiveBet ? "bg-emerald-100 border-emerald-500 border-2" : bgClass,
                                                hasActiveBet ? "" : borderClass,
                                                isCurrent ? "ring-2 ring-primary ring-offset-1 shadow-sm scale-105 z-10" : "hover:bg-white/80 opacity-90 hover:opacity-100"
                                            )}
                                        >
                                            <span className="text-[8px] text-muted-foreground uppercase opacity-70">{h.number}</span>
                                            {hScore && strokesGiven > 0 ? (
                                                <div className="flex flex-col items-center leading-tight italic">
                                                    <ScoreSymbol score={hScore} par={h.par} textClassName={cn(textClass, "text-[10px]")} />
                                                    <span className="text-[8px] text-muted-foreground border-t border-muted-foreground/30 w-full text-center">{adjustedScore}</span>
                                                </div>
                                            ) : hScore ? (
                                                <ScoreSymbol score={hScore} par={h.par} textClassName={textClass} />
                                            ) : (
                                                <span className={hasActiveBet ? "text-emerald-700 font-bold" : textClass}>-</span>
                                            )}
                                        </div>
                                    );
                                    })}
                               </div>
                           </div>
                        </div>
                        {/* Active Bet Indicator for Current Hole */}
                        {(() => {
                            const currentHoleBets = (bettingState[currentRound.id]?.bets || []).filter(b =>
                                (b.status === 'accepted' || b.status === 'pending') &&
                                (b.initiatorId === player.id || b.targetId === player.id) &&
                                (b.holeNumber === currentHole.number || b.holeNumber === 0)
                            );
                            if (currentHoleBets.length === 0) return null;
                            return (
                                <div className="mx-3 mb-1 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                                    {currentHoleBets.map(bet => {
                                        const opponentId = bet.initiatorId === player.id ? bet.targetId : bet.initiatorId;
                                        const opponent = getMergedPlayerData(opponentId);
                                        const betLabel = bet.type === 'hole_score' ? 'Hole Score' : bet.type === 'drive' ? 'Longest Drive' : bet.type === 'closest_pin' ? 'Closest Pin' : bet.type === 'green' ? 'Green in Reg' : bet.type === 'birdie' ? 'Birdie' : bet.type === 'par' ? 'Par' : bet.type.replace('_', ' ');
                                        const holeLabel = bet.holeNumber === 0 ? 'Full Round' : `Hole ${bet.holeNumber}`;
                                        return (
                                            <div key={bet.id} className="flex items-center justify-between gap-2 text-xs text-emerald-800">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-emerald-600">$</span>
                                                    <span className="font-semibold">${bet.amount} {betLabel}</span>
                                                    <span className="text-emerald-600">vs {opponent?.name?.split(' ')[0] || 'Unknown'}</span>
                                                    <span className="text-emerald-500 text-[10px]">({holeLabel})</span>
                                                </div>
                                                {bet.status === 'pending' && bet.targetId === currentUser?.id && (
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); respondToBet(bet.id, 'accepted'); }}
                                                            className="px-2 py-0.5 rounded text-[10px] font-bold text-white bg-green-700 hover:bg-green-800 transition-colors"
                                                            data-testid={`scorecard-accept-bet-${bet.id}`}
                                                        >
                                                            Accept
                                                        </button>
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); respondToBet(bet.id, 'rejected'); }}
                                                            className="px-2 py-0.5 rounded text-[10px] font-bold text-white bg-red-600 hover:bg-red-700 transition-colors"
                                                            data-testid={`scorecard-decline-bet-${bet.id}`}
                                                        >
                                                            Decline
                                                        </button>
                                                    </div>
                                                )}
                                                {bet.status === 'pending' && bet.initiatorId === currentUser?.id && (
                                                    <span className="text-[10px] font-bold text-amber-600">Pending</span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })()}
                        {/* Mini Game Inputs - only show on current user's own card */}
                        {(isRoundStarted || isTournamentActive) && player.id === currentUser.id && (() => {
                            return (
                            <div className="bg-white p-3 space-y-3">
                             {/* Longest Drive Input for Par 5s - show if mini game enabled OR accepted bet */}
                             {currentHole.par === 5 && (isGameEnabledForHole('longest-drive') || hasAcceptedBetForHole(player.id, currentHole.number, 'drive')) && (
                                <div className="bg-secondary/20 rounded-lg p-2 flex items-center justify-between gap-3 border border-border/50">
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
                                            disabled={!isRoundStarted}
                                        />
                                    </div>
                                </div>
                             )}

                             {/* Closest to Pin Input for Par 3s - show if mini game enabled OR accepted bet */}
                             {currentHole.par === 3 && (isGameEnabledForHole('closest-pin') || hasAcceptedBetForHole(player.id, currentHole.number, 'closest_pin')) && (
                                <div className="bg-secondary/20 rounded-lg p-2 flex items-center justify-between gap-3 border border-border/50">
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
                                            disabled={!isRoundStarted}
                                            scrollToBottom
                                        />
                                    </div>
                                </div>
                             )}

                             {/* Green in Regulation - Conditionally Show based on Bets */}
                             {(() => {
                                 const roundBets = bettingState[currentRound.id]?.bets || [];
                                 const hasActiveGIRBet = roundBets.some(b => 
                                     b.type === 'green' && 
                                     b.holeNumber === currentHole.number &&
                                     (b.status === 'accepted' || b.status === 'pending') &&
                                     (b.initiatorId === player.id || b.targetId === player.id)
                                 );
                                 return hasActiveGIRBet;
                             })() && (
                                <div className="bg-secondary/20 rounded-lg p-2 flex items-center justify-between gap-3 border border-border/50">
                                    <span className="text-xs font-bold text-muted-foreground uppercase whitespace-nowrap flex items-center gap-1">
                                        <MapPin size={12} className="text-emerald-600" /> Green in Regulation
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <RadioGroup 
                                            value={greenInRegulation[`${currentRound.id}-${player.id}-${currentHole.number}`] ? "yes" : "no"}
                                            onValueChange={(val) => handleGreenInRegulationChange(player.id, val === "yes")}
                                            className="flex gap-2"
                                            disabled={!isRoundStarted}
                                        >
                                            <div className="flex items-center space-x-1">
                                                <RadioGroupItem value="yes" id={`gir-yes-${player.id}`} className="h-4 w-4" />
                                                <Label htmlFor={`gir-yes-${player.id}`} className="text-xs font-medium cursor-pointer">Yes</Label>
                                            </div>
                                            <div className="flex items-center space-x-1">
                                                <RadioGroupItem value="no" id={`gir-no-${player.id}`} className="h-4 w-4" />
                                                <Label htmlFor={`gir-no-${player.id}`} className="text-xs font-medium cursor-pointer">No</Label>
                                            </div>
                                        </RadioGroup>
                                    </div>
                                </div>
                             )}

                             {/* Lost Balls Input - Any Hole */}
                             {isGameEnabledForHole('lost-balls') && (
                             <div className="bg-secondary/20 rounded-lg p-2 flex items-center justify-between gap-3 border border-border/50">
                                <span className="text-xs font-bold text-muted-foreground uppercase whitespace-nowrap flex items-center gap-1">
                                    <AlertOctagon size={12} className="text-amber-600" /> Lost Balls
                                </span>
                                <div className="flex items-center gap-2">
                                    <NumberPickerDialog 
                                        title="Lost Balls"
                                        value={lostBallCount}
                                        onChange={(val) => handleLostBallsChange(player.id, val.toString())}
                                        min={0}
                                        max={12}
                                        unit="balls"
                                        disabled={!isRoundStarted}
                                    />
                                </div>
                             </div>
                             )}
                        </div>
                        );})()}
                    </Card>
                    </React.Fragment>
                );
              });
              })()
              )}
            </div>

            {!isViewingActiveRound && actualActiveRoundId && (
                <div className="p-4 border-t border-border bg-card/50 backdrop-blur-sm z-20">
                    <Button 
                        size="lg" 
                        className="w-full text-base bg-yellow-400 text-yellow-950 hover:bg-yellow-500 font-bold border-yellow-600 border animate-in fade-in shadow-md"
                        onClick={() => setActiveRoundId(actualActiveRoundId)}
                    >
                        Return to Active Round
                    </Button>
                </div>
            )}

            {/* Leave Round Button - Only show when round is active */}
            {isRoundStarted && (
                <div className="p-4 border-t border-border bg-card/30">
                    <Button 
                        variant="outline"
                        size="lg" 
                        className="w-full text-destructive border-destructive/50 hover:bg-destructive/10"
                        onClick={() => setShowLeaveRoundDialog(true)}
                        data-testid="button-leave-round"
                    >
                        <LogOut className="h-4 w-4 mr-2" />
                        Leave Round
                    </Button>
                </div>
            )}

            {/* Leave Round Confirmation Dialog */}
            {(() => {
                const roundPlayerIds = currentRound.playerIds || [];
                const isOnlyPlayer = roundPlayerIds.length <= 1;
                return (
                    <AlertDialog open={showLeaveRoundDialog} onOpenChange={setShowLeaveRoundDialog}>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>{isOnlyPlayer ? "Cancel This Round?" : "Leave This Round?"}</AlertDialogTitle>
                                <AlertDialogDescription>
                                    {isOnlyPlayer 
                                        ? "You're the only player in this round. Leaving will cancel the round entirely and discard all scores."
                                        : "Your scores for this round will be discarded and won't count toward the leaderboard. Other players can continue their round normally."
                                    }
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction 
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={async () => {
                                        if (isOnlyPlayer) {
                                            await deleteRound(activeRoundId);
                                            toast.success("Round cancelled", {
                                                description: "The round has been cancelled and all data discarded."
                                            });
                                        } else {
                                            await leaveRound(activeRoundId, currentUser.id);
                                            toast.success("You've left the round", {
                                                description: "Your scores have been discarded. The round continues for other players."
                                            });
                                        }
                                        setActiveRoundId('');
                                        setShowLeaveRoundDialog(false);
                                    }}
                                    data-testid="button-confirm-leave-round"
                                >
                                    {isOnlyPlayer ? "Cancel Round" : "Leave Round"}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                );
            })()}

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
  className,
  scrollToBottom
}: { 
  title: string; 
  value: number | undefined; 
  onChange: (val: number) => void; 
  min: number; 
  max: number; 
  unit: string;
  disabled?: boolean;
  className?: string;
  scrollToBottom?: boolean;
}) {
  const [open, setOpen] = useState(false);
  
  const options = Array.from({ length: max - min + 1 }, (_, i) => max - i);
  
  useEffect(() => {
      if (open) {
          setTimeout(() => {
             if (scrollToBottom) {
                 const el = document.getElementById(`option-${min}-${unit}`);
                 if (el) el.scrollIntoView({ block: 'end' });
             } else {
                 const targetValue = value !== undefined ? value : max;
                 const el = document.getElementById(`option-${targetValue}-${unit}`);
                 if (el) el.scrollIntoView({ block: 'center' });
             }
          }, 100);
      }
  }, [open, value, unit, min, max, scrollToBottom]);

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
          <div className="p-3 border-b border-border bg-muted/30 flex items-center justify-center relative">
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
