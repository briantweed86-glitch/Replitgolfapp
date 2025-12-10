import React from 'react';
import Layout from '@/components/layout';
import { useLocation } from 'wouter';
import { Flag, Trophy, Play, Settings, ClipboardList, XCircle, Mail, CheckCircle, X } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { MOCK_COURSES, MOCK_PLAYERS } from '@/lib/mockData';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';

export default function PlayGolf() {
  const [, setLocation] = useLocation();
  const { 
    tournamentSetup, 
    setTournamentSetup, 
    roundStatus, 
    restartRound, 
    activeRoundId,
    invitations,
    respondToInvitation,
    setActiveRoundId
  } = useData();
  const { currentUser } = useUser();

  const isTournamentActive = tournamentSetup.status === 'active';
  // Check if round 'r1' is active and NOT part of a tournament
  const isRoundActive = !isTournamentActive && roundStatus[activeRoundId] === 'active';

  // Check for pending invitations
  const pendingInvites = Object.keys(invitations).filter(roundId => {
      // Must be active round and pending for current user
      return roundStatus[roundId] === 'active' && invitations[roundId]?.[currentUser.id] === 'pending';
  });

  const handleAcceptInvite = (roundId: string) => {
      respondToInvitation(roundId, currentUser.id, 'accepted');
      setActiveRoundId(roundId);
      toast.success("Invitation Accepted! Loading game...", {
          icon: <CheckCircle className="h-5 w-5 text-green-500" />
      });
      setTimeout(() => {
          setLocation('/scorecard');
      }, 1000);
  };

  const handleDeclineInvite = (roundId: string) => {
      respondToInvitation(roundId, currentUser.id, 'declined');
      toast.info("Invitation declined");
  };

  const endTournament = () => {
    if (confirm("Are you sure you want to end the current tournament?")) {
        setTournamentSetup(prev => ({ ...prev, status: 'setup' }));
        // Also reset the active round so it doesn't persist as "Round in Progress"
        restartRound(activeRoundId);
    }
  };

  const cancelRound = () => {
      if (confirm("Are you sure you want to cancel the current round? All progress will be lost.")) {
          restartRound(activeRoundId);
      }
  };

  return (
    <Layout>
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-6">Play Golf</h1>
        
        {/* Invitations Section */}
        {pendingInvites.length > 0 && (
            <div className="mb-8 space-y-4">
                <h2 className="text-lg font-bold text-muted-foreground flex items-center gap-2">
                    <Mail className="h-5 w-5" />
                    Pending Invites
                </h2>
                {pendingInvites.map(roundId => {
                    // For mockup purposes, assuming roundId matches one of our mock rounds or we'd need to lookup round details
                    // In real app, invitations would have full round details.
                    // Let's assume MOCK_ROUNDS has it or try to fallback.
                    // For now, let's just show a generic "Game Invitation" card
                    
                    return (
                        <div key={roundId} className="bg-card border border-border p-4 rounded-xl shadow-sm animate-in slide-in-from-top-2">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="font-bold text-lg">Game Invitation</h3>
                                    <p className="text-sm text-muted-foreground">You've been invited to play a round</p>
                                </div>
                                <div className="h-2 w-2 bg-blue-500 rounded-full animate-pulse" />
                            </div>
                            
                            <div className="flex gap-3">
                                <Button 
                                    className="flex-1 bg-green-600 hover:bg-green-700 text-white gap-2"
                                    onClick={() => handleAcceptInvite(roundId)}
                                >
                                    <CheckCircle size={16} /> Accept
                                </Button>
                                <Button 
                                    variant="outline" 
                                    className="flex-1 text-destructive border-destructive/20 hover:bg-destructive/10 gap-2"
                                    onClick={() => handleDeclineInvite(roundId)}
                                >
                                    <X size={16} /> Decline
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>
        )}

        <div className="grid grid-cols-1 gap-6 mt-6">
            {/* Round Section */}
            {isTournamentActive ? (
                <Dialog>
                    <DialogTrigger asChild>
                        <button 
                            className="flex flex-col items-center justify-center p-8 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all gap-4 text-center group"
                        >
                            <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center text-green-600 group-hover:scale-110 transition-transform">
                                <Flag size={32} fill="currentColor" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold mb-1">Round Setup</h2>
                                <p className="text-sm text-muted-foreground">Start a casual round with friends</p>
                            </div>
                        </button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-xl">
                                <Trophy className="text-amber-500" />
                                Active Tournament
                            </DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <Button 
                                onClick={() => setLocation('/scorecard')}
                                className="w-full h-14 text-lg justify-start gap-3 relative overflow-hidden" 
                                size="lg"
                            >
                                <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent" />
                                <ClipboardList className="h-6 w-6" />
                                Go to Scorecard
                            </Button>
                            
                            <Button 
                                onClick={() => setLocation('/play/tournament-rounds')} 
                                variant="outline" 
                                className="w-full h-12 justify-start gap-3"
                            >
                                <Settings className="h-5 w-5" />
                                Tournament Settings
                            </Button>

                            <div className="h-px bg-border my-2" />

                            <Button 
                                onClick={endTournament}
                                variant="destructive" 
                                className="w-full justify-start gap-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 border"
                            >
                                <XCircle className="h-5 w-5" />
                                End Tournament
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            ) : isRoundActive ? (
                <Dialog>
                    <DialogTrigger asChild>
                        <button 
                            className="flex flex-col items-center justify-center p-8 bg-green-50 rounded-2xl border border-green-200 shadow-sm hover:shadow-md hover:bg-green-100/80 transition-all gap-4 text-center group relative overflow-hidden"
                        >
                            <div className="absolute top-3 right-3 animate-pulse">
                                <span className="relative flex h-3 w-3">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                                </span>
                            </div>
                            
                            <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center text-green-600 group-hover:scale-110 transition-transform shadow-sm">
                                <Play size={32} fill="currentColor" className="ml-1" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold mb-1 text-green-900">Round in Progress</h2>
                                <p className="text-sm text-green-700/80">Click to manage active round</p>
                            </div>
                        </button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-xl">
                                <Flag className="text-green-500" />
                                Active Round
                            </DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <Button 
                                onClick={() => setLocation('/scorecard')}
                                className="w-full h-14 text-lg justify-start gap-3 relative overflow-hidden" 
                                size="lg"
                            >
                                <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent" />
                                <ClipboardList className="h-6 w-6" />
                                Go to Scorecard
                            </Button>
                            
                            <div className="h-px bg-border my-2" />

                            <Button 
                                onClick={cancelRound}
                                variant="destructive" 
                                className="w-full justify-start gap-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 border"
                            >
                                <XCircle className="h-5 w-5" />
                                Cancel Round
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            ) : (
                <button 
                    onClick={() => setLocation('/play/round-setup')}
                    className="flex flex-col items-center justify-center p-8 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all gap-4 text-center group"
                >
                    <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center text-green-600 group-hover:scale-110 transition-transform">
                        <Flag size={32} fill="currentColor" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold mb-1">Round Setup</h2>
                        <p className="text-sm text-muted-foreground">Start a casual round with friends</p>
                    </div>
                </button>
            )}

            {/* Tournament Section */}
            {isTournamentActive ? (
                <Dialog>
                    <DialogTrigger asChild>
                        <button 
                            className="flex flex-col items-center justify-center p-8 bg-amber-50 rounded-2xl border border-amber-200 shadow-sm hover:shadow-md hover:bg-amber-100/80 transition-all gap-4 text-center group relative overflow-hidden"
                        >
                            <div className="absolute top-3 right-3 animate-pulse">
                                <span className="relative flex h-3 w-3">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                                </span>
                            </div>
                            
                            <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform shadow-sm">
                                <Play size={32} fill="currentColor" className="ml-1" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold mb-1 text-amber-900">Tournament in Progress</h2>
                                <p className="text-sm text-amber-700/80">Click to manage active tournament</p>
                            </div>
                        </button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-xl">
                                <Trophy className="text-amber-500" />
                                Active Tournament
                            </DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <Button 
                                onClick={() => setLocation('/scorecard')}
                                className="w-full h-14 text-lg justify-start gap-3 relative overflow-hidden" 
                                size="lg"
                            >
                                <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent" />
                                <ClipboardList className="h-6 w-6" />
                                Go to Scorecard
                            </Button>
                            
                            <Button 
                                onClick={() => setLocation('/play/tournament-rounds')} 
                                variant="outline" 
                                className="w-full h-12 justify-start gap-3"
                            >
                                <Settings className="h-5 w-5" />
                                Tournament Settings
                            </Button>

                            <div className="h-px bg-border my-2" />

                            <Button 
                                onClick={endTournament}
                                variant="destructive" 
                                className="w-full justify-start gap-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 border"
                            >
                                <XCircle className="h-5 w-5" />
                                End Tournament
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            ) : isRoundActive ? (
                <Dialog>
                    <DialogTrigger asChild>
                        <button 
                            className="flex flex-col items-center justify-center p-8 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all gap-4 text-center group"
                        >
                            <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
                                <Trophy size={32} fill="currentColor" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold mb-1">Tournament Setup</h2>
                                <p className="text-sm text-muted-foreground">Organize a multi-group competition</p>
                            </div>
                        </button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-xl">
                                <Flag className="text-green-500" />
                                Active Round
                            </DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <Button 
                                onClick={() => setLocation('/scorecard')}
                                className="w-full h-14 text-lg justify-start gap-3 relative overflow-hidden" 
                                size="lg"
                            >
                                <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent" />
                                <ClipboardList className="h-6 w-6" />
                                Go to Scorecard
                            </Button>
                            
                            <div className="h-px bg-border my-2" />

                            <Button 
                                onClick={cancelRound}
                                variant="destructive" 
                                className="w-full justify-start gap-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 border"
                            >
                                <XCircle className="h-5 w-5" />
                                Cancel Round
                            </Button>
                        </div>
                    </DialogContent>
                </Dialog>
            ) : (
                <button 
                    onClick={() => setLocation('/play/tournament-setup')}
                    className="flex flex-col items-center justify-center p-8 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all gap-4 text-center group"
                >
                    <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
                        <Trophy size={32} fill="currentColor" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold mb-1">Tournament Setup</h2>
                        <p className="text-sm text-muted-foreground">Organize a multi-group competition</p>
                    </div>
                </button>
            )}
        </div>
      </div>
    </Layout>
  );
}
