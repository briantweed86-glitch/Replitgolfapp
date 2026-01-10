import React, { createContext, useContext, useState, ReactNode } from 'react';
import { MOCK_ROUNDS, MOCK_TEAMS, MOCK_COURSES, MOCK_PLAYERS, Team, Round, Match } from './mockData';

export type BetType = 'hole_score' | 'drive' | 'closest_pin' | 'random' | 'birdie' | 'par' | 'green';

export interface Bet {
  id: string;
  roundId: string;
  holeNumber: number;
  initiatorId: string;
  targetId: string;
  amount: number; // usually 1 or 0.5
  status: 'pending' | 'accepted' | 'rejected' | 'void' | 'completed';
  type: BetType;
  createdAt: number;
  winnerId?: string; // ID of the player who won
  result?: 'initiator_won' | 'target_won' | 'push'; // derived from scores later
}

export interface Deposit {
  id: string;
  playerId: string;
  amount: number;
  status: 'pending' | 'confirmed';
  timestamp: number;
}

export interface TabTransaction {
  id: string;
  initiatorId: string;
  involvedPlayerIds: string[];
  totalAmount: number;
  amountPerPerson: number;
  categories: string[];
  timestamp: number;
}

export interface PaymentTransaction {
  id: string;
  fromId: string;
  toId: string;
  amount: number;
  timestamp: number;
  type: 'direct' | 'settlement';
}

interface DataContextType {
  rounds: typeof MOCK_ROUNDS;
  teams: Team[];
  funds: Record<string, number>; // playerId -> current wallet balance
  lifetimeDeposits: Record<string, number>; // playerId -> total amount deposited
  deposits: Deposit[];
  tabTransactions: TabTransaction[]; // History of tab splits
  paymentHistory: PaymentTransaction[]; // History of P2P payments
  requestDeposit: (playerId: string, amount: number) => void;
  confirmDeposit: (depositId: string) => void;
  addFunds: (playerId: string, amount: number) => void; // Keeping for compatibility but deprecated
  updateRoundGameType: (roundId: string, gameType: string) => void;
  updateTeamName: (teamId: string, name: string) => void;
  setTeams: (teams: Team[]) => void;
  scores: Record<string, number>;
  driveDistances: Record<string, number>;
  closestPinDistances: Record<string, number>;
  greenInRegulation: Record<string, boolean>; // New: Track GIR
  lostBalls: Record<string, number>;
  playerHoles: Record<string, number>;
  pairings: Record<string, Match[]>;
  setPairings: (roundId: string, matches: Match[]) => void;
  isTeamsLocked: boolean;
  updateScore: (key: string, value: number | undefined) => void;
  updateDriveDistance: (key: string, value: number | undefined) => void;
  updateClosestPinDistance: (key: string, value: number | undefined) => void;
  updateGreenInRegulation: (key: string, value: boolean | undefined) => void; // New
  updateLostBalls: (key: string, value: number | undefined) => void;
  updatePlayerHole: (playerId: string, holeIndex: number) => void;
  setTeamsLocked: (locked: boolean) => void;
  activeRoundId: string;
  setActiveRoundId: (id: string) => void;
  activeCourseId: string;
  setActiveCourseId: (id: string) => void;
  miniGameSettings: Record<string, { master: boolean; games: Record<string, { enabled: boolean; startHole: number; participants?: string[]; selectedHoles?: number[]; mode?: 'all' | 'select' }> }>;
  updateMiniGameSetting: (roundId: string, setting: string, value: boolean, startHole?: number, participants?: string[], selectedHoles?: number[], mode?: 'all' | 'select') => void;
  roundStatus: Record<string, 'pending' | 'active' | 'completed'>;
  playerRoundStatus: Record<string, Record<string, 'active' | 'completed' | 'archived'>>;
  roundHistory: Record<string, Array<{
    roundId: string;
    roundNumber: number;
    courseName: string;
    date: number;
    totalScore: number;
    scores: Record<number, number>;
  }>>;
  tournamentHistory: TournamentHistoryItem[]; // New
  archiveTournament: (data: TournamentHistoryItem) => void; // New
  startRound: (roundId: string) => void;
  finishRound: (roundId: string, playerId?: string) => void;
  archiveRound: (roundId: string, playerId: string) => void;
  resumeRound: (roundId: string, playerId: string) => void;
  restartRound: (roundId: string) => void;
  
  // Betting
  bettingState: Record<string, { participants: Record<string, number>; bets: Bet[] }>;
  settlements: Record<string, number>; // "fromId-toId" -> total amount settled
  manualDebts: Record<string, number>; // "fromId-toId" -> current debt amount
  toggleBettingParticipant: (roundId: string, playerId: string, isParticipating: boolean, startHole: number) => void;
  placeBet: (roundId: string, holeNumber: number, initiatorId: string, targetId: string, amount: number, type: BetType) => void;
  respondToBet: (betId: string, response: 'accepted' | 'rejected') => void;
  settleBet: (betId: string, winnerId: string) => void;
  payDebt: (fromId: string, toId: string, amount: number) => void;
  addManualDebt: (fromId: string, toId: string, amount: number) => void;
  addTabTransaction: (initiatorId: string, involvedPlayerIds: string[], totalAmount: number, categories: string[]) => void;
  payManualDebt: (fromId: string, toId: string, amount: number) => void;
  confirmDebtPayment: (fromId: string, toId: string) => void;
  pendingDebtPayments: Record<string, number>; // "fromId-toId" -> amount pending confirmation
  pendingBetPayments: Record<string, number>; // "fromId-toId" -> amount pending confirmation for bets
  payBetDebt: (fromId: string, toId: string, amount: number) => void;
  confirmBetPayment: (fromId: string, toId: string) => void;
  
  // Invitations
  invitations: Record<string, Record<string, 'pending' | 'accepted' | 'declined'>>;
  invitePlayer: (roundId: string, playerId: string) => void;
  respondToInvitation: (roundId: string, playerId: string, response: 'accepted' | 'declined') => void;

