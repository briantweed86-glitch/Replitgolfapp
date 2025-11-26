import React from 'react';
import Layout from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Target, MoveRight, CircleDashed, Trophy, Ruler, ArrowRight } from 'lucide-react';

export default function MiniGames() {
  const games = [
    {
      id: 'longest-drive',
      title: 'Longest Drive',
      description: 'Track who hits the furthest drive on specific holes.',
      icon: <MoveRight className="h-8 w-8 text-blue-500" />,
      color: 'bg-blue-500/10 text-blue-600',
      holes: 'Holes 7 & 14'
    },
    {
      id: 'closest-pin',
      title: 'Closest to Pin',
      description: 'Measure distance to the hole on par 3s.',
      icon: <Target className="h-8 w-8 text-red-500" />,
      color: 'bg-red-500/10 text-red-600',
      holes: 'All Par 3s'
    },
    {
      id: 'putting',
      title: 'Putting Contest',
      description: 'Post-round putting challenge on the practice green.',
      icon: <CircleDashed className="h-8 w-8 text-green-500" />,
      color: 'bg-green-500/10 text-green-600',
      holes: 'Practice Green'
    },
    {
      id: 'cornhole',
      title: 'Cornhole Tournament',
      description: 'Evening bracket for the cornhole championship.',
      icon: <Trophy className="h-8 w-8 text-orange-500" />,
      color: 'bg-orange-500/10 text-orange-600',
      holes: 'Clubhouse'
    }
  ];

  return (
    <Layout>
      <div className="p-6 pt-8 min-h-screen bg-muted/30 pb-24">
        <div className="mb-6">
          <h1 className="text-3xl font-serif font-bold text-primary mb-2">Mini Games</h1>
          <p className="text-muted-foreground">Side challenges and extra competitions.</p>
        </div>

        <div className="grid gap-4">
          {games.map((game) => (
            <Card key={game.id} className="border-border shadow-sm hover:shadow-md transition-shadow overflow-hidden group cursor-pointer">
              <CardContent className="p-0 flex">
                <div className={`w-24 flex items-center justify-center ${game.color}`}>
                  {game.icon}
                </div>
                <div className="flex-1 p-4 flex flex-col justify-center">
                  <div className="flex justify-between items-start">
                    <h3 className="font-bold text-lg text-foreground mb-1">{game.title}</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{game.description}</p>
                  <div className="flex items-center justify-between mt-auto">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-secondary px-2 py-1 rounded text-secondary-foreground">
                      {game.holes}
                    </span>
                    <ArrowRight size={16} className="text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
        <div className="mt-8 text-center">
            <p className="text-xs text-muted-foreground mb-4">Want to add a custom challenge?</p>
            <Button variant="outline" className="w-full border-dashed border-2">Create Custom Game</Button>
        </div>
      </div>
    </Layout>
  );
}
