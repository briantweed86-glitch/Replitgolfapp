import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { MOCK_ROUNDS, MOCK_TEAMS, MOCK_COURSES, MOCK_PLAYERS, Team, Round, Match, Player } from './mockData';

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
  players: Player[]; // Real database players
  getPlayer: (id: string) => Player | undefined; // Helper to find player by ID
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
  ensureTeams: (count: number) => Team[]; // Ensure at least N teams exist, returns the teams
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
  startRound: (roundId: string, courseId?: string, gameType?: string, createdBy?: string) => Promise<{ dbRoundId: string | null; wasPromotion: boolean }>;
  createPendingRound: (roundId: string, courseId?: string, gameType?: string, createdBy?: string) => Promise<string | null>;
  leaveRound: (roundId: string, playerId: string) => Promise<void>;
  dbRoundIds: Record<string, string>;
  roundCreators: Record<string, string>;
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
  invitations: Record<string, Record<string, 'pending' | 'accepted' | 'declined' | 'withdrawn'>>;
  invitationsList: Array<{ id: string; roundId: string; playerId: string; status: string; roundName: string; roundStatus: string }>;
  fetchPlayerInvitations: (playerId: string, testPlayerId?: string) => Promise<void>;
  invitePlayer: (roundId: string, playerId: string, dbRoundId?: string) => Promise<void>;
  respondToInvitation: (roundId: string, playerId: string, response: 'accepted' | 'declined') => Promise<void>;

  // Friend Requests
  friendRequests: Array<{ id: string; requesterId: string; recipientId: string; status: string; createdAt: Date }>;
  fetchFriendRequests: (playerId: string, testPlayerId?: string) => Promise<void>;
  sendFriendRequest: (recipientId: string) => Promise<void>;
  respondToFriendRequest: (requestId: string, status: 'accepted' | 'declined') => Promise<void>;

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

// SIMULATED DATA - Defined outside component to prevent re-creation on each render
const INITIAL_SCORES: Record<string, number> = (() => {
  const scores: Record<string, number> = {};
  const r1p1 = [4,5,4,4,5,3,5,4,5, 4,4,5,3,5,4,4,5,5];
  const r1p2 = [5,5,4,5,5,4,5,4,5, 5,4,5,4,5,4,5,4,5];
  const r1p3 = [5,5,5,5,5,4,5,5,5, 5,5,5,4,5,4,5,4,5];
  const r1p4 = [4,4,4,4,4,3,5,4,4, 4,4,4,3,5,4,4,4,5];
  const r1p5 = [5,5,5,5,6,4,5,5,5, 5,5,5,5,5,4,5,5,5];
  const r1p6 = [4,5,4,4,5,4,5,4,5, 4,4,5,4,5,4,4,4,5];
  const r1p7 = [5,6,5,5,6,4,6,5,5, 5,5,6,4,6,5,5,5,6];
  const r1p8 = [5,5,4,5,5,4,5,5,5, 4,5,5,4,5,4,5,4,5];
  const r2p1 = [4,4,4,4,5,3,5,4,4, 4,4,5,3,5,4,4,4,5];
  const r2p2 = [4,5,4,4,5,4,5,4,5, 4,4,5,4,5,4,4,4,5];
  const r2p3 = [5,5,4,5,5,4,5,5,5, 4,5,5,4,5,4,5,4,5];
  const r2p4 = [4,4,4,4,5,3,5,4,5, 4,4,4,3,5,4,4,5,5];
  const r2p5 = [5,5,5,5,5,4,5,5,5, 5,5,5,4,5,4,5,5,5];
  const r2p6 = [4,4,4,4,5,4,5,4,5, 4,4,5,3,5,4,4,4,5];
  const r2p7 = [5,5,5,5,6,4,6,5,5, 5,5,5,5,5,4,5,5,6];
  const r2p8 = [4,5,4,5,5,4,5,4,5, 4,5,5,4,5,4,4,5,5];
  const r3p1 = [4,4,4,4,4,3,5,4,4, 4,4,4,3,5,4,4,4,4];
  const r3p2 = [4,5,4,5,5,4,5,4,5, 4,4,5,4,5,4,4,4,5];
  const r3p3 = [5,5,4,5,5,4,5,4,5, 4,5,5,4,5,4,5,4,5];
  const r3p4 = [4,5,4,4,5,3,5,4,5, 4,4,5,3,5,4,4,5,5];
  const r3p5 = [5,5,4,5,5,4,5,5,5, 4,5,5,4,5,4,5,4,5];
  const r3p6 = [4,4,4,4,5,3,5,4,4, 4,4,5,3,5,4,4,4,5];
  const r3p7 = [5,5,5,5,5,4,6,5,5, 5,5,5,4,6,4,5,5,5];
  const r3p8 = [5,5,4,5,5,4,5,4,5, 4,5,5,4,5,4,5,4,5];
  const r4p1 = [4,4,4,4,5,3,5,4,5, 4,4,5,3,5,4,4,5,5];
  const r4p2 = [4,5,4,5,5,4,5,4,5, 5,4,5,4,5,4,4,5,5];
  const r4p3 = [5,5,4,4,5,4,5,4,5, 4,4,5,4,5,4,5,4,5];
  const r4p4 = [4,4,4,4,5,3,5,4,4, 4,4,4,3,5,4,4,5,5];
  const r4p5 = [5,5,5,5,5,4,5,4,5, 5,5,5,4,5,4,5,5,5];
  const r4p6 = [4,5,4,4,5,4,5,4,5, 4,4,5,4,5,4,4,4,5];
  const r4p7 = [5,6,5,5,5,4,6,5,5, 5,5,5,5,5,5,5,5,6];
  const r4p8 = [5,5,4,5,5,4,5,5,5, 4,5,5,4,5,4,5,4,5];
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
        scores[`${round}-${playerId}-${holeIdx + 1}`] = score;
      });
    });
  });
  return scores;
})();

