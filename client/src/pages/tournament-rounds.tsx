import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { ArrowLeft, Trophy, MoveRight, Target, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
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
import { MOCK_PLAYERS } from '@/lib/mockData';
import { Checkbox } from "@/components/ui/checkbox";

const GAME_TYPES = ['Stroke Play', 'Two Ball', '2v2', 'Captains Choice'];

export default function TournamentRounds() {
  const [, setLocation] = useLocation();
  const [rounds, setRounds] = useState<string | undefined>(undefined);
  const [roundConfigs, setRoundConfigs] = useState<Record<number, string>>({});
  const [miniGameConfigs, setMiniGameConfigs] = useState<Record<number, boolean>>({});
  const [expandedMiniGames, setExpandedMiniGames] = useState<Record<string, boolean>>({});
  const [selectedParticipants, setSelectedParticipants] = useState<Record<string, string[]>>({});
  const [activeMiniGames, setActiveMiniGames] = useState<Record<string, boolean>>({});
  const [roundMiniGamesExpanded, setRoundMiniGamesExpanded] = useState<Record<number, boolean>>({});

  // Reset configs when number of rounds changes
  useEffect(() => {
    if (rounds) {
        const num = parseInt(rounds);
        setRoundConfigs(prev => {
            const newConfigs: Record<number, string> = {};
            for (let i = 0; i < num; i++) {
                if (prev[i]) newConfigs[i] = prev[i];
            }
            return newConfigs;
        });
        setMiniGameConfigs(prev => {
            const newConfigs: Record<number, boolean> = {};
            for (let i = 0; i < num; i++) {
                if (prev[i] !== undefined) newConfigs[i] = prev[i];
                else newConfigs[i] = false;
            }
            return newConfigs;
        });
    }
  }, [rounds]);

  const updateGameType = (index: number, type: string) => {
      setRoundConfigs(prev => ({
          ...prev,
          [index]: type
      }));
  };

  const updateMiniGame = (index: number, enabled: boolean) => {
      setMiniGameConfigs(prev => ({
          ...prev,
          [index]: enabled
      }));
      // Auto expand if enabled
      if (enabled) {
          setRoundMiniGamesExpanded(prev => ({ ...prev, [index]: true }));
      }
  };

  const toggleRoundMiniGamesExpand = (index: number) => {
      setRoundMiniGamesExpanded(prev => ({ ...prev, [index]: !prev[index] }));
  };
  
  const toggleMiniGameActive = (roundIdx: number, gameId: string, enabled: boolean) => {
      const key = `${roundIdx}-${gameId}`;
      setActiveMiniGames(prev => ({
          ...prev,
          [key]: enabled
      }));
      
      // If turning on, maybe default expand?
      // If turning off, maybe collapse?
      if (!enabled) {
          setExpandedMiniGames(prev => ({ ...prev, [key]: false }));
      }
  };

  const toggleMiniGameExpand = (roundIdx: number, gameId: string) => {
      const key = `${roundIdx}-${gameId}`;
      // Only expand if active
      if (!activeMiniGames[key]) return;
      
      setExpandedMiniGames(prev => ({
          ...prev,
          [key]: !prev[key]
      }));
      
      // Initialize participants if not set (select all by default)
      if (!selectedParticipants[key]) {
          setSelectedParticipants(prev => ({
              ...prev,
              [key]: MOCK_PLAYERS.map(p => p.id)
          }));
      }
  };

  const toggleParticipant = (roundIdx: number, gameId: string, playerId: string) => {
      const key = `${roundIdx}-${gameId}`;
      setSelectedParticipants(prev => {
          const current = prev[key] || [];
          if (current.includes(playerId)) {
              return { ...prev, [key]: current.filter(id => id !== playerId) };
          } else {
              return { ...prev, [key]: [...current, playerId] };
          }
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
                        <p className="text-sm text-muted-foreground">Select total rounds (1-4)</p>
                    </div>
                    <div className="w-[200px]">
                        <Select value={rounds} onValueChange={setRounds}>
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
                        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-4">Round Settings</h3>
                        {Array.from({ length: parseInt(rounds) }).map((_, idx) => (
                            <div key={idx} className="flex flex-col gap-4 p-4 bg-secondary/20 rounded-lg border border-border/50">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                                            {idx + 1}
                                        </div>
                                        <span className="font-bold">Round {idx + 1}</span>
                                    </div>
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-4 w-full sm:w-auto">
                                        <div className="w-full sm:w-[200px]">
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
                                        </div>
                                        
                                        {roundConfigs[idx] && (
                                            <div className="flex items-center justify-between sm:justify-end gap-3 min-w-[140px] pl-2 border-l border-border/50">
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
                        ))}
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
