import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import PlayerAvatar from '@/components/player-avatar';
import { 
  ArrowLeft, 
  MoveRight, 
  Target, 
  AlertCircle, 
  ChevronDown, 
  ChevronUp, 
  Users, 
  Check,
  Trophy,
  Calendar,
  CalendarDays,
  Clock,
  Shuffle,
  RotateCcw,
  CheckCircle
} from 'lucide-react';
import { MOCK_COURSES } from '@/lib/mockData';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useData } from '@/lib/dataContext';
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { format } from "date-fns";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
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
import { MatchupWizard } from '@/components/matchup-wizard';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { SelectPlayersContent } from '@/components/select-players-dialog';
import { MiniGameHoleSelector } from '@/components/mini-game-hole-selector';
import { MiniGameParticipantsSelector } from '@/components/mini-game-participants-selector';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { GamesSummaryContent } from '@/components/games-summary-content';
import { GiveStrokesModal } from '@/components/give-strokes-modal';

const MINI_GAMES = [
  {
    id: 'longest-drive',
    title: 'Longest Drive',
    description: 'Track who hits the furthest drive on all Par 5s.',
    icon: <MoveRight className="h-8 w-8 text-blue-500" />,
    color: 'bg-blue-500/10 text-blue-600',
    holes: 'All Par 5s',
  },
  {
    id: 'closest-pin',
    title: 'Closest to Pin',
    description: 'Measure distance to the hole on all Par 3s.',
    icon: <Target className="h-8 w-8 text-red-500" />,
    color: 'bg-red-500/10 text-red-600',
    holes: 'All Par 3s',
  },
  {
    id: 'lost-balls',
    title: 'Lost Balls',
    description: 'Track lost balls during the round.',
    icon: <AlertCircle className="h-8 w-8 text-orange-500" />,
    color: 'bg-orange-500/10 text-orange-600',
    holes: 'All Holes',
  }
];

import { useUser } from '@/lib/userContext';