const INITIAL_DRIVE_DISTANCES: Record<string, number> = {
  'r1-1-1': 285, 'r1-2-1': 265, 'r1-3-1': 245, 'r1-4-1': 295,
  'r1-5-1': 230, 'r1-6-1': 275, 'r1-7-1': 220, 'r1-8-1': 255,
  'r1-1-10': 280, 'r1-4-10': 290, 'r1-6-10': 270,
  'r2-1-1': 290, 'r2-2-1': 270, 'r2-3-1': 250, 'r2-4-1': 302,
  'r2-5-1': 235, 'r2-6-1': 280, 'r2-7-1': 225, 'r2-8-1': 260,
  'r3-1-1': 288, 'r3-2-1': 268, 'r3-3-1': 248, 'r3-4-1': 298,
  'r3-5-1': 238, 'r3-6-1': 278, 'r3-7-1': 222, 'r3-8-1': 258,
  'r4-1-1': 282, 'r4-2-1': 262, 'r4-3-1': 252, 'r4-4-1': 305,
  'r4-5-1': 232, 'r4-6-1': 272, 'r4-7-1': 218, 'r4-8-1': 252,
};

const INITIAL_CLOSEST_PIN: Record<string, number> = {
  'r1-1-6': 12, 'r1-2-6': 18, 'r1-3-6': 25, 'r1-4-6': 8,
  'r1-5-6': 35, 'r1-6-6': 15, 'r1-7-6': 42, 'r1-8-6': 22,
  'r1-1-13': 15, 'r1-2-13': 20, 'r1-3-13': 28, 'r1-4-13': 5,
  'r1-5-13': 38, 'r1-6-13': 18, 'r1-7-13': 45, 'r1-8-13': 25,
  'r2-1-6': 10, 'r2-2-6': 22, 'r2-3-6': 30, 'r2-4-6': 6,
  'r2-5-6': 40, 'r2-6-6': 14, 'r2-7-6': 48, 'r2-8-6': 20,
  'r3-1-6': 14, 'r3-2-6': 24, 'r3-3-6': 32, 'r3-4-6': 9,
  'r3-5-6': 38, 'r3-6-6': 11, 'r3-7-6': 50, 'r3-8-6': 26,
  'r4-1-6': 8, 'r4-2-6': 19, 'r4-3-6': 27, 'r4-4-6': 4,
  'r4-5-6': 36, 'r4-6-6': 16, 'r4-7-6': 44, 'r4-8-6': 23,
};

