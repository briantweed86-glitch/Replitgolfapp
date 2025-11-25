import React, { useState } from 'react';
import Layout from '@/components/layout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MOCK_PLAYERS, MOCK_SCORES, MOCK_COURSE, MOCK_COURSES } from '@/lib/mockData';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronUp, Minus, Users, Trophy } from 'lucide-react';
import { useData } from '@/lib/dataContext';

export default function Leaderboard() {
  const { rounds, teams, scores } = useData();
  const [activeTab, setActiveTab] = useState("overall");

  // Helper to calculate total score and score to par
  const getPlayerStats = (playerId: string) => {
    let totalStrokes = 0;
    let pars = 0;
    let birdies = 0;
    let validRoundsCount = 0;

    rounds.forEach(round => {
        // Filter out Captain's Choice rounds
        if (round.gameType === 'Captains Choice') return;
        
        const course = MOCK_COURSES.find(c => c.id === round.courseId);
        if (!course) return;

        validRoundsCount++;

        // Iterate through holes for this round/course
        course.holes.forEach(hole => {
            const scoreKey = `${round.id}-${playerId}-${hole.number}`;
            const score = scores[scoreKey];
            
            if (score !== undefined) {
                totalStrokes += score;
                
                if (score === hole.par) pars++;
                if (score < hole.par) birdies++;
            }
        });
    });

    const totalPar = validRoundsCount * 72; // Approximation: 18 * 4 (assuming par 72)
    const scoreToPar = totalStrokes - totalPar;

    return { totalStrokes, scoreToPar, pars, birdies };
  };

  const sortedPlayers = [...MOCK_PLAYERS].map(player => {
    const stats = getPlayerStats(player.id);
    return { ...player, ...stats };
  }).sort((a, b) => a.scoreToPar - b.scoreToPar);

  // --- Team Leaderboard Logic ---
  const calculateTeamRoundScore = (team: typeof teams[0], round: typeof rounds[0]) => {
    const course = MOCK_COURSES.find(c => c.id === round.courseId);
    if (!course) return 0;
    
    let totalScore = 0;
    
    // We iterate 18 holes
    for (let i = 1; i <= 18; i++) {
        const hole = course.holes.find(h => h.number === i);
        const par = hole ? hole.par : 4;
        
        const p1Key = `${round.id}-${team.playerIds[0]}-${i}`;
        const p2Key = `${round.id}-${team.playerIds[1]}-${i}`;

        const p1Score = scores[p1Key] || par;
        const p2Score = scores[p2Key] || par;

        if (round.gameType === '2v2') {
            // Both scores for the team added together
            totalScore += (p1Score + p2Score);
        } else if (round.gameType === 'Captains Choice') {
             // Scramble - best score by the team is the taken score. Running score.
            totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Two Ball') {
             // Best score of the team per hole (Best Ball)
             totalScore += Math.min(p1Score, p2Score);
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

          {/* Round Tabs */}
          {rounds.map(round => {
            // For Captains Choice, show Team Leaderboard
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

            // For other rounds, keep placeholder for now or could expand later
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
