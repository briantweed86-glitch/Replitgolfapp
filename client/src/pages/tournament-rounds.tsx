import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { ArrowLeft, Trophy } from 'lucide-react';
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useData } from '@/lib/dataContext';

const GAME_TYPES = ['Stroke Play', 'Two Ball', '2v2', 'Captains Choice'];

export default function TournamentRounds() {
  const [, setLocation] = useLocation();
  const [rounds, setRounds] = useState<string | undefined>(undefined);
  const [roundConfigs, setRoundConfigs] = useState<Record<number, string>>({});
  const [miniGameConfigs, setMiniGameConfigs] = useState<Record<number, boolean>>({});

  // Reset configs when number of rounds changes
  useEffect(() => {
    if (rounds) {
        const num = parseInt(rounds);
        setRoundConfigs(prev => {
            const newConfigs: Record<number, string> = {};
            for (let i = 0; i < num; i++) {
                // Preserve existing if available, else default? Or just undefined.
                if (prev[i]) newConfigs[i] = prev[i];
            }
            return newConfigs;
        });
        setMiniGameConfigs(prev => {
            const newConfigs: Record<number, boolean> = {};
            for (let i = 0; i < num; i++) {
                // Default to false (off) if not set, or preserve existing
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
  };

  const isComplete = rounds && Object.keys(roundConfigs).length === parseInt(rounds);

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
                            <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-secondary/20 rounded-lg border border-border/50">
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
                                            <span className="text-sm font-medium text-muted-foreground">Mini Games</span>
                                            <Switch 
                                                checked={miniGameConfigs[idx] || false}
                                                onCheckedChange={(checked) => updateMiniGame(idx, checked)}
                                            />
                                        </div>
                                    )}
                                </div>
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
