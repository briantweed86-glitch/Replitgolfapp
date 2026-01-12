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
import { Match } from '@/lib/mockData';

import { DialogClose } from '@/components/ui/dialog';

export function PairingSetup({ roundId, onSave: onSaveProp, useDialogClose = false, gameType = '2v2' }: { roundId: string, onSave?: () => void, useDialogClose?: boolean, gameType?: string }) {
  const { teams, pairings, setPairings, players } = useData();
  // We don't check isAdmin here for the tournament setup context, assume user can edit
  const isAdmin = true;
  
  // Helper function to find player by ID
  const getPlayer = (id: string) => players.find(p => p.id === id); 
  
  // Determine if this is Singles (1v1) or team-based (2v2, Two Ball)
  const isSingles = gameType === 'Singles';
  const playersPerSide = isSingles ? 1 : 2;
  
  // Calculate total players involved in all teams
  const totalPlayers = teams.reduce((acc, t) => acc + t.playerIds.length, 0);
  
  // Calculate needed matches based on players count
  // Singles: 2 players per match, 2v2/Two Ball: 4 players per match
  const playerCount = totalPlayers > 0 ? totalPlayers : players.length;
  const numMatches = Math.max(1, Math.ceil(playerCount / (playersPerSide * 2)));

  // Local state for pairings
  // Each pairing has t1: [p1, p2] and t2: [p1, p2], plus which teams are playing
  const [matches, setMatches] = useState<Array<{
    team1Id: string,
    team2Id: string,
    t1: [string | undefined, string | undefined], 
    t2: [string | undefined, string | undefined]
  }>>(() => {
    // Default initialization - only use real teams
    // Require at least 2 teams to create matches
    if (teams.length < 2) {
      return [];
    }
    
    return Array.from({ length: numMatches }).map((_, i) => {
        const t1Index = (i * 2) % teams.length;
        const t2Index = (i * 2 + 1) % teams.length;
        
        return {
            team1Id: teams[t1Index].id,
            team2Id: teams[t2Index].id,
            t1: [undefined, undefined], 
            t2: [undefined, undefined]
        };
    });
  });

  // Load existing pairings
  useEffect(() => {
    // Require at least 2 teams
    if (teams.length < 2) return;
    
    const roundPairings = pairings[roundId];
    if (roundPairings && roundPairings.length > 0) {
      const newMatches = Array.from({ length: Math.max(numMatches, roundPairings.length) }).map((_, idx) => {
          // Default teams - use real teams only
          const t1Index = (idx * 2) % teams.length;
          const t2Index = (idx * 2 + 1) % teams.length;
          
          return {
            team1Id: teams[t1Index].id,
            team2Id: teams[t2Index].id,
            t1: [undefined, undefined] as [string | undefined, string | undefined],
            t2: [undefined, undefined] as [string | undefined, string | undefined]
          };
      });

      roundPairings.forEach((p, idx) => {
        if (newMatches[idx]) {
            // Infer teams from players if possible
            const p1 = p.team1PlayerIds[0];
            const p2 = p.team2PlayerIds[0];
            
            let foundTeam1Id = newMatches[idx].team1Id;
            let foundTeam2Id = newMatches[idx].team2Id;
            
            // Look up teams for these players
            if (p1) {
                const t = teams.find(team => team.playerIds.includes(p1));
                if (t) foundTeam1Id = t.id;
            }
            if (p2) {
                const t = teams.find(team => team.playerIds.includes(p2));
                if (t) foundTeam2Id = t.id;
            }

            newMatches[idx] = {
                team1Id: foundTeam1Id,
                team2Id: foundTeam2Id,
                t1: [p.team1PlayerIds[0], p.team1PlayerIds[1]],
                t2: [p.team2PlayerIds[0], p.team2PlayerIds[1]]
            };
        }
      });
      setMatches(newMatches);
    } 
  }, [pairings, roundId, numMatches, teams]);

  const handleSelect = (matchIndex: number, side: 't1' | 't2', playerIndex: 0 | 1, playerId: string | undefined) => {
    setMatches(prev => {
      const newMatches = [...prev];
      
      // If clearing a player
      if (!playerId) {
          const currentSidePlayers = [...newMatches[matchIndex][side]];
          currentSidePlayers[playerIndex] = undefined;
          newMatches[matchIndex] = {
            ...newMatches[matchIndex],
            [side]: currentSidePlayers as [string | undefined, string | undefined]
          };
          return newMatches;
      }

      // Check for swaps/removals across all matches
      prev.forEach((m, mIdx) => {
         // Check both sides of every match
         ['t1', 't2'].forEach(s => {
             const sideKey = s as 't1' | 't2';
             if (m[sideKey][0] === playerId) {
                 // Found the player elsewhere
                 // If it's the exact same spot, do nothing (shouldn't happen via select)
                 // If different spot, clear the old spot
                 const updatedSide = [...newMatches[mIdx][sideKey]];
                 updatedSide[0] = undefined;
                 newMatches[mIdx] = { ...newMatches[mIdx], [sideKey]: updatedSide as [string | undefined, string | undefined] };
             }
             if (m[sideKey][1] === playerId) {
                 const updatedSide = [...newMatches[mIdx][sideKey]];
                 updatedSide[1] = undefined;
                 newMatches[mIdx] = { ...newMatches[mIdx], [sideKey]: updatedSide as [string | undefined, string | undefined] };
             }
         });
      });

      // Perform assignment
      const currentSidePlayers = [...newMatches[matchIndex][side]];
      currentSidePlayers[playerIndex] = playerId;
      newMatches[matchIndex] = {
        ...newMatches[matchIndex],
        [side]: currentSidePlayers as [string | undefined, string | undefined]
      };
      
      return newMatches;
    });
  };

  const handleTeamChange = (matchIndex: number, side: 'team1Id' | 'team2Id', teamId: string) => {
      setMatches(prev => {
          const newMatches = [...prev];
          // Clear players on that side if team changes because they might not belong to the new team
          const playerSide = side === 'team1Id' ? 't1' : 't2';
          
          newMatches[matchIndex] = {
              ...newMatches[matchIndex],
              [side]: teamId,
              [playerSide]: [undefined, undefined] // Reset players when team changes
          };
          return newMatches;
      });
  };

  const handleRandomize = () => {
    // 1. Create a shuffled pool of players for EACH team
    const teamPools: Record<string, string[]> = {};
    teams.forEach(t => {
        teamPools[t.id] = [...t.playerIds].sort(() => Math.random() - 0.5);
    });

    const newMatches: typeof matches = [];

    if (isSingles) {
      // For Singles: Each player is matched 1v1
      // Create individual player entries with their team
      const allPlayers: Array<{ teamId: string, playerId: string }> = [];
      
      Object.entries(teamPools).forEach(([teamId, players]) => {
          players.forEach(playerId => {
              allPlayers.push({ teamId, playerId });
          });
      });

      // Shuffle all players
      allPlayers.sort(() => Math.random() - 0.5);

      // Create 1v1 matches by pairing players
      while (allPlayers.length >= 2) {
          const player1 = allPlayers.shift()!;
          const player2 = allPlayers.shift()!;

          newMatches.push({
              team1Id: player1.teamId,
              team2Id: player2.teamId,
              t1: [player1.playerId, undefined],
              t2: [player2.playerId, undefined]
          });
      }
    } else {
      // For 2v2/Two Ball: Group players into pairs
      const chunks: Array<{ teamId: string, p1: string, p2?: string }> = [];
      
      Object.entries(teamPools).forEach(([teamId, players]) => {
          while (players.length > 0) {
              const p1 = players.shift()!;
              const p2 = players.shift(); // might be undefined if odd number in team
              chunks.push({ teamId, p1, p2 });
          }
      });

      // Shuffle the chunks to randomize matchups
      const shuffledChunks = chunks.sort(() => Math.random() - 0.5);

      // Create matches from chunks
      while (shuffledChunks.length > 0) {
          const chunk1 = shuffledChunks.shift();
          const chunk2 = shuffledChunks.shift();

          if (chunk1) {
               newMatches.push({
                  team1Id: chunk1.teamId,
                  team2Id: chunk2?.teamId || '',
                  t1: [chunk1.p1, chunk1.p2],
                  t2: [chunk2?.p1, chunk2?.p2] as [string | undefined, string | undefined]
              });
          }
      }
    }
    
    // Fallback if no players or teams
    if (newMatches.length === 0) {
         const defaultMatches = Array.from({ length: numMatches }).map((_, i) => ({
            team1Id: teams[0]?.id || '',
            team2Id: teams[1 % teams.length]?.id || '',
            t1: [undefined, undefined] as [string | undefined, string | undefined],
            t2: [undefined, undefined] as [string | undefined, string | undefined]
        }));
        setMatches(defaultMatches);
    } else {
        setMatches(newMatches);
    }
  };

  const handleSave = () => {
    const newPairings: Match[] = matches
      .filter(m => {
        // For Singles, only need 1 player per side
        if (isSingles) {
          return m.t1[0] && m.t2[0];
        }
        // For 2v2/Two Ball, need 2 players per side
        return m.t1[0] && m.t1[1] && m.t2[0] && m.t2[1];
      })
      .map((m, idx) => ({
        id: `${roundId}-m${idx + 1}`,
        roundId,
        team1PlayerIds: isSingles ? [m.t1[0]!] : [m.t1[0]!, m.t1[1]!],
        team2PlayerIds: isSingles ? [m.t2[0]!] : [m.t2[0]!, m.t2[1]!]
      }));

    setPairings(roundId, newPairings);
    if (onSaveProp) onSaveProp();
  };

  // Helper to check if player is assigned elsewhere
  const isPlayerAssigned = (playerId: string) => {
    return matches.some(m => 
        m.t1.includes(playerId) || m.t2.includes(playerId)
    );
  };

  // Require at least 2 teams for pairings
  if (teams.length < 2) {
    return (
      <div className="p-6 text-center text-muted-foreground border border-dashed rounded-lg">
        <p className="mb-2 font-medium">Not enough teams</p>
        <p className="text-sm">Please set up at least 2 teams before creating pairings.</p>
      </div>
    );
  }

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

        {matches.map((match, idx) => {
            const team1 = teams.find(t => t.id === match.team1Id);
            const team2 = teams.find(t => t.id === match.team2Id);
            
            return (
            <div key={idx} className="bg-card p-4 rounded border border-border shadow-sm">
                <div className="text-xs font-bold uppercase text-muted-foreground mb-3 border-b pb-1">Pairing {idx + 1}</div>
                
                {/* Grid Layout for 2v2 */}
                <div className="grid grid-cols-1 md:grid-cols-[1fr,auto,1fr] gap-4 items-start">
                    
                    {/* Team 1 Column (Blue) */}
                    <div className="space-y-2">
                        {/* Team Selector */}
                        <Select
                            value={match.team1Id}
                            onValueChange={(val) => handleTeamChange(idx, 'team1Id', val)}
                        >
                            <SelectTrigger className="h-7 text-xs font-semibold text-blue-700 border-none p-0 bg-transparent w-auto min-w-[100px] hover:bg-secondary/50 rounded px-1 mb-1">
                                <SelectValue placeholder="Select Team" />
                            </SelectTrigger>
                            <SelectContent>
                                {teams.map(t => (
                                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        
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
                                {team1?.playerIds.map(pid => {
                                    const p = getPlayer(pid);
                                    if (!p) return null;
                                    const isDisabled = isPlayerAssigned(pid) && match.t1[0] !== pid;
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
                                {(!team1 || team1.playerIds.length === 0) && (
                                    <div className="p-2 text-xs text-muted-foreground">No players in this team</div>
                                )}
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

                        {/* Player 2 (hidden for Singles) */}
                        {!isSingles && (
                        <div className="flex items-center gap-1">
                        <Select 
                            value={match.t1[1]} 
                            onValueChange={(val) => handleSelect(idx, 't1', 1, val)}
                        >
                            <SelectTrigger className={cn("h-8 text-xs border-blue-200 bg-blue-50/50 flex-1", match.t1[1] && "text-blue-700 font-medium")}>
                            <SelectValue placeholder="Select Player 2" />
                            </SelectTrigger>
                            <SelectContent>
                                {team1?.playerIds.map(pid => {
                                    const p = getPlayer(pid);
                                    if (!p) return null;
                                    const isDisabled = isPlayerAssigned(pid) && match.t1[1] !== pid;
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
                        )}
                    </div>

                    {/* VS Separator */}
                    <div className="flex flex-col items-center justify-center h-full py-2 md:py-0">
                    <span className="text-xs font-bold text-muted-foreground bg-muted px-2 py-1 rounded-full">VS</span>
                    </div>

                    {/* Team 2 Column (Red) */}
                    <div className="space-y-2">
                        {/* Team Selector */}
                        <Select
                            value={match.team2Id}
                            onValueChange={(val) => handleTeamChange(idx, 'team2Id', val)}
                        >
                            <SelectTrigger className="h-7 text-xs font-semibold text-red-700 border-none p-0 bg-transparent w-auto min-w-[100px] hover:bg-secondary/50 rounded px-1 mb-1 ml-auto text-right">
                                <SelectValue placeholder="Select Team" />
                            </SelectTrigger>
                            <SelectContent>
                                {teams.map(t => (
                                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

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
                                {team2?.playerIds.map(pid => {
                                    const p = getPlayer(pid);
                                    if (!p) return null;
                                    const isDisabled = isPlayerAssigned(pid) && match.t2[0] !== pid;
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
                                {(!team2 || team2.playerIds.length === 0) && (
                                    <div className="p-2 text-xs text-muted-foreground">No players in this team</div>
                                )}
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

                        {/* Player 2 (hidden for Singles) */}
                        {!isSingles && (
                        <div className="flex items-center gap-1">
                        <Select 
                            value={match.t2[1]} 
                            onValueChange={(val) => handleSelect(idx, 't2', 1, val)}
                        >
                            <SelectTrigger className={cn("h-8 text-xs border-red-200 bg-red-50/50 flex-1", match.t2[1] && "text-red-700 font-medium")}>
                            <SelectValue placeholder="Select Player 2" />
                            </SelectTrigger>
                            <SelectContent>
                                {team2?.playerIds.map(pid => {
                                    const p = getPlayer(pid);
                                    if (!p) return null;
                                    const isDisabled = isPlayerAssigned(pid) && match.t2[1] !== pid;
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
                        )}
                    </div>

                </div>
            </div>
            );
        })}
        
        <div className="flex justify-center pt-4">
            {useDialogClose ? (
                <DialogClose asChild>
                    <Button className="w-full sm:w-1/2" size="sm" onClick={handleSave}>
                        <Save size={14} className="mr-2" /> Save Pairings
                    </Button>
                </DialogClose>
            ) : (
                <Button className="w-full sm:w-1/2" size="sm" onClick={handleSave}>
                    <Save size={14} className="mr-2" /> Save Pairings
                </Button>
            )}
        </div>
    </div>
  );
}