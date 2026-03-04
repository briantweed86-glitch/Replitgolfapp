import React, { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Home, Trophy, ClipboardList, Users, User, Calendar, Image, Target, Flag, Banknote } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { GroupChatBubble } from '@/components/group-chat';
import { CaddyNotificationManager } from '@/components/caddy-notification';
import PlayerAvatar from '@/components/player-avatar';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { ProfileView } from '@/components/profile-view';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { invitations, roundStatus, bettingState, rounds } = useData();
  const { currentUser } = useUser();
  const [profileOpen, setProfileOpen] = useState(false);

  if (!currentUser) return null;

  // Calculate pending invitations count
  const pendingInvitesCount = Object.keys(invitations).reduce((count, roundId) => {
    // Check if the round exists and is not completed (either via in-memory status or check rounds list)
    const inMemoryStatus = roundStatus[roundId];
    const roundExists = rounds.some(r => r.id === roundId);
    
    // If round doesn't exist in database and no in-memory status, skip
    if (!roundExists && !inMemoryStatus) return count;
    
    // If explicitly completed, skip
    if (inMemoryStatus === 'completed') return count;
    
    // Check if user has a pending invite for this round
    const status = invitations[roundId]?.[currentUser.id];
    return status === 'pending' ? count + 1 : count;
  }, 0);

  // Calculate pending bets count
  const pendingBetsCount = Object.values(bettingState).reduce((count, roundState) => {
    const roundPendingBets = roundState.bets.filter(bet => 
      bet.status === 'pending' && bet.targetId === currentUser.id
    ).length;
    return count + roundPendingBets;
  }, 0);

  const navItems = [
    { icon: Home, label: 'Clubhouse', path: '/' },
    { icon: Flag, label: 'Starter', path: '/play', badge: pendingInvitesCount > 0 ? pendingInvitesCount : undefined },
    { icon: ClipboardList, label: 'Scorecard', path: '/scorecard' },
    { icon: Trophy, label: 'Leaderboard', path: '/leaderboard' },
    { icon: Banknote, label: 'Bets', path: '/bets', badge: pendingBetsCount > 0 ? pendingBetsCount : undefined },
    // { icon: User, label: 'Profile', path: '/profile' }, // Removed Profile
  ];

  return (
    <div className="min-h-screen bg-background text-foreground relative overflow-hidden font-sans">
      {/* Background Pattern Overlay */}
      <div 
        className="fixed inset-0 opacity-5 pointer-events-none z-0"
        style={{ 
          backgroundImage: `url(/subtle_topographic_map_pattern.png)`,
          backgroundSize: '400px',
          backgroundRepeat: 'repeat'
        }}
      />

      {/* Green Header Bar */}
      <div className="bg-primary px-4 py-3 shadow-sm border-b border-primary/10 flex justify-between items-center sticky top-0 z-30 text-primary-foreground">
        <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
          <DialogTrigger asChild>
            <div className="flex items-center gap-3 cursor-pointer group" data-testid="button-open-profile">
              <Avatar className="h-9 w-9 border-2 border-primary-foreground/20 transition-transform group-hover:scale-105">
                <AvatarImage src={currentUser?.image} alt={currentUser?.name || ''} className="object-cover" />
                <AvatarFallback className="bg-primary-foreground/10 text-primary-foreground font-bold text-sm">
                  {(currentUser?.name || '').substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="text-left">
                <div className="font-bold text-sm text-primary-foreground leading-tight">{currentUser?.name || ''}</div>
              </div>
            </div>
          </DialogTrigger>
          <DialogContent className="max-w-3xl h-[90vh] p-0">
            <ProfileView />
          </DialogContent>
        </Dialog>

        <h1 className="text-lg font-black text-primary-foreground">A Golf App</h1>
      </div>

      {/* Main Content */}
      <main className="relative z-10 pb-28 min-h-screen">
        {children}
      </main>

      <CaddyNotificationManager />
      <GroupChatBubble />

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-card/80 backdrop-blur-md border-t border-border z-50 pb-safe">
        <div className="flex justify-center items-start pt-2 h-20 mx-auto gap-1">
          {navItems.map((item) => {
            const isActive = location === item.path;
            return (
              <Link key={item.path} href={item.path} className={`relative flex flex-col items-center justify-center w-[72px] h-16 transition-all duration-300 ${isActive ? 'text-primary scale-105 font-medium' : 'text-muted-foreground hover:text-primary/70'}`}>
                  <div className="relative">
                    <item.icon size={26} strokeWidth={isActive ? 2.5 : 2} className="mb-0.5" />
                    {item.badge && (
                      <span className="absolute -top-1 -right-2 bg-red-500 text-white text-[10px] font-bold h-4 w-4 flex items-center justify-center rounded-full animate-pulse shadow-sm border border-background">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-xs leading-tight tracking-tight">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
