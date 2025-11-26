import React from 'react';
import { Link, useLocation } from 'wouter';
import { LayoutDashboard, Trophy, ClipboardList, Users, User, Calendar, Image, Target } from 'lucide-react';
import bgPattern from '@assets/generated_images/subtle_topographic_map_pattern.png';

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
    { icon: ClipboardList, label: 'Scorecard', path: '/scorecard' },
    { icon: Trophy, label: 'Leaderboard', path: '/leaderboard' },
    { icon: Users, label: 'Teams', path: '/teams' },
    { icon: Calendar, label: 'Games', path: '/games' },
    { icon: Target, label: 'Mini Games', path: '/minigames' },
    { icon: Image, label: 'Media', path: '/media' },
    { icon: User, label: 'Profile', path: '/profile' },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground relative overflow-hidden font-sans">
      {/* Background Pattern Overlay */}
      <div 
        className="fixed inset-0 opacity-5 pointer-events-none z-0"
        style={{ 
          backgroundImage: `url(${bgPattern})`,
          backgroundSize: '400px',
          backgroundRepeat: 'repeat'
        }}
      />

      {/* Main Content */}
      <main className="relative z-10 pb-24 min-h-screen">
        {children}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-card/80 backdrop-blur-md border-t border-border z-50 pb-safe">
        <div className="flex justify-around items-center h-16 max-w-md mx-auto px-2">
          {navItems.map((item) => {
            const isActive = location === item.path;
            return (
              <Link key={item.path} href={item.path}>
                <a className={`flex flex-col items-center justify-center w-16 h-14 rounded-xl transition-all duration-300 ${isActive ? 'text-primary scale-110 font-medium' : 'text-muted-foreground hover:text-primary/70'}`}>
                  <item.icon size={24} strokeWidth={isActive ? 2.5 : 2} className="mb-1" />
                  <span className="text-[10px] tracking-wide">{item.label}</span>
                </a>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
