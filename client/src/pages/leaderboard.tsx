import React, { useState } from 'react';
import Layout from '@/components/layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MOCK_PLAYERS, MOCK_SCORES, MOCK_COURSE, MOCK_COURSES } from '@/lib/mockData';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronUp, Minus, Users, Trophy } from 'lucide-react';
import { useData } from '@/lib/dataContext';

export default function Leaderboard() {
  const { rounds, teams } = useData();
  const [activeTab, setActiveTab] = useState("overall");

  // Helper to calculate total score and score to par
  const getPlayerStats = (playerId: string, roundId?: string) => {
    // Filter out Captain's Choice rounds
    const captainsChoiceCourseIds = rounds
      .filter(r => r.gameType === 'Captains Choice')
      .map(r => r.courseId);

    const playerScores = MOCK_SCORES.filter(s => 
      s.playerId === playerId && 
      !captainsChoiceCourseIds.includes(s.courseId || '')
    );
    
    const totalStrokes = playerScores.reduce((acc, curr) => acc + curr.strokes, 0);
    
    // Calculate total par ONLY for non-Captain's Choice rounds
    const validCourses = rounds
       .filter(r => r.gameType !== 'Captains Choice')
       .map(r => r.courseId);
    
    const validRoundsCount = validCourses.length;
    // If no scores recorded for this player, treat as not started (0 strokes, 0 par)
    // Or if we want "E" (Even), we can leave scoreToPar as 0.
    // But if totalStrokes is 0 and validRoundsCount > 0, math gives negative.
    // We should check if the player has ANY scores.
    
    if (totalStrokes === 0 && playerScores.length === 0) {
        return { totalStrokes: 0, scoreToPar: 0, pars: 0, birdies: 0 };
    }

    const totalPar = validRoundsCount * 72; // Approximation for mock

    const scoreToPar = totalStrokes - totalPar;

    // Calculate Pars and Birdies
    let pars = 0;
    let birdies = 0;

    playerScores.forEach(score => {
        const course = MOCK_COURSES.find(c => c.id === score.courseId);
        if (course) {
            const hole = course.holes.find(h => h.number === score.holeNumber);
            if (hole) {
                if (score.strokes === hole.par) pars++;
                if (score.strokes < hole.par) birdies++;
            }
        }
    });

    return { totalStrokes, scoreToPar, pars, birdies };
  };

  const sortedPlayers = [...MOCK_PLAYERS].map(player => {
    const stats = getPlayerStats(player.id);
    return { ...player, ...stats };
  }).sort((a, b) => a.scoreToPar - b.scoreToPar);

  // --- Team Leaderboard Logic ---
  const calculateTeamRoundScore = (team: typeof teams[0], round: typeof rounds[0]) => {
    const courseId = round.courseId;
    const roundScores = MOCK_SCORES.filter(s => s.courseId === courseId);
    
    let totalScore = 0;
    
    // We iterate 18 holes
    for (let i = 1; i <= 18; i++) {
        const p1Score = roundScores.find(s => s.playerId === team.playerIds[0] && s.holeNumber === i)?.strokes || 0;
        const p2Score = roundScores.find(s => s.playerId === team.playerIds[1] && s.holeNumber === i)?.strokes || 0;

        if (round.gameType === '2v2') {
            // Low score of the team
            totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Captains Choice') {
             // Scramble - usually best shot, effectively best score for scorecard purposes in mock
            totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Two Ball') {
             // "Total number of strokes on each hole for each team"
             totalScore += (p1Score + p2Score);
        } else {
             // Default fallback
             totalScore += (p1Score + p2Score);
        }
    }
    return totalScore;
  };

  // Calculate points for each team across all rounds
  const teamPoints = teams.map(team => ({ ...team, points: 0 }));

  rounds.forEach(round => {
      // Calculate score for this round for all teams
      const roundResults = teams.map(team => ({
          id: team.id,
          score: calculateTeamRoundScore(team, round)
      })).sort((a, b) => a.score - b.score); // Lower score is better in golf

      // Award points: 7, 5, 3, 1
      if (roundResults[0]) teamPoints.find(t => t.id === roundResults[0].id)!.points += 7;
      if (roundResults[1]) teamPoints.find(t => t.id === roundResults[1].id)!.points += 5;
      if (roundResults[2]) teamPoints.find(t => t.id === roundResults[2].id)!.points += 3;
      if (roundResults[3]) teamPoints.find(t => t.id === roundResults[3].id)!.points += 1;
  });

  // Sort teams by points (Higher is better)
  const sortedTeams = [...teamPoints].sort((a, b) => b.points - a.points);
  const leaderPoints = sortedTeams[0]?.points || 0;

  return (
    <Layout>
      <div className="p-6 pt-8">
        <div className="flex justify-between items-end mb-6">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary">Leaderboard</h1>
            <p className="text-muted-foreground text-sm">Tournament Standings</p>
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
            <TabsTrigger 
              value="team" 
              className="flex-1 min-w-[80px] rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary font-medium"
            >
              Team
            </TabsTrigger>
            {rounds.map((round) => (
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
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
              <div className="col-span-1 text-center">#</div>
              <div className="col-span-7">Player</div>
              <div className="col-span-2 text-center">Tot</div>
              <div className="col-span-2 text-right">Par</div>
            </div>

            {sortedPlayers.map((player, index) => (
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
                      <span>{player.handicap} HCP</span>
                      <span>•</span>
                      <span className="text-green-600 font-medium">{player.birdies} Birdies</span>
                      <span>•</span>
                      <span className="text-blue-600 font-medium">{player.pars} Pars</span>
                    </div>
                  </div>
                </div>
                <div className="col-span-2 text-center font-medium text-foreground">
                  {player.totalStrokes}
                </div>
                <div className={`col-span-2 text-right font-bold ${player.scoreToPar < 0 ? 'text-red-500' : player.scoreToPar > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {player.scoreToPar === 0 ? 'E' : player.scoreToPar > 0 ? `+${player.scoreToPar}` : player.scoreToPar}
                </div>
              </div>
            ))}
          </TabsContent>

          {/* Team Leaderboard Tab Content */}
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

          {/* Placeholder for Round Tabs - would normally filter data */}
          {rounds.map(round => (
            <TabsContent key={round.id} value={round.id} className="space-y-3 mt-0">
               <div className="text-center py-12 bg-white/50 rounded-xl border border-dashed border-border">
                 <p className="text-muted-foreground">Scorecard data for {round.name}...</p>
                 {/* Reusing the same list for visual demo, but in real app would be filtered */}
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
          ))}
        </Tabs>
      </div>
    </Layout>
  );
}
