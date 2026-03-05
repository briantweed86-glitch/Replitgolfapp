import React, { useState, useEffect, useRef } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { ArrowLeft, Trophy, MoveRight, Target, ChevronDown, ChevronUp, AlertCircle, Calendar, X, FileText, Users, CheckCircle, Check, Save, CalendarDays, Plus, Trash2, Pencil } from 'lucide-react';
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from '@/components/ui/card';
import PlayerAvatar from '@/components/player-avatar';
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";

import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { cn } from '@/lib/utils';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { PairingSetup } from '@/components/pairing-setup';
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { toast } from 'sonner';

import { MiniGameHoleSelector } from '@/components/mini-game-hole-selector';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { GiveStrokesModal } from '@/components/give-strokes-modal';

const GAME_TYPES = ['Stroke Play', 'Singles', 'Two Ball', '2v2', 'Captains Choice'];

import { SelectPlayersContent } from '@/components/select-players-dialog';

const MiniGameParticipantsSelector = ({ 
    roundIdx, 
    gameId, 
    selectedIds, 
    onToggle,
    disabled
}: { 
    roundIdx: number, 
    gameId: string, 
    selectedIds: string[], 
    onToggle: (id: string) => void,
    disabled?: boolean
}) => {
    const [open, setOpen] = useState(false);
    const { players } = useData();
    
    // Get player objects for display
    const selectedPlayers = players.filter(p => selectedIds.includes(p.id));

    return (
        <div className="space-y-3">
             <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Participants</h4>
                <Dialog open={open} onOpenChange={setOpen}>
                    <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="h-7 text-xs gap-1" disabled={disabled}>
                            <Users size={12} />
                            Manage
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
                        <SelectPlayersContent 
                            selectedIds={selectedIds}
                            onToggle={(id) => onToggle(id)}
                            onSave={() => setOpen(false)}
                        />
                    </DialogContent>
                </Dialog>
            </div>
            
            {/* Summary of selected players */}
            {selectedPlayers.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                    {selectedPlayers.map(p => (
                        <div key={p.id} className="flex items-center gap-1.5 bg-background border border-border rounded-full pl-1 pr-2 py-1 shadow-sm">
                            <PlayerAvatar playerId={p.id} name={p.name} avatar={p.avatar} size="xs" className="bg-primary/10 text-primary" />
                            <span className="text-xs font-medium">{p.name}</span>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-xs text-muted-foreground italic">No participants selected.</p>
            )}
        </div>
    );
};

export default function TournamentRounds() {
  const [, setLocation] = useLocation();
  const { 
    tournamentSetup, 
    setTournamentSetup, 
    pairings, 
    teams,
    setActiveRoundId,
    setActiveCourseId,
    updateRoundGameType,
    startRound,
    restartRound,
    deleteRound,
    activeRoundId,
    invitePlayer,
    roundStatus,
    strokeAllocations,
    rounds: dbRounds,
    players,
    scoreNotificationsEnabled,
    setScoreNotificationsEnabled,
    allCourses,
    roundHoleModes,
    setRoundHoleMode,
    maxScoreEnabled,
    setMaxScoreEnabled,
    resetActiveGame,
    updateTeamName
  } = useData();
  const { currentUser } = useUser();
  
  // Give Strokes state for tournament rounds
  const [giveStrokesRoundIdx, setGiveStrokesRoundIdx] = useState<number | null>(null);
  const [giveStrokesEnabled, setGiveStrokesEnabled] = useState<Record<number, boolean>>({});
  
  const isTournamentActive = tournamentSetup.status === 'active';

  const rounds = tournamentSetup.rounds || undefined;
  const roundConfigs = tournamentSetup.roundConfigs;
  const roundCourses = tournamentSetup.roundCourses;
  const miniGameConfigs = tournamentSetup.miniGameConfigs;
  const expandedMiniGames = tournamentSetup.expandedMiniGames;
  const selectedParticipants = tournamentSetup.selectedParticipants;
  const activeMiniGames = tournamentSetup.activeMiniGames;
  const roundMiniGamesExpanded = tournamentSetup.roundMiniGamesExpanded;
  const roundDates = tournamentSetup.roundDates || {};
  const roundTimes = tournamentSetup.roundTimes || {};
  const selectedHoles = tournamentSetup.selectedHoles || {};
  const miniGameModes = tournamentSetup.miniGameModes || {};

  // Track initial state to detect changes
  const [initialState, setInitialState] = useState<string>('');
  const [holeSelectorOpen, setHoleSelectorOpen] = useState<{roundIdx: number, gameId: string} | null>(null);
  
  useEffect(() => {
    // Capture initial state on mount
    const stateToTrack = {
        rounds: tournamentSetup.rounds,
        roundConfigs: tournamentSetup.roundConfigs,
        roundCourses: tournamentSetup.roundCourses,
        miniGameConfigs: tournamentSetup.miniGameConfigs,
        activeMiniGames: tournamentSetup.activeMiniGames,
        selectedParticipants: tournamentSetup.selectedParticipants,
        roundDates: tournamentSetup.roundDates,
        roundTimes: tournamentSetup.roundTimes,
        selectedHoles: tournamentSetup.selectedHoles,
        miniGameModes: tournamentSetup.miniGameModes
    };
    setInitialState(JSON.stringify(stateToTrack));
  }, []); // Run only once on mount

  const hasChanges = () => {
    const currentState = {
        rounds: tournamentSetup.rounds,
        roundConfigs: tournamentSetup.roundConfigs,
        roundCourses: tournamentSetup.roundCourses,
        miniGameConfigs: tournamentSetup.miniGameConfigs,
        activeMiniGames: tournamentSetup.activeMiniGames,
        selectedParticipants: tournamentSetup.selectedParticipants,
        roundDates: tournamentSetup.roundDates,
        roundTimes: tournamentSetup.roundTimes,
        selectedHoles: tournamentSetup.selectedHoles,
        miniGameModes: tournamentSetup.miniGameModes
    };
    return JSON.stringify(currentState) !== initialState;
  };

  // Helper to update specific parts of tournament setup
  const updateSetup = (updates: Partial<typeof tournamentSetup>) => {
    setTournamentSetup(prev => ({ ...prev, ...updates }));
  };

  const handleSetRounds = (val: string) => {
      // When rounds change, we need to adjust the configs
      const num = parseInt(val);
      
      setTournamentSetup(prev => {
        const newRoundConfigs: Record<number, string> = {};
        const newRoundCourses: Record<number, string> = {};
        const newMiniGameConfigs: Record<number, boolean> = {};
        const newActiveMiniGames = { ...(prev.activeMiniGames || {}) };
        const newMiniGameModes = { ...(prev.miniGameModes || {}) };
        const newRoundMiniGamesExpanded: Record<number, boolean> = { ...(prev.roundMiniGamesExpanded || {}) };
        
        for (let i = 0; i < num; i++) {
            if (prev.roundConfigs[i]) newRoundConfigs[i] = prev.roundConfigs[i];
            if (prev.roundCourses[i]) newRoundCourses[i] = prev.roundCourses[i];
            if (prev.miniGameConfigs[i] !== undefined) newMiniGameConfigs[i] = prev.miniGameConfigs[i];
            else {
                newMiniGameConfigs[i] = false;
                newRoundMiniGamesExpanded[i] = false;
                MINI_GAMES.forEach(game => {
                    const key = `${i}-${game.id}`;
                    if (newActiveMiniGames[key] === undefined) {
                        newActiveMiniGames[key] = false;
                        newMiniGameModes[key] = 'all';
                    }
                });
            }
        }
        
        return {
            ...prev,
            rounds: val,
            roundConfigs: newRoundConfigs,
            roundCourses: newRoundCourses,
            miniGameConfigs: newMiniGameConfigs,
            activeMiniGames: newActiveMiniGames,
            miniGameModes: newMiniGameModes,
            roundMiniGamesExpanded: newRoundMiniGamesExpanded
        };
      });
  };

  const updateRoundCourse = (index: number, courseId: string) => {
      updateSetup({
          roundCourses: { ...roundCourses, [index]: courseId }
      });
  };

  const updateGameType = (index: number, type: string) => {
      updateSetup({
          roundConfigs: { ...roundConfigs, [index]: type }
      });
  };

  const updateMiniGame = (index: number, enabled: boolean) => {
      const newMiniGameConfigs = { ...miniGameConfigs, [index]: enabled };
      const newRoundMiniGamesExpanded = { ...roundMiniGamesExpanded };
      const newActiveMiniGames = { ...activeMiniGames };
      const newMiniGameModes = { ...miniGameModes };

      if (enabled) {
          MINI_GAMES.forEach(game => {
              const key = `${index}-${game.id}`;
              newActiveMiniGames[key] = true;
              if (!newMiniGameModes[key]) {
                  newMiniGameModes[key] = 'all';
              }
          });
      }
      
      updateSetup({
          miniGameConfigs: newMiniGameConfigs,
          roundMiniGamesExpanded: newRoundMiniGamesExpanded,
          activeMiniGames: newActiveMiniGames,
          miniGameModes: newMiniGameModes
      });
  };

  const toggleRoundMiniGamesExpand = (index: number) => {
      updateSetup({
          roundMiniGamesExpanded: { ...roundMiniGamesExpanded, [index]: !roundMiniGamesExpanded[index] }
      });
  };
  
  const toggleMiniGameActive = (roundIdx: number, gameId: string, enabled: boolean) => {
      const key = `${roundIdx}-${gameId}`;
      const newActiveMiniGames = { ...activeMiniGames, [key]: enabled };
      const newExpandedMiniGames = { ...expandedMiniGames };

      // Initialize default mode if enabling
      let newMiniGameModes = { ...miniGameModes };
      if (enabled && !newMiniGameModes[key]) {
          newMiniGameModes[key] = 'all';
      }

      if (!enabled) {
          newExpandedMiniGames[key] = false;
      }
      
      updateSetup({
          activeMiniGames: newActiveMiniGames,
          expandedMiniGames: newExpandedMiniGames,
          miniGameModes: newMiniGameModes
      });
  };

  const handleMiniGameModeChange = (roundIdx: number, gameId: string, mode: 'all' | 'select') => {
      const key = `${roundIdx}-${gameId}`;
      updateSetup({
          miniGameModes: { ...miniGameModes, [key]: mode }
      });

      if (mode === 'select') {
          setHoleSelectorOpen({ roundIdx, gameId });
      }
  };

  const handleHoleToggle = (roundIdx: number, gameId: string, holeNumber: number) => {
      const key = `${roundIdx}-${gameId}`;
      const currentHoles = selectedHoles[key] || [];
      const newHoles = currentHoles.includes(holeNumber)
          ? currentHoles.filter(h => h !== holeNumber)
          : [...currentHoles, holeNumber];
          
      updateSetup({
          selectedHoles: { ...selectedHoles, [key]: newHoles }
      });
  };

  const toggleMiniGameExpand = (roundIdx: number, gameId: string) => {
      const key = `${roundIdx}-${gameId}`;
      if (!activeMiniGames[key]) return;
      
      const newExpandedMiniGames = { 
          ...expandedMiniGames,
          [key]: !expandedMiniGames[key]
      };
      
      let newSelectedParticipants = { ...selectedParticipants };
      
      // Initialize participants if not set (select all by default if needed, BUT user asked for selected players only)
      // In tournament mode, we assume all players are participating unless specific team selection logic is implemented per round.
      // However, the prompt says "only want the selected players to be selected by default".
      // In tournament setup, players are assigned to teams. All players in teams are "selected".
      // So we should use all players currently in teams.
      
      if (!selectedParticipants[key]) {
          const allAssignedPlayers = teams.flatMap(t => t.playerIds);
          newSelectedParticipants[key] = allAssignedPlayers.length > 0 ? allAssignedPlayers : players.map(p => p.id);
      }
      
      updateSetup({
          expandedMiniGames: newExpandedMiniGames,
          selectedParticipants: newSelectedParticipants
      });
  };

  const toggleParticipant = (roundIdx: number, gameId: string, playerId: string) => {
      const key = `${roundIdx}-${gameId}`;
      const current = selectedParticipants[key] || [];
      let newParticipants;
      
      if (current.includes(playerId)) {
          newParticipants = current.filter(id => id !== playerId);
      } else {
          newParticipants = [...current, playerId];
      }
      
      updateSetup({
          selectedParticipants: { ...selectedParticipants, [key]: newParticipants }
      });
  };

  const updateRoundDate = (index: number, date: Date | undefined) => {
      if (!date) return;
      updateSetup({
          roundDates: { ...roundDates, [index]: date }
      });
  };

  const updateRoundTime = (index: number, timeStr: string) => {
      updateSetup({
          roundTimes: { ...roundTimes, [index]: timeStr }
      });
  };

  const totalPlayers = teams.reduce((acc, t) => acc + t.playerIds.length, 0);
  const playerCount = totalPlayers > 0 ? totalPlayers : players.length;
  const requiredMatches = Math.max(1, Math.ceil(playerCount / 4));

  const isComplete = rounds && Object.keys(roundConfigs).length === parseInt(rounds);

  const areMatchupsSet = () => {
    if (!rounds) return true;
    const numRounds = parseInt(rounds);
    for (let i = 0; i < numRounds; i++) {
        const gameType = roundConfigs[i];
        if (gameType === '2v2' || gameType === 'Two Ball') {
            const roundId = `r${i + 1}`;
            const roundPairings = pairings[roundId];
            if (!roundPairings || roundPairings.length === 0) {
                return false;
            }
        }
    }
    return true;
  };

  const handleCancelTournament = async () => {
    if (confirm("Are you sure you want to cancel the active tournament? All progress will be lost.")) {
        // Delete all tournament rounds from the database
        const roundCount = parseInt(tournamentSetup.rounds) || 0;
        for (let i = 1; i <= roundCount; i++) {
            const roundId = `r${i}`;
            await deleteRound(roundId);
        }
        
        // Also delete any rounds from DB that match tournament pattern
        const tournamentRounds = dbRounds.filter(r => /^r\d+$/.test(r.id));
        for (const round of tournamentRounds) {
            await deleteRound(round.id);
        }
        
        // Full reset of all tournament data (teams, pairings, bets, scores, etc.)
        await resetActiveGame();
        setLocation('/');
    }
  };

  const handleSaveChanges = () => {
      toast.success('Tournament settings saved');
      setLocation('/');
  };

  const MAX_ROUNDS = 8;

  const handleAddRound = () => {
    const currentCount = parseInt(rounds || '0');
    if (currentCount >= MAX_ROUNDS) return;
    const newCount = currentCount + 1;
    handleSetRounds(newCount.toString());
  };

  const handleRemoveRound = (idx: number) => {
    const roundId = `r${idx + 1}`;
    const status = roundStatus[roundId];
    if (status === 'active' || status === 'completed') return;

    const currentCount = parseInt(rounds || '0');
    if (currentCount <= 1) return;

    setTournamentSetup(prev => {
      const newRoundConfigs: Record<number, string> = {};
      const newRoundCourses: Record<number, string> = {};
      const newMiniGameConfigs: Record<number, boolean> = {};
      const newRoundMiniGamesExpanded: Record<number, boolean> = {};
      const newRoundDates: Record<number, Date> = {};
      const newRoundTimes: Record<number, string> = {};
      const newActiveMiniGames: Record<string, boolean> = {};
      const newMiniGameModes: Record<string, string> = {};
      const newExpandedMiniGames: Record<string, boolean> = {};
      const newSelectedParticipants: Record<string, string[]> = {};
      const newSelectedHoles: Record<string, number[]> = {};

      const GAME_IDS = ['longest-drive', 'closest-pin', 'lost-balls'];

      let newIdx = 0;
      for (let i = 0; i < currentCount; i++) {
        if (i === idx) continue;
        if (prev.roundConfigs[i]) newRoundConfigs[newIdx] = prev.roundConfigs[i];
        if (prev.roundCourses[i]) newRoundCourses[newIdx] = prev.roundCourses[i];
        if (prev.miniGameConfigs[i] !== undefined) newMiniGameConfigs[newIdx] = prev.miniGameConfigs[i];
        if (prev.roundMiniGamesExpanded?.[i]) newRoundMiniGamesExpanded[newIdx] = prev.roundMiniGamesExpanded[i];
        if (prev.roundDates?.[i]) newRoundDates[newIdx] = prev.roundDates[i];
        if (prev.roundTimes?.[i]) newRoundTimes[newIdx] = prev.roundTimes[i];

        for (const gameId of GAME_IDS) {
          const oldKey = `${i}-${gameId}`;
          const newKey = `${newIdx}-${gameId}`;
          if (prev.activeMiniGames?.[oldKey] !== undefined) newActiveMiniGames[newKey] = prev.activeMiniGames[oldKey];
          if (prev.miniGameModes?.[oldKey]) newMiniGameModes[newKey] = prev.miniGameModes[oldKey];
          if (prev.expandedMiniGames?.[oldKey] !== undefined) newExpandedMiniGames[newKey] = prev.expandedMiniGames[oldKey];
          if (prev.selectedParticipants?.[oldKey]) newSelectedParticipants[newKey] = prev.selectedParticipants[oldKey];
          if (prev.selectedHoles?.[oldKey]) newSelectedHoles[newKey] = prev.selectedHoles[oldKey];
        }

        newIdx++;
      }

      return {
        ...prev,
        rounds: (currentCount - 1).toString(),
        roundConfigs: newRoundConfigs,
        roundCourses: newRoundCourses,
        miniGameConfigs: newMiniGameConfigs,
        activeMiniGames: newActiveMiniGames,
        miniGameModes: newMiniGameModes,
        expandedMiniGames: newExpandedMiniGames,
        selectedParticipants: newSelectedParticipants,
        roundMiniGamesExpanded: newRoundMiniGamesExpanded,
        roundDates: newRoundDates,
        roundTimes: newRoundTimes,
        selectedHoles: newSelectedHoles,
      };
    });

    deleteRound(roundId);
  };

  const canRemoveRound = (idx: number) => {
    const roundId = `r${idx + 1}`;
    const status = roundStatus[roundId];
    return status !== 'active' && status !== 'completed';
  };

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

  return (
    <Layout>
      <div className="p-6 pb-32">
        <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => {
                if (isTournamentActive && hasChanges()) {
                    toast.success('Tournament settings saved');
                }
                setLocation(isTournamentActive ? '/' : '/play/tournament-setup?step=3');
            }}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">{isTournamentActive ? 'Tournament Settings' : 'Tournament Setup'}</h1>
        </div>
        
        <div className="space-y-4">

            {/* Number of Rounds Card */}
            <div className="p-6 bg-card rounded-xl border shadow-sm transition-all duration-300">
                <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                        <h2 className="text-lg font-bold">Number of Rounds</h2>
                        <p className="text-sm text-muted-foreground">
                            {isTournamentActive ? `${rounds || 0} round${parseInt(rounds || '0') !== 1 ? 's' : ''} configured` : 'Select total rounds'}
                        </p>
                    </div>
                    {isTournamentActive ? (
                        <Button
                            variant="outline"
                            size="sm"
                            className="gap-2 text-primary border-primary/30 hover:bg-primary/5"
                            onClick={handleAddRound}
                            disabled={parseInt(rounds || '0') >= MAX_ROUNDS}
                            data-testid="button-add-round"
                        >
                            <Plus size={16} />
                            Add Round
                        </Button>
                    ) : (
                        <div className="w-[200px]">
                            <Select value={rounds} onValueChange={handleSetRounds}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select Rounds" />
                                </SelectTrigger>
                                <SelectContent>
                                    {[1, 2, 3, 4].map(num => (
                                        <SelectItem key={num} value={num.toString()}>
                                            {num} {num === 1 ? 'Round' : 'Rounds'}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                </div>

                {isTournamentActive && teams.length > 0 && (
                    <div className="p-6 bg-card rounded-xl border shadow-sm">
                        <h2 className="text-lg font-bold mb-1">Team Names</h2>
                        <p className="text-sm text-muted-foreground mb-4">Tap to edit team names</p>
                        <div className="space-y-3">
                            {teams.map((team) => (
                                <div key={team.id} className="p-3 bg-secondary/30 rounded-lg border border-border/50">
                                    <div className="flex items-center gap-2 w-full">
                                        <Input
                                            value={team.name}
                                            onChange={(e) => updateTeamName(team.id, e.target.value)}
                                            placeholder={`Team ${team.id}`}
                                            className="font-bold text-base h-10 px-2 border border-border/50 rounded-md shadow-none focus-visible:ring-1 focus-visible:ring-primary/50 bg-background w-full"
                                            data-testid={`input-team-name-${team.id}`}
                                        />
                                        <Pencil className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    </div>
                                    <span className="text-xs text-muted-foreground mt-1.5 block">{team.playerIds.length} players</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Expanded Round Configs */}
                {rounds && (
                    <div className="mt-8 pt-6 border-t border-border space-y-4 animate-in fade-in slide-in-from-top-2">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Round Settings</h3>
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button variant="outline" size="sm" className="gap-2 h-8 text-xs">
                                        <FileText size={14} /> Games Summary
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2">
                                            <Trophy size={18} className="text-accent-foreground" />
                                            <h2 className="text-lg font-serif font-semibold">Games Summary</h2>
                                        </div>
                                    </div>
                                    
                                    <div className="space-y-4">
                                       {/* Game Types (was Daily Games) */}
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
                                                   <span className="text-sm font-bold">Singles</span>
                                                   <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Points</span>
                                                </div>
                                                <p className="text-xs text-muted-foreground leading-relaxed">
                                                   Head-to-head 1v1 matches. Lowest score wins the match.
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
                                                <span className="text-[10px] text-green-700/70 mt-0.5">Let's Gamble</span>
                                             </div>
                                          </div>
                                       </div>
                                    </div>
                                </DialogContent>
                            </Dialog>
                        </div>
                        {Array.from({ length: parseInt(rounds) }).map((_, idx) => {
                            const roundId = `r${idx + 1}`;
                            const status = roundStatus[roundId];
                            const isLocked = status === 'completed';
                            const isActive = status === 'active';

                            return (
                            <div key={idx} className="flex flex-col gap-4 p-4 bg-secondary/20 rounded-lg border border-border/50">
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                    <div className="flex flex-col gap-2 pt-2 min-w-[120px]">
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "h-8 w-8 rounded-full flex items-center justify-center font-bold text-sm",
                                                isLocked ? "bg-muted text-muted-foreground" : isActive ? "bg-green-500/20 text-green-700" : "bg-primary/10 text-primary"
                                            )}>
                                                {idx + 1}
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="font-bold">Round {idx + 1}</span>
                                                {(isActive || isLocked) && (
                                                    <span className={cn("text-[10px] uppercase font-bold", isActive ? "text-green-600" : "text-muted-foreground")}>
                                                        {isActive ? 'In Progress' : 'Completed'}
                                                    </span>
                                                )}
                                            </div>
                                            {isTournamentActive && canRemoveRound(idx) && parseInt(rounds || '0') > 1 && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7 ml-1 text-red-500 hover:text-red-700 hover:bg-red-50"
                                                    onClick={() => {
                                                        if (confirm(`Remove Round ${idx + 1}? This cannot be undone.`)) {
                                                            handleRemoveRound(idx);
                                                        }
                                                    }}
                                                    data-testid={`button-remove-round-${idx}`}
                                                >
                                                    <Trash2 size={14} />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-3 w-full sm:w-[250px]">
                                        <div className="w-full space-y-3">
                                            {/* Course Selection */}
                                            <Select 
                                                value={roundCourses[idx]} 
                                                onValueChange={(val) => updateRoundCourse(idx, val)}
                                                disabled={isLocked}
                                            >
                                                <SelectTrigger className="bg-background">
                                                    <SelectValue placeholder="Select Course" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {(tournamentSetup.tournamentCourses && tournamentSetup.tournamentCourses.length > 0
                                                        ? allCourses.filter(c => tournamentSetup.tournamentCourses!.includes(c.id))
                                                        : allCourses
                                                    ).map(course => (
                                                        <SelectItem key={course.id} value={course.id}>
                                                            {course.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>

                                            {/* Hole Mode Selection */}
                                            {roundCourses[idx] && (
                                              <RadioGroup
                                                value={roundHoleModes[`r${idx + 1}`] || '18'}
                                                onValueChange={(value) => setRoundHoleMode(`r${idx + 1}`, value as '18' | 'front9' | 'back9')}
                                                className="flex items-center gap-4 px-1"
                                                data-testid={`radio-hole-mode-r${idx + 1}`}
                                              >
                                                <div className="flex items-center gap-1.5">
                                                  <RadioGroupItem value="18" id={`hole-mode-18-r${idx + 1}`} />
                                                  <Label htmlFor={`hole-mode-18-r${idx + 1}`} className="text-sm font-medium cursor-pointer">18</Label>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                  <RadioGroupItem value="front9" id={`hole-mode-front9-r${idx + 1}`} />
                                                  <Label htmlFor={`hole-mode-front9-r${idx + 1}`} className="text-sm font-medium cursor-pointer">Front 9</Label>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                  <RadioGroupItem value="back9" id={`hole-mode-back9-r${idx + 1}`} />
                                                  <Label htmlFor={`hole-mode-back9-r${idx + 1}`} className="text-sm font-medium cursor-pointer">Back 9</Label>
                                                </div>
                                              </RadioGroup>
                                            )}

                                            {/* Game Type Selection */}
                                            <Select 
                                                value={roundConfigs[idx]} 
                                                onValueChange={(val) => updateGameType(idx, val)}
                                                disabled={isLocked}
                                            >
                                                <SelectTrigger className="bg-background">
                                                    <SelectValue placeholder="Select Game Type" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {GAME_TYPES.map(type => (
                                                        <SelectItem key={type} value={type}>
                                                            {type}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            
                                            {/* Matchups Button (Conditionally Rendered) */}
                                            {roundConfigs[idx] && ['Singles', '2v2', 'Two Ball'].includes(roundConfigs[idx]) && (
                                                <Dialog>
                                                    <DialogTrigger asChild>
                                                        <Button variant="outline" size="sm" disabled={isLocked} className={cn(
                                                            "w-full gap-2 border-primary/20 hover:border-primary/50 text-primary hover:text-primary hover:bg-primary/5",
                                                            pairings[`r${idx + 1}`]?.length >= requiredMatches && "bg-primary/10 border-primary/50 text-primary"
                                                        )}>
                                                            <Users size={14} /> 
                                                            Set Matchups
                                                            {pairings[`r${idx + 1}`]?.length >= requiredMatches && (
                                                                <span className="ml-auto bg-primary text-primary-foreground text-[10px] w-5 h-5 flex items-center justify-center rounded-full">
                                                                    <Check size={12} strokeWidth={3} />
                                                                </span>
                                                            )}
                                                        </Button>
                                                    </DialogTrigger>
                                                    <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                                                        <PairingSetup roundId={`r${idx + 1}`} useDialogClose={true} gameType={roundConfigs[idx]} />
                                                    </DialogContent>
                                                </Dialog>
                                            )}
                                        </div>
                                        
                                        {/* Give Strokes & Max Score Toggles */}
                                        {roundCourses[idx] && (
                                            <div className="mt-2 pt-2 border-t border-border/50 space-y-2">
                                                <div className="flex items-center justify-between px-1">
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-medium text-foreground">Give Strokes</span>
                                                        <span className="text-xs text-muted-foreground">Assign handicap strokes</span>
                                                    </div>
                                                    <Switch 
                                                        checked={giveStrokesEnabled[idx] || false}
                                                        onCheckedChange={(checked) => {
                                                            setGiveStrokesEnabled(prev => ({ ...prev, [idx]: checked }));
                                                            if (checked) {
                                                                setGiveStrokesRoundIdx(idx);
                                                            }
                                                        }}
                                                        disabled={isLocked}
                                                        data-testid={`switch-give-strokes-round-${idx}`}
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
                                                                variant={maxScoreEnabled[`r${idx + 1}`] === opt.value ? 'default' : 'outline'}
                                                                className={`flex-1 text-xs h-8 ${maxScoreEnabled[`r${idx + 1}`] === opt.value ? 'bg-primary text-primary-foreground' : ''}`}
                                                                onClick={() => setMaxScoreEnabled(`r${idx + 1}`, maxScoreEnabled[`r${idx + 1}`] === opt.value ? false : opt.value)}
                                                                disabled={isLocked}
                                                                data-testid={`button-max-score-${opt.value}-round-${idx}`}
                                                            >
                                                                {opt.label}
                                                            </Button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {roundConfigs[idx] && (
                                            <div className="flex items-center justify-between px-1">
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-medium text-foreground">Score Notifications</span>
                                                    <span className="text-xs text-muted-foreground">Birdie, eagle & hole-in-one alerts</span>
                                                </div>
                                                <Switch 
                                                    checked={scoreNotificationsEnabled[`r${idx + 1}`] === true}
                                                    onCheckedChange={(checked) => setScoreNotificationsEnabled(`r${idx + 1}`, checked)}
                                                    disabled={isLocked}
                                                    data-testid={`switch-score-notifications-round-${idx}`}
                                                />
                                            </div>
                                        )}

                                        {roundConfigs[idx] && (
                                            <div className="flex items-center justify-between px-1">
                                                <div 
                                                    className="flex flex-col cursor-pointer select-none"
                                                    onClick={() => toggleRoundMiniGamesExpand(idx)}
                                                >
                                                    <div className="flex items-center gap-1">
                                                        <span className="text-sm font-medium text-foreground">Mini Games</span>
                                                        {miniGameConfigs[idx] && (
                                                            roundMiniGamesExpanded[idx] ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />
                                                        )}
                                                    </div>
                                                    <span className="text-xs text-muted-foreground">Long Drive, CTP & Lost Balls</span>
                                                </div>
                                                <Switch 
                                                    checked={miniGameConfigs[idx] || false}
                                                    onCheckedChange={(checked) => updateMiniGame(idx, checked)}
                                                    disabled={isLocked}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                                
                                {/* Mini Games Configuration Area */}
                                {roundConfigs[idx] && miniGameConfigs[idx] && roundMiniGamesExpanded[idx] && (
                                    <div className="mt-2 space-y-3 animate-in slide-in-from-top-2 duration-300">
                                        {MINI_GAMES.map(game => {
                                            const key = `${idx}-${game.id}`;
                                            const isActive = activeMiniGames[key] || false;
                                            const isExpanded = expandedMiniGames[key];
                                            const mode = miniGameModes[key] || 'all';
                                            const currentSelectedHoles = selectedHoles[key] || [];
                                            
                                            // Determine Par filter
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
                                                                onClick={() => toggleMiniGameExpand(idx, game.id)}
                                                            >
                                                                {game.icon}
                                                            </div>
                                                            <div className="flex-1 p-3 flex flex-col justify-center min-w-0">
                                                                <div className="flex justify-between items-start mb-1">
                                                                    <h3 className="font-bold text-base text-foreground truncate cursor-pointer" onClick={() => toggleMiniGameExpand(idx, game.id)}>{game.title}</h3>
                                                                    <Switch 
                                                                        checked={isActive} 
                                                                        onCheckedChange={(checked) => toggleMiniGameActive(idx, game.id, checked)}
                                                                        className="scale-75 origin-right"
                                                                        disabled={isLocked}
                                                                    />
                                                                </div>
                                                                <p className="text-xs text-muted-foreground mb-2 line-clamp-1 cursor-pointer" onClick={() => toggleMiniGameExpand(idx, game.id)}>{game.description}</p>
                                                                
                                                                {isActive && (
                                                                    <div className="flex items-center justify-between mt-auto cursor-pointer" onClick={() => toggleMiniGameExpand(idx, game.id)}>
                                                                        <span className="text-[10px] font-bold uppercase tracking-wider bg-secondary px-2 py-0.5 rounded text-secondary-foreground">
                                                                            {game.holes}
                                                                        </span>
                                                                        {isExpanded ? <ChevronUp size={16} className="text-primary" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Expanded Content: Participants & Sliders */}
                                                        {isActive && isExpanded && (
                                                            <div className="bg-secondary/10 border-t border-border p-4 space-y-6 animate-in slide-in-from-top-2">
                                                                
                                                                {/* Hole Selection Logic (Only for LD and KP) */}
                                                                {(game.id === 'longest-drive' || game.id === 'closest-pin') && (
                                                                    <div className="space-y-3">
                                                                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Hole Selection</h4>
                                                                        <RadioGroup 
                                                                            value={mode} 
                                                                            onValueChange={(val) => handleMiniGameModeChange(idx, game.id, val as 'all' | 'select')}
                                                                            className="flex flex-col gap-2"
                                                                            disabled={isLocked}
                                                                        >
                                                                            <div className="flex items-center space-x-2">
                                                                                <RadioGroupItem value="all" id={`${key}-all`} />
                                                                                <Label htmlFor={`${key}-all`}>All Par {parFilter}s (Default)</Label>
                                                                            </div>
                                                                            <div className="flex items-center space-x-2">
                                                                                <RadioGroupItem value="select" id={`${key}-select`} />
                                                                                <Label htmlFor={`${key}-select`}>Select Par {parFilter}s</Label>
                                                                                {mode === 'select' && (
                                                                                    <Button 
                                                                                        variant="outline" 
                                                                                        size="sm" 
                                                                                        className="h-6 text-xs ml-2"
                                                                                        onClick={() => setHoleSelectorOpen({ roundIdx: idx, gameId: game.id })}
                                                                                        disabled={isLocked}
                                                                                    >
                                                                                        Edit Selection ({currentSelectedHoles.length})
                                                                                    </Button>
                                                                                )}
                                                                            </div>
                                                                        </RadioGroup>
                                                                        
                                                                        <MiniGameHoleSelector 
                                                                            isOpen={holeSelectorOpen?.roundIdx === idx && holeSelectorOpen?.gameId === game.id}
                                                                            onOpenChange={(open) => !open && setHoleSelectorOpen(null)}
                                                                            courseId={roundCourses[idx]}
                                                                            parFilter={parFilter}
                                                                            selectedHoles={currentSelectedHoles}
                                                                            onToggleHole={(holeNum) => handleHoleToggle(idx, game.id, holeNum)}
                                                                            gameTitle={game.title}
                                                                        />
                                                                    </div>
                                                                )}

                                                                {/* Participants Section */}
                                                                <MiniGameParticipantsSelector 
                                                                    roundIdx={idx}
                                                                    gameId={game.id}
                                                                    selectedIds={selectedParticipants[`${idx}-${game.id}`] || []}
                                                                    onToggle={(id) => toggleParticipant(idx, game.id, id)}
                                                                    disabled={isLocked}
                                                                />
                                                            </div>
                                                        )}
                                                    </CardContent>
                                                </Card>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>

        {/* Start/Cancel Tournament Buttons */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-10 pb-20 space-y-3">
            {!isTournamentActive && (
                <Button 
                    className="w-full h-12 text-lg font-bold gap-2" 
                    size="lg"
                    disabled={!isComplete || !areMatchupsSet()}
                    onClick={async () => {
                        // Start tournament
                        updateSetup({ status: 'active', createdBy: currentUser?.id });

                        // Initialize first round state to match scorecard expectations
                        const firstRoundId = 'r1';
                        setActiveRoundId(firstRoundId);

                        // Set course for first round
                        const firstRoundCourseId = roundCourses[0];
                        if (firstRoundCourseId) {
                            setActiveCourseId(firstRoundCourseId);
                        }

                        // Set game type for first round
                        const firstRoundGameType = roundConfigs[0];
                        if (firstRoundGameType) {
                            updateRoundGameType(firstRoundId, firstRoundGameType);
                        }

                        // DO NOT start the round yet. The user must explicitly start it from dashboard.
                        // startRound(firstRoundId);

                        // Invite all players in teams (can invite, but they won't see active scoring yet)
                        const allPlayers = teams.flatMap(t => t.playerIds);
                        // Filter out duplicates
                        const uniquePlayers = Array.from(new Set(allPlayers));
                        
                        // Invite all players; auto-accept for the creator
                        for (const pid of uniquePlayers) {
                            const status = currentUser && pid === currentUser.id ? 'accepted' : 'pending';
                            await invitePlayer(firstRoundId, pid, currentUser?.id || 'system', status);
                        }

                        // Redirect to Home
                        setLocation('/');
                    }}
                >
                    <Trophy size={18} />
                    Create Tournament
                </Button>
            )}

            {isTournamentActive && (
                <>
                    {!hasChanges() ? (
                        <Button 
                            variant="outline"
                            className="w-full h-12 text-lg font-bold gap-2" 
                            size="lg"
                            onClick={() => setLocation('/')}
                        >
                            <ArrowLeft size={18} />
                            Back to Home
                        </Button>
                    ) : (
                        <Button 
                            className="w-full h-12 text-lg font-bold gap-2 bg-green-600 hover:bg-green-700 text-white" 
                            size="lg"
                            onClick={handleSaveChanges}
                        >
                            <Save size={18} />
                            Save Changes
                        </Button>
                    )}
                    
                    <Button 
                        variant="destructive"
                        className="w-full h-12 text-lg font-bold gap-2" 
                        size="lg"
                        onClick={handleCancelTournament}
                    >
                        <X size={18} />
                        Cancel Tournament
                    </Button>
                </>
            )}
        </div>
      </div>
      
      {/* Give Strokes Modal for Tournament Rounds */}
      {giveStrokesRoundIdx !== null && roundCourses[giveStrokesRoundIdx] && (
        <GiveStrokesModal 
          isOpen={giveStrokesRoundIdx !== null}
          onClose={() => {
            const roundId = `r${giveStrokesRoundIdx + 1}`;
            const hasStrokes = Object.keys(strokeAllocations[roundId] || {}).length > 0;
            if (!hasStrokes) {
              setGiveStrokesEnabled(prev => ({ ...prev, [giveStrokesRoundIdx]: false }));
            }
            setGiveStrokesRoundIdx(null);
          }}
          onSave={() => {
            setGiveStrokesEnabled(prev => ({ ...prev, [giveStrokesRoundIdx!]: true }));
            setGiveStrokesRoundIdx(null);
          }}
          roundId={`r${giveStrokesRoundIdx + 1}`}
          courseId={roundCourses[giveStrokesRoundIdx]}
          playerIds={teams.flatMap(t => t.playerIds)}
        />
      )}
    </Layout>
  );
}

