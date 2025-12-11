import React, { useState, useEffect, useRef } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { ArrowLeft, Trophy, MoveRight, Target, ChevronDown, ChevronUp, AlertCircle, Calendar, X, FileText, Users, CheckCircle, Check, Save, CalendarDays, Clock } from 'lucide-react';
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { MOCK_PLAYERS, MOCK_COURSES } from '@/lib/mockData';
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

const GAME_TYPES = ['Stroke Play', 'Two Ball', '2v2', 'Captains Choice'];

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
    activeRoundId,
    invitePlayer,
    respondToInvitation
  } = useData();
  const { currentUser } = useUser();
  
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

  // Track initial state to detect changes
  const [initialState, setInitialState] = useState<string>('');
  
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
        roundTimes: tournamentSetup.roundTimes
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
        roundTimes: tournamentSetup.roundTimes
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
        
        for (let i = 0; i < num; i++) {
            if (prev.roundConfigs[i]) newRoundConfigs[i] = prev.roundConfigs[i];
            if (prev.roundCourses[i]) newRoundCourses[i] = prev.roundCourses[i];
            if (prev.miniGameConfigs[i] !== undefined) newMiniGameConfigs[i] = prev.miniGameConfigs[i];
            else newMiniGameConfigs[i] = false;
        }
        
        return {
            ...prev,
            rounds: val,
            roundConfigs: newRoundConfigs,
            roundCourses: newRoundCourses,
            miniGameConfigs: newMiniGameConfigs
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
      
      if (enabled) {
          newRoundMiniGamesExpanded[index] = true;
      }
      
      updateSetup({
          miniGameConfigs: newMiniGameConfigs,
          roundMiniGamesExpanded: newRoundMiniGamesExpanded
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

      if (!enabled) {
          newExpandedMiniGames[key] = false;
      }
      
      updateSetup({
          activeMiniGames: newActiveMiniGames,
          expandedMiniGames: newExpandedMiniGames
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
          newSelectedParticipants[key] = allAssignedPlayers.length > 0 ? allAssignedPlayers : MOCK_PLAYERS.map(p => p.id);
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

  const handleCancelTournament = () => {
    if (confirm("Are you sure you want to cancel the active tournament? All progress will be lost.")) {
        setTournamentSetup({
            rounds: "",
            roundConfigs: {},
            roundCourses: {},
            miniGameConfigs: {},
            activeMiniGames: {},
            selectedParticipants: {},
            expandedMiniGames: {},
            roundMiniGamesExpanded: {},
            status: 'setup',
            roundDates: {},
            roundTimes: {}
        });
        restartRound(activeRoundId);
        setLocation('/');
    }
  };

  const handleSaveChanges = () => {
      setLocation('/');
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
            <Button variant="ghost" size="icon" onClick={() => setLocation('/')}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">Tournament Setup</h1>
        </div>
        
        <div className="space-y-4">
            {/* Tournament Info Card */}
            <div className="p-6 bg-card rounded-xl border shadow-sm transition-all duration-300">
                <div className="space-y-4">
                    <h2 className="text-lg font-bold flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-amber-500" />
                        Event Details
                    </h2>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input 
                            placeholder="Tournament Name" 
                            value={tournamentSetup.eventName || ''} 
                            onChange={(e) => updateSetup({ eventName: e.target.value })}
                            className="bg-background"
                        />
                        
                        <div className="grid grid-cols-2 gap-2">
                            {/* Start Date */}
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant={"outline"}
                                        className={cn(
                                            "w-full justify-start text-left font-normal bg-background px-3",
                                            !tournamentSetup.startDate && "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarDays size={16} className="mr-2" />
                                        {tournamentSetup.startDate ? format(tournamentSetup.startDate, "MMM d") : <span>Start</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <CalendarComponent
                                        mode="single"
                                        selected={tournamentSetup.startDate}
                                        onSelect={(date) => updateSetup({ startDate: date })}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>

                            {/* End Date */}
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant={"outline"}
                                        className={cn(
                                            "w-full justify-start text-left font-normal bg-background px-3",
                                            !tournamentSetup.endDate && "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarDays size={16} className="mr-2" />
                                        {tournamentSetup.endDate ? format(tournamentSetup.endDate, "MMM d") : <span>End</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <CalendarComponent
                                        mode="single"
                                        selected={tournamentSetup.endDate}
                                        onSelect={(date) => updateSetup({ endDate: date })}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                    </div>
                </div>
            </div>

            {/* Number of Rounds Card */}
            <div className="p-6 bg-card rounded-xl border shadow-sm transition-all duration-300">
                <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                        <h2 className="text-lg font-bold">Number of Rounds</h2>
                        <p className="text-sm text-muted-foreground">Select total rounds</p>
                    </div>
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
                </div>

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
                                </DialogContent>
                            </Dialog>
                        </div>
                        {Array.from({ length: parseInt(rounds) }).map((_, idx) => (
                            <div key={idx} className="flex flex-col gap-4 p-4 bg-secondary/20 rounded-lg border border-border/50">
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                    <div className="flex flex-col gap-2 pt-2 min-w-[120px]">
                                        <div className="flex items-center gap-3">
                                            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                                                {idx + 1}
                                            </div>
                                            <span className="font-bold">Round {idx + 1}</span>
                                        </div>

                                        {/* Date and Time Pickers */}
                                        <div className="flex flex-col gap-2 mt-1">
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                    <Button
                                                        variant={"outline"}
                                                        size="sm"
                                                        className={cn(
                                                            "w-full justify-start text-left font-normal bg-background px-2 text-xs h-8",
                                                            !roundDates[idx] && "text-muted-foreground"
                                                        )}
                                                    >
                                                        <CalendarDays size={14} className="mr-2" />
                                                        {roundDates[idx] ? format(roundDates[idx], "MMM d") : <span>Date</span>}
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-auto p-0">
                                                    <CalendarComponent
                                                        mode="single"
                                                        selected={roundDates[idx]}
                                                        onSelect={(date) => updateRoundDate(idx, date)}
                                                        initialFocus
                                                    />
                                                </PopoverContent>
                                            </Popover>
                                            
                                            <RoundTimePicker 
                                                value={roundTimes[idx]} 
                                                onChange={(val) => updateRoundTime(idx, val)} 
                                            />
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-3 w-full sm:w-[250px]">
                                        <div className="w-full space-y-3">
                                            {/* Course Selection */}
                                            <Select 
                                                value={roundCourses[idx]} 
                                                onValueChange={(val) => updateRoundCourse(idx, val)}
                                            >
                                                <SelectTrigger className="bg-background">
                                                    <SelectValue placeholder="Select Course" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {MOCK_COURSES.map(course => (
                                                        <SelectItem key={course.id} value={course.id}>
                                                            {course.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>

                                            {/* Game Type Selection */}
                                            <Select 
                                                value={roundConfigs[idx]} 
                                                onValueChange={(val) => updateGameType(idx, val)}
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
                                            {roundConfigs[idx] && ['2v2', 'Two Ball'].includes(roundConfigs[idx]) && (
                                                <Dialog>
                                                    <DialogTrigger asChild>
                                                        <Button variant="outline" size="sm" className={cn(
                                                            "w-full gap-2 border-primary/20 hover:border-primary/50 text-primary hover:text-primary hover:bg-primary/5",
                                                            pairings[`r${idx + 1}`]?.length >= Math.ceil(MOCK_PLAYERS.length / 4) && "bg-primary/10 border-primary/50 text-primary"
                                                        )}>
                                                            <Users size={14} /> 
                                                            Set Matchups
                                                            {pairings[`r${idx + 1}`]?.length >= Math.ceil(MOCK_PLAYERS.length / 4) && (
                                                                <span className="ml-auto bg-primary text-primary-foreground text-[10px] w-5 h-5 flex items-center justify-center rounded-full">
                                                                    <Check size={12} strokeWidth={3} />
                                                                </span>
                                                            )}
                                                        </Button>
                                                    </DialogTrigger>
                                                    <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                                                        <PairingSetup roundId={`r${idx + 1}`} />
                                                    </DialogContent>
                                                </Dialog>
                                            )}
                                        </div>
                                        
                                        {roundConfigs[idx] && (
                                            <div className="flex items-center justify-between px-1">
                                                <div 
                                                    className="flex items-center gap-1 cursor-pointer select-none"
                                                    onClick={() => toggleRoundMiniGamesExpand(idx)}
                                                >
                                                    <span className="text-sm font-medium text-muted-foreground">Mini Games</span>
                                                    {miniGameConfigs[idx] && (
                                                        roundMiniGamesExpanded[idx] ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />
                                                    )}
                                                </div>
                                                <Switch 
                                                    checked={miniGameConfigs[idx] || false}
                                                    onCheckedChange={(checked) => updateMiniGame(idx, checked)}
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
                                                                {/* Participants Section */}
                                                                <div className="space-y-3">
                                                                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Participants</h4>
                                                                    <div className="grid grid-cols-2 gap-2">
                                                                        {MOCK_PLAYERS.map(player => {
                                                                            const pKey = `${idx}-${game.id}`;
                                                                            const isSelected = selectedParticipants[pKey]?.includes(player.id);
                                                                            
                                                                            return (
                                                                                <div 
                                                                                    key={player.id} 
                                                                                    className={`flex items-center gap-2 p-2 rounded border cursor-pointer transition-colors ${isSelected ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary/50'}`}
                                                                                    onClick={() => toggleParticipant(idx, game.id, player.id)}
                                                                                >
                                                                                    <div className={`h-4 w-4 rounded-full border flex items-center justify-center transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                                                                                        {isSelected && <div className="h-2 w-2 bg-white rounded-full" />}
                                                                                    </div>
                                                                                    <span className="text-sm font-medium">{player.username || player.name}</span>
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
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
                        ))}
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
                    onClick={() => {
                        // Start tournament
                        updateSetup({ status: 'active' });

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

                        // Mark first round as active
                        startRound(firstRoundId);

                        // Invite all players in teams
                        const allPlayers = teams.flatMap(t => t.playerIds);
                        // Filter out duplicates
                        const uniquePlayers = Array.from(new Set(allPlayers));
                        
                        uniquePlayers.forEach(pid => {
                             if (pid !== currentUser.id) {
                                  invitePlayer(firstRoundId, pid);
                             } else {
                                  // Auto accept for creator
                                  respondToInvitation(firstRoundId, pid, 'accepted');
                             }
                        });

                        // Redirect to scorecard
                        setLocation('/scorecard');
                    }}
                >
                    <Trophy size={18} />
                    Start Tournament
                </Button>
            )}

            {isTournamentActive && (
                <>
                    <Button 
                        className="w-full h-12 text-lg font-bold gap-2 bg-green-600 hover:bg-green-700 text-white" 
                        size="lg"
                        disabled={!hasChanges()}
                        onClick={handleSaveChanges}
                    >
                        <Save size={18} />
                        Save Changes
                    </Button>
                    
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
    </Layout>
  );
}

function RoundTimePicker({ value, onChange }: { value: string | undefined, onChange: (val: string) => void }) {
    const [hour, setHour] = useState("8");
    const [minute, setMinute] = useState("00");
    const [ampm, setAmPm] = useState("AM");

    // Sync state with prop if value exists
    useEffect(() => {
        if (value) {
            const [time, period] = value.split(' ');
            if (time && period) {
                const [h, m] = time.split(':');
                if (h && m) {
                    setHour(h);
                    setMinute(m);
                    setAmPm(period);
                }
            }
        }
    }, [value]);

    const handleUpdate = (h: string, m: string, ap: string) => {
        setHour(h);
        setMinute(m);
        setAmPm(ap);
        onChange(`${h}:${m} ${ap}`);
    };

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button
                    variant={"outline"}
                    size="sm"
                    className={cn(
                        "w-full justify-start text-left font-normal bg-background px-2 text-xs h-8",
                        !value && "text-muted-foreground"
                    )}
                >
                    <Clock size={14} className="mr-2" />
                    {value || "Tee Time"}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
                <div className="flex h-64 divide-x">
                    <ScrollArea className="w-16">
                        <div className="flex flex-col p-2">
                            {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                                <Button
                                    key={h}
                                    variant="ghost"
                                    size="sm"
                                    className={cn(
                                        "w-full justify-center font-normal",
                                        hour === h.toString() && "bg-primary text-primary-foreground font-bold hover:bg-primary hover:text-primary-foreground"
                                    )}
                                    onClick={() => handleUpdate(h.toString(), minute, ampm)}
                                >
                                    {h}
                                </Button>
                            ))}
                        </div>
                        <ScrollBar orientation="vertical" className="invisible" />
                    </ScrollArea>
                    <ScrollArea className="w-16">
                        <div className="flex flex-col p-2">
                            {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
                                <Button
                                    key={m}
                                    variant="ghost"
                                    size="sm"
                                    className={cn(
                                        "w-full justify-center font-normal",
                                        minute === m.toString().padStart(2, '0') && "bg-primary text-primary-foreground font-bold hover:bg-primary hover:text-primary-foreground"
                                    )}
                                    onClick={() => handleUpdate(hour, m.toString().padStart(2, '0'), ampm)}
                                >
                                    {m.toString().padStart(2, '0')}
                                </Button>
                            ))}
                        </div>
                        <ScrollBar orientation="vertical" className="invisible" />
                    </ScrollArea>
                    <div className="flex flex-col p-2 w-16 bg-muted/20">
                        {['AM', 'PM'].map((ap) => (
                            <Button
                                key={ap}
                                variant="ghost"
                                size="sm"
                                className={cn(
                                    "w-full justify-center font-normal mb-1",
                                    ampm === ap && "bg-primary text-primary-foreground font-bold hover:bg-primary hover:text-primary-foreground"
                                )}
                                onClick={() => handleUpdate(hour, minute, ap)}
                            >
                                {ap}
                            </Button>
                        ))}
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
