import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { GameType, MOCK_PLAYERS, Player, Match } from '@/lib/mockData';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trophy, Calendar, Lock, Info, ChevronDown, Users, Save, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { useUser } from '@/lib/userContext';
import { useData } from '@/lib/dataContext';
import { Link } from 'wouter';

// Helper to get player object
const getPlayer = (id: string) => MOCK_PLAYERS.find(p => p.id === id);

function PairingSetup({ roundId }: { roundId: string }) {
  const { teams, pairings, setPairings } = useData();
  const { isAdmin } = useUser();
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Local state for the 4 pairings
  // Each pairing has team1PlayerId and team2PlayerId (assuming 1v1 for now based on 4 pairings constraint)
  // Or if we want to support 2v2, we'd need arrays. But "drop-down" usually implies single selection.
  // Let's stick to 1v1 for the 4 pairings request as it fits the math (8 players / 4 pairings = 2 per pairing).
  const [matches, setMatches] = useState<Array<{t1: string | undefined, t2: string | undefined}>>([
    { t1: undefined, t2: undefined },
    { t1: undefined, t2: undefined },
    { t1: undefined, t2: undefined },
    { t1: undefined, t2: undefined },
  ]);

  // Load existing pairings
  useEffect(() => {
    const roundPairings = pairings[roundId];
    if (roundPairings && roundPairings.length > 0) {
      const newMatches = [...matches];
      roundPairings.forEach((p, idx) => {
        if (idx < 4) {
          newMatches[idx] = {
            t1: p.team1PlayerIds[0],
            t2: p.team2PlayerIds[0]
          };
        }
      });
      setMatches(newMatches);
    }
  }, [pairings, roundId]);

  const handleSelect = (matchIndex: number, team: 't1' | 't2', playerId: string) => {
    setMatches(prev => {
      const newMatches = [...prev];
      newMatches[matchIndex] = {
        ...newMatches[matchIndex],
        [team]: playerId
      };
      return newMatches;
    });
  };

  const handleSave = () => {
    const newPairings: Match[] = matches
      .filter(m => m.t1 && m.t2) // Only save complete matches
      .map((m, idx) => ({
        id: `${roundId}-m${idx + 1}`,
        roundId,
        team1PlayerIds: [m.t1!],
        team2PlayerIds: [m.t2!]
      }));

    setPairings(roundId, newPairings);
    setIsExpanded(false);
  };

  const t1 = teams.find(t => t.id === 't1');
  const t2 = teams.find(t => t.id === 't2');

  if (!t1 || !t2) return null;

  // Helper to check if player is assigned elsewhere
  const isPlayerAssigned = (playerId: string, currentMatchIndex: number, currentTeam: 't1' | 't2') => {
    return matches.some((m, idx) => {
        if (idx === currentMatchIndex) return false; // Ignore current match
        return m.t1 === playerId || m.t2 === playerId;
    });
  };

  const assignedCount = matches.filter(m => m.t1 && m.t2).length;

  return (
    <div className="mt-4 border-t border-border pt-4">
       <div className="flex justify-between items-center mb-2">
         <div className="flex items-center gap-2">
            <Users size={16} className="text-primary" />
            <span className="font-bold text-sm">Pairings ({assignedCount}/4 Set)</span>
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
          <div className="space-y-1 pl-6">
             {matches.map((m, idx) => {
                if (!m.t1 || !m.t2) return null;
                return (
                    <div key={idx} className="text-sm flex items-center gap-2">
                        <span className="text-blue-600 font-semibold">{getPlayer(m.t1)?.name}</span>
                        <span className="text-muted-foreground text-xs">vs</span>
                        <span className="text-red-600 font-semibold">{getPlayer(m.t2)?.name}</span>
                    </div>
                );
             })}
             {assignedCount === 0 && <p className="text-sm text-muted-foreground italic">No pairings configured</p>}
          </div>
       ) : (
          <div className="bg-muted/30 p-4 rounded-lg space-y-4">
             {matches.map((match, idx) => (
                <div key={idx} className="bg-card p-3 rounded border border-border">
                   <div className="text-xs font-bold uppercase text-muted-foreground mb-2">Pairing {idx + 1}</div>
                   <div className="grid grid-cols-[1fr,auto,1fr] gap-2 items-center">
                      
                      {/* Team 1 Dropdown */}
                      <Select 
                        value={match.t1} 
                        onValueChange={(val) => handleSelect(idx, 't1', val)}
                        disabled={!isAdmin}
                      >
                        <SelectTrigger className={cn("h-8 text-xs border-blue-200 bg-blue-50/50", match.t1 && "text-blue-700 font-medium")}>
                          <SelectValue placeholder="Select Player" />
                        </SelectTrigger>
                        <SelectContent>
                            {t1.playerIds.map(pid => {
                                const p = getPlayer(pid);
                                if (!p) return null;
                                const isDisabled = isPlayerAssigned(pid, idx, 't1');
                                return (
                                    <SelectItem 
                                        key={pid} 
                                        value={pid} 
                                        disabled={isDisabled}
                                        className="text-blue-700 focus:text-blue-800 focus:bg-blue-50"
                                    >
                                        {p.name}
                                    </SelectItem>
                                );
                            })}
                        </SelectContent>
                      </Select>

                      <span className="text-xs text-muted-foreground">vs</span>

                      {/* Team 2 Dropdown */}
                      <Select 
                        value={match.t2} 
                        onValueChange={(val) => handleSelect(idx, 't2', val)}
                        disabled={!isAdmin}
                      >
                        <SelectTrigger className={cn("h-8 text-xs border-red-200 bg-red-50/50", match.t2 && "text-red-700 font-medium")}>
                          <SelectValue placeholder="Select Player" />
                        </SelectTrigger>
                        <SelectContent>
                            {t2.playerIds.map(pid => {
                                const p = getPlayer(pid);
                                if (!p) return null;
                                const isDisabled = isPlayerAssigned(pid, idx, 't2');
                                return (
                                    <SelectItem 
                                        key={pid} 
                                        value={pid} 
                                        disabled={isDisabled}
                                        className="text-red-700 focus:text-red-800 focus:bg-red-50"
                                    >
                                        {p.name}
                                    </SelectItem>
                                );
                            })}
                        </SelectContent>
                      </Select>

                   </div>
                </div>
             ))}
             
             <Button className="w-full" size="sm" onClick={handleSave}>
                <Save size={14} className="mr-2" /> Save All Pairings
             </Button>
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

               {/* Pairing Setup Component */}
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