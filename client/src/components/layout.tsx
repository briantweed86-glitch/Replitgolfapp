import React, { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { LayoutDashboard, Trophy, ClipboardList, Users, User, Calendar, Image, Target, Flag, Banknote } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { invitations, roundStatus, bettingState, fetchPlayerInvitations, friendRequests, fetchFriendRequests } = useData();
  const { currentUser } = useUser();

  // Fetch invitations and friend requests on mount and poll every 30 seconds
  useEffect(() => {
    if (!currentUser?.id) return;
    
    // Initial fetch
    fetchPlayerInvitations(currentUser.id);
    fetchFriendRequests(currentUser.id);
    
    // Poll for new invitations and friend requests
    const interval = setInterval(() => {
      fetchPlayerInvitations(currentUser.id);
      fetchFriendRequests(currentUser.id);
    }, 30000);
    
    return () => clearInterval(interval);
  }, [currentUser?.id, fetchPlayerInvitations, fetchFriendRequests]);

  if (!currentUser) return null;

  // Calculate pending invitations count
  const pendingInvitesCount = Object.keys(invitations).reduce((count, roundId) => {
    // Check if the round is pending or active (not completed)
    const status = roundStatus[roundId];
    if (status !== 'pending' && status !== 'active') return count;
    
    // Check if user has a pending invite for this round
    const inviteStatus = invitations[roundId]?.[currentUser.id];
    return inviteStatus === 'pending' ? count + 1 : count;
  }, 0);

  // Calculate pending bets count
  const pendingBetsCount = Object.values(bettingState).reduce((count, roundState) => {
    const roundPendingBets = roundState.bets.filter(bet => 
      bet.status === 'pending' && bet.targetId === currentUser.id
    ).length;
    return count + roundPendingBets;
  }, 0);

  // Calculate pending friend requests count
  const pendingFriendRequestsCount = friendRequests.filter(r => r.status === 'pending').length;

  const navItems = [
    { icon: LayoutDashboard, label: 'Home', path: '/', badge: pendingFriendRequestsCount > 0 ? pendingFriendRequestsCount : undefined },
    { icon: Flag, label: 'Starter', path: '/play', badge: pendingInvitesCount > 0 ? pendingInvitesCount : undefined },
    { icon: ClipboardList, label: 'Scorecard', path: '/scorecard' },
    { icon: Trophy, label: 'Leaderboard', path: '/leaderboard' },
    { icon: Banknote, label: 'Bets', path: '/bets', badge: pendingBetsCount > 0 ? pendingBetsCount : undefined },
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
              <Link key={item.path} href={item.path} className={`relative flex flex-col items-center justify-center w-16 h-14 rounded-xl transition-all duration-300 ${isActive ? 'text-primary scale-110 font-medium' : 'text-muted-foreground hover:text-primary/70'}`}>
                  <div className="relative">
                    <item.icon size={24} strokeWidth={isActive ? 2.5 : 2} className="mb-1" />
                    {item.badge && (
                      <span className="absolute -top-1 -right-2 bg-red-500 text-white text-[10px] font-bold h-4 w-4 flex items-center justify-center rounded-full animate-pulse shadow-sm border border-background">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] tracking-wide">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
