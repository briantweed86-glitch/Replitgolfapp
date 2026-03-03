import type { BetType } from './dataContext';

export interface CaddySuggestion {
  id: string;
  type: 'bet' | 'funds';
  targetPlayerId?: string;
  targetPlayerName?: string;
  holeNumber?: number;
  betType?: BetType;
  amount?: number;
  reasoning: string;
  timestamp: number;
}

interface PlayerTrend {
  playerId: string;
  name: string;
  recentScores: number[];
  recentPars: number[];
  totalOverPar: number;
  holesPlayed: number;
  last3Trend: number;
  last5Trend: number;
  bogeyStreak: number;
  hotStreak: boolean;
  coldStreak: boolean;
}

interface CaddyContext {
  currentUserId: string;
  activeRoundId: string;
  scores: Record<string, number>;
  courseHoles: Array<{ number: number; par: number }>;
  players: Array<{ id: string; name: string }>;
  funds: Record<string, number>;
  existingBets: Array<{ initiatorId: string; targetId: string; holeNumber: number; type: string; amount: number; status: string }>;
  playerHoles: Record<string, number>;
  roundStatus: string;
}

function getPlayerTrend(ctx: CaddyContext, playerId: string, playerName: string): PlayerTrend {
  const recentScores: number[] = [];
  const recentPars: number[] = [];
  let totalOverPar = 0;
  let holesPlayed = 0;

  for (let h = 1; h <= 18; h++) {
    const key = `${ctx.activeRoundId}-${playerId}-${h}`;
    const score = ctx.scores[key];
    if (score !== undefined) {
      const hole = ctx.courseHoles.find(ch => ch.number === h);
      if (hole) {
        recentScores.push(score);
        recentPars.push(hole.par);
        totalOverPar += score - hole.par;
        holesPlayed++;
      }
    }
  }

  const last3Scores = recentScores.slice(-3);
  const last3Pars = recentPars.slice(-3);
  let last3Trend = 0;
  for (let i = 0; i < last3Scores.length; i++) {
    last3Trend += last3Scores[i] - last3Pars[i];
  }

  const last5Scores = recentScores.slice(-5);
  const last5Pars = recentPars.slice(-5);
  let last5Trend = 0;
  for (let i = 0; i < last5Scores.length; i++) {
    last5Trend += last5Scores[i] - last5Pars[i];
  }

  let bogeyStreak = 0;
  for (let i = recentScores.length - 1; i >= 0; i--) {
    if (recentScores[i] > recentPars[i]) {
      bogeyStreak++;
    } else {
      break;
    }
  }

  const hotStreak = last3Scores.length >= 3 && last3Trend <= -1;
  const coldStreak = last3Scores.length >= 3 && last3Trend >= 3;

  return {
    playerId,
    name: playerName,
    recentScores,
    recentPars,
    totalOverPar,
    holesPlayed,
    last3Trend,
    last5Trend,
    bogeyStreak,
    hotStreak,
    coldStreak,
  };
}

function getNextUnplayedHole(ctx: CaddyContext, playerId: string): number | null {
  for (let h = 1; h <= 18; h++) {
    const key = `${ctx.activeRoundId}-${playerId}-${h}`;
    if (ctx.scores[key] === undefined) return h;
  }
  return null;
}

function getUserAverageBetAmount(ctx: CaddyContext): number {
  const userBets = ctx.existingBets.filter(
    b => (b.initiatorId === ctx.currentUserId || b.targetId === ctx.currentUserId) && b.status !== 'rejected'
  );
  if (userBets.length === 0) return 5;
  const avg = userBets.reduce((sum, b) => sum + b.amount, 0) / userBets.length;
  return Math.round(avg / 5) * 5 || 5;
}

function hasExistingBet(ctx: CaddyContext, targetId: string, holeNumber: number, betType: string): boolean {
  return ctx.existingBets.some(b =>
    b.holeNumber === holeNumber &&
    b.type === betType &&
    b.status !== 'rejected' &&
    b.status !== 'void' &&
    ((b.initiatorId === ctx.currentUserId && b.targetId === targetId) ||
     (b.initiatorId === targetId && b.targetId === ctx.currentUserId))
  );
}

