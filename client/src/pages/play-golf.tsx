import React from 'react';
import Layout from '@/components/layout';
import { useLocation } from 'wouter';
import { Flag, Trophy, Play, Settings, ClipboardList, XCircle, Mail, CheckCircle, X, Calendar, Clock, ChevronRight, LogOut, MessageCircle, Users } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { MOCK_COURSES } from '@/lib/mockData';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";

export default function PlayGolf() {
  const [, setLocation] = useLocation();
  const { 
    tournamentSetup, 
    setTournamentSetup, 
    roundStatus, 
    restartRound,
    deleteRound,
    activeRoundId,
    invitations,
    invitationDetails,
    respondToInvitation,
    setActiveRoundId,
    roundHistory,
    rounds,
    leaveRound,
    getMergedPlayerData,
    groupChatEnabled,
    setGroupChatEnabled,
    groupChatVisible,
    setGroupChatVisibleForUser,
    showMatchScores,
    setShowMatchScoresForUser
  } = useData();
  const { currentUser } = useUser();

  const isTournamentActive = tournamentSetup.status === 'active';
  // Check if round 'r1' is active and NOT part of a tournament
  const isRoundActive = !isTournamentActive && roundStatus[activeRoundId] === 'active';
  
  // Check if current user is the creator of the round or tournament
  const activeRound = rounds.find(r => r.id === activeRoundId);
  const isRoundCreator = currentUser && activeRound?.createdBy === currentUser.id;
  const isTournamentCreator = currentUser && tournamentSetup.createdBy === currentUser.id;

  // Check for pending invitations
  const pendingInvites = currentUser ? Object.keys(invitations).filter(roundId => {
      // Check if round exists in database or has in-memory status
      const roundExists = rounds.some(r => r.id === roundId);
      const inMemoryStatus = roundStatus[roundId];
      
      // If round doesn't exist in database and no in-memory status, skip
      if (!roundExists && !inMemoryStatus) return false;
      
      // If explicitly completed, skip
      if (inMemoryStatus === 'completed') return false;
      
      // Check if pending for current user
      return invitations[roundId]?.[currentUser.id] === 'pending';
  }) : [];

  // Get User History
  const userHistory = currentUser ? (roundHistory[currentUser.id] || []) : [];
  const sortedHistory = [...userHistory].sort((a, b) => b.date - a.date);

  const handleAcceptInvite = (roundId: string) => {
      if (!currentUser) return;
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
      if (!currentUser) return;
      respondToInvitation(roundId, currentUser.id, 'declined');
      toast.info("Invitation declined");
  };

  const endTournament = () => {
    if (confirm("Are you sure you want to end the current tournament?")) {
        // Reset tournament setup to default state
        setTournamentSetup({
          rounds: "",
          roundConfigs: {},
          roundCourses: {},
          miniGameConfigs: {},
          activeMiniGames: {},
          selectedParticipants: {},
          selectedHoles: {},
          miniGameModes: {},
          expandedMiniGames: {},
          roundMiniGamesExpanded: {},
          status: 'setup',
          eventName: '',
          startDate: undefined,
          endDate: undefined,
          roundDates: {},
          roundTimes: {}
        });
        // Also reset the active round so it doesn't persist as "Round in Progress"
        restartRound(activeRoundId);
    }
  };

  const cancelRound = async () => {
      if (confirm("Are you sure you want to cancel the current round? All progress will be lost.")) {
          // Reset tournament setup to default state (clears round setup screens)
          setTournamentSetup({
            rounds: "",
            roundConfigs: {},
            roundCourses: {},
            miniGameConfigs: {},
            activeMiniGames: {},
            selectedParticipants: {},
            selectedHoles: {},
            miniGameModes: {},
            expandedMiniGames: {},
            roundMiniGamesExpanded: {},
            status: 'setup',
            eventName: '',
            startDate: undefined,
            endDate: undefined,
            roundDates: {},
            roundTimes: {}
          });
          // Delete round from database and clear all local state
          await deleteRound(activeRoundId);
      }
  };

  const handleLeaveRound = () => {
      if (!currentUser) return;
      if (confirm("Are you sure you want to leave this round? Your scores will not be saved.")) {
          leaveRound(activeRoundId, currentUser.id);
          toast.info("You have left the round");
          setLocation('/');
      }
  };

  const handleLeaveTournament = () => {
      if (!currentUser) return;
      if (confirm("Are you sure you want to leave this tournament? Your scores will not be saved.")) {
          leaveRound(activeRoundId, currentUser.id);
          toast.info("You have left the tournament");
          setLocation('/');
      }
  };

  return (
    <Layout>
      <div className="p-6 pb-24">
        <h1 className="text-2xl font-bold mb-6">Starter</h1>
        
        {/* Invitations Section */}
        {pendingInvites.length > 0 && (
            <div className="mb-8 space-y-4">
                <h2 className="text-lg font-bold text-muted-foreground flex items-center gap-2">
                    <Mail className="h-5 w-5" />
                    Pending Invites
                </h2>
                {pendingInvites.map(roundId => {
                    const round = rounds.find(r => r.id === roundId);
                    const course = round ? MOCK_COURSES.find(c => c.id === round.courseId) : null;
                    const details = currentUser ? invitationDetails[roundId]?.[currentUser.id] : null;
                    const invitedById = details?.invitedBy && details.invitedBy !== 'system' ? details.invitedBy : round?.createdBy;
                    const inviterData = invitedById ? getMergedPlayerData(invitedById) : null;
                    const inviterName = inviterData?.name || 'Someone';
                    const invitedAt = details?.createdAt ? new Date(details.createdAt) : null;
                    const numTournamentRounds = tournamentSetup.status === 'active' && tournamentSetup.rounds ? parseInt(tournamentSetup.rounds) : 0;
                    const tournamentRoundIds = !isNaN(numTournamentRounds) ? Array.from({ length: numTournamentRounds }, (_, i) => `r${i + 1}`) : [];
                    const isTournamentRound = tournamentRoundIds.includes(roundId);
                    const tournamentName = tournamentSetup.eventName;

                    return (
                        <div key={roundId} className="bg-card border border-border p-4 rounded-xl shadow-sm animate-in slide-in-from-top-2">
                            <div className="flex justify-between items-start mb-3">
                                <div>
                                    <h3 className="font-bold text-lg">
                                        {isTournamentRound && tournamentName ? 'Tournament Invitation' : 'Round Invitation'}
                                    </h3>
                                    <p className="text-sm text-muted-foreground">
                                        From <span className="font-semibold text-foreground">{inviterName}</span>
                                    </p>
                                </div>
                                <div className="h-2 w-2 bg-blue-500 rounded-full animate-pulse" />
                            </div>

                            <div className="space-y-1 mb-4 text-sm">
                                {isTournamentRound && tournamentName && (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Trophy size={14} className="text-amber-500" />
                                        <span className="font-medium text-foreground">{tournamentName}</span>
                                    </div>
                                )}
                                {course && (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Flag size={14} className="text-green-600" />
                                        <span className="font-medium text-foreground">{course.name}</span>
                                    </div>
                                )}
                                {invitedAt && (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Clock size={14} />
                                        <span>{format(invitedAt, 'MMM d, yyyy · h:mm a')}</span>
                                    </div>
                                )}
                            </div>
                            
                            <div className="flex gap-3">
                                <Button 
                                    variant="outline" 
                                    className="flex-1 text-destructive border-destructive/20 hover:bg-destructive/10 gap-2"
                                    onClick={() => handleDeclineInvite(roundId)}
                                >
                                    <X size={16} /> Decline
                                </Button>
                                <Button 
                                    className="flex-1 bg-green-600 hover:bg-green-700 text-white gap-2"
                                    onClick={() => handleAcceptInvite(roundId)}
                                >
                                    <CheckCircle size={16} /> Accept
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>
        )}

        {/* Current & Past Events Section */}
        <div className="mb-8">
            <h2 className="text-lg font-bold text-muted-foreground flex items-center gap-2 mb-4">
                <Calendar className="h-5 w-5" />
                Your Events
            </h2>
            
            <div className="space-y-3">
                {/* Active Tournament Card */}
                {isTournamentActive && (
                    <Card className="border-l-4 border-l-amber-500 overflow-hidden cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => setLocation('/scorecard')}>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                                    <Trophy size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold">Active Tournament</h3>
                                    <p className="text-xs text-amber-600 font-medium flex items-center gap-1">
                                        <Clock size={12} /> In Progress
                                    </p>
                                </div>
                            </div>
                            <ChevronRight size={16} className="text-muted-foreground" />
                        </CardContent>
                    </Card>
                )}

                {/* Group Chat Controls - only when tournament is active */}
                {isTournamentActive && isTournamentCreator && (
                    <Card className="overflow-hidden">
                        <CardContent className="p-4 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                                    <MessageCircle size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold" data-testid="text-start-group-chat">Start a Group Chat</h3>
                                    <p className="text-xs text-muted-foreground">Enable chat for all players</p>
                                </div>
                            </div>
                            <button
                                data-testid="toggle-start-group-chat"
                                onClick={() => setGroupChatEnabled(!groupChatEnabled)}
                                className={`relative w-12 h-7 rounded-full transition-colors ${groupChatEnabled ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                            >
                                <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${groupChatEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                            </button>
                        </CardContent>
                    </Card>
                )}

                {isTournamentActive && isTournamentCreator && groupChatEnabled && (
                    <Card className="overflow-hidden">
                        <CardContent className="p-4 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-500">
                                    <MessageCircle size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold" data-testid="text-show-group-chat-organizer">Show Group Chat</h3>
                                    <p className="text-xs text-muted-foreground">Show chat on your screen</p>
                                </div>
                            </div>
                            <button
                                data-testid="toggle-show-group-chat-organizer"
                                onClick={() => currentUser && setGroupChatVisibleForUser(currentUser.id, groupChatVisible[currentUser.id] === false ? true : false)}
                                className={`relative w-12 h-7 rounded-full transition-colors ${groupChatVisible[currentUser?.id || ''] !== false ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                            >
                                <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${groupChatVisible[currentUser?.id || ''] !== false ? 'translate-x-5' : 'translate-x-0'}`} />
                            </button>
                        </CardContent>
                    </Card>
                )}

                {isTournamentActive && !isTournamentCreator && groupChatEnabled && (
                    <Card className="overflow-hidden">
                        <CardContent className="p-4 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                                    <MessageCircle size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold" data-testid="text-show-group-chat-player">Show Group Chat</h3>
                                    <p className="text-xs text-muted-foreground">Toggle chat visibility</p>
                                </div>
                            </div>
                            <button
                                data-testid="toggle-show-group-chat-player"
                                onClick={() => currentUser && setGroupChatVisibleForUser(currentUser.id, groupChatVisible[currentUser.id] === false ? true : false)}
                                className={`relative w-12 h-7 rounded-full transition-colors ${groupChatVisible[currentUser?.id || ''] !== false ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                            >
                                <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${groupChatVisible[currentUser?.id || ''] !== false ? 'translate-x-5' : 'translate-x-0'}`} />
                            </button>
                        </CardContent>
                    </Card>
                )}

                {(isTournamentActive || isRoundActive) && (
                    <Card className="overflow-hidden">
                        <CardContent className="p-4 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                                    <Users size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold" data-testid="text-show-match-scores">{isTournamentActive ? 'Include Match Scores on Scorecard' : 'Show All Player Scores on Scorecard'}</h3>
                                    <p className="text-xs text-muted-foreground">{isTournamentActive ? 'Show teammate and opponent scores' : 'See other players\' scores on your scorecard'}</p>
                                </div>
                            </div>
                            <button
                                data-testid="toggle-show-match-scores"
                                onClick={() => currentUser && setShowMatchScoresForUser(currentUser.id, !showMatchScores[currentUser?.id || ''])}
                                className={`relative w-12 h-7 rounded-full transition-colors ${showMatchScores[currentUser?.id || ''] ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                            >
                                <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${showMatchScores[currentUser?.id || ''] ? 'translate-x-5' : 'translate-x-0'}`} />
                            </button>
                        </CardContent>
                    </Card>
                )}

                {/* Active Round Card */}
                {isRoundActive && (
                    <Card className="border-l-4 border-l-green-500 overflow-hidden cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => setLocation('/scorecard')}>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                                    <Flag size={20} />
                                </div>
                                <div>
                                    <h3 className="font-bold">Active Round</h3>
                                    <p className="text-xs text-green-600 font-medium flex items-center gap-1">
                                        <Clock size={12} /> In Progress
                                    </p>
                                </div>
                            </div>
                            <ChevronRight size={16} className="text-muted-foreground" />
                        </CardContent>
                    </Card>
                )}

                {/* Past Rounds */}
                {sortedHistory.length > 0 ? (
                    sortedHistory.map((round, index) => (
                        <Card key={`${round.roundId}-${index}`} className="overflow-hidden hover:bg-accent/50 transition-colors">
                            <CardContent className="p-4 flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-muted-foreground">
                                        <CheckCircle size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold">{round.courseName}</h3>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <span>{format(round.date, 'MMM d, yyyy')}</span>
                                            <span>•</span>
                                            <span>Score: <span className="font-bold text-foreground">{round.totalScore}</span></span>
                                        </div>
                                    </div>
                                </div>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <ChevronRight size={16} />
                                </Button>
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    !isTournamentActive && !isRoundActive && (
                        <div className="text-center p-6 border-2 border-dashed border-border rounded-xl">
                            <p className="text-sm text-muted-foreground">No recent activity</p>
                        </div>
                    )
                )}
            </div>
        </div>

        <h2 className="text-lg font-bold text-muted-foreground mb-4">Start New</h2>
        <div className="grid grid-cols-1 gap-6">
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

                            {isTournamentCreator ? (
                                <Button 
                                    onClick={endTournament}
                                    variant="destructive" 
                                    className="w-full justify-start gap-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 border"
                                >
                                    <XCircle className="h-5 w-5" />
                                    End Tournament
                                </Button>
                            ) : (
                                <Button 
                                    onClick={handleLeaveTournament}
                                    variant="outline" 
                                    className="w-full justify-start gap-3 text-muted-foreground"
                                >
                                    <LogOut className="h-5 w-5" />
                                    Leave Tournament
                                </Button>
                            )}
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

                            {isRoundCreator ? (
                                <Button 
                                    onClick={cancelRound}
                                    variant="destructive" 
                                    className="w-full justify-start gap-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 border"
                                >
                                    <XCircle className="h-5 w-5" />
                                    Cancel Round
                                </Button>
                            ) : (
                                <Button 
                                    onClick={handleLeaveRound}
                                    variant="outline" 
                                    className="w-full justify-start gap-3 text-muted-foreground"
                                >
                                    <LogOut className="h-5 w-5" />
                                    Leave Round
                                </Button>
                            )}
                        </div>
                    </DialogContent>
                </Dialog>
            ) : (
                <button 
                    onClick={() => setLocation('/play/course-select')}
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

                            {isTournamentCreator ? (
                                <Button 
                                    onClick={endTournament}
                                    variant="destructive" 
                                    className="w-full justify-start gap-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 border"
                                >
                                    <XCircle className="h-5 w-5" />
                                    End Tournament
                                </Button>
                            ) : (
                                <Button 
                                    onClick={handleLeaveTournament}
                                    variant="outline" 
                                    className="w-full justify-start gap-3 text-muted-foreground"
                                >
                                    <LogOut className="h-5 w-5" />
                                    Leave Tournament
                                </Button>
                            )}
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
                                <p className="text-sm text-muted-foreground">Organize a multi-round, Cup style event</p>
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

                            {isRoundCreator ? (
                                <Button 
                                    onClick={cancelRound}
                                    variant="destructive" 
                                    className="w-full justify-start gap-3 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-red-200 border"
                                >
                                    <XCircle className="h-5 w-5" />
                                    Cancel Round
                                </Button>
                            ) : (
                                <Button 
                                    onClick={handleLeaveRound}
                                    variant="outline" 
                                    className="w-full justify-start gap-3 text-muted-foreground"
                                >
                                    <LogOut className="h-5 w-5" />
                                    Leave Round
                                </Button>
                            )}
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
                        <p className="text-sm text-muted-foreground">Organize a multi-round, Cup style event</p>
                    </div>
                </button>
            )}
        </div>
      </div>
    </Layout>
  );
}