const INITIAL_LOST_BALLS: Record<string, number> = {
  'r1-1': 1, 'r1-2': 2, 'r1-3': 3, 'r1-4': 0,
  'r1-5': 4, 'r1-6': 1, 'r1-7': 5, 'r1-8': 2,
  'r2-1': 0, 'r2-2': 1, 'r2-3': 2, 'r2-4': 1,
  'r2-5': 3, 'r2-6': 1, 'r2-7': 4, 'r2-8': 2,
  'r3-1': 1, 'r3-2': 2, 'r3-3': 2, 'r3-4': 1,
  'r3-5': 2, 'r3-6': 0, 'r3-7': 3, 'r3-8': 2,
  'r4-1': 1, 'r4-2': 1, 'r4-3': 2, 'r4-4': 0,
  'r4-5': 3, 'r4-6': 1, 'r4-7': 4, 'r4-8': 1,
};

const INITIAL_PAIRINGS: Record<string, Match[]> = {
  'r2': [
    { id: 'm1', roundId: 'r2', team1PlayerIds: ['1'], team2PlayerIds: ['2'] },
    { id: 'm2', roundId: 'r2', team1PlayerIds: ['3'], team2PlayerIds: ['4'] },
    { id: 'm3', roundId: 'r2', team1PlayerIds: ['5'], team2PlayerIds: ['6'] },
    { id: 'm4', roundId: 'r2', team1PlayerIds: ['7'], team2PlayerIds: ['8'] },
  ],
  'r3': [
    { id: 'm1', roundId: 'r3', team1PlayerIds: ['1', '3'], team2PlayerIds: ['2', '4'] },
    { id: 'm2', roundId: 'r3', team1PlayerIds: ['5', '7'], team2PlayerIds: ['6', '8'] },
  ],
  'r4': [
    { id: 'm1', roundId: 'r4', team1PlayerIds: ['1', '3', '5', '7'], team2PlayerIds: ['2', '4', '6', '8'] },
  ],
};

