import React from 'react';
import Layout from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, Calendar, Flag, ChevronRight, Sun, Wind, MapPin, Crown, Users } from 'lucide-react';
import { MOCK_PLAYERS, MOCK_COURSE, MOCK_SCORES, MOCK_TEAMS } from '@/lib/mockData';
import heroImage from '@assets/stock_images/golf_course_myrtle_b_2aeba3c7.jpg';
import { Link } from 'wouter';

export default function Dashboard() {
  const currentPlayer = MOCK_PLAYERS[0]; // Simulating logged in user

  // Calculate Leaderboard Stats (Overall Score Leader)
  const playerStats = MOCK_PLAYERS.map(player => {
    const totalStrokes = MOCK_SCORES
      .filter(s => s.playerId === player.id)
      .reduce((sum, s) => sum + s.strokes, 0);
    return { ...player, totalStrokes };
  }).sort((a, b) => a.totalStrokes - b.totalStrokes);

  const leaderScore = playerStats[0]?.totalStrokes || 0;

  // Calculate Team Leaderboard Stats
  // Mock Logic: Summing total strokes of players in the team for demo purposes
  // In real app, this would depend on the GameType logic (Best Ball, etc.)
  const teamStats = MOCK_TEAMS.map(team => {
    const teamTotal = team.playerIds.reduce((sum, playerId) => {
      const playerStat = playerStats.find(p => p.id === playerId);
      return sum + (playerStat?.totalStrokes || 0);
    }, 0);
    return { ...team, totalScore: teamTotal };
  }).sort((a, b) => a.totalScore - b.totalScore);

  const teamLeaderScore = teamStats[0]?.totalScore || 0;

  return (
    <Layout>
      {/* Hero Section */}
      <div className="relative h-72 w-full overflow-hidden rounded-b-[2.5rem] shadow-xl">
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent z-10" />
        <img 
          src={heroImage} 
          alt="Love Course at Barefoot Resort" 
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-0 left-0 right-0 p-6 z-20 text-white">
          <p className="text-sm font-medium uppercase tracking-widest opacity-90 mb-1">Current Round</p>
          <h1 className="text-3xl font-serif font-bold mb-2">Love Course - Barefoot Resort</h1>
          <div className="flex items-center gap-4 text-sm opacity-90">
            <span className="flex items-center gap-1"><Calendar size={14} /> May 25, 2025</span>
            <span className="flex items-center gap-1"><Flag size={14} /> 18 Holes</span>
          </div>
        </div>
      </div>

      <div className="px-6 -mt-8 relative z-30 space-y-6">
        {/* Weather Widget (Mock) */}
        <div className="space-y-2">
          <div className="flex items-center gap-1 px-1">
            <MapPin size={12} className="text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Myrtle Beach, SC</span>
          </div>
          <div className="flex gap-4">
            <Card className="flex-1 bg-secondary/30 border-none shadow-sm">
              <CardContent className="p-3 flex items-center gap-3">
                <div className="bg-white/50 p-2 rounded-full text-orange-500">
                  <Sun size={20} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Temp</p>
                  <p className="font-bold text-foreground">82°F</p>
                </div>
              </CardContent>
            </Card>
            <Card className="flex-1 bg-secondary/30 border-none shadow-sm">
              <CardContent className="p-3 flex items-center gap-3">
                <div className="bg-white/50 p-2 rounded-full text-blue-500">
                  <Wind size={20} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Wind</p>
                  <p className="font-bold text-foreground">12mph SE</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Overall Score Leader */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
               <Crown size={18} className="text-accent-foreground" />
               <h2 className="text-lg font-serif font-semibold">Overall Score Leader</h2>
            </div>
            <Link href="/leaderboard">
              <a className="text-xs text-primary font-medium hover:underline">View Full</a>
            </Link>
          </div>
          <Card className="border-border shadow-sm bg-white/80 backdrop-blur-sm">
            <CardContent className="p-0 divide-y divide-border">
              {playerStats.slice(0, 3).map((player, index) => {
                const strokesBehind = player.totalStrokes - leaderScore;
                return (
                  <div key={player.id} className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="font-mono text-xs font-bold text-muted-foreground w-4 text-center">{index + 1}</div>
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-secondary flex items-center justify-center text-[10px] font-bold text-primary border border-primary/10">
                          {player.avatar}
                        </div>
                        <span className="text-sm font-medium text-foreground">{player.name}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm">
                      <span className="font-bold text-foreground">{player.totalStrokes}</span>
                      <span className="text-muted-foreground text-xs w-8 text-right">
                        {index === 0 ? '(-)' : `(+${strokesBehind})`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Team Leaderboard */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
               <Users size={18} className="text-accent-foreground" />
               <h2 className="text-lg font-serif font-semibold">Team Leaderboard</h2>
            </div>
          </div>
          <Card className="border-border shadow-sm bg-white/80 backdrop-blur-sm">
            <CardContent className="p-0 divide-y divide-border">
              {teamStats.map((team, index) => {
                const strokesBehind = team.totalScore - teamLeaderScore;
                return (
                  <div key={team.id} className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="font-mono text-xs font-bold text-muted-foreground w-4 text-center">{index + 1}</div>
                      <div>
                        <span className="text-sm font-bold text-foreground block">{team.name}</span>
                        <div className="flex -space-x-1 mt-1">
                           {team.playerIds.map(pid => {
                              const p = MOCK_PLAYERS.find(pl => pl.id === pid);
                              return p ? (
                                <div key={pid} className="h-4 w-4 rounded-full bg-secondary border border-white flex items-center justify-center text-[8px] font-bold text-primary" title={p.name}>
                                   {p.avatar}
                                </div>
                              ) : null;
                           })}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm">
                      <span className="font-bold text-foreground">{team.totalScore}</span>
                      <span className="text-muted-foreground text-xs w-8 text-right">
                        {index === 0 ? '(-)' : `(+${strokesBehind})`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Active Game Preview */}
        <div className="space-y-2 pb-8">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-serif font-semibold">Active Game</h2>
            <Link href="/games">
              <a className="text-xs text-primary font-medium hover:underline">Manage</a>
            </Link>
          </div>
          <Card className="overflow-hidden border-border shadow-sm group cursor-pointer hover:shadow-md transition-all">
            <CardContent className="p-0">
              <div className="bg-primary p-4 flex justify-between items-center text-primary-foreground">
                <div>
                  <h3 className="font-bold text-lg">Captains Choice</h3>
                  <p className="text-xs opacity-80">Round 3 - Love Course</p>
                </div>
                <Trophy size={24} className="text-accent" />
              </div>
              <div className="p-4 bg-card flex flex-col gap-2">
                 <div className="flex justify-between items-center text-sm font-medium">
                    <span>Team 1 vs Team 2</span>
                    <span className="text-green-600">Team 1 UP 1</span>
                 </div>
                 <div className="flex justify-between items-center text-sm font-medium">
                    <span>Team 3 vs Team 4</span>
                    <span className="text-muted-foreground">AS</span>
                 </div>
              </div>
            </CardContent>
          </Card>
        </div>

      </div>
    </Layout>
  );
}
