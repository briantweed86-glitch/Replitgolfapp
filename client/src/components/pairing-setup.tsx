import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Users, Shuffle, Save, X } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { useData } from '@/lib/dataContext';
import { MOCK_PLAYERS, Match } from '@/lib/mockData';

import { DialogClose } from '@/components/ui/dialog';

// Helper to get player object
const getPlayer = (id: string) => MOCK_PLAYERS.find(p => p.id === id);

export function PairingSetup({ roundId, onSave: onSaveProp }: { roundId: string, onSave?: () => void }) {
  const { teams, pairings, setPairings } = useData();
  // We don't check isAdmin here for the tournament setup context, assume user can edit
  const isAdmin = true; 
  const [isExpanded, setIsExpanded] = useState(true); // Default to expanded in the dialog
  
  const t1 = teams.find(t => t.id === 't1');
  const t2 = teams.find(t => t.id === 't2');
  
  // Calculate total players involved in these teams (fallback to MOCK_PLAYERS if teams are empty in setup mode)
  // But since we are in a wizard flow now, we should trust the team content.
  const totalPlayers = (t1?.playerIds.length || 0) + (t2?.playerIds.length || 0);
  
  // Calculate needed matches based on players count (4 players per match for 2v2)
  // If no players are assigned yet (e.g. direct access), fallback to MOCK_PLAYERS length to show slots
  const playerCount = totalPlayers > 0 ? totalPlayers : MOCK_PLAYERS.length;
  const numMatches = Math.max(1, Math.ceil(playerCount / 4));

  // Local state for pairings
  // Each pairing has t1: [p1, p2] and t2: [p1, p2]
  const [matches, setMatches] = useState<Array<{
    t1: [string | undefined, string | undefined], 
    t2: [string | undefined, string | undefined]
  }>>(() => Array.from({ length: numMatches }).map(() => ({
    t1: [undefined, undefined], 
    t2: [undefined, undefined]
  })));

  // Load existing pairings
  useEffect(() => {
    // Only reset if we have pairings or if the number of matches changed significantly
    // We want to preserve state if just re-rendering
    
    const roundPairings = pairings[roundId];
    if (roundPairings && roundPairings.length > 0) {
      const newMatches = Array.from({ length: numMatches }).map(() => ({
        t1: [undefined, undefined] as [string | undefined, string | undefined],
        t2: [undefined, undefined] as [string | undefined, string | undefined]
      }));

      roundPairings.forEach((p, idx) => {
        if (idx < numMatches) {
          newMatches[idx] = {
            t1: [p.team1PlayerIds[0], p.team1PlayerIds[1]],
            t2: [p.team2PlayerIds[0], p.team2PlayerIds[1]]
          };
        }
      });
      setMatches(newMatches);
    } else {
        // Initialize empty matches if size changed and no existing pairings
        setMatches(prev => {
            if (prev.length !== numMatches) {
                 return Array.from({ length: numMatches }).map(() => ({
                    t1: [undefined, undefined], 
                    t2: [undefined, undefined]
                  }));
            }
            return prev;
        });
    }
  }, [pairings, roundId, numMatches]);

  const handleSelect = (matchIndex: number, team: 't1' | 't2', playerIndex: 0 | 1, playerId: string | undefined) => {
    setMatches(prev => {
      const newMatches = [...prev];
      
      // If clearing a player (playerId is undefined)
      if (!playerId) {
          const currentTeamPlayers = [...newMatches[matchIndex][team]];
          currentTeamPlayers[playerIndex] = undefined;
          newMatches[matchIndex] = {
            ...newMatches[matchIndex],
            [team]: currentTeamPlayers as [string | undefined, string | undefined]
          };
          return newMatches;
      }

      // 1. Check if player is already assigned elsewhere and remove them (swap logic)
      let previousMatchIndex = -1;
      let previousTeam: 't1' | 't2' | null = null;
      let previousPlayerIndex = -1;

      prev.forEach((m, mIdx) => {
         if (m.t1[0] === playerId) { previousMatchIndex = mIdx; previousTeam = 't1'; previousPlayerIndex = 0; }
         if (m.t1[1] === playerId) { previousMatchIndex = mIdx; previousTeam = 't1'; previousPlayerIndex = 1; }
         if (m.t2[0] === playerId) { previousMatchIndex = mIdx; previousTeam = 't2'; previousPlayerIndex = 0; }
         if (m.t2[1] === playerId) { previousMatchIndex = mIdx; previousTeam = 't2'; previousPlayerIndex = 1; }
      });

      // The player currently in the target slot
      const targetPlayerId = newMatches[matchIndex][team][playerIndex];

      // Perform assignment
      const currentTeamPlayers = [...newMatches[matchIndex][team]];
      currentTeamPlayers[playerIndex] = playerId;
      newMatches[matchIndex] = {
        ...newMatches[matchIndex],
        [team]: currentTeamPlayers as [string | undefined, string | undefined]
      };

      // If the new player was somewhere else, put the displaced player there (Swap)
      if (previousMatchIndex !== -1 && previousTeam !== null && previousPlayerIndex !== -1) {
         const teamKey = previousTeam as 't1' | 't2';
         // Explicitly cast to the tuple type to avoid inference issues
         const prevTeamPlayers = [...newMatches[previousMatchIndex][teamKey]] as [string | undefined, string | undefined];
         prevTeamPlayers[previousPlayerIndex] = targetPlayerId;
         
         newMatches[previousMatchIndex] = {
            ...newMatches[previousMatchIndex],
            [teamKey]: prevTeamPlayers
         };
      }
      
      return newMatches;
    });
  };

  const handleRandomize = () => {
    if (!t1 || !t2) return;

    // Helper to shuffle array
    const shuffle = (array: string[]) => {
      const newArray = [...array];
      for (let i = newArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
      }
      return newArray;
    };

    const t1Shuffled = shuffle(t1.playerIds);
    const t2Shuffled = shuffle(t2.playerIds);

    const newMatches = Array.from({ length: numMatches }).map((_, idx) => {
        const p1Index = idx * 2;
        const p2Index = idx * 2 + 1;
        return {
            t1: [t1Shuffled[p1Index], t1Shuffled[p2Index]] as [string | undefined, string | undefined],
            t2: [t2Shuffled[p1Index], t2Shuffled[p2Index]] as [string | undefined, string | undefined]
        };
    });

    setMatches(newMatches);
  };

  const handleSave = () => {
    const newPairings: Match[] = matches
      .filter(m => m.t1[0] && m.t1[1] && m.t2[0] && m.t2[1]) // Only save complete matches
      .map((m, idx) => ({
        id: `${roundId}-m${idx + 1}`,
        roundId,
        team1PlayerIds: [m.t1[0]!, m.t1[1]!],
        team2PlayerIds: [m.t2[0]!, m.t2[1]!]
      }));

    setPairings(roundId, newPairings);
    if (onSaveProp) onSaveProp();
  };

  if (!t1 || !t2) return null;

  // Helper to check if player is assigned elsewhere
  const isPlayerAssigned = (playerId: string, currentMatchIndex: number, currentTeam: 't1' | 't2', currentPlayerIndex: 0 | 1) => {
    return matches.some((m, idx) => {
        // Check other match
        if (idx !== currentMatchIndex) {
            return m.t1.includes(playerId) || m.t2.includes(playerId);
        }
        // Check same match, other team
        if (m[currentTeam === 't1' ? 't2' : 't1'].includes(playerId)) return true;
        
        // Check same match, same team, other slot
        const otherSlotIndex = currentPlayerIndex === 0 ? 1 : 0;
        return m[currentTeam][otherSlotIndex] === playerId;
    });
  };

  return (
    <div className="space-y-6">
        <div className="flex justify-between items-center">
            <h3 className="text-lg font-bold flex items-center gap-2">
                <Users size={18} /> Matchups Setup
            </h3>
            <Button 
                variant="outline" 
                size="sm" 
                onClick={handleRandomize} 
                className="h-8 text-xs gap-2"
            >
                <Shuffle size={12} /> Randomize
            </Button>
        </div>

        {matches.map((match, idx) => (
        <div key={idx} className="bg-card p-4 rounded border border-border shadow-sm">
            <div className="text-xs font-bold uppercase text-muted-foreground mb-3 border-b pb-1">Pairing {idx + 1}</div>
            
            {/* Grid Layout for 2v2 */}
            <div className="grid grid-cols-1 md:grid-cols-[1fr,auto,1fr] gap-4 items-start">
                
                {/* Team 1 Column (Blue) */}
                <div className="space-y-2">
                    <div className="text-xs font-semibold text-blue-700 mb-1">{t1.name}</div>
                    
                    {/* Player 1 */}
                    <div className="flex items-center gap-1">
                    <Select 
                        value={match.t1[0]} 
                        onValueChange={(val) => handleSelect(idx, 't1', 0, val)}
                    >
                        <SelectTrigger className={cn("h-8 text-xs border-blue-200 bg-blue-50/50 flex-1", match.t1[0] && "text-blue-700 font-medium")}>
                        <SelectValue placeholder="Select Player 1" />
                        </SelectTrigger>
                        <SelectContent>
                            {t1.playerIds.map(pid => {
                                const p = getPlayer(pid);
                                if (!p) return null;
                                const isDisabled = isPlayerAssigned(pid, idx, 't1', 0);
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
                    {match.t1[0] && (
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={() => handleSelect(idx, 't1', 0, undefined)}
                        >
                            <X size={12} />
                        </Button>
                    )}
                    </div>

                    {/* Player 2 */}
                    <div className="flex items-center gap-1">
                    <Select 
                        value={match.t1[1]} 
                        onValueChange={(val) => handleSelect(idx, 't1', 1, val)}
                    >
                        <SelectTrigger className={cn("h-8 text-xs border-blue-200 bg-blue-50/50 flex-1", match.t1[1] && "text-blue-700 font-medium")}>
                        <SelectValue placeholder="Select Player 2" />
                        </SelectTrigger>
                        <SelectContent>
                            {t1.playerIds.map(pid => {
                                const p = getPlayer(pid);
                                if (!p) return null;
                                const isDisabled = isPlayerAssigned(pid, idx, 't1', 1);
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
                    {match.t1[1] && (
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={() => handleSelect(idx, 't1', 1, undefined)}
                        >
                            <X size={12} />
                        </Button>
                    )}
                    </div>
                </div>

                {/* VS Separator */}
                <div className="flex flex-col items-center justify-center h-full py-2 md:py-0">
                <span className="text-xs font-bold text-muted-foreground bg-muted px-2 py-1 rounded-full">VS</span>
                </div>

                {/* Team 2 Column (Red) */}
                <div className="space-y-2">
                    <div className="text-xs font-semibold text-red-700 mb-1">{t2.name}</div>
                    
                    {/* Player 1 */}
                    <div className="flex items-center gap-1">
                    <Select 
                        value={match.t2[0]} 
                        onValueChange={(val) => handleSelect(idx, 't2', 0, val)}
                    >
                        <SelectTrigger className={cn("h-8 text-xs border-red-200 bg-red-50/50 flex-1", match.t2[0] && "text-red-700 font-medium")}>
                        <SelectValue placeholder="Select Player 1" />
                        </SelectTrigger>
                        <SelectContent>
                            {t2.playerIds.map(pid => {
                                const p = getPlayer(pid);
                                if (!p) return null;
                                const isDisabled = isPlayerAssigned(pid, idx, 't2', 0);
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
                    {match.t2[0] && (
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={() => handleSelect(idx, 't2', 0, undefined)}
                        >
                            <X size={12} />
                        </Button>
                    )}
                    </div>

                    {/* Player 2 */}
                    <div className="flex items-center gap-1">
                    <Select 
                        value={match.t2[1]} 
                        onValueChange={(val) => handleSelect(idx, 't2', 1, val)}
                    >
                        <SelectTrigger className={cn("h-8 text-xs border-red-200 bg-red-50/50 flex-1", match.t2[1] && "text-red-700 font-medium")}>
                        <SelectValue placeholder="Select Player 2" />
                        </SelectTrigger>
                        <SelectContent>
                            {t2.playerIds.map(pid => {
                                const p = getPlayer(pid);
                                if (!p) return null;
                                const isDisabled = isPlayerAssigned(pid, idx, 't2', 1);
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
                    {match.t2[1] && (
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={() => handleSelect(idx, 't2', 1, undefined)}
                        >
                            <X size={12} />
                        </Button>
                    )}
                    </div>
                </div>

            </div>
        </div>
        ))}
        
        <div className="flex justify-center pt-4">
            <DialogClose asChild>
                <Button className="w-full sm:w-1/2" size="sm" onClick={handleSave}>
                    <Save size={14} className="mr-2" /> Save Pairings
                </Button>
            </DialogClose>
        </div>
    </div>
  );
}