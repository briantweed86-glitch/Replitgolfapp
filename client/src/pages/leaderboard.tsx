import React, { useState, useMemo, useEffect } from 'react';
import Layout from '@/components/layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MOCK_PLAYERS, MOCK_SCORES, MOCK_COURSE, MOCK_COURSES } from '@/lib/mockData';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronUp, Minus, Users, Trophy, TrendingUp, PlayCircle, Crown } from 'lucide-react';
import { useData } from '@/lib/dataContext';
import { Card, CardContent } from '@/components/ui/card';
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

// Import assets for pairings box
import pairingsBg from '@assets/stock_images/golf_course_landscap_176c57b0.jpg';
import playerImg1 from '@assets/stock_images/professional_male_go_2f7c2c97.jpg';
import playerImg2 from '@assets/stock_images/professional_male_go_aa2cb185.jpg';
import playerImg3 from '@assets/stock_images/professional_male_go_4d45fb5d.jpg';
import playerImg4 from '@assets/stock_images/professional_male_go_ef4bfe72.jpg';

// Helper to get player image (Mock implementation)
const getPlayerImage = (playerId: string, avatarFallback: string) => {
    // Map specific IDs to our stock images for the demo
    const imgMap: Record<string, string> = {
        '1': playerImg1,
        '2': playerImg2,
        '3': playerImg3,
        '4': playerImg4,
        '5': playerImg1,
        '6': playerImg2,
        '7': playerImg3,
        '8': playerImg4,
    };
    return imgMap[playerId] || null;
};

