import React, { useState } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useData } from '@/lib/dataContext';

export default function TournamentRounds() {
  const [, setLocation] = useLocation();
  const [rounds, setRounds] = useState<string | undefined>(undefined);

  return (
    <Layout>
      <div className="p-6">
        <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => setLocation('/play/tournament-setup')}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">Tournament Setup</h1>
        </div>
        
        <div className="space-y-4">
            {/* Number of Rounds Card */}
            <div className="p-6 bg-card rounded-xl border shadow-sm flex items-center justify-between">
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
        </div>
      </div>
    </Layout>
  );
}
