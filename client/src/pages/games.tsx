import React from 'react';
import Layout from '@/components/layout';
import { GameType } from '@/lib/mockData';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trophy, Calendar, Lock, Info, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from '@/lib/utils';
import { useUser } from '@/lib/userContext';
import { useData } from '@/lib/dataContext';
import { Link } from 'wouter';

export default function Games() {
  const { isAdmin } = useUser();
  const { rounds, updateRoundGameType } = useData();

  // Update game type for selected round
  const handleUpdateGameType = (roundId: string, gameType: string) => {
    if (!isAdmin) return;
    updateRoundGameType(roundId, gameType);
  };

  const gameOptions: GameType[] = ['Two Ball', '2v2', 'Captains Choice'];

  return (
    <Layout>
      <div className="p-6 pt-8 min-h-screen bg-muted/30">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary mb-2">Game Setup</h1>
            <p className="text-muted-foreground">Configure formats for each round.</p>
          </div>
          {!isAdmin && (
             <Badge variant="outline" className="gap-1 text-muted-foreground">
                <Lock size={10} /> Read Only
             </Badge>
          )}
        </div>

        {/* Rounds List */}
        <div className="space-y-4 mb-8">
          {rounds.map(round => (
             <div key={round.id} className="bg-card p-4 rounded-xl border border-border shadow-sm">
               <div className="flex justify-between items-center mb-3">
                  <div>
                     <h2 className="font-bold text-lg">{round.name}</h2>
                     <p className="text-xs text-muted-foreground">{round.gameType}</p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild disabled={!isAdmin}>
                      <Button variant="outline" className="gap-2" disabled={!isAdmin}>
                        {round.gameType || 'Select Game'} 
                        {isAdmin ? <ChevronDown size={14} /> : <Lock size={12} className="opacity-50" />}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {gameOptions.map(opt => (
                        <DropdownMenuItem key={opt} onClick={() => handleUpdateGameType(round.id, opt)}>
                          {opt}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
               </div>
               
               {/* Game Description Mock */}
               <div className="bg-secondary/30 p-3 rounded-lg text-sm text-muted-foreground flex gap-2 items-start">
                  <Trophy size={16} className="mt-0.5 text-primary shrink-0" />
                  {round.gameType === 'Two Ball' && "Best score of the pair counts for the team score on each hole."}
                  {round.gameType === '2v2' && "Both scores for the team will be added together for each hole. The lowest team total for the round will win."}
                  {round.gameType === 'Captains Choice' && "Scramble format (Stroke Play): The best score by the team is the taken score. Lowest total score at the end wins."}
               </div>
             </div>
          ))}
        </div>

        {/* Info Card about Teams */}
        <Card className="border-dashed border-border bg-transparent shadow-none">
           <CardContent className="p-6 flex flex-col items-center text-center text-muted-foreground">
              <Info size={32} className="mb-2 opacity-50" />
              <p className="text-sm">To manage team rosters and names, please visit the <Link href="/teams"><a className="text-primary font-bold hover:underline">Teams</a></Link> tab.</p>
           </CardContent>
        </Card>

      </div>
    </Layout>
  );
}