export function generateCaddySuggestions(ctx: CaddyContext): CaddySuggestion[] {
  if (ctx.roundStatus !== 'active') return [];

  const suggestions: CaddySuggestion[] = [];
  const userBalance = ctx.funds[ctx.currentUserId] || 0;
  const avgBetAmount = getUserAverageBetAmount(ctx);
  const nextHole = getNextUnplayedHole(ctx, ctx.currentUserId);

  if (!nextHole) return [];

  const userTrend = getPlayerTrend(ctx, ctx.currentUserId, 'You');
  if (userTrend.holesPlayed < 2) return [];

  const otherPlayers = ctx.players.filter(p => p.id !== ctx.currentUserId);
  const otherTrends = otherPlayers.map(p => getPlayerTrend(ctx, p.id, p.name));

  const playableTrends = otherTrends.filter(t => t.holesPlayed >= 2);
  if (playableTrends.length === 0) return [];

  const nextHoleData = ctx.courseHoles.find(h => h.number === nextHole);
  if (!nextHoleData) return [];

  for (const opponent of playableTrends) {
    if (opponent.coldStreak && !userTrend.coldStreak) {
      const betAmount = Math.min(avgBetAmount, userBalance);
      if (betAmount <= 0) continue;
      if (hasExistingBet(ctx, opponent.playerId, nextHole, 'hole_score')) continue;

      suggestions.push({
        id: `caddy-${Date.now()}-cold-${opponent.playerId}-${nextHole}`,
        type: 'bet',
        targetPlayerId: opponent.playerId,
        targetPlayerName: opponent.name,
        holeNumber: nextHole,
        betType: 'hole_score',
        amount: betAmount,
        reasoning: `${opponent.name} has bogeyed ${opponent.bogeyStreak} in a row. Bet on yourself!`,
        timestamp: Date.now(),
      });
    }

    if (userTrend.hotStreak && !opponent.hotStreak) {
      const betAmount = Math.min(avgBetAmount, userBalance);
      if (betAmount <= 0) continue;
      if (hasExistingBet(ctx, opponent.playerId, nextHole, 'hole_score')) continue;
      if (suggestions.some(s => s.targetPlayerId === opponent.playerId && s.holeNumber === nextHole)) continue;

      suggestions.push({
        id: `caddy-${Date.now()}-hot-${opponent.playerId}-${nextHole}`,
        type: 'bet',
        targetPlayerId: opponent.playerId,
        targetPlayerName: opponent.name,
        holeNumber: nextHole,
        betType: 'hole_score',
        amount: betAmount,
        reasoning: `You're playing hot — under par on your last 3 holes. Capitalize!`,
        timestamp: Date.now(),
      });
    }

    if (opponent.last5Trend >= 4 && userTrend.last5Trend <= 1) {
      const betAmount = Math.min(avgBetAmount, userBalance);
      if (betAmount <= 0) continue;
      if (hasExistingBet(ctx, opponent.playerId, nextHole, 'hole_score')) continue;
      if (suggestions.some(s => s.targetPlayerId === opponent.playerId && s.holeNumber === nextHole)) continue;

      suggestions.push({
        id: `caddy-${Date.now()}-trend-${opponent.playerId}-${nextHole}`,
        type: 'bet',
        targetPlayerId: opponent.playerId,
        targetPlayerName: opponent.name,
        holeNumber: nextHole,
        betType: 'hole_score',
        amount: betAmount,
        reasoning: `${opponent.name} is +${opponent.last5Trend} over the last 5 holes. You're trending better.`,
        timestamp: Date.now(),
      });
    }

    if (nextHoleData.par === 3 && userTrend.totalOverPar < opponent.totalOverPar) {
      const betAmount = Math.min(avgBetAmount, userBalance);
      if (betAmount <= 0) continue;
      if (hasExistingBet(ctx, opponent.playerId, nextHole, 'closest_pin')) continue;
      if (suggestions.some(s => s.targetPlayerId === opponent.playerId && s.holeNumber === nextHole)) continue;

      suggestions.push({
        id: `caddy-${Date.now()}-pin-${opponent.playerId}-${nextHole}`,
        type: 'bet',
        targetPlayerId: opponent.playerId,
        targetPlayerName: opponent.name,
        holeNumber: nextHole,
        betType: 'closest_pin',
        amount: betAmount,
        reasoning: `Par 3 coming up. You're outplaying ${opponent.name} — try a closest to pin bet.`,
        timestamp: Date.now(),
      });
    }

    if (nextHoleData.par === 5 && userTrend.totalOverPar < opponent.totalOverPar) {
      const betAmount = Math.min(avgBetAmount, userBalance);
      if (betAmount <= 0) continue;
      if (hasExistingBet(ctx, opponent.playerId, nextHole, 'drive')) continue;
      if (suggestions.some(s => s.targetPlayerId === opponent.playerId && s.holeNumber === nextHole && s.betType === 'drive')) continue;

      suggestions.push({
        id: `caddy-${Date.now()}-drive-${opponent.playerId}-${nextHole}`,
        type: 'bet',
        targetPlayerId: opponent.playerId,
        targetPlayerName: opponent.name,
        holeNumber: nextHole,
        betType: 'drive',
        amount: betAmount,
        reasoning: `Par 5 ahead! You're scoring better than ${opponent.name} — bet on the longest drive.`,
        timestamp: Date.now(),
      });
    }
  }

  if (userBalance < avgBetAmount * 2 && userBalance > 0) {
    suggestions.push({
      id: `caddy-${Date.now()}-funds-low`,
      type: 'funds',
      reasoning: `Your balance is getting low ($${userBalance.toFixed(0)}). Consider adding funds to keep betting.`,
      timestamp: Date.now(),
    });
  } else if (userBalance <= 0) {
    suggestions.push({
      id: `caddy-${Date.now()}-funds-empty`,
      type: 'funds',
      reasoning: `You're out of funds! Add more to keep the action going.`,
      timestamp: Date.now(),
    });
  }

  const betSuggestions = suggestions.filter(s => s.type === 'bet');
  const fundsSuggestions = suggestions.filter(s => s.type === 'funds');

  const limitedBets = betSuggestions.slice(0, 2);
  return [...limitedBets, ...fundsSuggestions.slice(0, 1)];
}
