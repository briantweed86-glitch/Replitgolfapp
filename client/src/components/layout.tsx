import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { LayoutDashboard, Trophy, ClipboardList, Users, User, Calendar, Image, Target, Flag, Banknote, FlaskConical, X } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { useUser, Player } from '@/lib/userContext';
import { Button } from '@/components/ui/button';

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { invitations, roundStatus, bettingState, fetchPlayerInvitations, friendRequests, fetchFriendRequests, players } = useData();
  const { currentUser, testModePlayer, setTestModePlayer, realPlayer, isAdmin } = useUser();
  const [showTestPanel, setShowTestPanel] = useState(false);

  // Fetch invitations and friend requests on mount and poll every 30 seconds
  useEffect(() => {
    if (!currentUser?.id) {
      console.log('[Layout] No currentUser.id, skipping invitation fetch');
      return;
    }
    
    console.log('[Layout] Fetching invitations for player:', currentUser.id, currentUser.name);
    
    // Pass testModePlayer ID as second param for test mode header
    const testId = testModePlayer?.id;
    
    // Initial fetch
    fetchPlayerInvitations(currentUser.id, testId);
    fetchFriendRequests(currentUser.id, testId);
    
    // Poll for new invitations and friend requests
    const interval = setInterval(() => {
      fetchPlayerInvitations(currentUser.id, testId);
      fetchFriendRequests(currentUser.id, testId);
    }, 30000);
    
    return () => clearInterval(interval);
  }, [currentUser?.id, testModePlayer?.id, fetchPlayerInvitations, fetchFriendRequests]);

  if (!currentUser) return null;

  // Calculate pending invitations count
  const pendingInvitesCount = Object.keys(invitations).reduce((count, roundId) => {
    // Check if the round is completed (skip if so)
    // roundStatus may be keyed by database UUID or local ID depending on source
    const status = roundStatus[roundId];
    if (status === 'completed') return count;
    
    // Check if user has a pending invite for this round
    const inviteStatus = invitations[roundId]?.[currentUser.id];
    console.log('[Layout Badge] Round:', roundId, 'Player:', currentUser.id, 'InviteStatus:', inviteStatus, 'RoundPlayers:', Object.keys(invitations[roundId] || {}));
    return inviteStatus === 'pending' ? count + 1 : count;
  }, 0);
  
  console.log('[Layout Badge] Total pending invites:', pendingInvitesCount, 'Invitations state:', invitations);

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

  // Handle switching test mode player
  const handleSwitchPlayer = (player: Player) => {
    setTestModePlayer(player);
    setShowTestPanel(false);
    // Refetch invitations and friend requests for the new player with test mode header
    fetchPlayerInvitations(player.id, player.id);
    fetchFriendRequests(player.id, player.id);
  };

  const handleExitTestMode = () => {
    setTestModePlayer(null);
    setShowTestPanel(false);
    // Refetch for real player
    if (realPlayer) {
      fetchPlayerInvitations(realPlayer.id);
      fetchFriendRequests(realPlayer.id);
    }
  };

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

      {/* Dev Test Mode Banner (only in development) */}
      {import.meta.env.DEV && testModePlayer && (
        <div className="fixed top-0 left-0 right-0 bg-amber-500 text-amber-950 py-1 px-4 text-center text-sm font-medium z-[60] flex items-center justify-center gap-2">
          <FlaskConical size={14} />
          <span>Test Mode: Viewing as <strong>{testModePlayer.name}</strong></span>
          <Button 
            size="sm" 
            variant="ghost" 
            className="h-6 px-2 text-amber-950 hover:bg-amber-600"
            onClick={handleExitTestMode}
          >
            <X size={14} className="mr-1" /> Exit
          </Button>
        </div>
      )}

      {/* Dev Test Mode Toggle Button (only for admin in development) */}
      {import.meta.env.DEV && isAdmin && !testModePlayer && (
        <button
          onClick={() => setShowTestPanel(!showTestPanel)}
          className="fixed top-2 right-2 z-[60] bg-amber-500 text-amber-950 p-2 rounded-full shadow-lg hover:bg-amber-400 transition-colors"
          title="Open Test Mode"
        >
          <FlaskConical size={18} />
        </button>
      )}

      {/* Dev Test Mode Panel (only in development) */}
      {import.meta.env.DEV && showTestPanel && (
        <div className="fixed top-12 right-2 z-[60] bg-card border border-border rounded-lg shadow-xl p-4 w-64">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
            <FlaskConical size={14} className="text-amber-500" />
            Test Mode - Switch Player
          </h3>
          <p className="text-xs text-muted-foreground mb-3">
            View the app as a different player to test notifications and interactions.
          </p>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {players
              .filter(p => p.id !== realPlayer?.id)
              .map(player => (
                <button
                  key={player.id}
                  onClick={() => handleSwitchPlayer(player as unknown as Player)}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-accent transition-colors text-sm flex items-center gap-2"
                >
                  <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                    {player.avatar}
                  </div>
                  {player.name}
                </button>
              ))}
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="w-full mt-3"
            onClick={() => setShowTestPanel(false)}
          >
            Cancel
          </Button>
        </div>
      )}

      {/* Main Content */}
      <main className={`relative z-10 pb-24 min-h-screen ${testModePlayer ? 'pt-8' : ''}`}>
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
