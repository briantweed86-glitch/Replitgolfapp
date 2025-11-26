import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { GameType, MOCK_PLAYERS, Player, Match } from '@/lib/mockData';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trophy, Calendar, Lock, Info, ChevronDown, Users, Save } from 'lucide-react';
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

// Helper to get player object
const getPlayer = (id: string) => MOCK_PLAYERS.find(p => p.id === id);

function PairingSetup({ roundId }: { roundId: string }) {
  const { teams, pairings, setPairings } = useData();
  const { isAdmin } = useUser();
  const [match1Ids, setMatch1Ids] = useState<{t1: string[], t2: string[]}>({ t1: [], t2: [] });
  const [isExpanded, setIsExpanded] = useState(false);

  // Load existing pairings
  useEffect(() => {
    const roundPairings = pairings[roundId];
    if (roundPairings && roundPairings.length > 0) {
      setMatch1Ids({
        t1: roundPairings[0].team1PlayerIds,
        t2: roundPairings[0].team2PlayerIds
      });
    }
  }, [pairings, roundId]);

  const handleToggle = (teamId: string, playerId: string) => {
    if (!isAdmin) return;
    
    const isTeam1 = teamId === 't1';
    const key = isTeam1 ? 't1' : 't2';
    
    setMatch1Ids(prev => {
      const current = prev[key];
      if (current.includes(playerId)) {
        return { ...prev, [key]: current.filter(id => id !== playerId) };
      } else {
        if (current.length >= 2) return prev; // Max 2
        return { ...prev, [key]: [...current, playerId] };
      }
    });
  };

  const handleSave = () => {
    // Construct matches
    const t1Remaining = teams.find(t => t.id === 't1')?.playerIds.filter(id => !match1Ids.t1.includes(id)) || [];
    const t2Remaining = teams.find(t => t.id === 't2')?.playerIds.filter(id => !match1Ids.t2.includes(id)) || [];

    const match1: Match = {
      id: `${roundId}-m1`,
      roundId,
      team1PlayerIds: match1Ids.t1,
      team2PlayerIds: match1Ids.t2
    };

    const match2: Match = {
      id: `${roundId}-m2`,
      roundId,
      team1PlayerIds: t1Remaining,
      team2PlayerIds: t2Remaining
    };

    setPairings(roundId, [match1, match2]);
    setIsExpanded(false);
  };

  const t1 = teams.find(t => t.id === 't1');
  const t2 = teams.find(t => t.id === 't2');

  if (!t1 || !t2) return null;

  // Preview text
  const getPlayerName = (id: string) => getPlayer(id)?.name.split(' ')[0] || 'Unknown';
  const match1Preview = match1Ids.t1.length === 2 && match1Ids.t2.length === 2 
    ? `${getPlayerName(match1Ids.t1[0])}/${getPlayerName(match1Ids.t1[1])} vs ${getPlayerName(match1Ids.t2[0])}/${getPlayerName(match1Ids.t2[1])}`
    : "Configure pairings";

  return (
    <div className="mt-4 border-t border-border pt-4">
       <div className="flex justify-between items-center mb-2">
         <div className="flex items-center gap-2">
            <Users size={16} className="text-primary" />
            <span className="font-bold text-sm">Pairings (Match 1)</span>
         </div>
         <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setIsExpanded(!isExpanded)}
            className="h-8 text-xs"
            disabled={!isAdmin}
         >
            {isExpanded ? "Hide" : "Edit"}
         </Button>
       </div>

       {!isExpanded ? (
          <div className="pl-6">
            <p className="text-sm text-muted-foreground italic">{match1Preview}</p>
            {match1Ids.t1.length === 2 && match1Ids.t2.length === 2 && (
              <p className="text-xs text-muted-foreground/60 mt-1">
                + Match 2 with remaining players
              </p>
            )}
          </div>
       ) : (
          <div className="bg-muted/30 p-4 rounded-lg space-y-4">
             {/* Team 1 Selection */}
             <div>
                <h4 className="text-xs font-bold uppercase text-muted-foreground mb-2">{t1.name} (Select 2)</h4>
                <div className="grid grid-cols-2 gap-2">
                   {t1.playerIds.map(pid => {
                      const p = getPlayer(pid);
                      if (!p) return null;
                      const isSelected = match1Ids.t1.includes(pid);
                      return (
                        <div key={pid} className={cn(
                            "flex items-center space-x-2 p-2 rounded border cursor-pointer transition-colors",
                            isSelected ? "bg-primary/10 border-primary" : "bg-card border-border hover:border-primary/50"
                        )} onClick={() => handleToggle('t1', pid)}>
                           <div className={cn(
                               "w-4 h-4 rounded-full border flex items-center justify-center transition-colors",
                               isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground"
                           )}>
                              {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                           </div>
                           <span className="text-sm font-medium truncate">{p.name}</span>
                        </div>
                      );
                   })}
                </div>
             </div>

             {/* Team 2 Selection */}
             <div>
                <h4 className="text-xs font-bold uppercase text-muted-foreground mb-2">{t2.name} (Select 2)</h4>
                <div className="grid grid-cols-2 gap-2">
                   {t2.playerIds.map(pid => {
                      const p = getPlayer(pid);
                      if (!p) return null;
                      const isSelected = match1Ids.t2.includes(pid);
                      return (
                        <div key={pid} className={cn(
                            "flex items-center space-x-2 p-2 rounded border cursor-pointer transition-colors",
                            isSelected ? "bg-primary/10 border-primary" : "bg-card border-border hover:border-primary/50"
                        )} onClick={() => handleToggle('t2', pid)}>
                           <div className={cn(
                               "w-4 h-4 rounded-full border flex items-center justify-center transition-colors",
                               isSelected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground"
                           )}>
                              {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                           </div>
                           <span className="text-sm font-medium truncate">{p.name}</span>
                        </div>
                      );
                   })}
                </div>
             </div>
             
             <Button className="w-full" size="sm" onClick={handleSave} disabled={match1Ids.t1.length !== 2 || match1Ids.t2.length !== 2}>
                <Save size={14} className="mr-2" /> Save Pairings
             </Button>
             <p className="text-[10px] text-muted-foreground text-center">Match 2 will be automatically created with the remaining players.</p>
          </div>
       )}
    </div>
  );
}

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
            <p className="text-muted-foreground">Configure formats and pairings for each round.</p>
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
               <div className="bg-secondary/30 p-3 rounded-lg text-sm text-muted-foreground flex gap-2 items-start mb-2">
                  <Trophy size={16} className="mt-0.5 text-primary shrink-0" />
                  <div>
                    {round.gameType === 'Two Ball' && "Best score of the pair counts for the team score on each hole."}
                    {round.gameType === '2v2' && "Both scores for the team will be added together for each hole. The lowest team total for the round will win."}
                    {round.gameType === 'Captains Choice' && "Scramble format (Stroke Play): The best score by the team is the taken score. Lowest total score at the end wins."}
                  </div>
               </div>

               {/* Pairing Setup Component - Always visible for all game types for now, or conditionally */}
               <PairingSetup roundId={round.id} />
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