  // Tournament Setup Persistence
  tournamentSetup: TournamentSetup;
  setTournamentSetup: React.Dispatch<React.SetStateAction<TournamentSetup>>;

  // Stroke Allocations: roundId -> playerId -> holeNumber -> strokes given (0-2)
  strokeAllocations: Record<string, Record<string, Record<number, number>>>;
  setStrokeAllocations: React.Dispatch<React.SetStateAction<Record<string, Record<string, Record<number, number>>>>>;
  getAdjustedScore: (roundId: string, playerId: string, holeNumber: number, actualScore: number) => number;
  getStrokesForHole: (roundId: string, playerId: string, holeNumber: number) => number;
  resetActiveGame: () => void;
}

export interface TournamentSetup {
  rounds: string;
  roundConfigs: Record<number, string>;
  roundCourses: Record<number, string>;
  miniGameConfigs: Record<number, boolean>;
  activeMiniGames: Record<string, boolean>;
  selectedParticipants: Record<string, string[]>;
  selectedHoles: Record<string, number[]>;
  miniGameModes: Record<string, 'all' | 'select'>;
  expandedMiniGames: Record<string, boolean>;
  roundMiniGamesExpanded: Record<number, boolean>;
  status: 'setup' | 'active' | 'completed';
  eventName?: string;
  startDate?: Date;
  endDate?: Date;
  roundDates: Record<number, Date>;
  roundTimes: Record<number, string>;
}