export function DataProvider({ children }: { children: ReactNode }) {
  const [rounds, setRounds] = useState(MOCK_ROUNDS);
  const [teams, setTeams] = useState<Team[]>(MOCK_TEAMS);
  const [players, setPlayers] = useState<Player[]>([]);
  const [funds, setFunds] = useState<Record<string, number>>({});
  
  // Fetch real players from database
  useEffect(() => {
    fetch('/api/players')
      .then(res => res.ok ? res.json() : [])
      .then((data: Player[]) => setPlayers(data))
      .catch(() => setPlayers([]));
  }, []);
  
  // Helper to find player by ID
  const getPlayer = (id: string): Player | undefined => {
    return players.find(p => p.id === id);
  };
  const [lifetimeDeposits, setLifetimeDeposits] = useState<Record<string, number>>({});
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [tabTransactions, setTabTransactions] = useState<TabTransaction[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentTransaction[]>([]);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [driveDistances, setDriveDistances] = useState<Record<string, number>>({});
  const [closestPinDistances, setClosestPinDistances] = useState<Record<string, number>>({});
  const [greenInRegulation, setGreenInRegulation] = useState<Record<string, boolean>>({});
  const [lostBalls, setLostBalls] = useState<Record<string, number>>({});
  const [playerHoles, setPlayerHoles] = useState<Record<string, number>>({});
  const [pairings, setPairingsState] = useState<Record<string, Match[]>>({});
  const [isTeamsLocked, setTeamsLocked] = useState(true);
  const [activeRoundId, setActiveRoundId] = useState('r1');
  const [activeCourseId, setActiveCourseId] = useState('norman');
  const [settlements, setSettlements] = useState<Record<string, number>>({});
  const [manualDebts, setManualDebts] = useState<Record<string, number>>({});
  const [pendingDebtPayments, setPendingDebtPayments] = useState<Record<string, number>>({});
  const [pendingBetPayments, setPendingBetPayments] = useState<Record<string, number>>({});
  
  const [invitations, setInvitations] = useState<Record<string, Record<string, 'pending' | 'accepted' | 'declined' | 'withdrawn'>>>({});
  const [invitationsList, setInvitationsList] = useState<Array<{ id: string; roundId: string; playerId: string; status: string; roundName: string; roundStatus: string }>>([]);
  const [friendRequests, setFriendRequests] = useState<Array<{ id: string; requesterId: string; recipientId: string; status: string; createdAt: Date }>>([]);
  
  const [tournamentHistory, setTournamentHistory] = useState<TournamentHistoryItem[]>([]); // New

  const archiveTournament = (data: TournamentHistoryItem) => {
    setTournamentHistory(prev => [data, ...prev]);
  };

  // Fetch invitations for a player from the database (memoized to prevent infinite loops)
  // testPlayerId is passed when in test mode to send the X-Test-Player-Id header
  const fetchPlayerInvitations = useCallback(async (playerId: string, testPlayerId?: string) => {
    try {
      const headers: Record<string, string> = {};
      if (testPlayerId) {
        headers['X-Test-Player-Id'] = testPlayerId;
      }
      console.log('[FetchInvitations] Fetching for playerId:', playerId, 'testPlayerId:', testPlayerId);
      const response = await fetch(`/api/players/${playerId}/invitations`, {
        credentials: 'include',
        headers
      });
      console.log('[FetchInvitations] Response status:', response.status);
      if (response.ok) {
        const data = await response.json();
        // Convert array to nested Record format for local state
        const inviteMap: Record<string, Record<string, 'pending' | 'accepted' | 'declined' | 'withdrawn'>> = {};
        const roundStatusUpdates: Record<string, 'pending' | 'active' | 'completed'> = {};
        
        // Also store as flat array for simpler badge calculation
        const flatList: Array<{ id: string; roundId: string; playerId: string; status: string; roundName: string; roundStatus: string }> = [];
        
        data.forEach((inv: { id: string; roundId: string; playerId: string; status: 'pending' | 'accepted' | 'declined' | 'withdrawn'; roundStatus: 'pending' | 'active' | 'completed'; roundName: string }) => {
          if (!inviteMap[inv.roundId]) inviteMap[inv.roundId] = {};
          inviteMap[inv.roundId][inv.playerId] = inv.status;
          // Also track the round status from database
          roundStatusUpdates[inv.roundId] = inv.roundStatus;
          // Add to flat list
          flatList.push({
            id: inv.id,
            roundId: inv.roundId,
            playerId: inv.playerId,
            status: inv.status,
            roundName: inv.roundName,
            roundStatus: inv.roundStatus
          });
        });
        
        setInvitations(inviteMap);
        setInvitationsList(flatList);
        console.log('[FetchInvitations] Loaded', flatList.length, 'invitations');
        // Update roundStatus with database values for invited rounds
        setRoundStatus(prev => ({ ...prev, ...roundStatusUpdates }));
      } else {
        const errorText = await response.text();
        console.error('[FetchInvitations] Error response:', response.status, errorText);
      }
    } catch (error) {
      console.error('[FetchInvitations] Failed:', error);
    }
  }, []);

  const invitePlayer = async (roundId: string, playerId: string, dbRoundId?: string) => {
    // Use database round ID if provided, otherwise look it up from mapping
    const actualDbRoundId = dbRoundId || dbRoundIds[roundId];
    
    if (!actualDbRoundId) {
      console.error('No database round ID available for invitation - skipping');
      return;
    }
    
    // Call API to persist invitation with database round ID
    try {
      const response = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ roundId: actualDbRoundId, playerId })
      });
      
      // Only update local state after successful API call
      // Use database UUID as key for consistency with fetchPlayerInvitations
      if (response.ok) {
        setInvitations(prev => ({
            ...prev,
            [actualDbRoundId]: {
                ...(prev[actualDbRoundId] || {}),
                [playerId]: 'pending'
            }
        }));
        // Also update roundStatus with database UUID if not already set
        // The actual status comes from the round creation, not forced here
        setRoundStatus(prev => {
            if (prev[actualDbRoundId]) return prev;
            // Look up status from local round or default to pending
            const localStatus = prev[roundId];
            return { ...prev, [actualDbRoundId]: localStatus || 'pending' };
        });
      } else {
        console.error('Failed to create invitation:', await response.text());
      }
    } catch (error) {
      console.error('Failed to send invitation:', error);
    }
  };

  const respondToInvitation = async (roundId: string, playerId: string, response: 'accepted' | 'declined') => {
    // Get database UUID - roundId might be local (r1, r2) or already a UUID
    const actualDbRoundId = dbRoundIds[roundId] || roundId;
    
    // Optimistic update using database UUID
    setInvitations(prev => ({
        ...prev,
        [actualDbRoundId]: {
            ...(prev[actualDbRoundId] || {}),
            [playerId]: response
        }
    }));
    
    // Call API to update status with database UUID
    try {
      await fetch(`/api/invitations/${actualDbRoundId}/${playerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: response })
      });
    } catch (error) {
      console.error('Failed to update invitation:', error);
    }
  };

  // Friend Request functions
  // testPlayerId is passed when in test mode to send the X-Test-Player-Id header
  const fetchFriendRequests = useCallback(async (playerId: string, testPlayerId?: string) => {
    try {
      const headers: Record<string, string> = {};
      if (testPlayerId) {
        headers['X-Test-Player-Id'] = testPlayerId;
      }
      const response = await fetch(`/api/players/${playerId}/friend-requests`, {
        credentials: 'include',
        headers
      });
      if (response.ok) {
        const data = await response.json();
        setFriendRequests(data);
      }
    } catch (error) {
      console.error('Failed to fetch friend requests:', error);
    }
  }, []);

  const sendFriendRequest = async (recipientId: string) => {
    try {
      const response = await fetch('/api/friend-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ recipientId })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send friend request');
      }
    } catch (error) {
      console.error('Failed to send friend request:', error);
      throw error;
    }
  };

  const respondToFriendRequest = async (requestId: string, status: 'accepted' | 'declined') => {
    // Optimistic update - remove from list
    setFriendRequests(prev => prev.filter(r => r.id !== requestId));
    
    try {
      await fetch(`/api/friend-requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status })
      });
    } catch (error) {
      console.error('Failed to respond to friend request:', error);
    }
  };

  // Tournament Setup State
  const [tournamentSetup, setTournamentSetup] = useState<TournamentSetup>({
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
  
  // Round Status
  const [roundStatus, setRoundStatus] = useState<Record<string, 'pending' | 'active' | 'completed'>>({
    'r1': 'pending',
    'r2': 'pending',
    'r3': 'pending',
    'r4': 'pending'
  });
  
  // Mapping from local round IDs (r1, r2) to database UUIDs
  const [dbRoundIds, setDbRoundIds] = useState<Record<string, string>>({});
  
  // Mapping from round IDs to creator player IDs
  const [roundCreators, setRoundCreators] = useState<Record<string, string>>({});

  const [playerRoundStatus, setPlayerRoundStatus] = useState<Record<string, Record<string, 'active' | 'completed' | 'archived'>>>({});
  const [roundHistory, setRoundHistory] = useState<Record<string, Array<{
    roundId: string;
    roundNumber: number;
    courseName: string;
    date: number;
    totalScore: number;
    scores: Record<number, number>;
  }>>>({});

  const startRound = async (roundId: string, courseId?: string, gameType?: string, createdBy?: string): Promise<{ dbRoundId: string | null; wasPromotion: boolean }> => {
    console.log('startRound called:', { roundId, courseId, gameType, createdBy });
    
    const existingDbRoundId = dbRoundIds[roundId];
    
    // Helper to activate local state
    const activateLocalState = () => {
      setRoundStatus(prev => ({ ...prev, [roundId]: 'active' }));
      setPlayerRoundStatus(prev => {
          if (prev[roundId]) return prev;
          const initialStatus: Record<string, 'active' | 'completed' | 'archived'> = {};
          players.forEach(player => {
              initialStatus[player.id] = 'active';
          });
          return { ...prev, [roundId]: initialStatus };
      });
    };
    
    // If a round already exists in DB (created via createPendingRound), promote it to active
    if (existingDbRoundId) {
      console.log('Promoting existing pending round to active:', existingDbRoundId);
      try {
        const response = await fetch(`/api/rounds/${existingDbRoundId}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ status: 'active' })
        });
        
        if (response.ok) {
          console.log('Round promoted to active successfully');
          activateLocalState();
          return { dbRoundId: existingDbRoundId, wasPromotion: true };
        } else {
          console.error('Failed to promote round to active:', await response.text());
          activateLocalState();
          return { dbRoundId: existingDbRoundId, wasPromotion: true };
        }
      } catch (error) {
        console.error('Failed to promote round to active:', error);
        activateLocalState();
        return { dbRoundId: existingDbRoundId, wasPromotion: true };
      }
    }
    
    // Validate required parameters for new DB round creation
    if (!courseId || !gameType) {
      console.warn('startRound called without courseId or gameType - round will not be persisted to database', { courseId, gameType });
      activateLocalState();
      return { dbRoundId: null, wasPromotion: false };
    }
    
    // Create new round in DB (no pending round exists)
    try {
      const response = await fetch('/api/rounds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: `Round ${roundId.replace('r', '')}`,
          courseId,
          date: new Date().toISOString().split('T')[0],
          gameType,
          status: 'active',
          createdBy
        })
      });
      
      if (response.ok) {
        const dbRound = await response.json();
        console.log('Round created successfully in DB:', dbRound);
        setDbRoundIds(prev => ({ ...prev, [roundId]: dbRound.id }));
        if (createdBy) {
          setRoundCreators(prev => ({ ...prev, [roundId]: createdBy }));
        }
        activateLocalState();
        return { dbRoundId: dbRound.id, wasPromotion: false };
      } else {
        const errorText = await response.text();
        console.error('Failed to create round in database:', response.status, errorText);
        activateLocalState();
        return { dbRoundId: null, wasPromotion: false };
      }
    } catch (error) {
      console.error('Failed to create round in database:', error);
      activateLocalState();
      return { dbRoundId: null, wasPromotion: false };
    }
  };

  const createPendingRound = async (roundId: string, courseId?: string, gameType?: string, createdBy?: string): Promise<string | null> => {
    console.log('createPendingRound called:', { roundId, courseId, gameType, createdBy });
    
    if (!courseId || !gameType) {
      console.warn('createPendingRound called without courseId or gameType - round will not be persisted to database');
      return null;
    }
    
    try {
      const response = await fetch('/api/rounds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: `Round ${roundId.replace('r', '')}`,
          courseId,
          date: new Date().toISOString().split('T')[0],
          gameType,
          status: 'pending',
          createdBy
        })
      });
      
      if (response.ok) {
        const dbRound = await response.json();
        console.log('Pending round created successfully in DB:', dbRound);
        setDbRoundIds(prev => ({ ...prev, [roundId]: dbRound.id }));
        if (createdBy) {
          setRoundCreators(prev => ({ ...prev, [roundId]: createdBy }));
        }
        return dbRound.id;
      } else {
        const errorText = await response.text();
        console.error('Failed to create pending round in database:', response.status, errorText);
        return null;
      }
    } catch (error) {
      console.error('Failed to create pending round in database:', error);
      return null;
    }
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

  const leaveRound = async (roundId: string, playerId: string): Promise<void> => {
    // Get database UUID - roundId might be local (r1, r2) or already a UUID
    const actualDbRoundId = dbRoundIds[roundId] || roundId;
    
    // Optimistic update - mark as withdrawn locally
    setInvitations(prev => ({
        ...prev,
        [actualDbRoundId]: {
            ...(prev[actualDbRoundId] || {}),
            [playerId]: 'withdrawn'
        }
    }));
    
    // Also update local player round status
    setPlayerRoundStatus(prev => ({
        ...prev,
        [roundId]: {
            ...(prev[roundId] || {}),
            [playerId]: 'archived'
        }
    }));
    
    // Call API to update invitation status to 'withdrawn'
    try {
      const response = await fetch(`/api/invitations/${actualDbRoundId}/${playerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: 'withdrawn' })
      });
      if (response.ok) {
        console.log('Successfully left round:', actualDbRoundId);
      } else {
        const errorText = await response.text();
        console.error('Failed to leave round - API error:', response.status, errorText);
      }
    } catch (error) {
      console.error('Failed to leave round:', error);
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
    
    // Clear teams entirely so team standings don't show
    setTeams([]);
    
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
    setInvitationsList([]);
    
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

  // Helper to ensure at least N teams exist, creating them if needed
  // Returns the current teams array (after ensuring count)
  const ensureTeams = (count: number): Team[] => {
    let currentTeams = teams;
    if (currentTeams.length < count) {
      const newTeams = [...currentTeams];
      while (newTeams.length < count) {
        const idx = newTeams.length;
        newTeams.push({
          id: `team-${idx + 1}`,
          name: `Team ${idx + 1}`,
          playerIds: []
        });
      }
      setTeams(newTeams);
      currentTeams = newTeams;
    }
    return currentTeams;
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
      players,
      getPlayer,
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
      ensureTeams,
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
      dbRoundIds,
      roundCreators,
      startRound,
      createPendingRound,
      leaveRound,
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
      invitationsList,
      fetchPlayerInvitations,
      invitePlayer,
      respondToInvitation,
      // Friend Requests
      friendRequests,
      fetchFriendRequests,
      sendFriendRequest,
      respondToFriendRequest,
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
