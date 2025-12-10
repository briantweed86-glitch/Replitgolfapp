import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { ArrowLeft, Trophy, MoveRight, Target, ChevronDown, ChevronUp, AlertCircle, Calendar, X, FileText, Users, CheckCircle, Check } from 'lucide-react';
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
import { useData } from '@/lib/dataContext';
import { PairingSetup } from '@/components/pairing-setup';

const GAME_TYPES = ['Stroke Play', 'Two Ball', '2v2', 'Captains Choice'];

export default function TournamentRounds() {
  const [, setLocation] = useLocation();
  const { tournamentSetup, setTournamentSetup, pairings, teams, activeRoundId, roundStatus, restartRound } = useData();
  
  const [showRoundInProgress, setShowRoundInProgress] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  useEffect(() => {
    // Check if any round is active
    const isActive = Object.values(roundStatus).some(status => status === 'active');
    if (isActive) {
        setShowRoundInProgress(true);
    }
  }, [roundStatus]);

  const handleCancelRound = () => {
      // Find the active round
      const activeId = Object.keys(roundStatus).find(key => roundStatus[key] === 'active');
      if (activeId) {
          restartRound(activeId);
      }
      setShowCancelConfirm(false);
      setShowRoundInProgress(false);
      setLocation('/play/tournament-setup');
  };

  const rounds = tournamentSetup.rounds || undefined;
  const roundConfigs = tournamentSetup.roundConfigs;
  const roundCourses = tournamentSetup.roundCourses;
  const miniGameConfigs = tournamentSetup.miniGameConfigs;
  const expandedMiniGames = tournamentSetup.expandedMiniGames;
  const selectedParticipants = tournamentSetup.selectedParticipants;
  const activeMiniGames = tournamentSetup.activeMiniGames;
  const roundMiniGamesExpanded = tournamentSetup.roundMiniGamesExpanded;

  // Filter players to only those in teams if teams are set up
  const tournamentPlayerIds = React.useMemo(() => {
      if (teams && teams.length > 0 && teams.some(t => t.playerIds.length > 0)) {
          return teams.flatMap(t => t.playerIds);
      }
      return MOCK_PLAYERS.map(p => p.id);
  }, [teams]);
  
  const availablePlayers = React.useMemo(() => {
      return MOCK_PLAYERS.filter(p => tournamentPlayerIds.includes(p.id));
  }, [tournamentPlayerIds]);

  // Determine if a round is active or completed to disable editing
  // Assuming activeRoundId is like 'r1', 'r2', etc.
  const getRoundStatus = (index: number) => {
      // Logic:
      // 1. Past rounds are locked.
      // 2. Active/Current round is locked ONLY if play has started (active) or it's completed.
      // 3. Future rounds are editable.

      if (activeRoundId) {
          const activeIdx = parseInt(activeRoundId.replace('r', '')) - 1;
          // If round is strictly previous to active round, it's locked.
          if (index < activeIdx) return true;
      }

      const roundId = `r${index + 1}`;
      const status = roundStatus[roundId];
      
      // If specific round status is active or completed, it's locked.
      // If it's 'pending', it's still editable.
      if (status === 'active' || status === 'completed') return true;
      
      return false;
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

  const isComplete = rounds && Object.keys(roundConfigs).length === parseInt(rounds);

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
        <Dialog open={showRoundInProgress} onOpenChange={(open) => { if(!open) setLocation('/play/tournament-setup'); }}>
            <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
                <div className="flex flex-col items-center text-center space-y-4 py-4">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                        <Trophy size={24} />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-lg font-bold">Round in Progress</h3>
                        <p className="text-sm text-muted-foreground">
                            You currently have an active round. Would you like to continue scoring or cancel it?
                        </p>
                    </div>
                    <div className="flex flex-col w-full gap-2 pt-2">
                        <Button className="w-full gap-2" onClick={() => setLocation('/scorecard')}>
                            Go to Round <ArrowLeft className="h-4 w-4 rotate-180" />
                        </Button>
                        <Button variant="outline" className="w-full text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" onClick={() => setShowCancelConfirm(true)}>
                            Cancel Round
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>

        <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                        This will cancel the current round and clear all scores. This action cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Keep Round</AlertDialogCancel>
                    <AlertDialogAction onClick={handleCancelRound} className="bg-red-600 hover:bg-red-700">Yes, Cancel Round</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => setLocation('/play/tournament-setup')}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">Tournament Setup</h1>
        </div>
        
        <div className="space-y-4">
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
                        {Array.from({ length: parseInt(rounds) }).map((_, idx) => {
                            const isLocked = getRoundStatus(idx);
                            
                            return (
                            <div key={idx} className={cn(
                                "flex flex-col gap-4 p-4 rounded-lg border transition-all duration-200",
                                isLocked ? "bg-muted/40 border-border/30 opacity-80" : "bg-secondary/20 border-border/50"
                            )}>
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                    <div className="flex items-center gap-3 pt-2">
                                        <div className={cn(
                                            "h-8 w-8 rounded-full flex items-center justify-center font-bold text-sm transition-colors",
                                            isLocked ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"
                                        )}>
                                            {idx + 1}
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="font-bold">Round {idx + 1}</span>
                                            {isLocked && <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Locked</span>}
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
                                            {roundConfigs[idx] && ['2v2', 'Two Ball'].includes(roundConfigs[idx]) && (
                                                <Dialog>
                                                    <DialogTrigger asChild>
                                                        <Button 
                                                            variant="outline" 
                                                            size="sm" 
                                                            disabled={isLocked}
                                                            className={cn(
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
                                                                {/* Participants Section */}
                                                                <div className="space-y-3">
                                                                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Participants</h4>
                                                                    <div className="grid grid-cols-2 gap-2">
                                                                        {availablePlayers.map(player => {
                                                                            const pKey = `${idx}-${game.id}`;
                                                                            const isSelected = selectedParticipants[pKey]?.includes(player.id) ?? true; // Default to true if not set (conceptually) but code below handles state
                                                                            // Actually check against selectedParticipants or default to all available
                                                                            const currentSelected = selectedParticipants[pKey] || tournamentPlayerIds;
                                                                            const isPlayerSelected = currentSelected.includes(player.id);
                                                                            
                                                                            return (
                                                                                <div 
                                                                                    key={player.id} 
                                                                                    className={`flex items-center gap-2 p-2 rounded border cursor-pointer transition-colors ${isPlayerSelected ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary/50'} ${isLocked ? 'pointer-events-none opacity-80' : ''}`}
                                                                                    onClick={() => !isLocked && toggleParticipant(idx, game.id, player.id)}
                                                                                >
                                                                                    <div className={`h-4 w-4 rounded-full border flex items-center justify-center transition-colors ${isPlayerSelected ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                                                                                        {isPlayerSelected && <div className="h-2 w-2 bg-white rounded-full" />}
                                                                                    </div>
                                                                                    <span className="text-sm font-medium">{player.name}</span>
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
                        );
                        })}
                    </div>
                )}
            </div>
        </div>

        {/* Start Tournament Button */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-10 pb-20">
            <Button 
                className="w-full h-12 text-lg font-bold gap-2" 
                size="lg"
                disabled={!isComplete}
                onClick={() => {
                    // Logic to start tournament would go here
                    // For now, redirect to dashboard or scorecard
                    setLocation('/scorecard');
                }}
            >
                <Trophy size={18} />
                Start Tournament
            </Button>
        </div>
      </div>
    </Layout>
  );
}
