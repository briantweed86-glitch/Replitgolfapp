import React from 'react';
import Layout from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, Calendar, Flag, ChevronRight, Sun, Wind, MapPin } from 'lucide-react';
import { MOCK_PLAYERS, MOCK_COURSE } from '@/lib/mockData';
import heroImage from '@assets/stock_images/golf_course_myrtle_b_2aeba3c7.jpg';
import { Link } from 'wouter';

export default function Dashboard() {
  const currentPlayer = MOCK_PLAYERS[0]; // Simulating logged in user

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
        {/* Quick Stats Card */}
        <Card className="bg-card/90 backdrop-blur-sm shadow-lg border-border/50">
          <CardContent className="p-4 flex justify-between items-center">
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Current Score</p>
              <p className="text-3xl font-bold text-primary">+2</p>
            </div>
            <div className="h-10 w-px bg-border" />
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Thru Hole</p>
              <p className="text-3xl font-bold text-foreground">7</p>
            </div>
            <div className="h-10 w-px bg-border" />
            <div className="text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Projected</p>
              <p className="text-3xl font-bold text-accent-foreground">74</p>
            </div>
          </CardContent>
        </Card>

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

        {/* Active Game Preview */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-serif font-semibold">Active Game</h2>
            <Link href="/games">
              <a className="text-xs text-primary font-medium hover:underline">View All</a>
            </Link>
          </div>
          <Card className="overflow-hidden border-border shadow-sm group cursor-pointer hover:shadow-md transition-all">
            <CardContent className="p-0">
              <div className="bg-primary p-4 flex justify-between items-center text-primary-foreground">
                <div>
                  <h3 className="font-bold text-lg">Ryder Cup Match</h3>
                  <p className="text-xs opacity-80">Team USA vs Team Europe</p>
                </div>
                <Trophy size={24} className="text-accent" />
              </div>
              <div className="p-4 bg-card flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg text-blue-700">USA</span>
                  <span className="text-muted-foreground text-sm">vs</span>
                  <span className="font-bold text-lg text-yellow-600">EUR</span>
                </div>
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span className="text-green-600">USA UP 2</span>
                  <ChevronRight size={16} className="text-muted-foreground" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity / Friends */}
        <div className="space-y-2 pb-8">
          <h2 className="text-lg font-serif font-semibold">Playing Partners</h2>
          <div className="grid grid-cols-2 gap-3">
            {MOCK_PLAYERS.slice(1, 5).map((player) => (
              <div key={player.id} className="flex items-center gap-3 p-3 bg-white rounded-xl border border-border shadow-sm">
                <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-primary font-bold text-sm">
                  {player.avatar}
                </div>
                <div>
                  <p className="font-medium text-sm text-foreground truncate">{player.name}</p>
                  <p className="text-xs text-muted-foreground">{player.handicap} HCP</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
