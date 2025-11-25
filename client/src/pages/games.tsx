import React, { useState } from 'react';
import Layout from '@/components/layout';
import { MOCK_PLAYERS, Player } from '@/lib/mockData';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { GripVertical, Shuffle, Trophy } from 'lucide-react';

export default function Games() {
  // Initialize teams
  const [usaTeam, setUsaTeam] = useState<Player[]>(MOCK_PLAYERS.filter(p => p.team === 'usa'));
  const [euroTeam, setEuroTeam] = useState<Player[]>(MOCK_PLAYERS.filter(p => p.team === 'europe'));

  // Simple toggle for demo purposes (in a real app, we'd use drag and drop libraries like dnd-kit)
  const switchTeam = (player: Player) => {
    if (usaTeam.find(p => p.id === player.id)) {
      setUsaTeam(usaTeam.filter(p => p.id !== player.id));
      setEuroTeam([...euroTeam, player]);
    } else {
      setEuroTeam(euroTeam.filter(p => p.id !== player.id));
      setUsaTeam([...usaTeam, player]);
    }
  };

  return (
    <Layout>
      <div className="p-6 pt-8 min-h-screen bg-muted/30">
        <div className="mb-8">
          <h1 className="text-3xl font-serif font-bold text-primary mb-2">Ryder Cup</h1>
          <p className="text-muted-foreground">Drag players to organize teams and pairings.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Team USA */}
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-blue-900 text-white p-4 rounded-xl shadow-lg shadow-blue-900/20">
              <div>
                <h2 className="font-bold text-xl font-serif">Team USA</h2>
                <p className="text-blue-200 text-sm">{usaTeam.length} Players</p>
              </div>
              <img src="https://flagcdn.com/w40/us.png" alt="USA" className="rounded shadow-sm opacity-90" />
            </div>

            <div className="space-y-2">
              {usaTeam.map(player => (
                <Card 
                  key={player.id} 
                  className="cursor-pointer hover:border-blue-500 transition-all active:scale-95"
                  onClick={() => switchTeam(player)}
                >
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <GripVertical className="text-muted-foreground/50" size={16} />
                      <div className="h-10 w-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-800 font-bold text-sm">
                        {player.avatar}
                      </div>
                      <div>
                        <p className="font-bold text-sm">{player.name}</p>
                        <p className="text-xs text-muted-foreground">{player.handicap} HCP</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-xs bg-blue-50 text-blue-700 hover:bg-blue-100">
                      Swap &rarr;
                    </Badge>
                  </CardContent>
                </Card>
              ))}
              {usaTeam.length === 0 && (
                <div className="h-24 border-2 border-dashed border-blue-200 rounded-xl flex items-center justify-center text-blue-300 text-sm font-medium">
                  Empty Team
                </div>
              )}
            </div>
          </div>

          {/* Team Europe */}
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-yellow-500 text-yellow-950 p-4 rounded-xl shadow-lg shadow-yellow-500/20">
              <div>
                <h2 className="font-bold text-xl font-serif">Team Europe</h2>
                <p className="text-yellow-800 text-sm">{euroTeam.length} Players</p>
              </div>
              <img src="https://flagcdn.com/w40/eu.png" alt="EU" className="rounded shadow-sm opacity-90" />
            </div>

            <div className="space-y-2">
              {euroTeam.map(player => (
                <Card 
                  key={player.id} 
                  className="cursor-pointer hover:border-yellow-500 transition-all active:scale-95"
                  onClick={() => switchTeam(player)}
                >
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <GripVertical className="text-muted-foreground/50" size={16} />
                      <div className="h-10 w-10 rounded-full bg-yellow-50 border border-yellow-100 flex items-center justify-center text-yellow-700 font-bold text-sm">
                        {player.avatar}
                      </div>
                      <div>
                        <p className="font-bold text-sm">{player.name}</p>
                        <p className="text-xs text-muted-foreground">{player.handicap} HCP</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-xs bg-yellow-50 text-yellow-700 hover:bg-yellow-100">
                      &larr; Swap
                    </Badge>
                  </CardContent>
                </Card>
              ))}
               {euroTeam.length === 0 && (
                <div className="h-24 border-2 border-dashed border-yellow-200 rounded-xl flex items-center justify-center text-yellow-400 text-sm font-medium">
                  Empty Team
                </div>
              )}
            </div>
          </div>

        </div>

        <div className="mt-8 flex justify-center">
          <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 shadow-xl shadow-primary/20">
            <Shuffle className="mr-2" size={20} /> Generate Matchups
          </Button>
        </div>
      </div>
    </Layout>
  );
}
