import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { 
  ArrowLeft, 
  MoveRight, 
  Target, 
  AlertCircle, 
  ChevronDown, 
  ChevronUp, 
  Users, 
  Check,
  Trophy 
} from 'lucide-react';
import { MOCK_COURSES, MOCK_PLAYERS } from '@/lib/mockData';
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
import { MatchupWizard } from '@/components/matchup-wizard';
import { cn } from '@/lib/utils';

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

function SelectPlayersContent({ 
    selectedIds, 
    onToggle, 
    onSave 
}: { 
    selectedIds: string[], 
    onToggle: (id: string) => void,
    onSave: () => void 
}) {
    return (
        <div className="space-y-4">
            <h2 className="text-lg font-bold">Select Players</h2>
            <div className="grid grid-cols-2 gap-2">
                {MOCK_PLAYERS.map(player => {
                    const isSelected = selectedIds.includes(player.id); 
                    return (
                        <div 
                            key={player.id} 
                            onClick={() => onToggle(player.id)}
                            className={`flex items-center gap-2 p-2 rounded border cursor-pointer transition-colors ${isSelected ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary/50'}`}
                        >
                            <div className={`h-4 w-4 rounded-full border flex items-center justify-center transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                                {isSelected && <div className="h-2 w-2 bg-white rounded-full" />}
                            </div>
                            <span className="text-sm font-medium">{player.name}</span>
                        </div>
                    );
                })}
            </div>
            <Button className="w-full" onClick={onSave}>Save</Button>
        </div>
    );
}

export default function RoundSetup() {
  const [, setLocation] = useLocation();
  const { 
    setActiveCourseId, 
    updateRoundGameType, 
    activeRoundId, 
    miniGameSettings, 
    updateMiniGameSetting,
    pairings,
    setPairings,
    startRound,
    roundStatus,
    restartRound
  } = useData();
  const [selectedCourseId, setSelectedCourseId] = useState<string | undefined>(undefined);
  const [selectedGameType, setSelectedGameType] = useState<string | undefined>(undefined);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [isPlayerDialogOpen, setIsPlayerDialogOpen] = useState(false);
  const [isMatchupDialogOpen, setIsMatchupDialogOpen] = useState(false);
  
  // Round In Progress State
  const [showRoundInProgress, setShowRoundInProgress] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  useEffect(() => {
    if (roundStatus[activeRoundId] === 'active') {
        setShowRoundInProgress(true);
    }
  }, [roundStatus, activeRoundId]);
  
  // Local state for UI expansion
  const [miniGamesExpanded, setMiniGamesExpanded] = useState(false);
  const [expandedMiniGames, setExpandedMiniGames] = useState<Record<string, boolean>>({});

  const handleCourseChange = (value: string) => {
      setSelectedCourseId(value);
      setActiveCourseId(value);
  };

  const handleGameTypeChange = (value: string) => {
      setSelectedGameType(value);
      updateRoundGameType(activeRoundId, value);
      setSelectedPlayerIds([]);
      setPairings(activeRoundId, []);
  };
  
  const handlePlayerToggle = (id: string) => {
      setSelectedPlayerIds(prev => 
          prev.includes(id) 
              ? prev.filter(pid => pid !== id)
              : [...prev, id]
      );
  };

  const currentMiniGameSettings = miniGameSettings[activeRoundId] || { master: false, games: {} };

  const toggleMasterMiniGame = (enabled: boolean) => {
      updateMiniGameSetting(activeRoundId, 'master', enabled);
      if (enabled) {
          setMiniGamesExpanded(true);
      }
  };

  const toggleMiniGameActive = (gameId: string, enabled: boolean) => {
      // Default participants should be ONLY the selected players for the round
      // If no players are selected (e.g. empty selection), it might default to empty or MOCK_PLAYERS based on preference, 
      // but user asked for "selected players".
      
      const defaultParticipants = selectedPlayerIds.length > 0 ? selectedPlayerIds : MOCK_PLAYERS.map(p => p.id);
      
      updateMiniGameSetting(activeRoundId, gameId, enabled, 1, defaultParticipants);
      if (enabled) {
          setExpandedMiniGames(prev => ({ ...prev, [gameId]: true }));
      } else {
          setExpandedMiniGames(prev => ({ ...prev, [gameId]: false }));
      }
  };

  const toggleMiniGameExpand = (gameId: string) => {
      if (!currentMiniGameSettings.games[gameId]?.enabled) return;
      setExpandedMiniGames(prev => ({ ...prev, [gameId]: !prev[gameId] }));
  };

  const toggleParticipant = (gameId: string, playerId: string) => {
      const currentParticipants = currentMiniGameSettings.games[gameId]?.participants || (selectedPlayerIds.length > 0 ? selectedPlayerIds : MOCK_PLAYERS.map(p => p.id));
      let newParticipants;
      
      if (currentParticipants.includes(playerId)) {
          newParticipants = currentParticipants.filter(id => id !== playerId);
      } else {
          newParticipants = [...currentParticipants, playerId];
      }
      
      // We need to pass all args to updateMiniGameSetting
      const setting = currentMiniGameSettings.games[gameId] || { enabled: true, startHole: 1 };
      updateMiniGameSetting(activeRoundId, gameId, true, setting.startHole, newParticipants);
  };

  const handleStartRound = () => {
    if (selectedCourseId) {
        startRound(activeRoundId);
        setLocation('/scorecard');
    }
  };

  const handleCancelRound = () => {
      restartRound(activeRoundId);
      setShowCancelConfirm(false);
      setShowRoundInProgress(false);
      setLocation('/play');
  };

  return (
    <Layout>
      <div className="p-6 pb-32">
        <Dialog open={showRoundInProgress} onOpenChange={(open) => { if(!open) setLocation('/play'); }}>
            <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
                <div className="flex flex-col items-center text-center space-y-4 py-4">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                        <Trophy size={24} />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-lg font-bold">Tournament in Progress</h3>
                        <p className="text-sm text-muted-foreground">
                            You currently have an active tournament round. Would you like to continue scoring, edit settings, or cancel it?
                        </p>
                    </div>
                    <div className="flex flex-col w-full gap-2 pt-2">
                        <Button className="w-full gap-2" onClick={() => setLocation('/scorecard')}>
                            Go to Scorecard <ArrowLeft className="h-4 w-4 rotate-180" />
                        </Button>
                        <Button variant="outline" className="w-full" onClick={() => setShowRoundInProgress(false)}>
                            Edit Round Settings
                        </Button>
                        <Button variant="outline" className="w-full text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" onClick={() => setShowCancelConfirm(true)}>
                            Cancel Tournament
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
                        This will cancel the current tournament and clear all scores. This action cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Keep Tournament</AlertDialogCancel>
                    <AlertDialogAction onClick={handleCancelRound} className="bg-red-600 hover:bg-red-700">Yes, Cancel Tournament</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => setLocation('/play')}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">Round Setup</h1>
        </div>
        
        <div className="space-y-4">
            {/* Round Settings Card (Unified) */}
            <div className="flex flex-col gap-4 p-4 bg-secondary/20 rounded-lg border border-border/50 animate-in fade-in slide-in-from-top-2">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-center gap-3 pt-2">
                        <span className="font-bold">Round Setup</span>
                    </div>
                    
                    <div className="flex flex-col gap-3 w-full sm:w-[250px]">
                        <div className="w-full space-y-3">
                            {/* Course Selection */}
                            <Select value={selectedCourseId} onValueChange={handleCourseChange}>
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
                                value={selectedGameType} 
                                onValueChange={handleGameTypeChange}
                            >
                                <SelectTrigger className="bg-background">
                                    <SelectValue placeholder="Select Game Type" />
                                </SelectTrigger>
                                <SelectContent>
                                    {['Stroke Play', 'Two Ball', '2v2', 'Captains Choice'].map(type => (
                                        <SelectItem key={type} value={type}>
                                            {type}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            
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
                                <DialogContent className="max-w-md">
                                    <SelectPlayersContent 
                                        selectedIds={selectedPlayerIds}
                                        onToggle={handlePlayerToggle}
                                        onSave={() => setIsPlayerDialogOpen(false)}
                                    />
                                </DialogContent>
                            </Dialog>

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
                                        <MatchupWizard 
                                            selectedPlayerIds={selectedPlayerIds} 
                                            roundId={activeRoundId} 
                                            onClose={() => setIsMatchupDialogOpen(false)}
                                        />
                                    </DialogContent>
                                </Dialog>
                            )}
                        </div>
                        
                        {selectedGameType && (
                            <div className="flex items-center justify-between px-1 mt-2">
                                <div 
                                    className="flex items-center gap-1 cursor-pointer select-none"
                                    onClick={() => setMiniGamesExpanded(!miniGamesExpanded)}
                                >
                                    <span className="text-sm font-medium text-muted-foreground">Mini Games</span>
                                    {currentMiniGameSettings.master && (
                                        miniGamesExpanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />
                                    )}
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
                            const isActive = currentMiniGameSettings.games[game.id]?.enabled || false;
                            const isExpanded = expandedMiniGames[game.id];
                            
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

                                        {/* Expanded Content: Participants */}
                                        {isActive && isExpanded && (
                                            <div className="bg-secondary/10 border-t border-border p-4 space-y-6 animate-in slide-in-from-top-2">
                                                <div className="space-y-3">
                                                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Participants</h4>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {MOCK_PLAYERS.map(player => {
                                                            const currentParticipants = currentMiniGameSettings.games[game.id]?.participants || (selectedPlayerIds.length > 0 ? selectedPlayerIds : MOCK_PLAYERS.map(p => p.id));
                                                            const isSelected = currentParticipants.includes(player.id);
                                                            
                                                            return (
                                                                <div 
                                                                    key={player.id} 
                                                                    className={`flex items-center gap-2 p-2 rounded border cursor-pointer transition-colors ${isSelected ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary/50'}`}
                                                                    onClick={() => toggleParticipant(game.id, player.id)}
                                                                >
                                                                    <div className={`h-4 w-4 rounded-full border flex items-center justify-center transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                                                                        {isSelected && <div className="h-2 w-2 bg-white rounded-full" />}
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
            
            {/* Start Round Button */}
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-10 pb-20">
                <Button 
                    className="w-full h-12 text-lg font-bold gap-2" 
                    size="lg"
                    disabled={!selectedCourseId || !selectedGameType}
                    onClick={handleStartRound}
                >
                    <Trophy size={18} />
                    Start Round
                </Button>
            </div>
        </div>
      </div>
    </Layout>
  );
}