const PairingsBox = ({ matches, activeRound, scores }: { matches: any[], activeRound: any, scores: Record<string, number> }) => {
    const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

    // Default to first match selected if available
    useEffect(() => {
        if (matches.length > 0 && !selectedMatchId) {
            setSelectedMatchId(matches[0].id);
        }
    }, [matches]);

    const activeMatch = matches.find(m => m.id === selectedMatchId) || matches[0];

    const getPlayer = (id: string) => MOCK_PLAYERS.find(p => p.id === id);

    const getMatchStatus = (match: any) => {
        if (!activeRound) return { status: 'tied', text: 'VS', holesPlayed: 0 };

        let holesPlayed = 0;
        let t1Wins = 0;
        let t2Wins = 0;

        for (let i = 1; i <= 18; i++) {
            let t1Score: number | null = null;
            let t2Score: number | null = null;
            
            // Get best score for T1
            const t1Scores = match.team1PlayerIds.map((pid: string) => scores[`${activeRound.id}-${pid}-${i}`]).filter((s: number) => s !== undefined);
            if (t1Scores.length > 0) t1Score = Math.min(...t1Scores);

            // Get best score for T2
            const t2Scores = match.team2PlayerIds.map((pid: string) => scores[`${activeRound.id}-${pid}-${i}`]).filter((s: number) => s !== undefined);
            if (t2Scores.length > 0) t2Score = Math.min(...t2Scores);

            if (t1Score !== null && t2Score !== null) {
                holesPlayed++;
                if (t1Score < t2Score) t1Wins++;
                else if (t2Score < t1Score) t2Wins++;
            }
        }

        const diff = Math.abs(t1Wins - t2Wins);
        let status = 'tied';
        let text = holesPlayed > 0 ? `THRU ${holesPlayed}` : 'VS';

        if (t1Wins > t2Wins) {
            status = 't1';
            // text = `${diff} UP THRU ${holesPlayed}`; // Old text logic
            text = `THRU ${holesPlayed}`; // Center badge shows progress
        } else if (t2Wins > t1Wins) {
            status = 't2';
            // text = `${diff} UP THRU ${holesPlayed}`; // Old text logic
            text = `THRU ${holesPlayed}`; // Center badge shows progress
        }

        return { status, text, holesPlayed, diff, t1Wins, t2Wins };
    };

    return (
        <div className="w-full rounded-xl overflow-hidden shadow-xl border border-border mt-6 relative bg-black">
            {/* Background Image with Overlay */}
            <div className="absolute inset-0 z-0">
                <img src={pairingsBg} alt="Course Background" className="w-full h-full object-cover opacity-40 grayscale" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/60" />
            </div>

            <div className="relative z-10 p-4">
                {/* Header */}
                <div className="flex justify-between items-start mb-6">
                    <div className="hidden md:block w-8"></div> {/* Spacer */}
                    <div className="bg-emerald-800 text-white px-4 py-2 rounded shadow-lg border border-emerald-600/50 mx-auto transform -translate-y-2">
                        <div className="flex flex-col items-center">
                            <Crown size={24} className="text-yellow-400 mb-1" />
                            <span className="font-serif font-bold tracking-widest text-sm uppercase">TOURNAMENT</span>
                        </div>
                    </div>
                    <div className="text-[10px] text-white/70 font-mono rotate-180 md:rotate-0 writing-mode-vertical md:writing-mode-horizontal tracking-widest absolute right-2 top-12 md:static md:w-auto h-24 md:h-auto flex items-center">
                        {activeRound?.name.toUpperCase()} / PAIRINGS
                    </div>
                </div>

                {/* Pairings List */}
                <div className="space-y-3 mb-8">
                    {matches.map((match) => {
                        const isSelected = selectedMatchId === match.id;
                        const { status, text, diff } = getMatchStatus(match);
                        
                        return (
                            <div 
                                key={match.id}
                                onClick={() => setSelectedMatchId(match.id)}
                                className={`
                                    grid grid-cols-12 items-center bg-white shadow-lg cursor-pointer transition-all duration-300 transform
                                    ${isSelected ? 'scale-[1.02] ring-2 ring-yellow-500 z-10' : 'opacity-90 hover:opacity-100 hover:scale-[1.01]'}
                                `}
                            >
                                {/* Team 1 Players */}
                                <div className={`col-span-5 py-3 pr-2 text-right border-r-4 border-blue-600 relative
                                    ${status === 't1' ? 'bg-blue-50' : 'bg-gradient-to-l from-gray-50 to-white'}
                                `}>
                                    {status === 't1' && (
                                        <div className="absolute top-1/2 -translate-y-1/2 right-2 font-black text-blue-600/20 text-4xl pointer-events-none select-none">WIN</div>
                                    )}
                                    <div className="flex flex-col justify-center h-full relative z-10">
                                        {match.team1PlayerIds.map((pid: string) => (
                                            <div key={pid} className="font-bold text-slate-800 text-xs sm:text-sm uppercase tracking-wider truncate px-2">
                                                <span className="hidden sm:inline"> {getPlayer(pid)?.name.split(' ')[0]}</span>
                                                <span className="sm:hidden">{getPlayer(pid)?.name}</span>
                                                {getPlayer(pid)?.name.split(' ').pop()}
                                            </div>
                                        ))}
                                    </div>
                                    
                                    {/* Score Indicator for T1 */}
                                    {status === 't1' && (
                                        <div className="absolute top-0 bottom-0 right-0 w-16 bg-blue-100/80 flex items-center justify-center border-l border-blue-200">
                                            <span className="font-bold text-blue-700 text-sm whitespace-nowrap transform rotate-0">{diff} UP</span>
                                        </div>
                                    )}
                                </div>

                                {/* Center Badge (VS or THRU) */}
                                <div className="col-span-2 flex justify-center items-center relative h-full bg-white z-20">
                                    <div className="font-black text-slate-200 text-xl italic absolute z-0 opacity-20">VS</div>
                                    <div className="font-bold text-slate-800 text-[10px] z-10 bg-white px-1 py-0.5 rounded border border-slate-100 shadow-sm whitespace-nowrap min-w-[50px] text-center">
                                        {text}
                                    </div>
                                </div>

                                {/* Team 2 Players */}
                                <div className={`col-span-5 py-3 pl-2 text-left border-l-4 border-red-600 relative
                                    ${status === 't2' ? 'bg-red-50' : 'bg-gradient-to-r from-gray-50 to-white'}
                                `}>
                                    {/* Score Indicator for T2 (Left side of box) */}
                                    {status === 't2' && (
                                        <div className="absolute top-0 bottom-0 left-0 w-16 bg-red-100/80 flex items-center justify-center border-r border-red-200 z-20">
                                            <span className="font-bold text-red-700 text-sm whitespace-nowrap">{diff} UP</span>
                                        </div>
                                    )}

                                    {status === 't2' && (
                                        <div className="absolute top-1/2 -translate-y-1/2 left-2 font-black text-red-600/20 text-4xl pointer-events-none select-none">WIN</div>
                                    )}
                                    <div className={`flex flex-col justify-center h-full relative z-10 ${status === 't2' ? 'pl-16' : ''}`}> 
                                        {/* Add padding if score overlay is present on the left */}
                                        {match.team2PlayerIds.map((pid: string) => (
                                            <div key={pid} className="font-bold text-slate-800 text-xs sm:text-sm uppercase tracking-wider truncate px-2">
                                                <span className="sm:hidden">{getPlayer(pid)?.name}</span>
                                                <span className="hidden sm:inline">{getPlayer(pid)?.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Active Selection Photos */}
                {activeMatch && (
                    <div className="grid grid-cols-2 gap-8 mt-4 pt-4 border-t border-white/10">
                        {/* Team 1 Photos */}
                        <div className="flex justify-center items-end -space-x-4">
                            {activeMatch.team1PlayerIds.map((pid: string, idx: number) => {
                                const player = getPlayer(pid);
                                const img = getPlayerImage(pid, player?.avatar || '??');
                                return (
                                    <div key={pid} className={`relative transition-all duration-500 transform translate-y-0 ${idx === 1 ? 'z-10 -translate-x-2' : 'z-0 scale-95 opacity-80'}`}>
                                        <div className="w-20 h-24 sm:w-28 sm:h-32 overflow-hidden rounded-lg border-2 border-blue-500 shadow-2xl bg-gray-800">
                                            {img ? (
                                                <img src={img} alt={player?.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-white font-bold bg-slate-700">
                                                    {player?.avatar}
                                                </div>
                                            )}
                                        </div>
                                        <div className="absolute -bottom-3 left-1/2 transform -translate-x-1/2 bg-blue-600 text-white text-[9px] font-bold px-2 py-0.5 rounded shadow whitespace-nowrap z-20">
                                            {player?.name}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Team 2 Photos */}
                        <div className="flex justify-center items-end -space-x-4">
                             {activeMatch.team2PlayerIds.map((pid: string, idx: number) => {
                                const player = getPlayer(pid);
                                const img = getPlayerImage(pid, player?.avatar || '??');
                                return (
                                    <div key={pid} className={`relative transition-all duration-500 transform translate-y-0 ${idx === 0 ? 'z-10 translate-x-2' : 'z-0 scale-95 opacity-80'}`}>
                                        <div className="w-20 h-24 sm:w-28 sm:h-32 overflow-hidden rounded-lg border-2 border-red-500 shadow-2xl bg-gray-800">
                                            {img ? (
                                                <img src={img} alt={player?.name} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-white font-bold bg-slate-700">
                                                    {player?.avatar}
                                                </div>
                                            )}
                                        </div>
                                        <div className="absolute -bottom-3 left-1/2 transform -translate-x-1/2 bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 rounded shadow whitespace-nowrap z-20">
                                            {player?.name}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default function Leaderboard() {
  const { 
    rounds, 
    teams, 
    scores, 
    tournamentSetup, 
    activeRoundId, 
    invitations, 
    pairings, 
    roundStatus 
  } = useData();

  const [activeTab, setActiveTab] = useState("overall");

  // --- Determine Mode ---
  const isTournamentMode = tournamentSetup.status === 'active';
  const isRoundActive = activeRoundId && roundStatus[activeRoundId] === 'active';
  
  // If neither is active, show empty state
  if (!isTournamentMode && !isRoundActive) {
      return (
        <Layout>
            <div className="p-6 pt-8 pb-24 flex flex-col items-center justify-center min-h-[80vh] text-center space-y-6">
                <div className="bg-secondary/30 p-6 rounded-full">
                    <Trophy size={48} className="text-muted-foreground opacity-50" />
                </div>
                <div className="space-y-2 max-w-xs mx-auto">
                    <h1 className="text-2xl font-serif font-bold text-foreground">No Active Event</h1>
                    <p className="text-muted-foreground text-sm">
                        There is currently no active round or tournament in progress. Start a game to see the leaderboard.
                    </p>
                </div>
                
                <Link href="/play">
                    <Button size="lg" className="gap-2 font-bold shadow-lg hover:shadow-xl transition-all">
                        <PlayCircle size={20} />
                        Start a Round or Tournament
                    </Button>
                </Link>
            </div>
        </Layout>
      );
  }

  const headerTitle = isTournamentMode ? "Tournament Leaderboard" : "Round Leaderboard";
  
  // --- Filter Players ---
  const activePlayers = useMemo(() => {
    if (isTournamentMode) {
      const teamPlayerIds = new Set(teams.flatMap(t => t.playerIds));
      if (teamPlayerIds.size === 0) return MOCK_PLAYERS; 
      return MOCK_PLAYERS.filter(p => teamPlayerIds.has(p.id));
    } else {
      const currentRoundId = activeRoundId || rounds[0]?.id;
      const roundInvites = invitations[currentRoundId] || {};
      const acceptedIds = Object.keys(roundInvites).filter(pid => roundInvites[pid] === 'accepted');
      
      if (acceptedIds.length === 0) {
          return MOCK_PLAYERS; 
      }
      
      return MOCK_PLAYERS.filter(p => acceptedIds.includes(p.id));
    }
  }, [isTournamentMode, teams, invitations, activeRoundId, rounds]);

  // --- Match Logic (for Round Mode) ---
  const activeRoundMatches = pairings[activeRoundId] || [];
  const hasMatch = activeRoundMatches.length > 0;
  
  // Dynamic Match Prediction Data based on active scores
  const [winProbData, setWinProbData] = useState<any[]>([]);

  useEffect(() => {
      // Logic to generate graph data based on actual scores
      // 1. Check if any scores exist for the active match
      // If no scores, return flat line at start
      
      const activeMatch = activeRoundMatches[0]; // Assuming one match for now or just taking first
      if (!activeMatch) {
          // No match, default placeholder
          setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
          return;
      }

      // Check for scores
      const activeRound = rounds.find(r => r.id === activeRoundId);
      const course = MOCK_COURSES.find(c => c.id === activeRound?.courseId);
      
      if (!activeRound || !course) {
           setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
           return;
      }

      const allPlayers = [...activeMatch.team1PlayerIds, ...activeMatch.team2PlayerIds];
      
      // Calculate status hole by hole
      const dataPoints = [{ hole: 1, t1: 50, t2: 50, label: 'Start' }];
      let currentT1Prob = 50;
      let holesPlayed = 0;

      // Iterate 1-18
      for (let i = 1; i <= 18; i++) {
          // Check if hole is "completed" (any score entered? or all?)
          // Let's say if at least one person from each team has a score?
          // Or just anyone?
          
          let t1Score: number | null = null;
          let t2Score: number | null = null;
          
          // Get best score for T1
          const t1Scores = activeMatch.team1PlayerIds.map(pid => scores[`${activeRoundId}-${pid}-${i}`]).filter(s => s !== undefined);
          if (t1Scores.length > 0) t1Score = Math.min(...t1Scores);

          // Get best score for T2
          const t2Scores = activeMatch.team2PlayerIds.map(pid => scores[`${activeRoundId}-${pid}-${i}`]).filter(s => s !== undefined);
          if (t2Scores.length > 0) t2Score = Math.min(...t2Scores);

          if (t1Score !== null && t2Score !== null) {
              holesPlayed++;
              // Hole finished
              if (t1Score < t2Score) {
                  // T1 Win
                  currentT1Prob = Math.min(95, currentT1Prob + 5);
              } else if (t2Score < t1Score) {
                  // T2 Win
                  currentT1Prob = Math.max(5, currentT1Prob - 5);
              }
              // Tie = no change (or maintain momentum?) - let's keep it flat on ties

              dataPoints.push({
                  hole: i + 1, // Point is for the NEXT hole start or end of this one
                  t1: currentT1Prob,
                  t2: 100 - currentT1Prob,
                  label: `Hole ${i}`
              });
          } else {
              // Hole not played yet
              break;
          }
      }
      
      if (holesPlayed === 0) {
          // If no holes played, just show flat line at 50% for hole 1
          setWinProbData([{ hole: 1, t1: 50, t2: 50, label: 'Start' }]);
      } else {
          setWinProbData(dataPoints);
      }

  }, [activeRoundMatches, scores, activeRoundId, rounds]);

  const currentT1Prob = winProbData[winProbData.length - 1]?.t1 || 50;
  const currentT2Prob = winProbData[winProbData.length - 1]?.t2 || 50;

  // --- Helper to calculate total score and score to par ---
  const getPlayerStats = (playerId: string) => {
    let totalStrokes = 0;
    let currentTotalPar = 0;
    let pars = 0;
    let birdies = 0;

    const roundsToCount = isTournamentMode 
        ? rounds.filter(r => r.gameType !== 'Captains Choice') 
        : rounds.filter(r => r.id === activeRoundId);

    roundsToCount.forEach(round => {
        const course = MOCK_COURSES.find(c => c.id === round.courseId);
        if (!course) return;

        course.holes.forEach(hole => {
            const scoreKey = `${round.id}-${playerId}-${hole.number}`;
            const score = scores[scoreKey];
            
            if (score !== undefined) {
                totalStrokes += score;
                currentTotalPar += hole.par;
                
                if (score === hole.par) pars++;
                if (score < hole.par) birdies++;
            }
        });
    });

    const scoreToPar = totalStrokes - currentTotalPar;
    return { totalStrokes, scoreToPar, pars, birdies };
  };

  const sortedPlayers = [...activePlayers].map(player => {
    const stats = getPlayerStats(player.id);
    return { ...player, ...stats };
  }).sort((a, b) => a.scoreToPar - b.scoreToPar);

  // --- Team Leaderboard Logic (Tournament Mode Only?) ---
  const calculateTeamRoundScore = (team: typeof teams[0], round: typeof rounds[0]) => {
    const course = MOCK_COURSES.find(c => c.id === round.courseId);
    if (!course) return 0;
    
    let totalScore = 0;
    
    for (let i = 1; i <= 18; i++) {
        const hole = course.holes.find(h => h.number === i);
        const par = hole ? hole.par : 4;
        
        const p1Key = `${round.id}-${team.playerIds[0]}-${i}`;
        const p2Key = `${round.id}-${team.playerIds[1]}-${i}`;

        const p1Score = scores[p1Key] || par;
        const p2Score = scores[p2Key] || par;

        if (round.gameType === '2v2') {
            totalScore += (p1Score + p2Score);
        } else if (round.gameType === 'Captains Choice') {
            totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Two Ball') {
             totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Stroke Play') {
             return 0; 
        } else {
             totalScore += (p1Score + p2Score);
        }
    }
    return totalScore;
  };

  const teamPoints = teams.map(team => ({ ...team, points: 0 }));
  if (isTournamentMode) {
      rounds.forEach(round => {
          const roundResults = teams.map(team => ({
              id: team.id,
              score: calculateTeamRoundScore(team, round)
          })).sort((a, b) => a.score - b.score);

          if (roundResults[0]) teamPoints.find(t => t.id === roundResults[0].id)!.points += 7;
          if (roundResults[1]) teamPoints.find(t => t.id === roundResults[1].id)!.points += 5;
          if (roundResults[2]) teamPoints.find(t => t.id === roundResults[2].id)!.points += 3;
          if (roundResults[3]) teamPoints.find(t => t.id === roundResults[3].id)!.points += 1;
      });
  }
  const sortedTeams = [...teamPoints].sort((a, b) => b.points - a.points);
  const leaderPoints = sortedTeams[0]?.points || 0;

  return (
    <Layout>
      <div className="p-6 pt-8 pb-24">
        <div className="flex justify-between items-end mb-6">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary">{headerTitle}</h1>
            <p className="text-muted-foreground text-sm">
                {isTournamentMode ? "Tournament Standings" : (rounds.find(r => r.id === activeRoundId)?.name || "Current Round")}
            </p>
          </div>
          <Badge variant="outline" className="bg-white border-primary text-primary">Live Updates</Badge>
        </div>

        <Tabs defaultValue="overall" className="w-full" onValueChange={setActiveTab}>
          <TabsList className="w-full flex overflow-x-auto bg-secondary/50 p-1 mb-6 rounded-xl no-scrollbar">
            <TabsTrigger 
              value="overall" 
              className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
            >
              Overall
            </TabsTrigger>
            
            {isTournamentMode && (
                <TabsTrigger 
                  value="team" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
                >
                  Team
                </TabsTrigger>
            )}

            {!isTournamentMode && hasMatch && (
                <TabsTrigger 
                  value="match" 
                  className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
                >
                  Match
                </TabsTrigger>
            )}

            {isTournamentMode && rounds.map((round) => (
              <TabsTrigger 
                key={round.id} 
                value={round.id}
                className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium whitespace-nowrap"
              >
                {round.name}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overall" className="space-y-3 mt-0">
            <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
              <div className="col-span-1 text-center">#</div>
              <div className="col-span-7">Player</div>
              <div className="col-span-2 text-center">Tot</div>
              <div className="col-span-2 text-right">Par</div>
            </div>

            {sortedPlayers.length > 0 ? (
                sortedPlayers.map((player, index) => (
                  <div 
                    key={player.id} 
                    className={`
                      grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border
                      transform transition-all hover:scale-[1.01] hover:shadow-md
                      ${index === 0 ? 'border-accent border-2' : ''}
                    `}
                  >
                    <div className="col-span-1 text-center font-bold text-muted-foreground">
                      {index + 1}
                    </div>
                    <div className="col-span-7 flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-primary ring-2 ring-white">
                        {player.avatar}
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-sm">{player.name}</p>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span className="text-green-600 font-medium">{player.birdies} Birdies</span>
                          <span>•</span>
                          <span className="text-blue-600 font-medium">{player.pars} Pars</span>
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 text-center font-medium text-foreground">
                      {player.totalStrokes > 0 ? player.totalStrokes : '-'}
                    </div>
                    <div className={`col-span-2 text-right font-bold ${player.scoreToPar < 0 ? 'text-red-500' : player.scoreToPar > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {player.totalStrokes === 0 ? 'E' : (player.scoreToPar === 0 ? 'E' : player.scoreToPar > 0 ? `+${player.scoreToPar}` : player.scoreToPar)}
                    </div>
                  </div>
                ))
            ) : (
                <div className="text-center py-12 text-muted-foreground">
                    No active players found for this event.
                </div>
            )}
          </TabsContent>

          <TabsContent value="team" className="space-y-3 mt-0">
             <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
               <div className="col-span-2 text-center">Rank</div>
               <div className="col-span-6">Team</div>
               <div className="col-span-4 text-right">Points</div>
             </div>

             {sortedTeams.map((team, index) => {
                const pointsBehind = leaderPoints - team.points;
                return (
                  <div 
                    key={team.id} 
                    className={`
                      grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border
                      transform transition-all hover:scale-[1.01] hover:shadow-md
                      ${index === 0 ? 'border-accent border-2' : ''}
                    `}
                  >
                    <div className="col-span-2 flex justify-center">
                       {index === 0 ? (
                          <Trophy size={20} className="text-yellow-500" />
                       ) : (
                          <span className="font-bold text-muted-foreground">{index + 1}</span>
                       )}
                    </div>
                    <div className="col-span-6">
                       <p className="font-bold text-foreground text-sm">{team.name}</p>
                       <div className="flex -space-x-1 mt-1">
                          {team.playerIds.map(pid => {
                             const p = MOCK_PLAYERS.find(pl => pl.id === pid);
                             return p ? (
                               <div key={pid} className="h-5 w-5 rounded-full bg-secondary border border-white flex items-center justify-center text-[9px] font-bold text-primary" title={p.name}>
                                  {p.avatar}
                               </div>
                             ) : null;
                          })}
                       </div>
                    </div>
                    <div className="col-span-4 text-right">
                       <span className="text-lg font-bold text-foreground">{team.points}</span>
                       <span className="text-xs text-muted-foreground ml-1">pts</span>
                       {index > 0 && (
                         <div className="text-[10px] text-muted-foreground">-{pointsBehind}</div>
                       )}
                    </div>
                  </div>
                );
             })}
             
             <div className="mt-4 p-3 bg-secondary/30 rounded-lg border border-secondary">
                <p className="text-xs text-muted-foreground text-center">
                   Points awarded per round: 1st (7), 2nd (5), 3rd (3), 4th (1)
                </p>
             </div>
          </TabsContent>

          <TabsContent value="match" className="space-y-6 mt-0">
                <Card className="overflow-hidden border-border shadow-sm">
                    <CardContent className="p-0">
                        <div className="bg-primary p-3 flex justify-between items-center text-primary-foreground">
                            <span className="font-bold flex items-center gap-2">
                                <Users size={18} />
                                Active Match
                            </span>
                            <span className="text-xs opacity-80">
                                {rounds.find(r => r.id === activeRoundId)?.gameType}
                            </span>
                        </div>
                        <div className="divide-y divide-border">
                             {teams.map((team, idx) => (
                                <div key={team.id} className="flex justify-between items-center p-3 text-sm bg-card">
                                   <div className="flex items-center gap-3">
                                      <div className={`font-mono text-xs font-bold w-4 text-center ${idx === 0 ? 'text-accent-foreground' : 'text-muted-foreground'}`}>
                                        {idx + 1}
                                      </div>
                                      <div>
                                         <span className="font-bold text-foreground">{team.name}</span>
                                      </div>
                                   </div>
                                   <div className="font-bold text-foreground">
                                      {/* Logic for current match status */}
                                      {currentT1Prob === 50 ? 'TIED' : 
                                         (idx === 0 && currentT1Prob > 50) ? `UP ${Math.round((currentT1Prob - 50)/5)}` :
                                         (idx === 1 && currentT2Prob > 50) ? `UP ${Math.round((currentT2Prob - 50)/5)}` : 
                                         '-'}
                                   </div>
                                </div>
                             ))}
                        </div>
                    </CardContent>
                </Card>

                {/* New Pairings Box Component */}
                {activeRoundMatches.length > 0 && (
                    <PairingsBox matches={activeRoundMatches} activeRound={rounds.find(r => r.id === activeRoundId)} scores={scores} />
                )}

                <div className="space-y-2">
                    <div className="flex justify-between items-center px-1">
                        <div className="flex items-center gap-2">
                            <TrendingUp size={18} className="text-accent-foreground" />
                            <h2 className="text-lg font-serif font-semibold">Match Prediction</h2>
                        </div>
                    </div>
                    <Card className="bg-[#1e293b] border-none shadow-lg overflow-hidden text-white">
                        <CardContent className="p-4">
                            <div className="flex justify-between items-center mb-6">
                                <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                        <span className="font-bold text-blue-400 text-xs">T1</span>
                                   </div>
                                   <div>
                                        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest mb-0.5">Team 1</p>
                                        <h3 className="text-2xl font-bold text-white">{currentT1Prob.toFixed(0)}%</h3>
                                   </div>
                                </div>
                                <div className="flex items-center gap-3 text-right">
                                    <div>
                                        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest mb-0.5">Team 2</p>
                                        <h3 className="text-2xl font-bold text-white">{currentT2Prob.toFixed(0)}%</h3>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                        <span className="font-bold text-red-400 text-xs">T2</span>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="h-[200px] w-full mt-2 relative">
                                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20">
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                    <div className="w-full border-t border-dashed border-gray-500"></div>
                                </div>

                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={winProbData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="colorT1" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#007AFF" stopOpacity={0.2}/>
                                                <stop offset="95%" stopColor="#007AFF" stopOpacity={0}/>
                                            </linearGradient>
                                            <linearGradient id="colorT2" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#FF3B30" stopOpacity={0.2}/>
                                                <stop offset="95%" stopColor="#FF3B30" stopOpacity={0}/>
                                            </linearGradient>
                                        </defs>
                                        <XAxis 
                                            dataKey="hole" 
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#94a3b8', fontSize: 10 }}
                                            domain={[1, 18]}
                                            type="number"
                                            ticks={[1, 9, 18]}
                                            interval={0}
                                            dy={10}
                                            tickFormatter={(value) => value === 1 ? `Hole ${value}` : value}
                                        />
                                        <YAxis 
                                            orientation="right"
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#94a3b8', fontSize: 10 }}
                                            domain={[0, 100]} 
                                            ticks={[0, 25, 50, 75, 100]}
                                            tickFormatter={(value) => `${value}%`}
                                        />
                                        <Tooltip 
                                            cursor={{ stroke: '#64748b', strokeWidth: 1, strokeDasharray: '4 4' }}
                                            content={({ active, payload }) => {
                                                if (active && payload && payload.length) {
                                                    return (
                                                        <div className="bg-[#1e293b] border border-slate-700 p-3 rounded-lg shadow-2xl text-xs min-w-[140px]">
                                                            <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-700">
                                                                <span className="font-medium text-slate-400">{payload[0].payload.label}</span>
                                                            </div>
                                                            <div className="space-y-1.5">
                                                                <div className="flex justify-between items-center">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <div className="w-2 h-2 rounded-full bg-[#007AFF]"></div>
                                                                        <span className="text-slate-300">Team 1</span>
                                                                    </div>
                                                                    <span className="font-mono font-bold text-white">{payload[0].value}%</span>
                                                                </div>
                                                                <div className="flex justify-between items-center">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <div className="w-2 h-2 rounded-full bg-[#FF3B30]"></div>
                                                                        <span className="text-slate-300">Team 2</span>
                                                                    </div>
                                                                    <span className="font-mono font-bold text-white">{payload[1].value}%</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                }
                                                return null;
                                            }}
                                        />
                                        <ReferenceLine y={50} stroke="#475569" strokeDasharray="3 3" />
                                        <Area 
                                            type="stepAfter" 
                                            dataKey="t1" 
                                            stroke="#007AFF" 
                                            strokeWidth={2}
                                            fill="url(#colorT1)" 
                                            animationDuration={500}
                                            activeDot={{ r: 4, fill: '#007AFF', stroke: '#fff', strokeWidth: 2 }}
                                            isAnimationActive={false}
                                        />
                                        <Area 
                                            type="stepAfter" 
                                            dataKey="t2" 
                                            stroke="#FF3B30" 
                                            strokeWidth={2}
                                            fill="url(#colorT2)" 
                                            animationDuration={500}
                                            activeDot={{ r: 4, fill: '#FF3B30', stroke: '#fff', strokeWidth: 2 }}
                                            isAnimationActive={false}
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>

                                {winProbData.length > 0 && (
                                        <div className="absolute right-[50px] top-0 bottom-[20px] pointer-events-none" style={{ width: '1px' }}>
                                           <div 
                                             className="absolute right-0 translate-x-1/2 flex items-center transition-all duration-500"
                                             style={{ 
                                                 bottom: `${currentT1Prob}%`,
                                                 zIndex: currentT1Prob > currentT2Prob ? 20 : 10
                                             }}
                                           >
                                              <div className="bg-[#007AFF] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-lg border border-white/20 whitespace-nowrap">
                                                 {currentT1Prob.toFixed(0)}%
                                              </div>
                                           </div>
                                           <div 
                                             className="absolute right-0 translate-x-1/2 flex items-center transition-all duration-500"
                                             style={{ 
                                                 bottom: `${currentT2Prob}%`,
                                                 zIndex: currentT2Prob > currentT1Prob ? 20 : 10
                                             }}
                                           >
                                              <div className="bg-[#FF3B30] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-lg border border-white/20 whitespace-nowrap">
                                                 {currentT2Prob.toFixed(0)}%
                                              </div>
                                           </div>
                                        </div>
                                    )}
                            </div>
                        </CardContent>
                    </Card>
                </div>
          </TabsContent>

          {isTournamentMode && rounds.map(round => {
            if (round.gameType === 'Captains Choice') {
              const roundTeamScores = teams.map(team => ({
                 id: team.id,
                 name: team.name,
                 playerIds: team.playerIds,
                 score: calculateTeamRoundScore(team, round)
              })).sort((a, b) => a.score - b.score);

              const roundLeaderScore = roundTeamScores[0]?.score || 0;

              return (
                <TabsContent key={round.id} value={round.id} className="space-y-3 mt-0">
                   <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                     <div className="col-span-2 text-center">Rank</div>
                     <div className="col-span-6">Team</div>
                     <div className="col-span-4 text-right">Score</div>
                   </div>

                   {roundTeamScores.map((team, index) => {
                      const strokesBehind = team.score - roundLeaderScore;
                      return (
                        <div 
                          key={team.id} 
                          className={`
                            grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border
                            transform transition-all hover:scale-[1.01] hover:shadow-md
                            ${index === 0 ? 'border-accent border-2' : ''}
                          `}
                        >
                          <div className="col-span-2 flex justify-center">
                             {index === 0 ? (
                                <Trophy size={20} className="text-yellow-500" />
                             ) : (
                                <span className="font-bold text-muted-foreground">{index + 1}</span>
                             )}
                          </div>
                          <div className="col-span-6">
                             <p className="font-bold text-foreground text-sm">{team.name}</p>
                             <div className="flex -space-x-1 mt-1">
                                {team.playerIds.map(pid => {
                                   const p = MOCK_PLAYERS.find(pl => pl.id === pid);
                                   return p ? (
                                     <div key={pid} className="h-5 w-5 rounded-full bg-secondary border border-white flex items-center justify-center text-[9px] font-bold text-primary" title={p.name}>
                                        {p.avatar}
                                     </div>
                                   ) : null;
                                })}
                             </div>
                          </div>
                          <div className="col-span-4 text-right">
                             <span className="text-lg font-bold text-foreground">{team.score > 0 ? team.score : 'E'}</span>
                             <span className="text-xs text-muted-foreground ml-1">
                               {index > 0 && strokesBehind > 0 ? `(+${strokesBehind})` : ''}
                             </span>
                          </div>
                        </div>
                      );
                   })}
                   <div className="mt-4 p-3 bg-secondary/30 rounded-lg border border-secondary text-center">
                      <p className="text-xs text-muted-foreground">
                         Format: {round.gameType} (Team Scramble)
                      </p>
                   </div>
                </TabsContent>
              );
            }

            return (
            <TabsContent key={round.id} value={round.id} className="space-y-3 mt-0">
               <div className="text-center py-12 bg-white/50 rounded-xl border border-dashed border-border">
                 <p className="text-muted-foreground">Scorecard data for {round.name}...</p>
                 <div className="mt-4 space-y-3 px-0 opacity-50 grayscale hover:grayscale-0 transition-all">
                    {sortedPlayers.slice(0,3).map((player, index) => (
                       <div key={player.id} className="grid grid-cols-12 gap-2 p-4 items-center bg-card rounded-xl shadow-sm border border-border">
                          <div className="col-span-1 text-center font-bold">{index + 1}</div>
                          <div className="col-span-7 font-medium">{player.name}</div>
                          <div className="col-span-4 text-right text-muted-foreground">Pending...</div>
                       </div>
                    ))}
                 </div>
               </div>
            </TabsContent>
            );
          })}
        </Tabs>
      </div>
    </Layout>
  );
}
