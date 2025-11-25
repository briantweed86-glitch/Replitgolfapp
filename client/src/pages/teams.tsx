import React, { useState } from 'react';
import Layout from '@/components/layout';
import { MOCK_PLAYERS, MOCK_TEAMS, Player, Team } from '@/lib/mockData';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Shuffle, ArrowRightLeft, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUser } from '@/lib/userContext';

export default function Teams() {
  const { isAdmin } = useUser();
  const [teams, setTeams] = useState<Team[]>(MOCK_TEAMS);

  // Update team name
  const updateTeamName = (teamId: string, newName: string) => {
    setTeams(prev => prev.map(t => 
      t.id === teamId ? { ...t, name: newName } : t
    ));
  };

  // Swap a player between teams
  const movePlayer = (playerId: string, currentTeamId: string) => {
    // Only admins can move players, but anyone can rename teams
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

  return (
    <Layout>
      <div className="p-6 pt-8 min-h-screen bg-muted/30">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary mb-2">Teams</h1>
            <p className="text-muted-foreground">Manage team rosters and names.</p>
          </div>
        </div>

        {/* Teams Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map((team, index) => (
            <Card key={team.id} className="border-border shadow-sm hover:shadow-md transition-all">
              <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                <Input 
                  value={team.name} 
                  onChange={(e) => updateTeamName(team.id, e.target.value)}
                  className={cn(
                    "font-serif font-bold text-lg h-auto p-0 border-none shadow-none focus-visible:ring-0 bg-transparent w-full"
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
