import React, { useState } from 'react';
import Layout from '@/components/layout';
import { MOCK_PLAYERS, MOCK_ROUNDS, MOCK_TEAMS, Player, Team, GameType } from '@/lib/mockData';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Shuffle, Trophy, Users, Crown, ArrowRightLeft, Calendar, Lock } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from '@/lib/utils';
import { useUser } from '@/lib/userContext';

export default function Games() {
  const { isAdmin } = useUser();

  // State for rounds and teams
  const [selectedRoundId, setSelectedRoundId] = useState(MOCK_ROUNDS[0].id);
  const [teams, setTeams] = useState<Team[]>(MOCK_TEAMS);
  const [rounds, setRounds] = useState(MOCK_ROUNDS);

  const selectedRound = rounds.find(r => r.id === selectedRoundId) || rounds[0];

  // Update game type for selected round
  const updateGameType = (gameType: string) => {
    if (!isAdmin) return;
    setRounds(prev => prev.map(r => 
      r.id === selectedRoundId ? { ...r, gameType } : r
    ));
  };

  // Update team name
  const updateTeamName = (teamId: string, newName: string) => {
    if (!isAdmin) return;
    setTeams(prev => prev.map(t => 
      t.id === teamId ? { ...t, name: newName } : t
    ));
  };

  // Swap a player between teams
  const movePlayer = (playerId: string, currentTeamId: string) => {
    if (!isAdmin) return;
    const currentTeamIndex = teams.findIndex(t => t.id === currentTeamId);
    const nextTeamIndex = (currentTeamIndex + 1) % teams.length;
    const nextTeamId = teams[nextTeamIndex].id;

    setTeams(prev => {
      const newTeams = [...prev];
      // Remove from current
      newTeams[currentTeamIndex] = {
        ...newTeams[currentTeamIndex],
        playerIds: newTeams[currentTeamIndex].playerIds.filter(id => id !== playerId)
      };
      // Add to next
      newTeams[nextTeamIndex] = {
        ...newTeams[nextTeamIndex],
        playerIds: [...newTeams[nextTeamIndex].playerIds, playerId]
      };
      return newTeams;
    });
  };

  const gameOptions: GameType[] = ['Two Ball', '2v2', 'Captains Choice'];

  return (
    <Layout>
      <div className="p-6 pt-8 min-h-screen bg-muted/30">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary mb-2">Game Setup</h1>
            <p className="text-muted-foreground">Configure teams and formats for each round.</p>
          </div>
          {!isAdmin && (
             <Badge variant="outline" className="gap-1 text-muted-foreground">
                <Lock size={10} /> Read Only
             </Badge>
          )}
        </div>

        {/* Round Selector */}
        <div className="flex overflow-x-auto gap-2 pb-4 mb-4 no-scrollbar">
          {rounds.map(round => (
            <button
              key={round.id}
              onClick={() => setSelectedRoundId(round.id)}
              className={cn(
                "flex flex-col items-center min-w-[100px] p-3 rounded-xl border transition-all",
                selectedRoundId === round.id 
                  ? "bg-primary text-primary-foreground border-primary shadow-md" 
                  : "bg-card border-border text-muted-foreground hover:bg-accent/50"
              )}
            >
              <span className="text-xs uppercase tracking-wider font-medium mb-1">{round.name}</span>
              <span className="text-sm font-bold whitespace-nowrap">{round.gameType}</span>
            </button>
          ))}
        </div>

        {/* Game Type Selector */}
        <div className="mb-8 bg-card p-4 rounded-xl border border-border shadow-sm">
           <div className="flex justify-between items-center mb-4">
              <div>
                 <h2 className="font-bold text-lg">{selectedRound.name} Settings</h2>
                 <p className="text-xs text-muted-foreground">Select the format for this round</p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild disabled={!isAdmin}>
                  <Button variant="outline" className="gap-2" disabled={!isAdmin}>
                    {selectedRound.gameType || 'Select Game'} 
                    {isAdmin ? <Calendar size={14} /> : <Lock size={12} className="opacity-50" />}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {gameOptions.map(opt => (
                    <DropdownMenuItem key={opt} onClick={() => updateGameType(opt)}>
                      {opt}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
           </div>
           
           {/* Game Description Mock */}
           <div className="bg-secondary/30 p-3 rounded-lg text-sm text-muted-foreground flex gap-2 items-start">
              <Trophy size={16} className="mt-0.5 text-primary shrink-0" />
              {selectedRound.gameType === 'Two Ball' && "Best score of the pair counts for the team score on each hole."}
              {selectedRound.gameType === '2v2' && "Match play format where two players compete against another pair."}
              {selectedRound.gameType === 'Captains Choice' && "Scramble format: both players hit, pick the best shot, and play from there."}
           </div>
        </div>

        {/* Teams Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map((team, index) => (
            <Card key={team.id} className="border-border shadow-sm hover:shadow-md transition-all">
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <Input 
                  value={team.name} 
                  readOnly={!isAdmin}
                  onChange={(e) => updateTeamName(team.id, e.target.value)}
                  className={cn(
                    "font-serif font-bold text-lg h-auto p-0 border-none shadow-none focus-visible:ring-0 bg-transparent w-full",
                    !isAdmin && "cursor-default"
                  )}
                />
                <Badge variant="secondary" className="bg-secondary text-primary">
                  Team {index + 1}
                </Badge>
              </CardHeader>
              <CardContent className="pt-2">
                <div className="space-y-2">
                  {team.playerIds.map(playerId => {
                    const player = MOCK_PLAYERS.find(p => p.id === playerId);
                    if (!player) return null;
                    return (
                      <div key={playerId} className="flex items-center justify-between bg-muted/30 p-2 rounded-lg group">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-white border border-border flex items-center justify-center text-primary font-bold text-xs">
                            {player.avatar}
                          </div>
                          <div>
                            <p className="font-bold text-sm">{player.name}</p>
                            <p className="text-[10px] text-muted-foreground">{player.handicap} HCP</p>
                          </div>
                        </div>
                        {isAdmin && (
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-6 w-6 text-muted-foreground hover:text-primary"
                            onClick={() => movePlayer(playerId, team.id)}
                            title="Move to next team"
                          >
                            <ArrowRightLeft size={14} />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                  {team.playerIds.length === 0 && (
                    <div className="h-12 border-2 border-dashed border-border rounded-lg flex items-center justify-center text-xs text-muted-foreground">
                      No Players
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {isAdmin && (
          <div className="mt-8 flex justify-center">
            <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 shadow-xl shadow-primary/20">
              <Shuffle className="mr-2" size={20} /> Randomize Teams
            </Button>
          </div>
        )}
      </div>
    </Layout>
  );
}