export interface TournamentHistoryItem {
  id: string;
  name: string;
  date: number;
  winner: { type: 'team' | 'player'; name: string; score: number; id: string };
  miniGameWinners: Record<string, { winner: string; value: string }>;
  rounds: Array<{ name: string; course: string; winner: string }>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const [rounds, setRounds] = useState(MOCK_ROUNDS);
  const [teams, setTeams] = useState<Team[]>(MOCK_TEAMS);
  const [funds, setFunds] = useState<Record<string, number>>({});
  const [lifetimeDeposits, setLifetimeDeposits] = useState<Record<string, number>>({});
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [tabTransactions, setTabTransactions] = useState<TabTransaction[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentTransaction[]>([]);
  // Simulated tournament scores for all 8 players across 4 rounds
  const simulatedScores: Record<string, number> = {};
  
  // Round 1 - Norman Course (Par 72) - Stroke Play
  // Player 1 - Brian Tweed: 78 (+6)
  const r1p1 = [4,5,4,4,5,3,5,4,5, 4,4,5,3,5,4,4,5,5]; // 78
  // Player 2 - Tyler Guenther: 82 (+10)
  const r1p2 = [5,5,4,5,5,4,5,4,5, 5,4,5,4,5,4,5,4,5]; // 82
  // Player 3 - Matt Weissenborn: 85 (+13)
  const r1p3 = [5,5,5,5,5,4,5,5,5, 5,5,5,4,5,4,5,4,5]; // 85
  // Player 4 - Hunter Tweed: 75 (+3) - Best round!
  const r1p4 = [4,4,4,4,4,3,5,4,4, 4,4,4,3,5,4,4,4,5]; // 75
  // Player 5 - Chris Belson: 88 (+16)
  const r1p5 = [5,5,5,5,6,4,5,5,5, 5,5,5,5,5,4,5,5,5]; // 88
  // Player 6 - Stuart Tweed: 80 (+8)
  const r1p6 = [4,5,4,4,5,4,5,4,5, 4,4,5,4,5,4,4,4,5]; // 80
  // Player 7 - Jay Macklin: 92 (+20)
  const r1p7 = [5,6,5,5,6,4,6,5,5, 5,5,6,4,6,5,5,5,6]; // 92
  // Player 8 - Kenny Millard: 84 (+12)
  const r1p8 = [5,5,4,5,5,4,5,5,5, 4,5,5,4,5,4,5,4,5]; // 84

  // Round 2 - Fazio Course (Par 72) - Two Ball
  // Player 1: 76 (+4)
  const r2p1 = [4,4,4,4,5,3,5,4,4, 4,4,5,3,5,4,4,4,5]; // 76
  // Player 2: 79 (+7)
  const r2p2 = [4,5,4,4,5,4,5,4,5, 4,4,5,4,5,4,4,4,5]; // 79
  // Player 3: 83 (+11)
  const r2p3 = [5,5,4,5,5,4,5,5,5, 4,5,5,4,5,4,5,4,5]; // 83
  // Player 4: 77 (+5)
  const r2p4 = [4,4,4,4,5,3,5,4,5, 4,4,4,3,5,4,4,5,5]; // 77
  // Player 5: 86 (+14)
  const r2p5 = [5,5,5,5,5,4,5,5,5, 5,5,5,4,5,4,5,5,5]; // 86
  // Player 6: 78 (+6)
  const r2p6 = [4,4,4,4,5,4,5,4,5, 4,4,5,3,5,4,4,4,5]; // 78
  // Player 7: 90 (+18)
  const r2p7 = [5,5,5,5,6,4,6,5,5, 5,5,5,5,5,4,5,5,6]; // 90
  // Player 8: 81 (+9)
  const r2p8 = [4,5,4,5,5,4,5,4,5, 4,5,5,4,5,4,4,5,5]; // 81

  // Round 3 - Love Course (Par 72) - 2v2
  // Player 1: 74 (+2) - Great round!
  const r3p1 = [4,4,4,4,4,3,5,4,4, 4,4,4,3,5,4,4,4,4]; // 74
  // Player 2: 80 (+8)
  const r3p2 = [4,5,4,5,5,4,5,4,5, 4,4,5,4,5,4,4,4,5]; // 80
  // Player 3: 82 (+10)
  const r3p3 = [5,5,4,5,5,4,5,4,5, 4,5,5,4,5,4,5,4,5]; // 82
  // Player 4: 78 (+6)
  const r3p4 = [4,5,4,4,5,3,5,4,5, 4,4,5,3,5,4,4,5,5]; // 78
  // Player 5: 84 (+12)
  const r3p5 = [5,5,4,5,5,4,5,5,5, 4,5,5,4,5,4,5,4,5]; // 84
  // Player 6: 76 (+4)
  const r3p6 = [4,4,4,4,5,3,5,4,4, 4,4,5,3,5,4,4,4,5]; // 76
  // Player 7: 89 (+17)
  const r3p7 = [5,5,5,5,5,4,6,5,5, 5,5,5,4,6,4,5,5,5]; // 89
  // Player 8: 82 (+10)
  const r3p8 = [5,5,4,5,5,4,5,4,5, 4,5,5,4,5,4,5,4,5]; // 82

  // Round 4 - Pete Dye Course (Par 72) - Captains Choice
  // Player 1: 77 (+5)
  const r4p1 = [4,4,4,4,5,3,5,4,5, 4,4,5,3,5,4,4,5,5]; // 77
  // Player 2: 81 (+9)
  const r4p2 = [4,5,4,5,5,4,5,4,5, 5,4,5,4,5,4,4,5,5]; // 81
  // Player 3: 80 (+8)
  const r4p3 = [5,5,4,4,5,4,5,4,5, 4,4,5,4,5,4,5,4,5]; // 80
  // Player 4: 76 (+4)
  const r4p4 = [4,4,4,4,5,3,5,4,4, 4,4,4,3,5,4,4,5,5]; // 76
  // Player 5: 85 (+13)
  const r4p5 = [5,5,5,5,5,4,5,4,5, 5,5,5,4,5,4,5,5,5]; // 85
  // Player 6: 79 (+7)
  const r4p6 = [4,5,4,4,5,4,5,4,5, 4,4,5,4,5,4,4,4,5]; // 79
  // Player 7: 91 (+19)
  const r4p7 = [5,6,5,5,5,4,6,5,5, 5,5,5,5,5,5,5,5,6]; // 91
  // Player 8: 83 (+11)
  const r4p8 = [5,5,4,5,5,4,5,5,5, 4,5,5,4,5,4,5,4,5]; // 83

  // Populate scores
  const allRoundScores = [
    { round: 'r1', scores: [r1p1, r1p2, r1p3, r1p4, r1p5, r1p6, r1p7, r1p8] },
    { round: 'r2', scores: [r2p1, r2p2, r2p3, r2p4, r2p5, r2p6, r2p7, r2p8] },
    { round: 'r3', scores: [r3p1, r3p2, r3p3, r3p4, r3p5, r3p6, r3p7, r3p8] },
    { round: 'r4', scores: [r4p1, r4p2, r4p3, r4p4, r4p5, r4p6, r4p7, r4p8] },
  ];
  
  allRoundScores.forEach(({ round, scores: roundScores }) => {
    roundScores.forEach((playerScores, playerIdx) => {
      const playerId = String(playerIdx + 1);
      playerScores.forEach((score, holeIdx) => {
        const key = `${round}-${playerId}-${holeIdx + 1}`;
        simulatedScores[key] = score;
      });
    });
  });

  const [scores, setScores] = useState<Record<string, number>>(simulatedScores);
  // Simulated Longest Drive distances (yards) - best drives per player per round
  const simulatedDriveDistances: Record<string, number> = {
    // Round 1 - Norman - Hole 1 (Par 5) and Hole 10 (Par 4)
    'r1-1-1': 285, 'r1-2-1': 265, 'r1-3-1': 245, 'r1-4-1': 295,
    'r1-5-1': 230, 'r1-6-1': 275, 'r1-7-1': 220, 'r1-8-1': 255,
    'r1-1-10': 280, 'r1-4-10': 290, 'r1-6-10': 270,
    // Round 2 - Fazio
    'r2-1-1': 290, 'r2-2-1': 270, 'r2-3-1': 250, 'r2-4-1': 302,
    'r2-5-1': 235, 'r2-6-1': 280, 'r2-7-1': 225, 'r2-8-1': 260,
    // Round 3 - Love
    'r3-1-1': 288, 'r3-2-1': 268, 'r3-3-1': 248, 'r3-4-1': 298,
    'r3-5-1': 238, 'r3-6-1': 278, 'r3-7-1': 222, 'r3-8-1': 258,
    // Round 4 - Dye
    'r4-1-1': 282, 'r4-2-1': 262, 'r4-3-1': 252, 'r4-4-1': 305,
    'r4-5-1': 232, 'r4-6-1': 272, 'r4-7-1': 218, 'r4-8-1': 252,
  };
  const [driveDistances, setDriveDistances] = useState<Record<string, number>>(simulatedDriveDistances);
  // Simulated Closest to Pin distances (feet) - Par 3s
  const simulatedClosestPinDistances: Record<string, number> = {
    // Round 1 - Norman - Par 3s (holes 6, 13)
    'r1-1-6': 12, 'r1-2-6': 18, 'r1-3-6': 25, 'r1-4-6': 8,
    'r1-5-6': 35, 'r1-6-6': 15, 'r1-7-6': 42, 'r1-8-6': 22,
    'r1-1-13': 15, 'r1-2-13': 20, 'r1-3-13': 28, 'r1-4-13': 5,
    'r1-5-13': 38, 'r1-6-13': 18, 'r1-7-13': 45, 'r1-8-13': 25,
    // Round 2 - Fazio
    'r2-1-6': 10, 'r2-2-6': 22, 'r2-3-6': 30, 'r2-4-6': 6,
    'r2-5-6': 40, 'r2-6-6': 14, 'r2-7-6': 48, 'r2-8-6': 20,
    // Round 3 - Love  
    'r3-1-6': 14, 'r3-2-6': 24, 'r3-3-6': 32, 'r3-4-6': 9,
    'r3-5-6': 38, 'r3-6-6': 11, 'r3-7-6': 50, 'r3-8-6': 26,
    // Round 4 - Dye
    'r4-1-6': 8, 'r4-2-6': 19, 'r4-3-6': 27, 'r4-4-6': 4,
    'r4-5-6': 36, 'r4-6-6': 16, 'r4-7-6': 44, 'r4-8-6': 23,
  };
  const [closestPinDistances, setClosestPinDistances] = useState<Record<string, number>>(simulatedClosestPinDistances);
  const [greenInRegulation, setGreenInRegulation] = useState<Record<string, boolean>>({}); // New
  // Simulated Lost Balls per player per round
  const simulatedLostBalls: Record<string, number> = {
    // Round 1
    'r1-1': 1, 'r1-2': 2, 'r1-3': 3, 'r1-4': 0,
    'r1-5': 4, 'r1-6': 1, 'r1-7': 5, 'r1-8': 2,
    // Round 2
    'r2-1': 0, 'r2-2': 1, 'r2-3': 2, 'r2-4': 1,
    'r2-5': 3, 'r2-6': 1, 'r2-7': 4, 'r2-8': 2,
    // Round 3
    'r3-1': 1, 'r3-2': 2, 'r3-3': 2, 'r3-4': 1,
    'r3-5': 2, 'r3-6': 0, 'r3-7': 3, 'r3-8': 2,
    // Round 4
    'r4-1': 1, 'r4-2': 1, 'r4-3': 2, 'r4-4': 0,
    'r4-5': 3, 'r4-6': 1, 'r4-7': 4, 'r4-8': 1,
  };
  const [lostBalls, setLostBalls] = useState<Record<string, number>>(simulatedLostBalls);
  const [playerHoles, setPlayerHoles] = useState<Record<string, number>>({});
  // Simulated pairings for team games
  const simulatedPairings: Record<string, Match[]> = {
    // Round 2 - Two Ball (1v1 matchups)
    'r2': [
      { id: 'm1', team1Id: 't1', team2Id: 't2', team1PlayerIds: ['1'], team2PlayerIds: ['2'], t1: ['1'], t2: ['2'] },
      { id: 'm2', team1Id: 't1', team2Id: 't2', team1PlayerIds: ['3'], team2PlayerIds: ['4'], t1: ['3'], t2: ['4'] },
      { id: 'm3', team1Id: 't1', team2Id: 't2', team1PlayerIds: ['5'], team2PlayerIds: ['6'], t1: ['5'], t2: ['6'] },
      { id: 'm4', team1Id: 't1', team2Id: 't2', team1PlayerIds: ['7'], team2PlayerIds: ['8'], t1: ['7'], t2: ['8'] },
    ],
    // Round 3 - 2v2 (pair matchups)
    'r3': [
      { id: 'm1', team1Id: 't1', team2Id: 't2', team1PlayerIds: ['1', '3'], team2PlayerIds: ['2', '4'], t1: ['1', '3'], t2: ['2', '4'] },
      { id: 'm2', team1Id: 't1', team2Id: 't2', team1PlayerIds: ['5', '7'], team2PlayerIds: ['6', '8'], t1: ['5', '7'], t2: ['6', '8'] },
    ],
    // Round 4 - Captains Choice (team vs team)
    'r4': [
      { id: 'm1', team1Id: 't1', team2Id: 't2', team1PlayerIds: ['1', '3', '5', '7'], team2PlayerIds: ['2', '4', '6', '8'], t1: ['1', '3', '5', '7'], t2: ['2', '4', '6', '8'] },
    ],
  };
  const [pairings, setPairingsState] = useState<Record<string, Match[]>>(simulatedPairings);
  const [isTeamsLocked, setTeamsLocked] = useState(true);
  const [activeRoundId, setActiveRoundId] = useState('r1');
  const [activeCourseId, setActiveCourseId] = useState('norman');
  const [settlements, setSettlements] = useState<Record<string, number>>({});
  const [manualDebts, setManualDebts] = useState<Record<string, number>>({});
  const [pendingDebtPayments, setPendingDebtPayments] = useState<Record<string, number>>({});
  const [pendingBetPayments, setPendingBetPayments] = useState<Record<string, number>>({});
  
  const [invitations, setInvitations] = useState<Record<string, Record<string, 'pending' | 'accepted' | 'declined'>>>({});
  
  const [tournamentHistory, setTournamentHistory] = useState<TournamentHistoryItem[]>([]); // New

  const archiveTournament = (data: TournamentHistoryItem) => {
    setTournamentHistory(prev => [data, ...prev]);
  };

  const invitePlayer = (roundId: string, playerId: string) => {
    setInvitations(prev => ({
        ...prev,
        [roundId]: {
            ...(prev[roundId] || {}),
            [playerId]: 'pending'
        }
    }));
  };

  const respondToInvitation = (roundId: string, playerId: string, response: 'accepted' | 'declined') => {
    setInvitations(prev => ({
        ...prev,
        [roundId]: {
            ...(prev[roundId] || {}),
            [playerId]: response
        }
    }));
  };

  // Tournament Setup State - Configured for simulation
  const [tournamentSetup, setTournamentSetup] = useState<TournamentSetup>({
    rounds: "4",
    roundConfigs: { 1: 'Stroke Play', 2: 'Two Ball', 3: '2v2', 4: 'Captains Choice' },
    roundCourses: { 1: 'norman', 2: 'fazio', 3: 'love', 4: 'dye' },
    miniGameConfigs: { 1: true, 2: true, 3: true, 4: true },
    activeMiniGames: {
      '1-longestDrive': true, '1-closestPin': true, '1-lostBalls': true,
      '2-longestDrive': true, '2-closestPin': true, '2-lostBalls': true,
      '3-longestDrive': true, '3-closestPin': true, '3-lostBalls': true,
      '4-longestDrive': true, '4-closestPin': true, '4-lostBalls': true,
    },
    selectedParticipants: {
      '1-longestDrive': ['1','2','3','4','5','6','7','8'],
      '1-closestPin': ['1','2','3','4','5','6','7','8'],
      '1-lostBalls': ['1','2','3','4','5','6','7','8'],
      '2-longestDrive': ['1','2','3','4','5','6','7','8'],
      '2-closestPin': ['1','2','3','4','5','6','7','8'],
      '2-lostBalls': ['1','2','3','4','5','6','7','8'],
      '3-longestDrive': ['1','2','3','4','5','6','7','8'],
      '3-closestPin': ['1','2','3','4','5','6','7','8'],
      '3-lostBalls': ['1','2','3','4','5','6','7','8'],
      '4-longestDrive': ['1','2','3','4','5','6','7','8'],
      '4-closestPin': ['1','2','3','4','5','6','7','8'],
      '4-lostBalls': ['1','2','3','4','5','6','7','8'],
    },
    selectedHoles: {
      '1-longestDrive': [1], '1-closestPin': [6, 13],
      '2-longestDrive': [1], '2-closestPin': [6],
      '3-longestDrive': [1], '3-closestPin': [6],
      '4-longestDrive': [1], '4-closestPin': [6],
    },
    miniGameModes: {},
    expandedMiniGames: {},
    roundMiniGamesExpanded: {},
    status: 'active',
    eventName: 'Spring Championship 2025',
    startDate: new Date('2025-05-12'),
    endDate: new Date('2025-05-15'),
    roundDates: {
      1: new Date('2025-05-12'),
      2: new Date('2025-05-13'),
      3: new Date('2025-05-14'),
      4: new Date('2025-05-15'),
    },
    roundTimes: { 1: '08:00', 2: '08:00', 3: '08:00', 4: '08:00' }
  });
  
  // Stroke Allocations State: roundId -> playerId -> holeNumber -> strokes given (0-2)
  const [strokeAllocations, setStrokeAllocations] = useState<Record<string, Record<string, Record<number, number>>>>({});

  // Helper function to get strokes for a specific hole
  const getStrokesForHole = (roundId: string, playerId: string, holeNumber: number): number => {
    return strokeAllocations[roundId]?.[playerId]?.[holeNumber] || 0;
  };

  // Helper function to get adjusted score (actual score minus strokes given)
  const getAdjustedScore = (roundId: string, playerId: string, holeNumber: number, actualScore: number): number => {
    const strokes = getStrokesForHole(roundId, playerId, holeNumber);
    return actualScore - strokes;
  };

  // Mini Game Settings
  const [miniGameSettings, setMiniGameSettings] = useState<Record<string, { master: boolean; games: Record<string, { enabled: boolean; startHole: number; participants?: string[]; selectedHoles?: number[]; mode?: 'all' | 'select' }> }>>({});
  
  // Round Status - All rounds completed for simulation
  const [roundStatus, setRoundStatus] = useState<Record<string, 'pending' | 'active' | 'completed'>>({
    'r1': 'completed',
    'r2': 'completed',
    'r3': 'completed',
    'r4': 'completed'
  });

  const [playerRoundStatus, setPlayerRoundStatus] = useState<Record<string, Record<string, 'active' | 'completed' | 'archived'>>>({});
  const [roundHistory, setRoundHistory] = useState<Record<string, Array<{
    roundId: string;
    roundNumber: number;
    courseName: string;
    date: number;
    totalScore: number;
    scores: Record<number, number>;
  }>>>({});

  const startRound = (roundId: string) => {
    setRoundStatus(prev => ({ ...prev, [roundId]: 'active' }));
    
    // Initialize player statuses for this round if not exists
    setPlayerRoundStatus(prev => {
        if (prev[roundId]) return prev;
        const initialStatus: Record<string, 'active' | 'completed' | 'archived'> = {};
        // Default all known players to active for this round (Legacy/Fallback)
        // In new flow, we rely on invitations, but keeping this for compatibility
        MOCK_PLAYERS.forEach(player => {
            initialStatus[player.id] = 'active';
        });
        return { ...prev, [roundId]: initialStatus };
    });
  };

  const finishRound = (roundId: string, playerId?: string) => {
    if (playerId) {
        // Individual completion
        setPlayerRoundStatus(prev => ({
            ...prev,
            [roundId]: {
                ...(prev[roundId] || {}),
                [playerId]: 'completed'
            }
        }));
    } else {
        // Global completion (legacy support or admin action)
        setRoundStatus(prev => ({ ...prev, [roundId]: 'completed' }));
    }
  };

  const archiveRound = (roundId: string, playerId: string) => {
      // 1. Mark as archived
      setPlayerRoundStatus(prev => ({
          ...prev,
          [roundId]: {
              ...(prev[roundId] || {}),
              [playerId]: 'archived'
          }
      }));

      // 2. Add to history
      const round = rounds.find(r => r.id === roundId);
      const course = MOCK_COURSES.find(c => c.id === round?.courseId);
      
      // Calculate score
      let totalScore = 0;
      const playerScores: Record<number, number> = {};
      
      if (course) {
          course.holes.forEach(h => {
              const key = `${roundId}-${playerId}-${h.number}`;
              const score = scores[key];
              if (score) {
                  totalScore += score;
                  playerScores[h.number] = score;
              }
          });
      }

      const historyEntry = {
          roundId,
          roundNumber: parseInt(round?.name.replace(/\D/g, '') || '0'), // Extract number from "Round 1"
          courseName: course?.name || 'Unknown Course',
          date: Date.now(),
          totalScore,
          scores: playerScores
      };

      setRoundHistory(prev => ({
          ...prev,
          [playerId]: [...(prev[playerId] || []), historyEntry]
      }));

      // 3. Tournament Logic: Switch to next round if available
      if (tournamentSetup.status === 'active') {
        const currentRoundIndex = rounds.findIndex(r => r.id === roundId);
        const nextRound = rounds[currentRoundIndex + 1];
        
        // If there is a next round and it's part of the configured tournament rounds
        const totalTournamentRounds = parseInt(tournamentSetup.rounds || "0");
        if (nextRound && (currentRoundIndex + 1) < totalTournamentRounds) {
            setActiveRoundId(nextRound.id);
            // Ensure next round is pending (it should be by default, but just in case)
            // setRoundStatus(prev => ({ ...prev, [nextRound.id]: 'pending' })); 
        }
      }
  };

  const resumeRound = (roundId: string, playerId: string) => {
      setPlayerRoundStatus(prev => ({
          ...prev,
          [roundId]: {
              ...(prev[roundId] || {}),
              [playerId]: 'active'
          }
      }));
  };

  const requestDeposit = (playerId: string, amount: number) => {
      const newDeposit: Deposit = {
          id: `dep-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          playerId,
          amount,
          status: 'confirmed',
          timestamp: Date.now()
      };
      setDeposits(prev => [...prev, newDeposit]);

      // Immediately update funds for mockup
      setFunds(prev => ({
          ...prev,
          [playerId]: (prev[playerId] || 0) + amount
      }));
      setLifetimeDeposits(prev => ({
          ...prev,
          [playerId]: (prev[playerId] || 0) + amount
      }));
  };

  const confirmDeposit = (depositId: string) => {
      let depositToConfirm: Deposit | undefined;
      
      setDeposits(prev => prev.map(d => {
          if (d.id === depositId && d.status === 'pending') {
              depositToConfirm = d;
              return { ...d, status: 'confirmed' };
          }
          return d;
      }));
      
      // Need to find it from the state we just had access to, or cheat slightly and find it again in current state
      // Actually, since setDeposits is async, we can't rely on finding it in the next line if we update state.
      // But we can find it in the current `deposits` array before setting state.
      const found = deposits.find(d => d.id === depositId && d.status === 'pending');
      
      if (found) {
          setFunds(prev => ({
              ...prev,
              [found.playerId]: (prev[found.playerId] || 0) + found.amount
          }));
          setLifetimeDeposits(prev => ({
              ...prev,
              [found.playerId]: (prev[found.playerId] || 0) + found.amount
          }));
      }
  };

  const addFunds = (playerId: string, amount: number) => {
    // Legacy direct add, redirect to requestDeposit if we want consistency, 
    // or keep as "Admin Force Add" vs "User Request".
    // For this prompt, user said "Players are only able to bet with their funds once the banker has clicked confirmed."
    // So all adds should go through requestDeposit ideally.
    // But let's keep addFunds for direct manipulation if needed, but the UI will switch to requestDeposit.
    requestDeposit(playerId, amount);
  };

  const restartRound = (roundId: string) => {
    // Clear scores for this round
    setScores(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(key => {
            if (key.startsWith(`${roundId}-`)) delete next[key];
        });
        return next;
    });

    // Clear drive distances
    setDriveDistances(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(key => {
            if (key.startsWith(`${roundId}-`)) delete next[key];
        });
        return next;
    });

    // Clear closest pin
    setClosestPinDistances(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(key => {
            if (key.startsWith(`${roundId}-`)) delete next[key];
        });
        return next;
    });

    // Clear lost balls
    setLostBalls(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(key => {
            if (key.startsWith(`${roundId}-`)) delete next[key];
        });
        return next;
    });

    // Clear Betting State for this round
    setBettingState(prev => {
        const next = { ...prev };
        delete next[roundId];
        return next;
    });

    // Reset status to pending so they can start over
    setRoundStatus(prev => ({ ...prev, [roundId]: 'pending' }));
  };

  // Reset all active game data (called when tournament/round is canceled)
  const resetActiveGame = () => {
    // Reset all round statuses to pending
    setRoundStatus({
      'r1': 'pending',
      'r2': 'pending',
      'r3': 'pending',
      'r4': 'pending'
    });
    
    // Clear all scores
    setScores({});
    
    // Clear mini game data
    setDriveDistances({});
    setClosestPinDistances({});
    setLostBalls({});
    setGreenInRegulation({});
    
    // Clear player holes tracking
    setPlayerHoles({});
    
    // Reset teams to default
    setTeams(MOCK_TEAMS);
    
    // Clear pairings
    setPairingsState({});
    
    // Clear mini game settings
    setMiniGameSettings({});
    
    // Clear betting state
    setBettingState({});
    
    // Reset tournament setup to initial state
    setTournamentSetup({
      rounds: '1',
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
    
    // Clear stroke allocations
    setStrokeAllocations({});
    
    // Clear invitations
    setInvitations({});
    
    // Reset player round statuses
    setPlayerRoundStatus({});
    
    // Reset active round to first round
    setActiveRoundId('r1');
  };

  // Betting State
  const [bettingState, setBettingState] = useState<Record<string, { participants: Record<string, number>; bets: Bet[] }>>({});

  const toggleBettingParticipant = (roundId: string, playerId: string, isParticipating: boolean, startHole: number) => {
    setBettingState(prev => {
        const roundState = prev[roundId] || { participants: {}, bets: [] };
        const newParticipants = { ...roundState.participants };
        
        if (isParticipating) {
            newParticipants[playerId] = startHole;
        } else {
            delete newParticipants[playerId];
        }
        
        return {
            ...prev,
            [roundId]: { ...roundState, participants: newParticipants }
        };
    });
  };

  const placeBet = (roundId: string, holeNumber: number, initiatorId: string, targetId: string, amount: number, type: BetType) => {
      // Deduct from initiator immediately
      setFunds(prev => ({
          ...prev,
          [initiatorId]: (prev[initiatorId] || 0) - amount
      }));

      setBettingState(prev => {
          const roundState = prev[roundId] || { participants: {}, bets: [] };
          const newBet: Bet = {
              id: `bet-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
              roundId,
              holeNumber,
              initiatorId,
              targetId,
              amount: amount,
              status: 'pending',
              type: type,
              createdAt: Date.now()
          };
          return {
              ...prev,
              [roundId]: { ...roundState, bets: [...roundState.bets, newBet] }
          };
      });
  };

  const settleBet = (betId: string, winnerId: string) => {
      setBettingState(prev => {
          const newPrev = { ...prev };
          for (const roundId in newPrev) {
              const bets = newPrev[roundId].bets;
              const betIndex = bets.findIndex(b => b.id === betId);
              if (betIndex !== -1) {
                  const bet = bets[betIndex];
                  
                  // Update status to completed
                  const updatedBets = [...bets];
                  updatedBets[betIndex] = { 
                      ...bet, 
                      status: 'completed',
                      winnerId: winnerId
                  };
                  
                  // Handle money transfer
                  // Winner gets the pot (2x bet amount)
                  // We update winner's wallet directly here
                  setFunds(currentFunds => ({
                      ...currentFunds,
                      [winnerId]: (currentFunds[winnerId] || 0) + (bet.amount * 2)
                  }));

                  // Record settlement/history?
                  // Winner gains 2x amount (return of own stake + winning)
                  // Loser lost their stake when placing/accepting.
                  
                  newPrev[roundId] = { ...newPrev[roundId], bets: updatedBets };
                  break;
              }
          }
          return newPrev;
      });
  };

  const respondToBet = (betId: string, response: 'accepted' | 'rejected') => {
      // Find the bet first to get details
      let targetBet: Bet | undefined;
      for (const rId in bettingState) {
          const found = bettingState[rId].bets.find(b => b.id === betId);
          if (found) {
              targetBet = found;
              break;
          }
      }

      if (!targetBet) return;

      if (response === 'accepted') {
          // Deduct from Target (Accepter)
          setFunds(prev => ({
              ...prev,
              [targetBet!.targetId]: (prev[targetBet!.targetId] || 0) - targetBet!.amount
          }));
      } else if (response === 'rejected') {
          // Refund Initiator
          setFunds(prev => ({
              ...prev,
              [targetBet!.initiatorId]: (prev[targetBet!.initiatorId] || 0) + targetBet!.amount
          }));
      }

      setBettingState(prev => {
          const newPrev = { ...prev };
          // Find the round containing this bet
          for (const roundId in newPrev) {
              const bets = newPrev[roundId].bets;
              const betIndex = bets.findIndex(b => b.id === betId);
              if (betIndex !== -1) {
                  const updatedBets = [...bets];
                  updatedBets[betIndex] = { 
                      ...updatedBets[betIndex], 
                      status: response
                  };
                  newPrev[roundId] = { ...newPrev[roundId], bets: updatedBets };
                  break;
              }
          }
          return newPrev;
      });
  };

  const payDebt = (fromId: string, toId: string, amount: number) => {
    // 1. Deduct from wallet
    setFunds(prev => ({
        ...prev,
        [fromId]: (prev[fromId] || 0) - amount
    }));
    
    // 2. Record settlement
    setSettlements(prev => ({
        ...prev,
        [`${fromId}-${toId}`]: (prev[`${fromId}-${toId}`] || 0) + amount
    }));

    // 3. Add to history
    setPaymentHistory(prev => [{
        id: `pay-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        fromId,
        toId,
        amount,
        timestamp: Date.now(),
        type: 'direct'
    }, ...prev]);
  };

  const addManualDebt = (fromId: string, toId: string, amount: number) => {
    setManualDebts(prev => ({
        ...prev,
        [`${fromId}-${toId}`]: (prev[`${fromId}-${toId}`] || 0) + amount
    }));
  };

  const addTabTransaction = (initiatorId: string, involvedPlayerIds: string[], totalAmount: number, categories: string[]) => {
      // 1. Calculate split - Round to 2 decimal places to match currency
      const rawSplit = totalAmount / involvedPlayerIds.length;
      const splitAmount = Math.round(rawSplit * 100) / 100;
      
      // 2. Add to history
      const newTransaction: TabTransaction = {
          id: `tab-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          initiatorId,
          involvedPlayerIds,
          totalAmount,
          amountPerPerson: splitAmount,
          categories,
          timestamp: Date.now()
      };
      setTabTransactions(prev => [newTransaction, ...prev]);

      // 3. Update Debts (Everyone selected owes the Initiator)
      // Note: If initiator selects themselves, they owe themselves (which effectively cancels out or we ignore it).
      // Usually, if I buy a round of drinks for everyone including me, I pay the full amount.
      // But "The Tab" implies tracking who owes whom.
      // If I pay $50 for 5 people (including me), 4 people owe me $10 each. I paid $10 for myself.
      // So I should only add debt for OTHER players.
      
      involvedPlayerIds.forEach(targetId => {
          if (targetId !== initiatorId) {
              addManualDebt(targetId, initiatorId, splitAmount);
          }
      });
  };

  const payManualDebt = (fromId: string, toId: string, amount: number) => {
    // New Logic: Just mark as pending payment, do NOT deduct yet.
    setPendingDebtPayments(prev => ({
        ...prev,
        [`${fromId}-${toId}`]: (prev[`${fromId}-${toId}`] || 0) + amount
    }));
  };

  const confirmDebtPayment = (fromId: string, toId: string) => {
      const pendingAmount = pendingDebtPayments[`${fromId}-${toId}`] || 0;
      if (pendingAmount <= 0) return;

      // 1. Deduct from Payer's wallet (Now we deduct)
      setFunds(prev => ({
          ...prev,
          [fromId]: (prev[fromId] || 0) - pendingAmount
      }));

      // 2. Reduce Debt
      setManualDebts(prev => ({
          ...prev,
          [`${fromId}-${toId}`]: Math.max(0, (prev[`${fromId}-${toId}`] || 0) - pendingAmount)
      }));
      
      // 3. Clear Pending
      setPendingDebtPayments(prev => {
          const next = { ...prev };
          delete next[`${fromId}-${toId}`];
          return next;
      });

      // 4. Add to history
      setPaymentHistory(prev => [{
          id: `pay-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          fromId,
          toId,
          amount: pendingAmount,
          timestamp: Date.now(),
          type: 'settlement'
      }, ...prev]);
  };

  const payBetDebt = (fromId: string, toId: string, amount: number) => {
    // Just mark as pending payment
    setPendingBetPayments(prev => ({
        ...prev,
        [`${fromId}-${toId}`]: (prev[`${fromId}-${toId}`] || 0) + amount
    }));
  };

  const confirmBetPayment = (fromId: string, toId: string) => {
    const pendingAmount = pendingBetPayments[`${fromId}-${toId}`] || 0;
    if (pendingAmount <= 0) return;

    // 1. Deduct from Payer's wallet
    setFunds(prev => ({
        ...prev,
        [fromId]: (prev[fromId] || 0) - pendingAmount
    }));

    // 2. Record Settlement (This increases "PaidByMe" which reduces the Net Debt calculation)
    setSettlements(prev => ({
        ...prev,
        [`${fromId}-${toId}`]: (prev[`${fromId}-${toId}`] || 0) + pendingAmount
    }));

    // 3. Clear Pending
    setPendingBetPayments(prev => {
        const next = { ...prev };
        delete next[`${fromId}-${toId}`];
        return next;
    });

    // 4. Add to history
    setPaymentHistory(prev => [{
        id: `pay-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        fromId,
        toId,
        amount: pendingAmount,
        timestamp: Date.now(),
        type: 'settlement'
    }, ...prev]);
  };

  const updateMiniGameSetting = (roundId: string, setting: string, value: boolean, startHole: number = 1, participants?: string[], selectedHoles?: number[], mode?: 'all' | 'select') => {
    setMiniGameSettings(prev => {
        const roundSettings = prev[roundId] || { master: false, games: {} };
        
        if (setting === 'master') {
            return { ...prev, [roundId]: { ...roundSettings, master: value } };
        } else {
            return { 
                ...prev, 
                [roundId]: { 
                    ...roundSettings, 
                    games: { 
                        ...roundSettings.games, 
                        [setting]: { enabled: value, startHole, participants, selectedHoles, mode } 
                    } 
                } 
            };
        }
    });
  };

  const setPairings = (roundId: string, matches: Match[]) => {
    setPairingsState(prev => ({
      ...prev,
      [roundId]: matches
    }));
  };

  const updateRoundGameType = (roundId: string, gameType: string) => {
    setRounds(prev => prev.map(r => 
      r.id === roundId ? { ...r, gameType } : r
    ));
  };

  const updateTeamName = (teamId: string, name: string) => {
    setTeams(prev => prev.map(t => 
      t.id === teamId ? { ...t, name } : t
    ));
  };

  const updateScore = (key: string, value: number | undefined) => {
    setScores(prev => {
        const newScores = { ...prev };
        if (value === undefined) {
            delete newScores[key];
            return newScores;
        }
        return { ...prev, [key]: value };
    });
  };

  const updateDriveDistance = (key: string, value: number | undefined) => {
    setDriveDistances(prev => {
        const newDistances = { ...prev };
        if (value === undefined) {
            delete newDistances[key];
            return newDistances;
        }
        return { ...prev, [key]: value };
    });
  };

  const updateClosestPinDistance = (key: string, value: number | undefined) => {
    setClosestPinDistances(prev => {
        const newDistances = { ...prev };
        if (value === undefined) {
            delete newDistances[key];
            return newDistances;
        }
        return { ...prev, [key]: value };
    });
  };

  const updateGreenInRegulation = (key: string, value: boolean | undefined) => {
    setGreenInRegulation(prev => {
        const newRecord = { ...prev };
        if (value === undefined) {
            delete newRecord[key];
            return newRecord;
        }
        return { ...prev, [key]: value };
    });
  };

  const updateLostBalls = (key: string, value: number | undefined) => {
    setLostBalls(prev => {
        const newLostBalls = { ...prev };
        if (value === undefined) {
            delete newLostBalls[key];
            return newLostBalls;
        }
        return { ...prev, [key]: value };
    });
  };

  const updatePlayerHole = (playerId: string, holeIndex: number) => {
    setPlayerHoles(prev => ({ ...prev, [playerId]: holeIndex }));
  };

  return (
    <DataContext.Provider value={{ 
      rounds, 
      teams, 
      funds,
      lifetimeDeposits,
      deposits,
      tabTransactions,
      paymentHistory,
      requestDeposit,
      confirmDeposit,
      addFunds,
      scores,
      driveDistances,
      closestPinDistances,
      greenInRegulation, // New
      lostBalls,
      playerHoles,
      isTeamsLocked,
      updateRoundGameType, 
      updateTeamName,
      setTeams,
      updateScore,
      updateDriveDistance,
      updateClosestPinDistance,
      updateGreenInRegulation, // New
      updateLostBalls,
      updatePlayerHole,
      pairings,
      setPairings,
      setTeamsLocked,
      activeRoundId,
      setActiveRoundId,
      activeCourseId,
      setActiveCourseId,
      miniGameSettings,
      updateMiniGameSetting,
      roundStatus,
      startRound,
      finishRound,
      restartRound,
      bettingState,
      toggleBettingParticipant,
      placeBet,
      respondToBet,
      settleBet,
      settlements,
      payDebt,
      manualDebts,
      addManualDebt,
      addTabTransaction,
      payManualDebt,
      pendingDebtPayments,
      confirmDebtPayment,
      pendingBetPayments,
      payBetDebt,
      confirmBetPayment,
      // Invitations
      invitations,
      invitePlayer,
      respondToInvitation,
      tournamentSetup,
      setTournamentSetup,
      playerRoundStatus,
      roundHistory,
      archiveRound,
      resumeRound,
      tournamentHistory,
      archiveTournament,
      strokeAllocations,
      setStrokeAllocations,
      getAdjustedScore,
      getStrokesForHole,
      resetActiveGame
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