export default function RoundSetup() {
  const [, setLocation] = useLocation();
  const { currentUser } = useUser();
  const { 
    setActiveCourseId, 
    setActiveRoundId,
    updateRoundGameType, 
    activeRoundId, 
    miniGameSettings, 
    updateMiniGameSetting,
    scoreNotificationsEnabled,
    setScoreNotificationsEnabled,
    pairings,
    setPairings,
    startRound,
    roundStatus,
    restartRound,
    invitePlayer,
    rounds,
    scores,
    finishRound,
    strokeAllocations,
    resetActiveGame,
    createRound,
    players,
    getCourseById,
    allCourses,
    roundHoleModes,
    setRoundHoleMode,
    maxScoreEnabled,
    setMaxScoreEnabled
  } = useData();

  const urlParams = new URLSearchParams(window.location.search);
  const courseIdFromUrl = urlParams.get('courseId') || '';
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courseIdFromUrl);

  useEffect(() => {
    if (courseIdFromUrl && !selectedCourseId) {
      setSelectedCourseId(courseIdFromUrl);
      setActiveCourseId(courseIdFromUrl);
      setSetupStep('players');
    }
  }, [courseIdFromUrl]);
  const [selectedGameType, setSelectedGameType] = useState<string | undefined>(undefined);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>(() => 
    currentUser ? [currentUser.id] : []
  );
  const [isPlayerDialogOpen, setIsPlayerDialogOpen] = useState(false);
  const [isMatchupDialogOpen, setIsMatchupDialogOpen] = useState(false);
  const [localScoreNotifications, setLocalScoreNotifications] = useState(false);
  
  // New State for Event Name and Date
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState<Date | undefined>(new Date());
  const [eventEndDate, setEventEndDate] = useState<Date | undefined>(new Date());
  const [teeHour, setTeeHour] = useState("8");
  const [teeMinute, setTeeMinute] = useState("00");
  const [teeAmPm, setTeeAmPm] = useState("AM");
  
  // Local state for UI expansion
  const [miniGamesExpanded, setMiniGamesExpanded] = useState(false);
  const [expandedMiniGames, setExpandedMiniGames] = useState<Record<string, boolean>>({});
  
  // Give Strokes state
  const [isGiveStrokesEnabled, setIsGiveStrokesEnabled] = useState(false);
  const [maxScoreMode, setMaxScoreMode] = useState<string | false>(false);
  const [isGiveStrokesModalOpen, setIsGiveStrokesModalOpen] = useState(false);
  const [isPlayersListExpanded, setIsPlayersListExpanded] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [setupStep, setSetupStep] = useState<'course' | 'players' | 'settings'>(() => courseIdFromUrl ? 'players' : 'course');

  const checkRoundCompletion = (roundId: string) => {
      const round = rounds.find(r => r.id === roundId);
      if (!round) return false;
      const course = getCourseById(round.courseId);
      if (!course) return false;
      
      // Check every player, every hole
      for (const player of players) {
          for (const hole of course.holes) {
              const scoreKey = `${roundId}-${player.id}-${hole.number}`;
              if (scores[scoreKey] === undefined) {
                  return false;
              }
          }
      }
      return true;
  };
  
  const handleFinishRound = () => {
      if (!checkRoundCompletion(activeRoundId)) {
          toast.error("Cannot finish round. One or more scores are missing.");
          return;
      }
      finishRound(activeRoundId);
      toast.success("Round completed successfully!");
      setLocation('/');
  };

  const handleRestartRound = () => {
      restartRound(activeRoundId);
      toast.success("Round restarted. Scores have been cleared.");
  };

  const status = roundStatus[activeRoundId] || 'pending';
  const isActive = status === 'active';
  const isCompleted = status === 'completed';
  const isRoundComplete = checkRoundCompletion(activeRoundId);

  const handleCourseChange = (value: string) => {
      setSelectedCourseId(value);
      setActiveCourseId(value);
      if (setupStep === 'course') setSetupStep('players');
  };

  const handleGameTypeChange = (value: string) => {
      setSelectedGameType(value);
      updateRoundGameType(activeRoundId, value);
      // setSelectedPlayerIds([]); // Keep players selected
      setPairings(activeRoundId, []);
  };
  
  const handlePlayerToggle = (id: string) => {
      if (id === currentUser?.id) return;
      setSelectedPlayerIds(prev => {
          if (prev.includes(id)) return prev.filter(pid => pid !== id);
          if (prev.length >= 4) {
              toast.error("Maximum 4 players per round.");
              return prev;
          }
          return [...prev, id];
      });
  };

  const defaultMiniGameGames: Record<string, { enabled: boolean; startHole: number; participants?: string[]; selectedHoles?: number[]; mode?: 'all' | 'select' }> = {};
  MINI_GAMES.forEach(game => {
    defaultMiniGameGames[game.id] = { enabled: false, startHole: 1, mode: 'all' };
  });
  const currentMiniGameSettings = miniGameSettings[activeRoundId] || { master: false, games: defaultMiniGameGames };

  const toggleMasterMiniGame = (enabled: boolean) => {
      updateMiniGameSetting(activeRoundId, 'master', enabled);
      if (enabled) {
        const defaultParticipants = selectedPlayerIds.length > 0 ? selectedPlayerIds : players.map(p => p.id);
        MINI_GAMES.forEach(game => {
          const currentSetting = currentMiniGameSettings.games[game.id];
          const mode = currentSetting?.mode || 'all';
          const selectedHoles = currentSetting?.selectedHoles || [];
          updateMiniGameSetting(activeRoundId, game.id, true, 1, defaultParticipants, selectedHoles, mode);
        });
      }
  };

    const [holeSelectorOpen, setHoleSelectorOpen] = useState<string | null>(null);

    const toggleMiniGameActive = (gameId: string, enabled: boolean) => {
      // Default participants should be ONLY the selected players for the round
      // If no players are selected (e.g. empty selection), it might default to empty or MOCK_PLAYERS based on preference, 
      // but user asked for "selected players".
      
      const defaultParticipants = selectedPlayerIds.length > 0 ? selectedPlayerIds : players.map(p => p.id);
      
      // Default to "all" mode if not set
      const currentSetting = currentMiniGameSettings.games[gameId];
      const mode = currentSetting?.mode || 'all';
      const selectedHoles = currentSetting?.selectedHoles || [];

      updateMiniGameSetting(activeRoundId, gameId, enabled, 1, defaultParticipants, selectedHoles, mode);
      if (enabled) {
          // setExpandedMiniGames(prev => ({ ...prev, [gameId]: true }));
      } else {
          setExpandedMiniGames(prev => ({ ...prev, [gameId]: false }));
      }
    };

    const handleMiniGameModeChange = (gameId: string, mode: 'all' | 'select') => {
        const setting = currentMiniGameSettings.games[gameId];
        if (!setting) return;
        
        updateMiniGameSetting(
            activeRoundId, 
            gameId, 
            true, 
            setting.startHole, 
            setting.participants,
            setting.selectedHoles || [],
            mode
        );

        if (mode === 'select') {
            setHoleSelectorOpen(gameId);
        }
    };

    const handleHoleToggle = (gameId: string, holeNumber: number) => {
        const setting = currentMiniGameSettings.games[gameId];
        if (!setting) return;

        const currentHoles = setting.selectedHoles || [];
        const newHoles = currentHoles.includes(holeNumber) 
            ? currentHoles.filter(h => h !== holeNumber)
            : [...currentHoles, holeNumber];
            
        updateMiniGameSetting(
            activeRoundId, 
            gameId, 
            true, 
            setting.startHole, 
            setting.participants,
            newHoles,
            setting.mode
        );
    };

  const toggleMiniGameExpand = (gameId: string) => {
      if (!currentMiniGameSettings.games[gameId]?.enabled) return;
      setExpandedMiniGames(prev => ({ ...prev, [gameId]: !prev[gameId] }));
  };

  const toggleParticipant = (gameId: string, playerId: string) => {
      const currentParticipants = currentMiniGameSettings.games[gameId]?.participants || (selectedPlayerIds.length > 0 ? selectedPlayerIds : players.map(p => p.id));
      let newParticipants;
      
      if (currentParticipants.includes(playerId)) {
          newParticipants = currentParticipants.filter(id => id !== playerId);
      } else {
          newParticipants = [...currentParticipants, playerId];
      }
      
      // We need to pass all args to updateMiniGameSetting
      const setting = currentMiniGameSettings.games[gameId] || { enabled: true, startHole: 1 };
      updateMiniGameSetting(activeRoundId, gameId, true, setting.startHole, newParticipants, setting.selectedHoles, setting.mode);
  };

  const assignTeamRound = (playerId: string, teamIndex: number) => {
      const currentMatches = pairings[activeRoundId] || [];
      // Use existing match or create new default one
      const match = currentMatches[0] || { 
          id: `match-${Date.now()}`, 
          roundId: activeRoundId, 
          team1PlayerIds: [], 
          team2PlayerIds: [] 
      };
      
      let newTeam1 = [...match.team1PlayerIds];
      let newTeam2 = [...match.team2PlayerIds];
      
      // Remove from both first
      newTeam1 = newTeam1.filter(id => id !== playerId);
      newTeam2 = newTeam2.filter(id => id !== playerId);
      
      // Add to target
      if (teamIndex === 0) {
          newTeam1.push(playerId);
      } else {
          newTeam2.push(playerId);
      }
      
      // Auto-fill Logic
      const totalPlayers = selectedPlayerIds.length;
      const half = Math.ceil(totalPlayers / 2);
      const assignedCount = newTeam1.length + newTeam2.length;
      
      // Check auto-fill
      if (assignedCount < totalPlayers) {
         if (teamIndex === 0 && newTeam1.length >= half) {
             // Fill rest to Team 2
             const unassigned = selectedPlayerIds.filter(pid => !newTeam1.includes(pid) && !newTeam2.includes(pid));
             newTeam2.push(...unassigned);
             toast.success("Remaining players auto-assigned to Team 2");
         } else if (teamIndex === 1 && newTeam2.length >= half) {
             // Fill rest to Team 1
             const unassigned = selectedPlayerIds.filter(pid => !newTeam1.includes(pid) && !newTeam2.includes(pid));
             newTeam1.push(...unassigned);
             toast.success("Remaining players auto-assigned to Team 1");
         }
      }

      const updatedMatch = { ...match, team1PlayerIds: newTeam1, team2PlayerIds: newTeam2 };
      setPairings(activeRoundId, [updatedMatch]);
  };

  const handleRandomizeTeams = () => {
      if (selectedPlayerIds.length === 0) return;
      
      // Shuffle players
      const shuffled = [...selectedPlayerIds].sort(() => Math.random() - 0.5);
      const midpoint = Math.ceil(shuffled.length / 2);
      
      const team1 = shuffled.slice(0, midpoint);
      const team2 = shuffled.slice(midpoint);
      
      const match = { 
          id: `match-${Date.now()}`, 
          roundId: activeRoundId, 
          team1PlayerIds: team1, 
          team2PlayerIds: team2 
      };
      
      setPairings(activeRoundId, [match]);
      toast.success("Teams randomized!");
  };

  const handleStartRound = async () => {
    if (!selectedCourseId || !currentUser) return;
    
    // Validation for Team Games
    if (['2v2', 'Two Ball', 'Captains Choice'].includes(selectedGameType || '')) {
        const currentPairings = pairings[activeRoundId] || [];
        // Check if we have at least one match/team set up
        if (currentPairings.length === 0) {
             toast.error("Please set up teams and matchups before starting the round.");
             return;
        }
        // Check if teams are full/valid
        const match = currentPairings[0];
        if ((match.team1PlayerIds?.length || 0) === 0 || (match.team2PlayerIds?.length || 0) === 0) {
             toast.error("Both teams must have players assigned.");
             return;
        }
    }

    // Create a new round in the database
    const roundNumber = rounds.length + 1;
    const newRound = await createRound(
        {
            name: `Round ${roundNumber}`,
            courseId: selectedCourseId,
            date: new Date().toISOString().split('T')[0],
            gameType: selectedGameType || 'Stroke Play',
        },
        currentUser.id,
        selectedPlayerIds
    );

    if (!newRound) {
        toast.error("Failed to create round. Please try again.");
        return;
    }

    // Transfer hole mode from setup round ID to new round ID
    const setupHoleMode = roundHoleModes[activeRoundId] || '18';
    setRoundHoleMode(newRound.id, setupHoleMode);

    // Transfer max score setting to new round ID
    if (maxScoreMode) {
        setMaxScoreEnabled(newRound.id, maxScoreMode);
    }

    // Transfer mini game settings from setup round ID to new round ID
    const setupMiniGameSettings = miniGameSettings[activeRoundId];
    if (setupMiniGameSettings) {
        updateMiniGameSetting(newRound.id, 'master', setupMiniGameSettings.master);
        Object.entries(setupMiniGameSettings.games).forEach(([gameId, gameSetting]) => {
            updateMiniGameSetting(newRound.id, gameId, gameSetting.enabled, gameSetting.startHole, gameSetting.participants, gameSetting.selectedHoles, gameSetting.mode);
        });
    } else {
        updateMiniGameSetting(newRound.id, 'master', false);
        MINI_GAMES.forEach(game => {
            const defaultParticipants = selectedPlayerIds.length > 0 ? selectedPlayerIds : players.map(p => p.id);
            updateMiniGameSetting(newRound.id, game.id, false, 1, defaultParticipants, undefined, 'all');
        });
    }

    // Set the new round as active
    setActiveRoundId(newRound.id);
    setActiveCourseId(selectedCourseId);

    // Apply score notification setting from setup
    if (localScoreNotifications) {
        setScoreNotificationsEnabled(newRound.id, true);
    }

    // Start the round
    startRound(newRound.id);
    
    // Invite all selected players; auto-accept for the creator
    for (const pid of selectedPlayerIds) {
        const status = pid === currentUser.id ? 'accepted' : 'pending';
        await invitePlayer(newRound.id, pid, currentUser.id, status);
    }

    setLocation('/scorecard');
  };

  return (
    <Layout>
      <div className="p-6 pb-32">
        <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => setLocation('/play/course-select')}>
                    <ArrowLeft size={24} />
                </Button>
                <button onClick={() => setLocation('/play/course-select')} className="hover:opacity-70 transition-opacity">
                    <h1 className="text-2xl font-bold">Round Setup</h1>
                </button>
            </div>
            {!isActive && !isCompleted && (
                <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setShowCancelConfirm(true)}
                    data-testid="button-cancel-round-setup"
                >
                    Cancel
                </Button>
            )}
        </div>
        
        <div className="space-y-4">
            {/* Step 1: Course Selection */}
            {!isActive && !isCompleted && setupStep === 'course' && (
              <div className="flex flex-col gap-4 p-4 bg-secondary/20 rounded-lg border border-border/50 animate-in fade-in slide-in-from-top-2">
                <span className="font-bold">Select a Course</span>
                <p className="text-sm text-muted-foreground">Choose a course from the Starter tab or the course list to begin.</p>
                {selectedCourseId && (
                  <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg" data-testid="display-selected-course-step1">
                    <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                    <span className="font-medium text-green-900 text-sm">
                      {getCourseById(selectedCourseId)?.name || selectedCourseId}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Player Selection */}
            {!isActive && !isCompleted && setupStep === 'players' && (
              <div className="flex flex-col gap-4 p-4 bg-secondary/20 rounded-lg border border-border/50 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Select Players</span>
                  <span className="text-xs text-muted-foreground">Up to 4 players.</span>
                </div>
                {selectedCourseId && (
                  <div className="flex items-center gap-3 p-2 bg-green-50 border border-green-200 rounded-lg">
                    <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
                    <span className="font-medium text-green-900 text-xs">
                      {getCourseById(selectedCourseId)?.name || selectedCourseId}
                    </span>
                  </div>
                )}
                <SelectPlayersContent 
                  selectedIds={selectedPlayerIds}
                  onToggle={handlePlayerToggle}
                />
              </div>
            )}

            {/* Step 3: Round Settings */}
            {(setupStep === 'settings' || isActive || isCompleted) && (
            <div className="flex flex-col gap-4 p-4 bg-secondary/20 rounded-lg border border-border/50 animate-in fade-in slide-in-from-top-2">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-center gap-3 pt-2">
                        <span className="font-bold">Round Setup</span>
                    </div>
                    
                    <div className="flex flex-col gap-3 w-full sm:w-[250px]">
                        <div className="w-full space-y-3">
                            
                            {/* Selected Course Display */}
                            {selectedCourseId && (
                              <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg" data-testid="display-selected-course">
                                <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                                <span className="font-medium text-green-900 text-sm">
                                  {getCourseById(selectedCourseId)?.name || selectedCourseId}
                                </span>
                              </div>
                            )}

                            {/* Hole Mode Selection */}
                            {selectedCourseId && (
                              <RadioGroup
                                value={roundHoleModes[activeRoundId] || '18'}
                                onValueChange={(value) => setRoundHoleMode(activeRoundId, value as '18' | 'front9' | 'back9')}
                                className="flex items-center gap-4 px-1"
                                data-testid="radio-hole-mode"
                              >
                                <div className="flex items-center gap-1.5">
                                  <RadioGroupItem value="18" id="hole-mode-18" />
                                  <Label htmlFor="hole-mode-18" className="text-sm font-medium cursor-pointer">18</Label>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <RadioGroupItem value="front9" id="hole-mode-front9" />
                                  <Label htmlFor="hole-mode-front9" className="text-sm font-medium cursor-pointer">Front 9</Label>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <RadioGroupItem value="back9" id="hole-mode-back9" />
                                  <Label htmlFor="hole-mode-back9" className="text-sm font-medium cursor-pointer">Back 9</Label>
                                </div>
                              </RadioGroup>
                            )}

                            {/* Select Players Button (Always Visible) */}
                            <Dialog open={isPlayerDialogOpen} onOpenChange={setIsPlayerDialogOpen}>
                                <DialogTrigger asChild>
                                    <Button variant="outline" size="sm" className={cn(
                                        "w-full gap-2 border-primary/20 hover:border-primary/50 text-primary hover:text-primary hover:bg-primary/5",
                                        selectedPlayerIds.length > 0 && "bg-primary/10 border-primary/50 text-primary"
                                    )}>
                                        <Users size={14} /> 
                                        Select Players
                                        {selectedPlayerIds.length > 0 && (
                                            <span className="ml-auto bg-primary text-primary-foreground text-[10px] w-5 h-5 flex items-center justify-center rounded-full">
                                                <Check size={12} strokeWidth={3} />
                                            </span>
                                        )}
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-md max-h-[85vh] flex flex-col">
                                    <DialogHeader className="flex-shrink-0">
                                        <DialogTitle>Select Players</DialogTitle>
                                        <DialogDescription>
                                            Choose players for this round.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <div className="flex-1 overflow-y-auto min-h-0">
                                        <SelectPlayersContent 
                                            selectedIds={selectedPlayerIds}
                                            onToggle={handlePlayerToggle}
                                            onSave={() => setIsPlayerDialogOpen(false)}
                                        />
                                    </div>
                                </DialogContent>
                            </Dialog>

                            {/* Selected Players List with Quick Assign */}
                            {selectedPlayerIds.length > 0 && (
                                <div className="space-y-2 animate-in slide-in-from-top-2">
                                    <div 
                                        className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex justify-between items-center cursor-pointer hover:text-primary transition-colors select-none"
                                        onClick={() => setIsPlayersListExpanded(!isPlayersListExpanded)}
                                    >
                                        <div className="flex items-center gap-1">
                                            <span>Selected Players ({selectedPlayerIds.length})</span>
                                            {isPlayersListExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {['2v2', 'Two Ball', 'Captains Choice'].includes(selectedGameType || '') && isPlayersListExpanded && (
                                                <Button 
                                                    size="sm" 
                                                    variant="ghost" 
                                                    className="h-5 px-2 text-[10px] text-primary hover:bg-primary/10 gap-1"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleRandomizeTeams();
                                                    }}
                                                >
                                                    <Shuffle size={10} /> Randomize
                                                </Button>
                                            )}
                                            {['2v2', 'Two Ball', 'Captains Choice'].includes(selectedGameType || '') && (
                                                <span className="text-[10px] text-primary">Assign Teams</span>
                                            )}
                                        </div>
                                    </div>
                                    
                                    {isPlayersListExpanded && (
                                        <div className="grid grid-cols-1 gap-2 animate-in slide-in-from-top-2">
                                            {selectedPlayerIds.map(pid => {
                                                const p = players.find(mp => mp.id === pid);
                                                if(!p) return null;
                                                
                                                // Check current assignment
                                                const match = pairings[activeRoundId]?.[0];
                                                const team1 = match?.team1PlayerIds || [];
                                                const team2 = match?.team2PlayerIds || [];
                                                
                                                const isTeam1 = team1.includes(pid);
                                                const isTeam2 = team2.includes(pid);
                                                
                                                return (
                                                    <div key={pid} className="flex items-center justify-between p-2 rounded border bg-card/50">
                                                        <div className="flex items-center gap-2">
                                                            <PlayerAvatar playerId={pid} name={p.name} avatar={p.avatar} size="xs" className="bg-muted border border-border" />
                                                            <span className="text-sm font-medium">{p.name}</span>
                                                        </div>
                                                        
                                                        {/* Only show 1/2 if it's a team game */}
                                                        {['2v2', 'Two Ball', 'Captains Choice'].includes(selectedGameType || '') && (
                                                            <div className="flex gap-1">
                                                                 <Button 
                                                                    size="sm" 
                                                                    variant={isTeam1 ? "default" : "outline"}
                                                                    className={cn("h-6 w-6 p-0 rounded-full text-xs transition-all", isTeam1 ? "bg-primary text-primary-foreground hover:bg-primary/90" : "hover:border-primary hover:text-primary")}
                                                                    onClick={() => assignTeamRound(pid, 0)}
                                                                 >1</Button>
                                                                 <Button 
                                                                    size="sm" 
                                                                    variant={isTeam2 ? "default" : "outline"}
                                                                    className={cn("h-6 w-6 p-0 rounded-full text-xs transition-all", isTeam2 ? "bg-primary text-primary-foreground hover:bg-primary/90" : "hover:border-primary hover:text-primary")}
                                                                    onClick={() => assignTeamRound(pid, 1)}
                                                                 >2</Button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Game Type Selection */}
                            <Select 
                                value={selectedGameType} 
                                onValueChange={handleGameTypeChange}
                            >
                                <SelectTrigger className="bg-background">
                                    <SelectValue placeholder="Select Game Type" />
                                </SelectTrigger>
                                <SelectContent>
                                    {(selectedPlayerIds.length >= 4
                                        ? ['Stroke Play', 'Singles', 'Two Ball', '2v2', 'Captains Choice']
                                        : ['Stroke Play']
                                    ).map(type => (
                                        <SelectItem key={type} value={type}>
                                            {type}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>


                            {/* Matchups Button (Conditionally Rendered) */}
                            {selectedGameType && ['2v2', 'Two Ball'].includes(selectedGameType) && (
                                <Dialog open={isMatchupDialogOpen} onOpenChange={setIsMatchupDialogOpen}>
                                    <DialogTrigger asChild>
                                        <Button variant="outline" size="sm" className={cn(
                                            "w-full gap-2 border-primary/20 hover:border-primary/50 text-primary hover:text-primary hover:bg-primary/5",
                                            pairings[activeRoundId]?.length > 0 && "bg-primary/10 border-primary/50 text-primary"
                                        )}>
                                            <Users size={14} /> 
                                            Set Matchups
                                            {pairings[activeRoundId]?.length > 0 && (
                                                <span className="ml-auto bg-primary text-primary-foreground text-[10px] w-5 h-5 flex items-center justify-center rounded-full">
                                                    <Check size={12} strokeWidth={3} />
                                                </span>
                                            )}
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                                        <DialogHeader>
                                            <DialogTitle>Set Matchups</DialogTitle>
                                            <DialogDescription>
                                                Configure teams and pairings for the round.
                                            </DialogDescription>
                                        </DialogHeader>
                                        <MatchupWizard 
                                            selectedPlayerIds={selectedPlayerIds} 
                                            roundId={activeRoundId} 
                                            onClose={() => setIsMatchupDialogOpen(false)}
                                        />
                                    </DialogContent>
                                </Dialog>
                            )}

                            {/* Games Summary Button */}
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button variant="outline" size="sm" className="w-full gap-2 border-primary/20 hover:border-primary/50 text-primary hover:text-primary hover:bg-primary/5">
                                        <Trophy size={14} /> 
                                        View Games Summary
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
                        
                        {/* Give Strokes & Max Score Section */}
                        {selectedCourseId && (
                            <div className="mt-4 pt-3 border-t border-border/50 space-y-2">
                                <div className="flex items-center justify-between px-1">
                                    <div className="flex flex-col">
                                        <span className="text-sm font-medium text-foreground">Give Strokes</span>
                                        <span className="text-xs text-muted-foreground">Assign handicap strokes to players</span>
                                    </div>
                                    <Switch 
                                        checked={isGiveStrokesEnabled}
                                        onCheckedChange={(checked) => {
                                            setIsGiveStrokesEnabled(checked);
                                            if (checked) {
                                                setIsGiveStrokesModalOpen(true);
                                            }
                                        }}
                                        data-testid="switch-give-strokes"
                                    />
                                </div>
                                <div className="px-1">
                                    <span className="text-sm font-medium text-foreground">Max Score</span>
                                    <div className="flex gap-1 mt-2">
                                        {[
                                            { value: 'bogey', label: 'Bogey' },
                                            { value: 'double', label: 'Double' },
                                            { value: 'triple', label: 'Triple' },
                                            { value: 'double_par', label: 'Dbl Par' },
                                        ].map((opt) => (
                                            <Button
                                                key={opt.value}
                                                size="sm"
                                                variant={maxScoreMode === opt.value ? 'default' : 'outline'}
                                                className={`flex-1 text-xs h-8 ${maxScoreMode === opt.value ? 'bg-primary text-primary-foreground' : ''}`}
                                                onClick={() => setMaxScoreMode(maxScoreMode === opt.value ? false : opt.value)}
                                                data-testid={`button-max-score-${opt.value}`}
                                            >
                                                {opt.label}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {selectedGameType && selectedPlayerIds.length > 1 && (
                            <div className="flex items-center justify-between px-1 mt-2">
                                <div className="flex flex-col">
                                    <span className="text-sm font-medium text-foreground">Score Notifications</span>
                                    <span className="text-xs text-muted-foreground">Birdie, eagle & hole-in-one alerts</span>
                                </div>
                                <Switch 
                                    checked={activeRoundId ? scoreNotificationsEnabled[activeRoundId] === true : localScoreNotifications}
                                    onCheckedChange={(checked) => {
                                        if (activeRoundId) {
                                            setScoreNotificationsEnabled(activeRoundId, checked);
                                        } else {
                                            setLocalScoreNotifications(checked);
                                        }
                                    }}
                                    data-testid="switch-score-notifications"
                                />
                            </div>
                        )}

                        {selectedGameType && selectedPlayerIds.length > 1 && (
                            <div className="flex items-center justify-between px-1 mt-2">
                                <div 
                                    className="flex flex-col cursor-pointer select-none"
                                    onClick={() => setMiniGamesExpanded(!miniGamesExpanded)}
                                >
                                    <div className="flex items-center gap-1">
                                        <span className="text-sm font-medium text-foreground">Mini Games</span>
                                        {currentMiniGameSettings.master && (
                                            miniGamesExpanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />
                                        )}
                                    </div>
                                    <span className="text-xs text-muted-foreground">Long Drive, CTP & Lost Balls</span>
                                </div>
                                <Switch 
                                    checked={currentMiniGameSettings.master}
                                    onCheckedChange={toggleMasterMiniGame}
                                />
                            </div>
                        )}
                    </div>
                </div>
            
                {/* Mini Games Configuration Area */}
                {selectedCourseId && selectedGameType && currentMiniGameSettings.master && miniGamesExpanded && (
                    <div className="mt-2 space-y-3 animate-in slide-in-from-top-2 duration-300">
                        {MINI_GAMES.map(game => {
                            const setting = currentMiniGameSettings.games[game.id];
                            const isActive = setting?.enabled || false;
                            const isExpanded = expandedMiniGames[game.id];
                            const mode = setting?.mode || 'all';
                            const selectedHoles = setting?.selectedHoles || [];
                            
                            // Determine Par filter based on game type
                            let parFilter = 0;
                            if (game.id === 'longest-drive') parFilter = 5;
                            else if (game.id === 'closest-pin') parFilter = 3;
                            
                            return (
                                <Card 
                                    key={game.id} 
                                    className={`border-border shadow-sm transition-all overflow-hidden bg-card ${isActive ? 'opacity-100' : 'opacity-60'} ${isExpanded ? 'ring-2 ring-primary ring-offset-2' : ''}`}
                                >
                                    <CardContent className="p-0">
                                        <div className="flex">
                                            <div 
                                                className={`w-20 flex items-center justify-center ${isActive ? game.color : 'bg-muted text-muted-foreground'} shrink-0 cursor-pointer transition-colors`}
                                                onClick={() => toggleMiniGameExpand(game.id)}
                                            >
                                                {game.icon}
                                            </div>
                                            <div className="flex-1 p-3 flex flex-col justify-center min-w-0">
                                                <div className="flex justify-between items-start mb-1">
                                                    <h3 className="font-bold text-base text-foreground truncate cursor-pointer" onClick={() => toggleMiniGameExpand(game.id)}>{game.title}</h3>
                                                    <Switch 
                                                        checked={isActive} 
                                                        onCheckedChange={(checked) => toggleMiniGameActive(game.id, checked)}
                                                        className="scale-75 origin-right"
                                                    />
                                                </div>
                                                <p className="text-xs text-muted-foreground mb-2 line-clamp-1 cursor-pointer" onClick={() => toggleMiniGameExpand(game.id)}>{game.description}</p>
                                                
                                                {isActive && (
                                                    <div className="flex items-center justify-between mt-auto cursor-pointer" onClick={() => toggleMiniGameExpand(game.id)}>
                                                        <span className="text-[10px] font-bold uppercase tracking-wider bg-secondary px-2 py-0.5 rounded text-secondary-foreground">
                                                            {game.holes}
                                                        </span>
                                                        {isExpanded ? <ChevronUp size={16} className="text-primary" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Expanded Content: Settings & Participants */}
                                        {isActive && isExpanded && (
                                            <div className="bg-secondary/10 border-t border-border p-4 space-y-6 animate-in slide-in-from-top-2">
                                                
                                                {/* Hole Selection Logic (Only for LD and KP) */}
                                                {(game.id === 'longest-drive' || game.id === 'closest-pin') && (
                                                    <div className="space-y-3">
                                                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Hole Selection</h4>
                                                        <RadioGroup 
                                                            value={mode} 
                                                            onValueChange={(val) => handleMiniGameModeChange(game.id, val as 'all' | 'select')}
                                                            className="flex flex-col gap-2"
                                                        >
                                                            <div className="flex items-center space-x-2">
                                                                <RadioGroupItem value="all" id={`${game.id}-all`} />
                                                                <Label htmlFor={`${game.id}-all`}>All Par {parFilter}s (Default)</Label>
                                                            </div>
                                                            <div className="flex items-center space-x-2">
                                                                <RadioGroupItem value="select" id={`${game.id}-select`} />
                                                                <Label htmlFor={`${game.id}-select`}>Select Par {parFilter}s</Label>
                                                                {mode === 'select' && (
                                                                     <Button 
                                                                        variant="outline" 
                                                                        size="sm" 
                                                                        className="h-6 text-xs ml-2"
                                                                        onClick={() => setHoleSelectorOpen(game.id)}
                                                                     >
                                                                        Edit Selection ({selectedHoles.length})
                                                                     </Button>
                                                                )}
                                                            </div>
                                                        </RadioGroup>
                                                        
                                                        <MiniGameHoleSelector 
                                                            isOpen={holeSelectorOpen === game.id}
                                                            onOpenChange={(open) => !open && setHoleSelectorOpen(null)}
                                                            courseId={selectedCourseId}
                                                            parFilter={parFilter}
                                                            selectedHoles={selectedHoles}
                                                            onToggleHole={(holeNum) => handleHoleToggle(game.id, holeNum)}
                                                            gameTitle={game.title}
                                                        />
                                                    </div>
                                                )}

                                                <div className="space-y-3">
                                                    <MiniGameParticipantsSelector 
                                                        gameId={game.id}
                                                        selectedIds={currentMiniGameSettings.games[game.id]?.participants || (selectedPlayerIds.length > 0 ? selectedPlayerIds : players.map(p => p.id))}
                                                        onToggle={(id) => toggleParticipant(game.id, id)}
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                )}

            </div>
            )}
            
            {/* Give Strokes Modal */}
            <GiveStrokesModal 
                isOpen={isGiveStrokesModalOpen}
                onClose={() => {
                    setIsGiveStrokesModalOpen(false);
                    const hasStrokes = Object.keys(strokeAllocations[activeRoundId] || {}).length > 0;
                    if (!hasStrokes) {
                        setIsGiveStrokesEnabled(false);
                    }
                }}
                onSave={() => {
                    setIsGiveStrokesModalOpen(false);
                    setIsGiveStrokesEnabled(true);
                }}
                roundId={activeRoundId}
                courseId={selectedCourseId}
                playerIds={selectedPlayerIds.length > 0 ? selectedPlayerIds : players.map(p => p.id)}
            />
            
            {/* Start/Finish Round Button */}
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-10 pb-20 flex gap-2 justify-center">
                {!isActive && !isCompleted ? (
                    setupStep === 'course' ? (
                        <Button 
                            className="w-full h-12 text-lg font-bold gap-2" 
                            size="lg"
                            disabled={!selectedCourseId}
                            onClick={() => setSetupStep('players')}
                        >
                            Continue to Player Selection
                        </Button>
                    ) : setupStep === 'players' ? (
                        <div className="w-full flex gap-2">
                            <Button 
                                variant="outline"
                                className="h-12"
                                size="lg"
                                onClick={() => setSetupStep('course')}
                            >
                                <ArrowLeft size={18} />
                            </Button>
                            <Button 
                                className="flex-1 h-12 text-lg font-bold gap-2" 
                                size="lg"
                                disabled={selectedPlayerIds.length === 0}
                                onClick={() => setSetupStep('settings')}
                            >
                                Continue to Round Setup
                            </Button>
                        </div>
                    ) : (
                        <div className="w-full flex gap-2">
                            <Button 
                                variant="outline"
                                className="h-12"
                                size="lg"
                                onClick={() => setSetupStep('players')}
                            >
                                <ArrowLeft size={18} />
                            </Button>
                            <Button 
                                className="flex-1 h-12 text-lg font-bold gap-2" 
                                size="lg"
                                disabled={!selectedCourseId || !selectedGameType || selectedPlayerIds.length === 0}
                                onClick={handleStartRound}
                            >
                                <Trophy size={18} />
                                Start Round
                            </Button>
                        </div>
                    )
                ) : (
                    <div className="w-full flex items-center justify-between gap-4">
                        {isActive && (
                            <>
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <Button 
                                            size="lg" 
                                            variant="outline"
                                            className="gap-2 text-destructive border-destructive/20 hover:bg-destructive/10 flex-1"
                                        >
                                            <RotateCcw size={18} />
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
                                                <Button variant="destructive" onClick={handleRestartRound}>Yes, Restart Round</Button>
                                            </DialogClose>
                                        </DialogFooter>
                                    </DialogContent>
                                </Dialog>

                                <div className="flex-1 flex flex-col items-end gap-1">
                                    {!isRoundComplete && (
                                        <span className="text-xs text-muted-foreground italic">
                                            Scores incomplete
                                        </span>
                                    )}
                                    <Button 
                                        size="lg" 
                                        className={cn(
                                            "w-full gap-2 transition-colors",
                                            isRoundComplete 
                                                ? "bg-green-700 hover:bg-green-800 text-white" 
                                                : "bg-green-100 text-green-700 hover:bg-green-100 opacity-80 cursor-not-allowed"
                                        )}
                                        onClick={() => isRoundComplete && handleFinishRound()}
                                        disabled={!isRoundComplete}
                                    >
                                        <CheckCircle size={18} />
                                        Finish Round
                                    </Button>
                                </div>
                            </>
                        )}
                        {isCompleted && (
                             <Button disabled variant="outline" className="w-full h-12">Round Completed</Button>
                        )}
                    </div>
                )}
            </div>
        </div>
      </div>
      
      {/* Cancel Setup Confirmation Dialog */}
      <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Round Setup?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel round setup? Any unsaved changes will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-no">No, Continue Setup</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => {
                resetActiveGame();
                setLocation('/');
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-cancel-yes"
            >
              Yes, Cancel Setup
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
