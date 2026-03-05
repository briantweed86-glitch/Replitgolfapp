import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode, useMemo } from 'react';
import { MOCK_ROUNDS, MOCK_TEAMS, MOCK_COURSES, MOCK_PLAYERS, Team, Round, Match, Player, Course, Hole, TeeColor } from './mockData';
import { toast } from 'sonner';

const generateTeesFromBase = (baseHoles: Hole[]): Record<TeeColor, Hole[]> => {
  const modify = (holes: Hole[], yardageMod: number, handicapShift: number = 0): Hole[] => {
    return holes.map(h => ({
      ...h,
      yardage: Math.max(50, h.yardage + yardageMod),
      handicap: ((h.handicap + handicapShift - 1) % 18) + 1
    }));
  };
  return {
    'Platinum': modify(baseHoles, 30, 0),
    'Black': baseHoles,
    'Blue': modify(baseHoles, 15, 0),
    'White': modify(baseHoles, -25, 2),
    'Red': modify(baseHoles, -60, 3),
    'Green': modify(baseHoles, -50, 4),
    'Gold': modify(baseHoles, -80, 6)
  };
};

function dbCourseToAppCourse(dbCourse: any): Course {
  const holes = dbCourse.holes as Hole[];
  let tees = dbCourse.tees as Record<TeeColor, Hole[]> | null;
  if (!tees) {
    tees = generateTeesFromBase(holes);
  }
  return {
    id: dbCourse.id,
    name: dbCourse.name,
    holes,
    tees: tees as Record<TeeColor, Hole[]>,
  };
}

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
  rounds: Round[];
  roundsLoaded: boolean;
  teams: Team[];
  funds: Record<string, number>; // playerId -> current wallet balance
  lifetimeDeposits: Record<string, number>; // playerId -> total amount deposited
  deposits: Deposit[];
  tabTransactions: TabTransaction[]; // History of tab splits
  paymentHistory: PaymentTransaction[]; // History of P2P payments
  requestDeposit: (playerId: string, amount: number) => void;
  confirmDeposit: (depositId: string) => void;
  addFunds: (playerId: string, amount: number) => void; // Keeping for compatibility but deprecated
  clearFunds: (playerId: string) => void;
  createRound: (round: Omit<Round, 'id'>, createdBy: string, playerIds?: string[]) => Promise<Round | null>;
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
  scoreNotificationsEnabled: Record<string, boolean>;
  setScoreNotificationsEnabled: (roundId: string, enabled: boolean) => void;
  roundStatus: Record<string, 'pending' | 'active' | 'completed'>;
  roundHoleModes: Record<string, '18' | 'front9' | 'back9'>;
  setRoundHoleMode: (roundId: string, mode: '18' | 'front9' | 'back9') => void;
  maxScoreEnabled: Record<string, string | false>;
  setMaxScoreEnabled: (roundId: string, mode: string | false) => void;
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
  startRound: (roundId: string) => Promise<void>;
  finishRound: (roundId: string, playerId?: string) => Promise<void>;
  archiveRound: (roundId: string, playerId: string) => void;
  resumeRound: (roundId: string, playerId: string) => void;
  restartRound: (roundId: string) => void;
  deleteRound: (roundId: string) => Promise<void>;
  
  // Betting
  bettingState: Record<string, { participants: Record<string, number>; bets: Bet[] }>;
  settlements: Record<string, number>; // "fromId-toId" -> total amount settled
  manualDebts: Record<string, number>; // "fromId-toId" -> current debt amount
  toggleBettingParticipant: (roundId: string, playerId: string, isParticipating: boolean, startHole: number) => void;
  placeBet: (roundId: string, holeNumber: number, initiatorId: string, targetId: string, amount: number, type: BetType) => Promise<{ error: string } | void>;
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
  invitationDetails: Record<string, Record<string, { invitedBy: string; createdAt: string }>>;
  invitePlayer: (roundId: string, playerId: string, invitedBy?: string, status?: 'pending' | 'accepted') => void;
  respondToInvitation: (roundId: string, playerId: string, response: 'accepted' | 'declined') => void;

  // Group Chat
  groupChatEnabled: boolean;
  setGroupChatEnabled: (enabled: boolean) => void;
  groupChatVisible: Record<string, boolean>;
  setGroupChatVisibleForUser: (playerId: string, visible: boolean) => void;
  showMatchScores: Record<string, boolean>;
  setShowMatchScoresForUser: (playerId: string, enabled: boolean) => void;
  groupChatMessages: Array<{ id: string; playerId: string; text: string | null; imageData: string | null; replyToId: string | null; editedAt: string | null; createdAt: string }>;
  sendGroupChatMessage: (playerId: string, text: string, imageData?: string, replyToId?: string) => void;
  editChatMessage: (messageId: string, newText: string) => void;
  deleteChatMessage: (messageId: string) => void;

  // Player Profiles (synced across devices)
  playerProfiles: Record<string, { name?: string; handicap?: number; image?: string; email?: string; username?: string; venmoUsername?: string }>;
  getPlayerProfile: (playerId: string) => { name?: string; handicap?: number; image?: string; email?: string; username?: string } | undefined;
  getMergedPlayerData: (playerId: string) => { id: string; name: string; handicap?: number; image?: string; email?: string; username?: string; avatar?: string } | undefined;
  players: Player[];

  // Tournament Setup Persistence
  tournamentSetup: TournamentSetup;
  setTournamentSetup: React.Dispatch<React.SetStateAction<TournamentSetup>>;

  // Stroke Allocations: roundId -> playerId -> holeNumber -> strokes given (0-2)
  strokeAllocations: Record<string, Record<string, Record<number, number>>>;
  setStrokeAllocations: React.Dispatch<React.SetStateAction<Record<string, Record<string, Record<number, number>>>>>;
  getAdjustedScore: (roundId: string, playerId: string, holeNumber: number, actualScore: number) => number;
  getStrokesForHole: (roundId: string, playerId: string, holeNumber: number) => number;
  resetActiveGame: () => Promise<void>;
  leaveRound: (roundId: string, playerId: string) => Promise<void>;
  getCourseById: (courseId: string) => Course | undefined;
  allCourses: Course[];

  caddyEnabled: boolean;
  setCaddyEnabled: (enabled: boolean) => void;
  caddyEnabledMap: Record<string, boolean>;
  setCaddyEnabledForUser: (playerId: string, enabled: boolean) => void;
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
  createdBy?: string;
  tournamentCourses?: string[];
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
  const [rounds, setRounds] = useState<Round[]>([]);
  const [roundsLoaded, setRoundsLoaded] = useState(false);
  const [teams, setTeams] = useState<Team[]>([]);
  const [funds, setFunds] = useState<Record<string, number>>({});
  const [lifetimeDeposits, setLifetimeDeposits] = useState<Record<string, number>>({});
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [tabTransactions, setTabTransactions] = useState<TabTransaction[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentTransaction[]>([]);
  const [scores, setScores] = useState<Record<string, number>>({});
  const pendingSaves = useRef<Set<string>>(new Set());
  const [driveDistances, setDriveDistances] = useState<Record<string, number>>({});
  const [closestPinDistances, setClosestPinDistances] = useState<Record<string, number>>({});
  const [greenInRegulation, setGreenInRegulation] = useState<Record<string, boolean>>({});
  const [lostBalls, setLostBalls] = useState<Record<string, number>>({});
  const [playerHoles, setPlayerHoles] = useState<Record<string, number>>({});
  const [pairings, setPairingsState] = useState<Record<string, Match[]>>({});
  const [isTeamsLocked, setTeamsLocked] = useState(true);
  const [activeRoundId, setActiveRoundId] = useState('');
  const [activeCourseId, setActiveCourseId] = useState('norman');
  const [settlements, setSettlements] = useState<Record<string, number>>({});
  const [manualDebts, setManualDebts] = useState<Record<string, number>>({});
  const [pendingDebtPayments, setPendingDebtPayments] = useState<Record<string, number>>({});
  const [pendingBetPayments, setPendingBetPayments] = useState<Record<string, number>>({});
  
  const [invitations, setInvitations] = useState<Record<string, Record<string, 'pending' | 'accepted' | 'declined'>>>({});
  const [invitationDetails, setInvitationDetails] = useState<Record<string, Record<string, { invitedBy: string; createdAt: string }>>>({});

  const [groupChatEnabled, setGroupChatEnabledState] = useState(false);
  const [groupChatVisible, setGroupChatVisible] = useState<Record<string, boolean>>({});
  const [showMatchScores, setShowMatchScoresState] = useState<Record<string, boolean>>({});
  const [groupChatMessages, setGroupChatMessages] = useState<Array<{ id: string; playerId: string; text: string | null; imageData: string | null; replyToId: string | null; editedAt: string | null; createdAt: string }>>([]);
  const chatPollRef = useRef<NodeJS.Timeout | null>(null);

  const getTournamentId = useCallback(() => {
    return 'tournament-active';
  }, []);

  const fetchChatMessages = useCallback(async () => {
    try {
      const tid = getTournamentId();
      const res = await fetch(`/api/chat-messages/${tid}`);
      if (res.ok) {
        const data = await res.json();
        setGroupChatMessages(data.map((m: any) => ({
          id: m.id,
          playerId: m.playerId,
          text: m.text,
          imageData: m.imageData,
          replyToId: m.replyToId,
          editedAt: m.editedAt,
          createdAt: m.createdAt,
        })));
      }
    } catch (e) {
      console.error('Error fetching chat messages:', e);
    }
  }, [getTournamentId]);

  useEffect(() => {
    if (groupChatEnabled) {
      fetchChatMessages();
      chatPollRef.current = setInterval(fetchChatMessages, 5000);
    } else {
      if (chatPollRef.current) clearInterval(chatPollRef.current);
    }
    return () => {
      if (chatPollRef.current) clearInterval(chatPollRef.current);
    };
  }, [groupChatEnabled, fetchChatMessages]);

  const setGroupChatEnabled = useCallback((enabled: boolean) => {
    setGroupChatEnabledState(enabled);
    fetch('/api/app-state/groupChatEnabled', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: enabled }),
    }).catch(console.error);
  }, []);

  const setShowMatchScoresForUser = useCallback((playerId: string, enabled: boolean) => {
    setShowMatchScoresState(prev => {
      const next = { ...prev, [playerId]: enabled };
      fetch('/api/app-state/showMatchScores', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: next }),
      }).catch(console.error);
      return next;
    });
  }, []);

  const setGroupChatVisibleForUser = useCallback((playerId: string, visible: boolean) => {
    setGroupChatVisible(prev => ({ ...prev, [playerId]: visible }));
  }, []);

  const sendGroupChatMessage = useCallback(async (playerId: string, text: string, imageData?: string, replyToId?: string) => {
    try {
      const tid = getTournamentId();
      const res = await fetch('/api/chat-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tournamentId: tid,
          playerId,
          text: text || null,
          imageData: imageData || null,
          replyToId: replyToId || null,
        }),
      });
      if (res.ok) {
        const msg = await res.json();
        setGroupChatMessages(prev => [...prev, {
          id: msg.id,
          playerId: msg.playerId,
          text: msg.text,
          imageData: msg.imageData,
          replyToId: msg.replyToId,
          editedAt: msg.editedAt,
          createdAt: msg.createdAt,
        }]);
      }
    } catch (e) {
      console.error('Error sending chat message:', e);
    }
  }, [getTournamentId]);

  const editChatMessage = useCallback(async (messageId: string, newText: string) => {
    try {
      const res = await fetch(`/api/chat-messages/${messageId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: newText }),
      });
      if (res.ok) {
        const updated = await res.json();
        setGroupChatMessages(prev => prev.map(m => m.id === messageId ? {
          ...m,
          text: updated.text,
          editedAt: updated.editedAt,
        } : m));
      }
    } catch (e) {
      console.error('Error editing chat message:', e);
    }
  }, []);

  const deleteChatMessage = useCallback(async (messageId: string) => {
    try {
      const res = await fetch(`/api/chat-messages/${messageId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setGroupChatMessages(prev => prev.filter(m => m.id !== messageId));
      }
    } catch (e) {
      console.error('Error deleting chat message:', e);
    }
  }, []);

  // Player profiles synced from database
  const [playerProfiles, setPlayerProfiles] = useState<Record<string, { name?: string; handicap?: number; image?: string; email?: string; username?: string; venmoUsername?: string }>>({});
  
  const [tournamentHistory, setTournamentHistory] = useState<TournamentHistoryItem[]>([]);
  const [dbCourses, setDbCourses] = useState<Course[]>([]);

  const allCourses = useMemo(() => {
    const dbIds = new Set(dbCourses.map(c => c.id));
    const filteredMock = MOCK_COURSES.filter(c => !dbIds.has(c.id));
    return [...filteredMock, ...dbCourses];
  }, [dbCourses]);
  const allCoursesRef = useRef(allCourses);
  useEffect(() => { allCoursesRef.current = allCourses; }, [allCourses]);

  const getCourseById = useCallback((courseId: string): Course | undefined => {
    return allCoursesRef.current.find(c => c.id === courseId);
  }, []);

  useEffect(() => {
    const fetchDbCourses = async () => {
      try {
        const res = await fetch('/api/courses');
        if (!res.ok) return;
        const data = await res.json();
        setDbCourses(data.map(dbCourseToAppCourse));
      } catch (e) {
        console.error('Failed to fetch DB courses:', e);
      }
    };
    fetchDbCourses();
    const interval = setInterval(fetchDbCourses, 60000);
    return () => clearInterval(interval);
  }, []);

  const archiveTournament = (data: TournamentHistoryItem) => {
    setTournamentHistory(prev => {
      const newHistory = [data, ...prev];
      fetch('/api/app-state/tournamentHistory', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: newHistory })
      }).catch(err => console.error('Error saving tournament history:', err));
      return newHistory;
    });
  };

  // Fetch rounds from server
  const roundCourseFixRef = React.useRef<Record<string, boolean>>({});
  const fetchRounds = useCallback(async () => {
    try {
      const response = await fetch('/api/rounds');
      if (response.ok) {
        const data = await response.json();
        // Convert DB format to frontend Round format
        const loadedRounds: Round[] = data.map((r: any) => {
          const round: Round = {
            id: r.id,
            name: r.name,
            courseId: r.courseId,
            date: r.date,
            gameType: r.gameType,
            createdBy: r.createdBy,
            playerIds: r.playerIds || [],
          };
          // For tournament rounds (r1, r2, etc.), override with tournament setup values
          const match = r.id.match(/^r(\d+)$/);
          if (match && tournamentSetupRef.current.status === 'active') {
            const roundIdx = parseInt(match[1]) - 1;
            const setupCourse = tournamentSetupRef.current.roundCourses?.[roundIdx];
            const setupGameType = tournamentSetupRef.current.roundConfigs?.[roundIdx];
            if (setupCourse && setupCourse !== r.courseId) {
              round.courseId = setupCourse;
              if (!roundCourseFixRef.current[r.id]) {
                roundCourseFixRef.current[r.id] = true;
                fetch(`/api/rounds/${r.id}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ courseId: setupCourse })
                }).then(() => { roundCourseFixRef.current[r.id] = false; })
                  .catch(() => { roundCourseFixRef.current[r.id] = false; });
              }
            }
            if (setupGameType && setupGameType !== r.gameType) {
              round.gameType = setupGameType as Round['gameType'];
              fetch(`/api/rounds/${r.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ gameType: setupGameType })
              }).catch(() => {});
            }
          }
          return round;
        });
        setRounds(prev => {
          // Merge DB rounds with existing tournament placeholders that aren't in DB yet
          const dbIds = new Set(loadedRounds.map(r => r.id));
          const placeholders = prev.filter(r => r.id.match(/^r\d+$/) && !dbIds.has(r.id));
          const merged = [...loadedRounds, ...placeholders];
          const prevJson = JSON.stringify(prev);
          const newJson = JSON.stringify(merged);
          return prevJson === newJson ? prev : merged;
        });
        setRoundsLoaded(true);
        
        // Rehydrate roundStatus from database
        const statusMap: Record<string, 'pending' | 'active' | 'completed'> = {};
        data.forEach((r: any) => {
          if (r.status && ['pending', 'active', 'completed'].includes(r.status)) {
            statusMap[r.id] = r.status;
          }
        });
        setRoundStatus(prev => {
          const merged = { ...prev, ...statusMap };
          return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
        });
        
        // Set active round to first active/pending round if not set
        if (!activeRoundId) {
          const activeOrPendingRound = data.find((r: any) => r.status === 'active' || r.status === 'pending');
          if (activeOrPendingRound) {
            setActiveRoundId(activeOrPendingRound.id);
          } else if (loadedRounds.length > 0) {
            setActiveRoundId(loadedRounds[0].id);
          }
        }
      }
    } catch (error) {
      // silenced transient fetch error
      setRoundsLoaded(true);
    }
  }, [activeRoundId]);

  // Create a new round and save to database
  const createRound = useCallback(async (round: Omit<Round, 'id'>, createdBy: string, playerIds: string[] = []): Promise<Round | null> => {
    try {
      const response = await fetch('/api/rounds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: round.name,
          courseId: round.courseId,
          date: round.date,
          gameType: round.gameType,
          createdBy,
          playerIds,
          status: 'pending',
        })
      });
      if (response.ok) {
        const newRound = await response.json();
        const frontendRound: Round = {
          id: newRound.id,
          name: newRound.name,
          courseId: newRound.courseId,
          date: newRound.date,
          gameType: newRound.gameType,
          createdBy: newRound.createdBy,
        };
        setRounds(prev => [...prev, frontendRound]);
        return frontendRound;
      }
    } catch (error) {
      console.error('Error creating round:', error);
    }
    return null;
  }, []);

  // Fetch invitations from server
  const fetchInvitations = useCallback(async () => {
    try {
      const response = await fetch('/api/invitations');
      if (response.ok) {
        const data = await response.json();
        const invitationMap: Record<string, Record<string, 'pending' | 'accepted' | 'declined'>> = {};
        const detailsMap: Record<string, Record<string, { invitedBy: string; createdAt: string }>> = {};
        data.forEach((inv: { roundId: string; playerId: string; status: string; invitedBy?: string; createdAt?: string }) => {
          if (!invitationMap[inv.roundId]) {
            invitationMap[inv.roundId] = {};
          }
          invitationMap[inv.roundId][inv.playerId] = inv.status as 'pending' | 'accepted' | 'declined';
          if (!detailsMap[inv.roundId]) {
            detailsMap[inv.roundId] = {};
          }
          detailsMap[inv.roundId][inv.playerId] = {
            invitedBy: inv.invitedBy || 'system',
            createdAt: inv.createdAt || new Date().toISOString()
          };
        });
        setInvitations(invitationMap);
        setInvitationDetails(detailsMap);
      }
    } catch (_error) {
    }
  }, []);

  // Fetch all player profiles from server - for cross-device sync
  const fetchPlayerProfiles = useCallback(async () => {
    try {
      const response = await fetch('/api/player-profiles');
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          const profileMap: Record<string, { name?: string; handicap?: number; image?: string; email?: string; username?: string; venmoUsername?: string }> = {};
          data.forEach((p: { playerId: string; name?: string; handicap?: number; hasImage?: boolean; email?: string; username?: string; venmoUsername?: string }) => {
            if (p.playerId) {
              profileMap[p.playerId] = {
                name: p.name,
                handicap: p.handicap,
                image: p.hasImage ? `/api/player-image/${p.playerId}` : undefined,
                email: p.email,
                username: p.username,
                venmoUsername: p.venmoUsername
              };
            }
          });
          setPlayerProfiles(profileMap);
        }
      }
    } catch (error) {
      // silenced transient fetch error
    }
  }, []);

  // Helper to get a player's profile
  const getPlayerProfile = useCallback((playerId: string) => {
    return playerProfiles[playerId];
  }, [playerProfiles]);

  // Helper to get merged player data (MOCK_PLAYERS + synced profiles)
  // Returns a full Player object with synced profile data
  const getMergedPlayerData = useCallback((playerId: string) => {
    const mockPlayer = MOCK_PLAYERS.find(p => p.id === playerId);
    if (!mockPlayer) return undefined;
    
    const profile = playerProfiles[playerId];
    if (!profile) return mockPlayer;
    
    const mergedName = profile.name || mockPlayer.name;
    return {
      ...mockPlayer,
      name: mergedName,
      handicap: profile.handicap ?? mockPlayer.handicap,
      image: profile.image || mockPlayer.image,
      email: profile.email || mockPlayer.email,
      username: profile.username || mockPlayer.username,
      avatar: mergedName.substring(0, 2).toUpperCase() // Update avatar based on merged name
    };
  }, [playerProfiles]);

  const players = useMemo(() => {
    return MOCK_PLAYERS.map(p => getMergedPlayerData(p.id) || p);
  }, [getMergedPlayerData]);

  // Fetch scores for a specific round
  const fetchScores = useCallback(async (roundId: string) => {
    if (!roundId) return;
    try {
      const response = await fetch(`/api/scores/${roundId}`);
      if (response.ok) {
        const data = await response.json();
        // Guard against null/undefined data
        if (!data || !Array.isArray(data)) return;
        
        // Convert DB format to frontend scores format
        const dbScoreMap: Record<string, number> = {};
        data.forEach((s: { roundId: string; playerId: string; holeNumber: number; strokes: number }) => {
          if (s && s.roundId && s.playerId && s.holeNumber != null && s.strokes != null) {
            const key = `${s.roundId}-${s.playerId}-${s.holeNumber}`;
            dbScoreMap[key] = s.strokes;
          }
        });
        setScores(prev => {
          const merged = { ...prev };
          Object.keys(merged).forEach(key => {
            if (key.startsWith(roundId + '-') && !(key in dbScoreMap) && !pendingSaves.current.has(key)) {
              delete merged[key];
            }
          });
          Object.entries(dbScoreMap).forEach(([key, value]) => {
            if (!pendingSaves.current.has(key)) {
              merged[key] = value;
            }
          });
          return merged;
        });
      }
    } catch (error) {
      // silenced transient fetch error
    }
  }, []);

  const saveScoreToDb = useCallback(async (roundId: string, playerId: string, holeNumber: number, strokes: number) => {
    const key = `${roundId}-${playerId}-${holeNumber}`;
    pendingSaves.current.add(key);
    try {
      const response = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundId, playerId, holeNumber, strokes })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Score save failed:', response.status, errorData);
      }
    } catch (error) {
      console.error('Error saving score:', error);
    } finally {
      setTimeout(() => {
        pendingSaves.current.delete(key);
      }, 5000);
    }
  }, []);

  const saveGameStat = useCallback(async (roundId: string, playerId: string, holeNumber: number, statType: string, value: string) => {
    const key = `${roundId}-${playerId}-${holeNumber}`;
    const lostBallKey = `${roundId}-${playerId}`;
    const guardKey = statType === 'drive_distance' ? `drive-${key}` :
                     statType === 'closest_pin' ? `pin-${key}` :
                     statType === 'gir' ? `gir-${key}` :
                     statType === 'lost_balls' ? `balls-${lostBallKey}` : key;
    pendingGameStatSaves.current.add(guardKey);
    try {
      await fetch('/api/game-stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundId, playerId, holeNumber, statType, value })
      });
    } catch (error) {
      console.error('Error saving game stat:', error);
    } finally {
      setTimeout(() => pendingGameStatSaves.current.delete(guardKey), 5000);
    }
  }, []);

  // Betting State - declared before the polling useEffect so it's available
  const [bettingState, setBettingState] = useState<Record<string, { participants: Record<string, number>; bets: Bet[] }>>({});

  const fetchBettingData = useCallback(async () => {
    try {
      const [betsRes, participantsRes] = await Promise.all([
        fetch('/api/bets'),
        fetch('/api/betting-participants')
      ]);
      if (betsRes.ok && participantsRes.ok) {
        const betsData = await betsRes.json();
        const participantsData = await participantsRes.json();
        
        const newState: Record<string, { participants: Record<string, number>; bets: Bet[] }> = {};
        
        participantsData.forEach((p: { roundId: string; playerId: string; startHole: number }) => {
          if (!newState[p.roundId]) newState[p.roundId] = { participants: {}, bets: [] };
          newState[p.roundId].participants[p.playerId] = p.startHole;
        });
        
        betsData.forEach((b: { id: string; roundId: string; holeNumber: number; initiatorId: string; targetId: string; amount: number; status: string; type: string; createdAt: string; winnerId?: string; result?: string }) => {
          if (!newState[b.roundId]) newState[b.roundId] = { participants: {}, bets: [] };
          newState[b.roundId].bets.push({
            id: b.id,
            roundId: b.roundId,
            holeNumber: b.holeNumber,
            initiatorId: b.initiatorId,
            targetId: b.targetId,
            amount: b.amount,
            status: b.status as Bet['status'],
            type: b.type as BetType,
            createdAt: new Date(b.createdAt).getTime(),
            winnerId: b.winnerId || undefined,
            result: b.result as Bet['result'] || undefined
          });
        });
        
        setBettingState(prev => {
          const merged = { ...newState };
          for (const roundId in prev) {
            if (!merged[roundId]) {
              merged[roundId] = { participants: {}, bets: [] };
            }
            const dbBetIds = new Set(merged[roundId].bets.map(b => b.id));
            const localOnlyBets = (prev[roundId]?.bets || []).filter(b => !dbBetIds.has(b.id));
            if (localOnlyBets.length > 0) {
              merged[roundId].bets = [...merged[roundId].bets, ...localOnlyBets];
            }
          }
          return merged;
        });
      }
    } catch (_error) {
    }
  }, []);

  const fetchTeams = useCallback(async () => {
    try {
      const res = await fetch('/api/teams');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const dbTeams: Team[] = data.map((t: any) => ({
            id: t.id,
            name: t.name,
            playerIds: Array.from(new Set(t.playerIds || [])),
          }));
          setTeams(prev => {
            const newJson = JSON.stringify(dbTeams);
            return JSON.stringify(prev) === newJson ? prev : dbTeams;
          });
        } else if (Array.isArray(data) && data.length === 0) {
          setTeams(prev => prev.length === 0 ? prev : []);
        }
      }
    } catch (error) {
      // silenced transient fetch error
    }
  }, []);

  const fetchPairings = useCallback(async () => {
    try {
      const res = await fetch('/api/match-pairings');
      if (res.ok) {
        const data = await res.json();
        const pairingMap: Record<string, Match[]> = {};
        data.forEach((p: any) => {
          if (!pairingMap[p.roundId]) pairingMap[p.roundId] = [];
          pairingMap[p.roundId].push({
            id: p.id,
            roundId: p.roundId,
            team1PlayerIds: p.team1PlayerIds || [],
            team2PlayerIds: p.team2PlayerIds || [],
          });
        });
        setPairingsState(prev => {
          const newJson = JSON.stringify(pairingMap);
          return JSON.stringify(prev) === newJson ? prev : pairingMap;
        });
      }
    } catch (error) {
      // silenced transient fetch error
    }
  }, []);

  const pendingGameStatSaves = useRef<Set<string>>(new Set());
  const fetchGameStats = useCallback(async () => {
    try {
      const res = await fetch('/api/game-stats');
      if (res.ok) {
        const data = await res.json();
        const drives: Record<string, number> = {};
        const pins: Record<string, number> = {};
        const gir: Record<string, boolean> = {};
        const balls: Record<string, number> = {};
        data.forEach((s: any) => {
          const key = `${s.roundId}-${s.playerId}-${s.holeNumber}`;
          const lostBallKey = `${s.roundId}-${s.playerId}`;
          switch (s.statType) {
            case 'drive_distance': drives[key] = Number(s.value); break;
            case 'closest_pin': pins[key] = Number(s.value); break;
            case 'gir': gir[key] = s.value === 'true'; break;
            case 'lost_balls': balls[lostBallKey] = Number(s.value); break;
          }
        });
        setDriveDistances(prev => {
          const merged = { ...prev };
          Object.entries(drives).forEach(([k, v]) => { if (!pendingGameStatSaves.current.has(`drive-${k}`)) merged[k] = v; });
          return merged;
        });
        setClosestPinDistances(prev => {
          const merged = { ...prev };
          Object.entries(pins).forEach(([k, v]) => { if (!pendingGameStatSaves.current.has(`pin-${k}`)) merged[k] = v; });
          return merged;
        });
        setGreenInRegulation(prev => {
          const merged = { ...prev };
          Object.entries(gir).forEach(([k, v]) => { if (!pendingGameStatSaves.current.has(`gir-${k}`)) merged[k] = v; });
          return merged;
        });
        setLostBalls(prev => {
          const merged = { ...prev };
          Object.entries(balls).forEach(([k, v]) => { if (!pendingGameStatSaves.current.has(`balls-${k}`)) merged[k] = v; });
          return merged;
        });
      }
    } catch (error) {
      // silenced transient fetch error
    }
  }, []);

  const fetchPlayerHolesData = useCallback(async () => {
    try {
      const res = await fetch('/api/player-holes');
      if (res.ok) {
        const data = await res.json();
        const holesMap: Record<string, number> = {};
        data.forEach((ph: any) => {
          holesMap[ph.playerId] = ph.holeIndex;
        });
        setPlayerHoles(holesMap);
      }
    } catch (error) {
      // silenced transient fetch error
    }
  }, []);

  const fetchStrokeAllocations = useCallback(async () => {
    try {
      const res = await fetch('/api/stroke-allocations');
      if (res.ok) {
        const data = await res.json();
        const allocations: Record<string, Record<string, Record<number, number>>> = {};
        data.forEach((sa: any) => {
          if (!allocations[sa.roundId]) allocations[sa.roundId] = {};
          if (!allocations[sa.roundId][sa.playerId]) allocations[sa.roundId][sa.playerId] = {};
          allocations[sa.roundId][sa.playerId][sa.holeNumber] = sa.strokes;
        });
        setStrokeAllocations(prev => {
          const newVal = JSON.stringify(allocations);
          return JSON.stringify(prev) === newVal ? prev : allocations;
        });
      }
    } catch (error) {
      // silenced transient fetch error
    }
  }, []);

  const fetchAppState = useCallback(async () => {
    try {
      const res = await fetch('/api/app-state');
      if (res.ok) {
        const data = await res.json();
        data.forEach((item: any) => {
          switch (item.key) {
            case 'miniGameSettings':
              if (item.value) setMiniGameSettings((prev: any) => {
                const newVal = JSON.stringify(item.value);
                return JSON.stringify(prev) === newVal ? prev : item.value;
              });
              break;
            case 'scoreNotificationsEnabled':
              if (item.value) setScoreNotificationsEnabledState((prev: any) => {
                const newVal = JSON.stringify(item.value);
                return JSON.stringify(prev) === newVal ? prev : item.value;
              });
              break;
            case 'caddyEnabled':
              if (typeof item.value === 'boolean') setCaddyEnabledState(item.value);
              break;
            case 'caddyEnabledMap':
              if (item.value && typeof item.value === 'object') {
                setCaddyEnabledMapState((prev: any) => {
                  const newVal = JSON.stringify(item.value);
                  return JSON.stringify(prev) === newVal ? prev : item.value;
                });
              }
              break;
            case 'tournamentSetup':
              if (item.value) {
                const setup = item.value;
                if (setup.startDate) setup.startDate = new Date(setup.startDate);
                if (setup.endDate) setup.endDate = new Date(setup.endDate);
                if (setup.roundDates) {
                  const dates: Record<number, Date> = {};
                  for (const k in setup.roundDates) {
                    dates[Number(k)] = new Date(setup.roundDates[k]);
                  }
                  setup.roundDates = dates;
                }
                setTournamentSetup((prev: any) => {
                  const prevKey = JSON.stringify({ ...prev, startDate: prev.startDate?.toISOString?.() || prev.startDate, endDate: prev.endDate?.toISOString?.() || prev.endDate, roundDates: prev.roundDates ? Object.fromEntries(Object.entries(prev.roundDates).map(([k, v]: any) => [k, v?.toISOString?.() || v])) : undefined });
                  const newKey = JSON.stringify({ ...setup, startDate: setup.startDate?.toISOString?.() || setup.startDate, endDate: setup.endDate?.toISOString?.() || setup.endDate, roundDates: setup.roundDates ? Object.fromEntries(Object.entries(setup.roundDates).map(([k, v]: any) => [k, v?.toISOString?.() || v])) : undefined });
                  return prevKey === newKey ? prev : setup;
                });
              }
              break;
            case 'tournamentHistory':
              if (Array.isArray(item.value)) setTournamentHistory(prev => {
                const newJson = JSON.stringify(item.value);
                return JSON.stringify(prev) === newJson ? prev : item.value;
              });
              break;
            case 'roundHistory':
              if (item.value) setRoundHistory(prev => {
                const newVal = JSON.stringify(item.value);
                return JSON.stringify(prev) === newVal ? prev : item.value;
              });
              break;
            case 'roundHoleModes':
              if (item.value) setRoundHoleModes((prev: any) => {
                const newVal = JSON.stringify(item.value);
                return JSON.stringify(prev) === newVal ? prev : item.value;
              });
              break;
            case 'maxScoreEnabled':
              if (item.value) setMaxScoreEnabledState((prev: any) => {
                const newVal = JSON.stringify(item.value);
                return JSON.stringify(prev) === newVal ? prev : item.value;
              });
              break;
            case 'playerRoundStatus':
              if (item.value) setPlayerRoundStatus(prev => {
                const newVal = JSON.stringify(item.value);
                return JSON.stringify(prev) === newVal ? prev : item.value;
              });
              break;
            case 'funds':
              if (item.value) {
                const s = JSON.stringify(item.value);
                fundsFromDb.current = s;
                setFunds(item.value);
              }
              break;
            case 'lifetimeDeposits':
              if (item.value) {
                const s = JSON.stringify(item.value);
                lifetimeDepositsFromDb.current = s;
                setLifetimeDeposits(item.value);
              }
              break;
            case 'deposits':
              if (Array.isArray(item.value)) {
                const s = JSON.stringify(item.value);
                depositsFromDb.current = s;
                setDeposits(item.value);
              }
              break;
            case 'settlements':
              if (item.value) {
                const s = JSON.stringify(item.value);
                settlementsFromDb.current = s;
                setSettlements(item.value);
              }
              break;
            case 'manualDebts':
              if (item.value) {
                const s = JSON.stringify(item.value);
                manualDebtsFromDb.current = s;
                setManualDebts(item.value);
              }
              break;
            case 'pendingDebtPayments':
              if (item.value) {
                const s = JSON.stringify(item.value);
                pendingDebtPaymentsFromDb.current = s;
                setPendingDebtPayments(item.value);
              }
              break;
            case 'pendingBetPayments':
              if (item.value) {
                const s = JSON.stringify(item.value);
                pendingBetPaymentsFromDb.current = s;
                setPendingBetPayments(item.value);
              }
              break;
            case 'tabTransactions':
              if (Array.isArray(item.value)) {
                const s = JSON.stringify(item.value);
                tabTransactionsFromDb.current = s;
                setTabTransactions(item.value);
              }
              break;
            case 'paymentHistory':
              if (Array.isArray(item.value)) {
                const s = JSON.stringify(item.value);
                paymentHistoryFromDb.current = s;
                setPaymentHistory(item.value);
              }
              break;
            case 'groupChatEnabled':
              if (typeof item.value === 'boolean') setGroupChatEnabledState(item.value);
              break;
            case 'showMatchScores':
              if (item.value && typeof item.value === 'object') setShowMatchScoresState(item.value);
              break;
          }
        });
      }
    } catch (error) {
      // silenced transient fetch error
    }
  }, []);

  const fetchBulkData = useCallback(async () => {
    await Promise.all([
      fetchPlayerProfiles(),
      fetchTeams(),
      fetchPairings(),
      fetchGameStats(),
      fetchPlayerHolesData(),
      fetchStrokeAllocations(),
      fetchAppState(),
    ]);
  }, [fetchPlayerProfiles, fetchTeams, fetchPairings, fetchGameStats, fetchPlayerHolesData, fetchStrokeAllocations, fetchAppState]);

  useEffect(() => {
    fetchRounds();
    fetchInvitations();
    fetchBettingData();
    fetchBulkData();
    const roundsInterval = setInterval(fetchRounds, 8000);
    const invitationInterval = setInterval(fetchInvitations, 5000);
    const bettingInterval = setInterval(fetchBettingData, 5000);
    const bulkInterval = setInterval(fetchBulkData, 10000);
    return () => {
      clearInterval(roundsInterval);
      clearInterval(invitationInterval);
      clearInterval(bettingInterval);
      clearInterval(bulkInterval);
    };
  }, [fetchRounds, fetchInvitations, fetchBettingData, fetchBulkData]);

  // Poll for score notifications (birdie, eagle, etc.) and show toasts
  const seenNotifications = useRef<Set<string>>(new Set());
  const notificationPollSince = useRef<Date>(new Date());
  const playersRef = useRef(players);
  const roundsRef = useRef(rounds);
  const teamsRef = useRef(teams);
  const scoreNotificationsEnabledRef = useRef<Record<string, boolean>>({});
  playersRef.current = players;
  roundsRef.current = rounds;
  teamsRef.current = teams;

  useEffect(() => {
    const fetchScoreNotifications = async () => {
      try {
        const res = await fetch(`/api/score-notifications?since=${notificationPollSince.current.toISOString()}`);
        if (!res.ok) return;
        const notifications = await res.json();
        for (const n of notifications) {
          if (seenNotifications.current.has(n.id)) continue;
          seenNotifications.current.add(n.id);

          const roundNotifSetting = scoreNotificationsEnabledRef.current[n.roundId];
          if (roundNotifSetting !== true) continue;

          const round = roundsRef.current.find(r => r.id === n.roundId);
          const course = round ? allCoursesRef.current.find(c => c.id === round.courseId) : null;
          const courseName = course?.name || '';

          let displayName = '';
          if (round?.gameType === 'Captains Choice') {
            const team = teamsRef.current.find(t => t.playerIds.includes(n.playerId));
            displayName = team?.name || 'A team';
          } else {
            const player = playersRef.current.find(p => p.id === n.playerId);
            displayName = player?.name || 'Someone';
          }

          let emoji = '';
          let label = '';
          if (n.type === 'hole_in_one') { emoji = '🏆'; label = 'Hole in One'; }
          else if (n.type === 'albatross') { emoji = '🦅🦅'; label = 'Albatross'; }
          else if (n.type === 'eagle') { emoji = '🦅'; label = 'Eagle'; }
          else if (n.type === 'birdie') { emoji = '🐦'; label = 'Birdie'; }

          toast(`${emoji} ${label}!`, {
            description: `${displayName} scored a ${label.toLowerCase()} on Hole ${n.holeNumber}${courseName ? ` at ${courseName}` : ''}!`,
            duration: 5000,
          });
        }
        if (notifications.length > 0) {
          const latest = notifications[notifications.length - 1];
          if (latest.createdAt) {
            notificationPollSince.current = new Date(latest.createdAt);
          }
          if (seenNotifications.current.size > 200) {
            const entries = Array.from(seenNotifications.current);
            seenNotifications.current = new Set(entries.slice(-100));
          }
        }
      } catch (error) {
        // Silent fail for notification polling
      }
    };

    fetchScoreNotifications();
    const interval = setInterval(fetchScoreNotifications, 10000);
    return () => clearInterval(interval);
  }, []);

  // Poll for bet notifications (new bet, accepted, rejected) and show toasts
  const seenBetNotifications = useRef<Set<string>>(new Set());
  const betNotificationPollSince = useRef<Date>(new Date(Date.now() - 60000));

  useEffect(() => {
    const fetchBetNotifications = async () => {
      try {
        const savedUser = localStorage.getItem('golf_app_auth_user');
        if (!savedUser) return;
        const authUser = JSON.parse(savedUser);
        const myPlayerId = authUser?.id;
        if (!myPlayerId) return;

        const res = await fetch(`/api/bet-notifications?since=${betNotificationPollSince.current.toISOString()}`);
        if (!res.ok) return;
        const notifications = await res.json();
        for (const n of notifications) {
          if (seenBetNotifications.current.has(n.id)) continue;
          seenBetNotifications.current.add(n.id);

          if (n.toPlayerId !== myPlayerId) continue;

          const fromPlayer = playersRef.current.find(p => p.id === n.fromPlayerId);
          const fromName = fromPlayer?.name || 'Someone';
          const betTypeLabel = n.betType === 'hole_score' ? 'Hole Score' :
            n.betType === 'drive' ? 'Longest Drive' :
            n.betType === 'closest_pin' ? 'Closest to Pin' :
            n.betType === 'birdie' ? 'Birdie' :
            n.betType === 'par' ? 'Par' :
            n.betType === 'green' ? 'GIR' :
            n.betType === 'random' ? 'Random' : n.betType;

          if (n.type === 'new_bet') {
            toast('💵 New Bet!', {
              description: `${fromName} sent you a $${n.amount} ${betTypeLabel} bet${n.holeNumber ? ` on Hole ${n.holeNumber}` : ''}`,
              duration: 8000,
              action: { label: 'View Bets', onClick: () => { window.location.href = '/bets'; } },
            });
          } else if (n.type === 'bet_accepted') {
            toast('💵 Bet Accepted! ✅', {
              description: `${fromName} accepted your $${n.amount} ${betTypeLabel} bet${n.holeNumber ? ` on Hole ${n.holeNumber}` : ''}`,
              duration: 8000,
            });
          } else if (n.type === 'bet_rejected') {
            toast('💵 Bet Rejected ❌', {
              description: `${fromName} rejected your $${n.amount} ${betTypeLabel} bet${n.holeNumber ? ` on Hole ${n.holeNumber}` : ''}`,
              duration: 8000,
            });
          }
        }
        if (notifications.length > 0) {
          const latest = notifications[notifications.length - 1];
          if (latest.createdAt) {
            betNotificationPollSince.current = new Date(latest.createdAt);
          }
          if (seenBetNotifications.current.size > 200) {
            const entries = Array.from(seenBetNotifications.current);
            seenBetNotifications.current = new Set(entries.slice(-100));
          }
        }
      } catch (error) {
        // Silent fail for bet notification polling
      }
    };

    fetchBetNotifications();
    const interval = setInterval(fetchBetNotifications, 10000);
    return () => clearInterval(interval);
  }, []);

  // Poll for scores on the active round only - enables cross-device sync
  useEffect(() => {
    if (!activeRoundId) return;
    
    let isMounted = true;
    
    const safeFetchActiveScores = async () => {
      if (!isMounted) return;
      try {
        await fetchScores(activeRoundId);
      } catch (error) {
        // silenced transient fetch error
      }
    };
    
    safeFetchActiveScores();
    const activeInterval = setInterval(safeFetchActiveScores, 5000);
    
    return () => {
      isMounted = false;
      clearInterval(activeInterval);
    };
  }, [activeRoundId, fetchScores]);

  // Periodic fetch for all other rounds' scores (completed/inactive) - every 30s
  const fetchedRoundScoresRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (rounds.length === 0) return;
    const fetchInactiveRounds = () => {
      const inactive = rounds.filter(r => r.id !== activeRoundId);
      inactive.forEach(r => {
        fetchedRoundScoresRef.current.add(r.id);
        fetchScores(r.id).catch(() => {});
      });
    };
    const unfetched = rounds.filter(r => r.id !== activeRoundId && !fetchedRoundScoresRef.current.has(r.id));
    if (unfetched.length > 0) fetchInactiveRounds();
    const interval = setInterval(fetchInactiveRounds, 30000);
    return () => clearInterval(interval);
  }, [rounds, activeRoundId, fetchScores]);

  const invitePlayer = async (roundId: string, playerId: string, invitedBy: string = 'system', status: 'pending' | 'accepted' = 'pending') => {
    const prevStatus = invitations[roundId]?.[playerId];

    setInvitations(prev => ({
        ...prev,
        [roundId]: {
            ...(prev[roundId] || {}),
            [playerId]: status
        }
    }));
    
    try {
      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundId, playerId, invitedBy, status })
      });
      if (!res.ok) throw new Error('Failed to create invitation');
    } catch (error) {
      console.error('Error creating invitation, rolling back:', error);
      setInvitations(prev => {
        const roundInvites = { ...(prev[roundId] || {}) };
        if (prevStatus) {
          roundInvites[playerId] = prevStatus;
        } else {
          delete roundInvites[playerId];
        }
        return { ...prev, [roundId]: roundInvites };
      });
    }
  };

  const respondToInvitation = async (roundId: string, playerId: string, response: 'accepted' | 'declined') => {
    const prevStatus = invitations[roundId]?.[playerId] || 'pending';

    setInvitations(prev => ({
        ...prev,
        [roundId]: {
            ...(prev[roundId] || {}),
            [playerId]: response
        }
    }));
    
    try {
      const res = await fetch(`/api/invitations/${roundId}/${playerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: response })
      });
      if (!res.ok) throw new Error('Failed to update invitation');
    } catch (error) {
      console.error('Error updating invitation, rolling back:', error);
      setInvitations(prev => ({
        ...prev,
        [roundId]: {
          ...(prev[roundId] || {}),
          [playerId]: prevStatus
        }
      }));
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
  const tournamentSetupRef = React.useRef(tournamentSetup);
  React.useEffect(() => { tournamentSetupRef.current = tournamentSetup; }, [tournamentSetup]);
  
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
  const [scoreNotificationsEnabled, setScoreNotificationsEnabledState] = useState<Record<string, boolean>>({});
  scoreNotificationsEnabledRef.current = scoreNotificationsEnabled;

  const [caddyEnabledMap, setCaddyEnabledMapState] = useState<Record<string, boolean>>({});
  const [caddyEnabled, setCaddyEnabledState] = useState(false);

  const setCaddyEnabledForUser = useCallback((playerId: string, enabled: boolean) => {
    setCaddyEnabledMapState(prev => {
      const next = { ...prev, [playerId]: enabled };
      fetch('/api/app-state/caddyEnabledMap', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: next })
      }).catch(() => {});
      return next;
    });
  }, []);

  const setCaddyEnabled = (enabled: boolean) => {
    setCaddyEnabledState(enabled);
    fetch('/api/app-state/caddyEnabled', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: enabled })
    }).catch(() => {});
  };
  
  // Round Status
  const [roundStatus, setRoundStatus] = useState<Record<string, 'pending' | 'active' | 'completed'>>({
    'r1': 'pending',
    'r2': 'pending',
    'r3': 'pending',
    'r4': 'pending'
  });

  // Round Hole Modes (18, front9, back9)
  const [roundHoleModes, setRoundHoleModes] = useState<Record<string, '18' | 'front9' | 'back9'>>({});

  const setRoundHoleMode = useCallback((roundId: string, mode: '18' | 'front9' | 'back9') => {
    setRoundHoleModes(prev => {
      const next = { ...prev, [roundId]: mode };
      fetch('/api/app-state/roundHoleModes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: next })
      });
      return next;
    });
  }, []);

  // Max Score Enabled (per round) - stores mode string or false
  const [maxScoreEnabled, setMaxScoreEnabledState] = useState<Record<string, string | false>>({});

  const setMaxScoreEnabled = useCallback((roundId: string, mode: string | false) => {
    setMaxScoreEnabledState(prev => {
      const next = { ...prev, [roundId]: mode };
      fetch('/api/app-state/maxScoreEnabled', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: next })
      });
      return next;
    });
  }, []);

  // Ensure tournament rounds exist in the rounds array when tournament is active
  // Also update existing rounds (including DB-loaded ones) if course/gameType/date changed in tournament setup
  const tournamentRoundSyncRef = React.useRef<Record<string, string>>({});
  useEffect(() => {
    if (tournamentSetup.status === 'active' && tournamentSetup.rounds && roundsLoaded) {
      const numRounds = parseInt(tournamentSetup.rounds);
      if (!isNaN(numRounds) && numRounds > 0) {
        setRounds(prev => {
          let changed = false;
          const updated = [...prev];
          
          for (let i = 1; i <= numRounds; i++) {
            const roundId = `r${i}`;
            const idx = i - 1;
            const courseId = tournamentSetup.roundCourses?.[idx] || 'norman';
            const gameType = (tournamentSetup.roundConfigs?.[idx] || 'Stroke Play') as Round['gameType'];
            const roundDate = tournamentSetup.roundDates?.[idx];
            const dateStr = roundDate ? (roundDate instanceof Date ? roundDate.toISOString().split('T')[0] : String(roundDate)) : new Date().toISOString().split('T')[0];
            
            const existingIdx = updated.findIndex(r => r.id === roundId);
            if (existingIdx >= 0) {
              const existing = updated[existingIdx];
              if (existing.courseId !== courseId || existing.gameType !== gameType || existing.date !== dateStr) {
                updated[existingIdx] = { ...existing, courseId, gameType, date: dateStr };
                changed = true;
                const syncKey = `${roundId}:${courseId}:${gameType}:${dateStr}`;
                if (tournamentRoundSyncRef.current[roundId] !== syncKey) {
                  tournamentRoundSyncRef.current[roundId] = syncKey;
                  fetch(`/api/rounds/${roundId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ courseId, gameType, date: dateStr })
                  }).catch(err => console.error('Error updating round course:', err));
                }
              }
            } else {
              updated.push({
                id: roundId,
                name: `Round ${i}`,
                courseId,
                date: dateStr,
                gameType,
              });
              changed = true;
            }
          }
          
          return changed ? updated : prev;
        });
      }
    }
  }, [tournamentSetup.status, tournamentSetup.rounds, tournamentSetup.roundCourses, tournamentSetup.roundConfigs, tournamentSetup.roundDates, roundsLoaded, rounds]);

  const [playerRoundStatus, setPlayerRoundStatus] = useState<Record<string, Record<string, 'active' | 'completed' | 'archived'>>>({});
  const [roundHistory, setRoundHistory] = useState<Record<string, Array<{
    roundId: string;
    roundNumber: number;
    courseName: string;
    date: number;
    totalScore: number;
    scores: Record<number, number>;
  }>>>({});

  const fundsFromDb = React.useRef<string>('{}');
  useEffect(() => {
    const serialized = JSON.stringify(funds);
    if (serialized === fundsFromDb.current) return;
    fundsFromDb.current = serialized;
    fetch('/api/app-state/funds', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: funds })
    }).catch(err => console.error('Error saving funds:', err));
  }, [funds]);

  const lifetimeDepositsFromDb = React.useRef<string>('{}');
  useEffect(() => {
    const serialized = JSON.stringify(lifetimeDeposits);
    if (serialized === lifetimeDepositsFromDb.current) return;
    lifetimeDepositsFromDb.current = serialized;
    fetch('/api/app-state/lifetimeDeposits', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: lifetimeDeposits })
    }).catch(err => console.error('Error saving lifetime deposits:', err));
  }, [lifetimeDeposits]);

  const depositsFromDb = React.useRef<string>('[]');
  useEffect(() => {
    const serialized = JSON.stringify(deposits);
    if (serialized === depositsFromDb.current) return;
    depositsFromDb.current = serialized;
    fetch('/api/app-state/deposits', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: deposits })
    }).catch(err => console.error('Error saving deposits:', err));
  }, [deposits]);

  const settlementsFromDb = React.useRef<string>('{}');
  useEffect(() => {
    const serialized = JSON.stringify(settlements);
    if (serialized === settlementsFromDb.current) return;
    settlementsFromDb.current = serialized;
    fetch('/api/app-state/settlements', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: settlements })
    }).catch(err => console.error('Error saving settlements:', err));
  }, [settlements]);

  const manualDebtsFromDb = React.useRef<string>('{}');
  useEffect(() => {
    const serialized = JSON.stringify(manualDebts);
    if (serialized === manualDebtsFromDb.current) return;
    manualDebtsFromDb.current = serialized;
    fetch('/api/app-state/manualDebts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: manualDebts })
    }).catch(err => console.error('Error saving manual debts:', err));
  }, [manualDebts]);

  const pendingDebtPaymentsFromDb = React.useRef<string>('{}');
  useEffect(() => {
    const serialized = JSON.stringify(pendingDebtPayments);
    if (serialized === pendingDebtPaymentsFromDb.current) return;
    pendingDebtPaymentsFromDb.current = serialized;
    fetch('/api/app-state/pendingDebtPayments', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: pendingDebtPayments })
    }).catch(err => console.error('Error saving pending debt payments:', err));
  }, [pendingDebtPayments]);

  const pendingBetPaymentsFromDb = React.useRef<string>('{}');
  useEffect(() => {
    const serialized = JSON.stringify(pendingBetPayments);
    if (serialized === pendingBetPaymentsFromDb.current) return;
    pendingBetPaymentsFromDb.current = serialized;
    fetch('/api/app-state/pendingBetPayments', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: pendingBetPayments })
    }).catch(err => console.error('Error saving pending bet payments:', err));
  }, [pendingBetPayments]);

  const tabTransactionsFromDb = React.useRef<string>('[]');
  useEffect(() => {
    const serialized = JSON.stringify(tabTransactions);
    if (serialized === tabTransactionsFromDb.current) return;
    tabTransactionsFromDb.current = serialized;
    fetch('/api/app-state/tabTransactions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: tabTransactions })
    }).catch(err => console.error('Error saving tab transactions:', err));
  }, [tabTransactions]);

  const paymentHistoryFromDb = React.useRef<string>('[]');
  useEffect(() => {
    const serialized = JSON.stringify(paymentHistory);
    if (serialized === paymentHistoryFromDb.current) return;
    paymentHistoryFromDb.current = serialized;
    fetch('/api/app-state/paymentHistory', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: paymentHistory })
    }).catch(err => console.error('Error saving payment history:', err));
  }, [paymentHistory]);

  const isInitialPlayerRoundStatus = React.useRef(true);
  useEffect(() => {
    if (isInitialPlayerRoundStatus.current) {
      isInitialPlayerRoundStatus.current = false;
      return;
    }
    fetch('/api/app-state/playerRoundStatus', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: playerRoundStatus })
    }).catch(err => console.error('Error saving player round status:', err));
  }, [playerRoundStatus]);

  const isInitialRoundHistory = React.useRef(true);
  useEffect(() => {
    if (isInitialRoundHistory.current) {
      isInitialRoundHistory.current = false;
      return;
    }
    fetch('/api/app-state/roundHistory', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: roundHistory })
    }).catch(err => console.error('Error saving round history:', err));
  }, [roundHistory]);

  const startRound = async (roundId: string) => {
    // Update in-memory state
    setRoundStatus(prev => ({ ...prev, [roundId]: 'active' }));
    
    // Initialize player statuses for this round if not exists
    setPlayerRoundStatus(prev => {
        if (prev[roundId]) return prev;
        const initialStatus: Record<string, 'active' | 'completed' | 'archived'> = {};
        MOCK_PLAYERS.forEach(player => {
            initialStatus[player.id] = 'active';
        });
        return { ...prev, [roundId]: initialStatus };
    });
    
    // Persist status change to database
    try {
      // First try to update the existing round
      const updateRes = await fetch(`/api/rounds/${roundId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'active' })
      });
      
      // If round doesn't exist in DB (tournament placeholder), create it first
      if (updateRes.status === 404) {
        const round = rounds.find(r => r.id === roundId);
        if (round) {
          const playerIds = teams.flatMap(t => t.playerIds);
          await fetch('/api/rounds', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: round.id,
              name: round.name,
              courseId: round.courseId,
              date: round.date,
              gameType: round.gameType,
              status: 'active',
              playerIds: playerIds.length > 0 ? playerIds : undefined
            })
          });
        }
      }
    } catch (error) {
      console.error('Error persisting round start:', error);
    }
  };

  const finishRound = async (roundId: string, playerId?: string) => {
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
        
        // Persist status change to database
        try {
          await fetch(`/api/rounds/${roundId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'completed' })
          });
        } catch (error) {
          console.error('Error persisting round completion:', error);
        }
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
      const course = allCoursesRef.current.find(c => c.id === round?.courseId);
      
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

  const clearFunds = (playerId: string) => {
    setFunds(prev => ({
      ...prev,
      [playerId]: 0
    }));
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

  const deleteRound = async (roundId: string) => {
    // Delete from database
    try {
      await fetch(`/api/rounds/${roundId}`, { method: 'DELETE' });
    } catch (error) {
      console.error('Error deleting round from database:', error);
    }
    
    // Clear all local state for this round (same as restartRound)
    restartRound(roundId);
    
    // Remove round from rounds array
    setRounds(prev => prev.filter(r => r.id !== roundId));
    
    // Clear active round if it's this one
    setActiveRoundId(prev => prev === roundId ? '' : prev);
    
    // Clear invitations for this round
    setInvitations(prev => {
      const next = { ...prev };
      delete next[roundId];
      return next;
    });
  };

  // Leave a round - clears player's scores without affecting other players
  const leaveRound = async (roundId: string, playerId: string) => {
    // Persist to database first - removes scores, game stats, player holes, invitation, and player from round
    try {
      await fetch(`/api/rounds/${roundId}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId })
      });
    } catch (error) {
      console.error('Error persisting leave round:', error);
    }

    // Clear this player's scores for this round
    setScores(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (key.startsWith(`${roundId}-${playerId}-`)) delete next[key];
      });
      return next;
    });

    // Clear drive distances
    setDriveDistances(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (key.startsWith(`${roundId}-${playerId}-`)) delete next[key];
      });
      return next;
    });

    // Clear closest pin
    setClosestPinDistances(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (key.startsWith(`${roundId}-${playerId}-`)) delete next[key];
      });
      return next;
    });

    // Clear lost balls for this player
    setLostBalls(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (key.startsWith(`${roundId}-${playerId}`)) delete next[key];
      });
      return next;
    });

    // Clear GIR for this player
    setGreenInRegulation(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(key => {
        if (key.startsWith(`${roundId}-${playerId}-`)) delete next[key];
      });
      return next;
    });

    // Remove player from this round's player status (marks them as no longer in the round)
    setPlayerRoundStatus(prev => {
      const roundPlayers = prev[roundId] || {};
      const { [playerId]: removed, ...rest } = roundPlayers;
      return { ...prev, [roundId]: rest };
    });

    // Remove from invitations if they had accepted
    setInvitations(prev => {
      const roundInvites = prev[roundId] || {};
      const { [playerId]: removed, ...rest } = roundInvites;
      return { ...prev, [roundId]: rest };
    });

    // Remove player from round's playerIds locally
    setRounds(prev => prev.map(r => {
      if (r.id !== roundId) return r;
      return { ...r, playerIds: (r.playerIds || []).filter(pid => pid !== playerId) };
    }));

    // Clear player's current hole tracking
    setPlayerHoles(prev => {
      const { [playerId]: removed, ...rest } = prev;
      return rest;
    });
  };

  // Reset all active game data (called when tournament/round is canceled)
  const resetActiveGame = async () => {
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
    
    // Clear teams entirely so team standings don't show - delete all from DB
    setTeams([]);
    await fetch('/api/teams', { method: 'DELETE' }).catch(err => console.error('Error deleting all teams:', err));
    
    // Clear pairings - delete all from DB
    setPairingsState({});
    await fetch('/api/match-pairings', { method: 'DELETE' }).catch(err => console.error('Error deleting all pairings:', err));
    
    // Clear mini game settings
    setMiniGameSettings({});
    
    // Clear betting state
    setBettingState({});
    
    // Reset tournament setup to initial state and persist to DB
    const resetTournament: TournamentSetup = {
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
    };
    setTournamentSetup(resetTournament);
    fetch('/api/app-state/tournamentSetup', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: resetTournament })
    }).catch(err => console.error('Error resetting tournament setup:', err));
    
    // Clear stroke allocations
    setStrokeAllocations({});
    
    // Clear invitations
    setInvitations({});

    
    // Reset player round statuses
    setPlayerRoundStatus({});
    
    // Clear round-specific settings
    setScoreNotificationsEnabledState({});
    setRoundHoleModes({});
    setMaxScoreEnabledState({});
    setCaddyEnabledState(false);
    setCaddyEnabledMapState({});
    
    // Persist all app_state resets to DB
    const appStateResets: Record<string, any> = {
      miniGameSettings: {},
      playerRoundStatus: {},
      scoreNotificationsEnabled: {},
      roundHoleModes: {},
      maxScoreEnabled: {},
      caddyEnabled: false,
      caddyEnabledMap: {},
    };
    Object.entries(appStateResets).forEach(([key, value]) => {
      fetch(`/api/app-state/${key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value })
      }).catch(err => console.error(`Error resetting ${key}:`, err));
    });
    
    // Reset active round to first round
    setActiveRoundId('r1');
  };

  const toggleBettingParticipant = async (roundId: string, playerId: string, isParticipating: boolean, startHole: number) => {
    const prevState = bettingState[roundId];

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

    try {
      if (isParticipating) {
        const res = await fetch('/api/betting-participants', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roundId, playerId, startHole })
        });
        if (!res.ok) throw new Error('Failed to save participant');
      } else {
        const res = await fetch(`/api/betting-participants/${roundId}/${playerId}`, {
          method: 'DELETE'
        });
        if (!res.ok) throw new Error('Failed to remove participant');
      }
    } catch (err) {
      console.error('Error toggling betting participant, rolling back:', err);
      setBettingState(prev => ({
        ...prev,
        [roundId]: prevState || { participants: {}, bets: [] }
      }));
    }
  };

  const placeBet = async (roundId: string, holeNumber: number, initiatorId: string, targetId: string, amount: number, type: BetType) => {
      const existingBets = bettingState[roundId]?.bets || [];
      const isDuplicate = existingBets.some(b =>
        b.type === type &&
        b.holeNumber === holeNumber &&
        b.status !== 'rejected' &&
        b.status !== 'void' &&
        ((b.initiatorId === initiatorId && b.targetId === targetId) ||
         (b.initiatorId === targetId && b.targetId === initiatorId))
      );
      if (isDuplicate) {
        return { error: 'duplicate' };
      }

      const betId = `bet-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      
      setFunds(prev => ({
          ...prev,
          [initiatorId]: (prev[initiatorId] || 0) - amount
      }));
      fetch('/api/funds/adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: initiatorId, amount: -amount })
      }).then(r => r.json()).then(data => {
        if (data.funds) setFunds(data.funds);
      }).catch(() => {});

      const newBet: Bet = {
          id: betId,
          roundId,
          holeNumber,
          initiatorId,
          targetId,
          amount: amount,
          status: 'pending',
          type: type,
          createdAt: Date.now()
      };

      setBettingState(prev => {
          const roundState = prev[roundId] || { participants: {}, bets: [] };
          return {
              ...prev,
              [roundId]: { ...roundState, bets: [...roundState.bets, newBet] }
          };
      });

      try {
        const res = await fetch('/api/bets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: betId,
            roundId,
            holeNumber,
            initiatorId,
            targetId,
            amount,
            status: 'pending',
            type
          })
        });
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.message || 'Failed to place bet');
        }
      } catch (err) {
        console.error('Error saving bet, rolling back:', err);
        setFunds(prev => ({
          ...prev,
          [initiatorId]: (prev[initiatorId] || 0) + amount
        }));
        setBettingState(prev => {
          const roundState = prev[roundId] || { participants: {}, bets: [] };
          return {
            ...prev,
            [roundId]: { ...roundState, bets: roundState.bets.filter(b => b.id !== betId) }
          };
        });
      }
  };

  const evaluateBet = async (betId: string, winnerId: string | undefined, result: 'initiator_won' | 'target_won' | 'push') => {
      setBettingState(prev => {
          const newPrev = { ...prev };
          for (const roundId in newPrev) {
              const bets = newPrev[roundId].bets;
              const betIndex = bets.findIndex(b => b.id === betId);
              if (betIndex !== -1) {
                  const bet = bets[betIndex];
                  if (bet.winnerId === winnerId && bet.result === result) return prev;
                  const updatedBets = [...bets];
                  updatedBets[betIndex] = { 
                      ...bet, 
                      winnerId: winnerId || undefined,
                      result
                  };
                  newPrev[roundId] = { ...newPrev[roundId], bets: updatedBets };
                  break;
              }
          }
          return newPrev;
      });

      try {
        await fetch(`/api/bets/${betId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ winnerId: winnerId || null, result })
        });
      } catch (err) {
        console.error('Error evaluating bet:', err);
      }
  };

  const settleBet = async (betId: string, winnerId: string) => {
      const prevBettingState = { ...bettingState };
      let betAmount = 0;

      setBettingState(prev => {
          const newPrev = { ...prev };
          for (const roundId in newPrev) {
              const bets = newPrev[roundId].bets;
              const betIndex = bets.findIndex(b => b.id === betId);
              if (betIndex !== -1) {
                  const bet = bets[betIndex];
                  betAmount = bet.amount;
                  
                  const updatedBets = [...bets];
                  updatedBets[betIndex] = { 
                      ...bet, 
                      status: 'completed',
                      winnerId: winnerId
                  };
                  
                  setFunds(currentFunds => ({
                      ...currentFunds,
                      [winnerId]: (currentFunds[winnerId] || 0) + (bet.amount * 2)
                  }));
                  fetch('/api/funds/adjust', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ playerId: winnerId, amount: bet.amount * 2 })
                  }).then(r => r.json()).then(data => {
                    if (data.funds) setFunds(data.funds);
                  }).catch(() => {});
                  
                  newPrev[roundId] = { ...newPrev[roundId], bets: updatedBets };
                  break;
              }
          }
          return newPrev;
      });

      try {
        const res = await fetch(`/api/bets/${betId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'completed', winnerId })
        });
        if (!res.ok) throw new Error('Failed to settle bet');
      } catch (err) {
        console.error('Error settling bet, rolling back:', err);
        setBettingState(prevBettingState);
        if (betAmount > 0) {
          setFunds(prev => ({
            ...prev,
            [winnerId]: (prev[winnerId] || 0) - (betAmount * 2)
          }));
        }
      }
  };

  // Auto-evaluate accepted bets when scores, GIR, round status, or betting state change
  const evaluatingBetsRef = useRef(false);
  const settledBetIdsRef = useRef<Set<string>>(new Set());
  const unresolvedBetKey = useMemo(() => {
    const ids: string[] = [];
    for (const roundId in bettingState) {
      const roundData = bettingState[roundId];
      if (!roundData?.bets?.length) continue;
      for (const b of roundData.bets) {
        if (b.status === 'accepted' && !b.result) ids.push(b.id);
      }
    }
    return ids.sort().join(',');
  }, [bettingState]);
  useEffect(() => {
    if (evaluatingBetsRef.current) return;

    const timer = setTimeout(async () => {
      if (evaluatingBetsRef.current) return;
      evaluatingBetsRef.current = true;

      try {
        for (const roundId in bettingState) {
          const roundData = bettingState[roundId];
          if (!roundData?.bets?.length) continue;

          const round = rounds.find(r => r.id === roundId);
          if (!round) continue;
          const course = allCoursesRef.current.find(c => c.id === round.courseId);
          if (!course) continue;

          const isRoundCompleted = roundStatus[roundId] === 'completed';
          const acceptedBets = roundData.bets.filter(b => b.status === 'accepted');

          for (const bet of acceptedBets) {
            const { initiatorId, targetId, holeNumber, type } = bet;
            let result: 'initiator_won' | 'target_won' | 'push' | undefined;
            let winnerId: string | undefined;

            if (holeNumber === 0) {
              if (!isRoundCompleted) continue;
              let initiatorTotal = 0;
              let targetTotal = 0;
              let allScored = true;
              for (let h = 1; h <= 18; h++) {
                const iScore = scores[`${roundId}-${initiatorId}-${h}`];
                const tScore = scores[`${roundId}-${targetId}-${h}`];
                if (iScore === undefined || tScore === undefined) { allScored = false; break; }
                initiatorTotal += iScore;
                targetTotal += tScore;
              }
              if (!allScored) continue;

              if (initiatorTotal < targetTotal) { result = 'initiator_won'; winnerId = initiatorId; }
              else if (targetTotal < initiatorTotal) { result = 'target_won'; winnerId = targetId; }
              else { result = 'push'; winnerId = undefined; }
            } else if (type === 'hole_score') {
              const iScore = scores[`${roundId}-${initiatorId}-${holeNumber}`];
              const tScore = scores[`${roundId}-${targetId}-${holeNumber}`];
              if (iScore === undefined || tScore === undefined) continue;

              if (iScore < tScore) { result = 'initiator_won'; winnerId = initiatorId; }
              else if (tScore < iScore) { result = 'target_won'; winnerId = targetId; }
              else { result = 'push'; winnerId = undefined; }
            } else if (type === 'birdie') {
              const iScore = scores[`${roundId}-${initiatorId}-${holeNumber}`];
              const tScore = scores[`${roundId}-${targetId}-${holeNumber}`];
              if (iScore === undefined || tScore === undefined) continue;

              const hole = course.holes.find(h => h.number === holeNumber);
              if (!hole) continue;

              const iBirdie = iScore <= hole.par - 1;
              const tBirdie = tScore <= hole.par - 1;

              if (iBirdie && tBirdie) { result = 'push'; winnerId = undefined; }
              else if (iBirdie) { result = 'initiator_won'; winnerId = initiatorId; }
              else if (tBirdie) { result = 'target_won'; winnerId = targetId; }
              else { result = 'push'; winnerId = undefined; }
            } else if (type === 'par') {
              const iScore = scores[`${roundId}-${initiatorId}-${holeNumber}`];
              const tScore = scores[`${roundId}-${targetId}-${holeNumber}`];
              if (iScore === undefined || tScore === undefined) continue;

              const hole = course.holes.find(h => h.number === holeNumber);
              if (!hole) continue;

              const iPar = iScore <= hole.par;
              const tPar = tScore <= hole.par;

              if (iPar && tPar) { result = 'push'; winnerId = undefined; }
              else if (iPar) { result = 'initiator_won'; winnerId = initiatorId; }
              else if (tPar) { result = 'target_won'; winnerId = targetId; }
              else { result = 'push'; winnerId = undefined; }
            } else if (type === 'green') {
              const iGir = greenInRegulation[`${roundId}-${initiatorId}-${holeNumber}`];
              const tGir = greenInRegulation[`${roundId}-${targetId}-${holeNumber}`];
              if (iGir === undefined && tGir === undefined) continue;

              if (iGir && tGir) { result = 'push'; winnerId = undefined; }
              else if (iGir) { result = 'initiator_won'; winnerId = initiatorId; }
              else if (tGir) { result = 'target_won'; winnerId = targetId; }
              else { result = 'push'; winnerId = undefined; }
            } else if (type === 'drive' || type === 'closest_pin') {
              const statsMap = type === 'drive' ? driveDistances : closestPinDistances;

              if (holeNumber > 0) {
                const iStat = statsMap[`${roundId}-${initiatorId}-${holeNumber}`];
                const tStat = statsMap[`${roundId}-${targetId}-${holeNumber}`];

                if (iStat !== undefined && tStat !== undefined) {
                  if (type === 'drive') {
                    if (iStat > tStat) { result = 'initiator_won'; winnerId = initiatorId; }
                    else if (tStat > iStat) { result = 'target_won'; winnerId = targetId; }
                    else { result = 'push'; winnerId = undefined; }
                  } else {
                    if (iStat < tStat) { result = 'initiator_won'; winnerId = initiatorId; }
                    else if (tStat < iStat) { result = 'target_won'; winnerId = targetId; }
                    else { result = 'push'; winnerId = undefined; }
                  }
                } else if (isRoundCompleted) {
                  if (iStat !== undefined && tStat === undefined) { result = 'initiator_won'; winnerId = initiatorId; }
                  else if (tStat !== undefined && iStat === undefined) { result = 'target_won'; winnerId = targetId; }
                  else { result = 'push'; winnerId = undefined; }
                } else {
                  continue;
                }
              } else {
                if (!isRoundCompleted) continue;
                const targetPar = type === 'drive' ? 5 : 3;
                const relevantHoles = course.holes.filter(h => h.par === targetPar);
                const iVals = relevantHoles.map(h => statsMap[`${roundId}-${initiatorId}-${h.number}`]).filter((v): v is number => v !== undefined);
                const tVals = relevantHoles.map(h => statsMap[`${roundId}-${targetId}-${h.number}`]).filter((v): v is number => v !== undefined);

                if (iVals.length === 0 && tVals.length === 0) { result = 'push'; winnerId = undefined; }
                else if (iVals.length > 0 && tVals.length === 0) { result = 'initiator_won'; winnerId = initiatorId; }
                else if (tVals.length > 0 && iVals.length === 0) { result = 'target_won'; winnerId = targetId; }
                else {
                  if (type === 'drive') {
                    const iBest = Math.max(...iVals);
                    const tBest = Math.max(...tVals);
                    if (iBest > tBest) { result = 'initiator_won'; winnerId = initiatorId; }
                    else if (tBest > iBest) { result = 'target_won'; winnerId = targetId; }
                    else { result = 'push'; winnerId = undefined; }
                  } else {
                    const iBest = Math.min(...iVals);
                    const tBest = Math.min(...tVals);
                    if (iBest < tBest) { result = 'initiator_won'; winnerId = initiatorId; }
                    else if (tBest < iBest) { result = 'target_won'; winnerId = targetId; }
                    else { result = 'push'; winnerId = undefined; }
                  }
                }
              }
            }

            if (result === undefined) continue;

            if (bet.result !== result || bet.winnerId !== winnerId) {
              await evaluateBet(bet.id, winnerId, result);
            }

            if (isRoundCompleted && winnerId && !settledBetIdsRef.current.has(bet.id)) {
              settledBetIdsRef.current.add(bet.id);
              await settleBet(bet.id, winnerId);
            }
          }
        }
      } finally {
        evaluatingBetsRef.current = false;
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [scores, greenInRegulation, roundStatus, unresolvedBetKey, driveDistances, closestPinDistances]);

  const respondToBet = async (betId: string, response: 'accepted' | 'rejected') => {
      let targetBet: Bet | undefined;
      for (const rId in bettingState) {
          const found = bettingState[rId].bets.find(b => b.id === betId);
          if (found) {
              targetBet = found;
              break;
          }
      }

      if (!targetBet) return;

      const prevBettingState = { ...bettingState };

      if (response === 'accepted') {
          setFunds(prev => ({
              ...prev,
              [targetBet!.targetId]: (prev[targetBet!.targetId] || 0) - targetBet!.amount
          }));
          fetch('/api/funds/adjust', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ playerId: targetBet!.targetId, amount: -targetBet!.amount })
          }).then(r => r.json()).then(data => {
            if (data.funds) setFunds(data.funds);
          }).catch(() => {});
      } else if (response === 'rejected') {
          setFunds(prev => ({
              ...prev,
              [targetBet!.initiatorId]: (prev[targetBet!.initiatorId] || 0) + targetBet!.amount
          }));
          fetch('/api/funds/adjust', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ playerId: targetBet!.initiatorId, amount: targetBet!.amount })
          }).then(r => r.json()).then(data => {
            if (data.funds) setFunds(data.funds);
          }).catch(() => {});
      }

      setBettingState(prev => {
          const newPrev = { ...prev };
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

      try {
        const res = await fetch(`/api/bets/${betId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: response })
        });
        if (!res.ok) throw new Error('Failed to respond to bet');
      } catch (err) {
        console.error('Error responding to bet, rolling back:', err);
        setBettingState(prevBettingState);
        if (response === 'accepted') {
          setFunds(prev => ({
            ...prev,
            [targetBet!.targetId]: (prev[targetBet!.targetId] || 0) + targetBet!.amount
          }));
        } else if (response === 'rejected') {
          setFunds(prev => ({
            ...prev,
            [targetBet!.initiatorId]: (prev[targetBet!.initiatorId] || 0) - targetBet!.amount
          }));
        }
      }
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

  const miniGameSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const miniGameLatestRef = useRef<typeof miniGameSettings | null>(null);

  const saveMiniGameSettings = useCallback((settings: typeof miniGameSettings) => {
    miniGameLatestRef.current = settings;
    if (miniGameSaveTimerRef.current) clearTimeout(miniGameSaveTimerRef.current);
    miniGameSaveTimerRef.current = setTimeout(() => {
      if (miniGameLatestRef.current) {
        fetch('/api/app-state/miniGameSettings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: miniGameLatestRef.current })
        }).catch(err => console.error('Error saving mini game settings:', err));
      }
    }, 300);
  }, []);

  const updateMiniGameSetting = (roundId: string, setting: string, value: boolean, startHole: number = 1, participants?: string[], selectedHoles?: number[], mode?: 'all' | 'select') => {
    setMiniGameSettings(prev => {
      const roundSettings = prev[roundId] || { master: false, games: {} };
      let newSettings;
      if (setting === 'master') {
        newSettings = { ...prev, [roundId]: { ...roundSettings, master: value } };
      } else {
        newSettings = { 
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
      saveMiniGameSettings(newSettings);
      return newSettings;
    });
  };

  const setScoreNotificationsEnabled = (roundId: string, enabled: boolean) => {
    if (!roundId) return;
    setScoreNotificationsEnabledState(prev => {
      const newSettings = { ...prev, [roundId]: enabled };
      fetch('/api/app-state/scoreNotificationsEnabled', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: newSettings })
      }).catch(err => console.error('Error saving score notification settings:', err));
      return newSettings;
    });
  };

  const setPairings = (roundId: string, matches: Match[]) => {
    setPairingsState(prev => ({
      ...prev,
      [roundId]: matches
    }));
    fetch(`/api/match-pairings/${roundId}`, { method: 'DELETE' })
      .then(() => {
        matches.forEach(match => {
          fetch('/api/match-pairings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: match.id,
              roundId: match.roundId,
              team1PlayerIds: match.team1PlayerIds,
              team2PlayerIds: match.team2PlayerIds,
            })
          }).catch(err => console.error('Error saving pairing:', err));
        });
      })
      .catch(err => console.error('Error clearing pairings:', err));
  };

  const updateRoundGameType = (roundId: string, gameType: string) => {
    setRounds(prev => {
      const existing = prev.find(r => r.id === roundId);
      if (!existing || existing.gameType === gameType) return prev;
      return prev.map(r => r.id === roundId ? { ...r, gameType } : r);
    });
  };

  const updateTeamName = (teamId: string, name: string) => {
    setTeams(prev => {
      const updated = prev.map(t => t.id === teamId ? { ...t, name } : t);
      const team = updated.find(t => t.id === teamId);
      if (team) {
        fetch('/api/teams', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: team.id, name: team.name, playerIds: team.playerIds })
        }).catch(err => console.error('Error saving team:', err));
      }
      return updated;
    });
  };

  const setTeamsAndPersist = (newTeams: Team[]) => {
    const deduped = newTeams.map(t => ({ ...t, playerIds: Array.from(new Set(t.playerIds)) }));
    setTeams(deduped);
    deduped.forEach(team => {
      fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: team.id, name: team.name, playerIds: team.playerIds })
      }).catch(err => console.error('Error saving team:', err));
    });
  };

  const createScoreNotification = useCallback(async (roundId: string, playerId: string, holeNumber: number, strokes: number, par: number, type: string) => {
    try {
      await fetch('/api/score-notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundId, playerId, holeNumber, strokes, par, type })
      });
    } catch (error) {
      console.error('Error creating score notification:', error);
    }
  }, []);

  const checkForSpecialScore = useCallback((roundId: string, playerId: string, holeNumber: number, strokes: number) => {
    if (scoreNotificationsEnabled[roundId] !== true) return;
    const round = rounds.find(r => r.id === roundId);
    if (!round) return;
    const course = allCoursesRef.current.find(c => c.id === round.courseId);
    if (!course) return;
    const hole = course.holes.find(h => h.number === holeNumber);
    if (!hole) return;

    const diff = strokes - hole.par;
    let type: string | null = null;
    if (strokes === 1) type = 'hole_in_one';
    else if (diff <= -3) type = 'albatross';
    else if (diff === -2) type = 'eagle';
    else if (diff === -1) type = 'birdie';

    if (type) {
      createScoreNotification(roundId, playerId, holeNumber, strokes, hole.par, type);
    }
  }, [rounds, createScoreNotification, scoreNotificationsEnabled]);

  const updateScore = (key: string, value: number | undefined) => {
    setScores(prev => {
        const newScores = { ...prev };
        if (value === undefined) {
            delete newScores[key];
            return newScores;
        }
        return { ...prev, [key]: value };
    });
    
    const parts = key.split('-');
    if (parts.length >= 3) {
      const holeNumber = parseInt(parts[parts.length - 1]);
      const playerId = parts[parts.length - 2];
      const roundId = parts.slice(0, parts.length - 2).join('-');
      if (!isNaN(holeNumber) && roundId && playerId) {
        if (value !== undefined) {
          saveScoreToDb(roundId, playerId, holeNumber, value);
          checkForSpecialScore(roundId, playerId, holeNumber, value);
        } else {
          const deleteKey = `${roundId}-${playerId}-${holeNumber}`;
          pendingSaves.current.add(deleteKey);
          fetch('/api/scores', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roundId, playerId, holeNumber })
          }).then(() => {
            setTimeout(() => pendingSaves.current.delete(deleteKey), 5000);
          }).catch(err => {
            setTimeout(() => pendingSaves.current.delete(deleteKey), 5000);
            console.error('Error deleting score:', err);
          });
        }
      }
    }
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
    if (value !== undefined) {
      const parts = key.split('-');
      if (parts.length >= 3) {
        const holeNumber = parseInt(parts[parts.length - 1]);
        const playerId = parts[parts.length - 2];
        const roundId = parts.slice(0, parts.length - 2).join('-');
        if (!isNaN(holeNumber)) saveGameStat(roundId, playerId, holeNumber, 'drive_distance', String(value));
      }
    }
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
    if (value !== undefined) {
      const parts = key.split('-');
      if (parts.length >= 3) {
        const holeNumber = parseInt(parts[parts.length - 1]);
        const playerId = parts[parts.length - 2];
        const roundId = parts.slice(0, parts.length - 2).join('-');
        if (!isNaN(holeNumber)) saveGameStat(roundId, playerId, holeNumber, 'closest_pin', String(value));
      }
    }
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
    if (value !== undefined) {
      const parts = key.split('-');
      if (parts.length >= 3) {
        const holeNumber = parseInt(parts[parts.length - 1]);
        const playerId = parts[parts.length - 2];
        const roundId = parts.slice(0, parts.length - 2).join('-');
        if (!isNaN(holeNumber)) saveGameStat(roundId, playerId, holeNumber, 'gir', String(value));
      }
    }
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
    if (value !== undefined) {
      const parts = key.split('-');
      if (parts.length >= 2) {
        const playerId = parts[parts.length - 1];
        const roundId = parts.slice(0, parts.length - 1).join('-');
        saveGameStat(roundId, playerId, 0, 'lost_balls', String(value));
      }
    }
  };

  const updatePlayerHole = (playerId: string, holeIndex: number) => {
    setPlayerHoles(prev => ({ ...prev, [playerId]: holeIndex }));
    if (activeRoundId) {
      fetch('/api/player-holes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundId: activeRoundId, playerId, holeIndex })
      }).catch(err => console.error('Error saving player hole:', err));
    }
  };

  const setStrokeAllocationsAndPersist: React.Dispatch<React.SetStateAction<Record<string, Record<string, Record<number, number>>>>> = (action) => {
    setStrokeAllocations(prev => {
      const newValue = typeof action === 'function' ? action(prev) : action;
      for (const roundId in newValue) {
        for (const playerId in newValue[roundId]) {
          for (const holeStr in newValue[roundId][playerId]) {
            const holeNumber = Number(holeStr);
            const strokes = newValue[roundId][playerId][holeNumber];
            fetch('/api/stroke-allocations', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ roundId, playerId, holeNumber, strokes })
            }).catch(err => console.error('Error saving stroke allocation:', err));
          }
        }
      }
      return newValue;
    });
  };

  const setTournamentSetupAndPersist: React.Dispatch<React.SetStateAction<TournamentSetup>> = (action) => {
    setTournamentSetup(prev => {
      const newValue = typeof action === 'function' ? action(prev) : action;
      fetch('/api/app-state/tournamentSetup', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: newValue })
      }).catch(err => console.error('Error saving tournament setup:', err));
      return newValue;
    });
  };

  return (
    <DataContext.Provider value={{ 
      rounds, 
      roundsLoaded,
      teams, 
      funds,
      lifetimeDeposits,
      deposits,
      tabTransactions,
      paymentHistory,
      requestDeposit,
      confirmDeposit,
      addFunds,
      clearFunds,
      createRound,
      scores,
      driveDistances,
      closestPinDistances,
      greenInRegulation, // New
      lostBalls,
      playerHoles,
      isTeamsLocked,
      updateRoundGameType, 
      updateTeamName,
      setTeams: setTeamsAndPersist,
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
      scoreNotificationsEnabled,
      setScoreNotificationsEnabled,
      roundStatus,
      roundHoleModes,
      setRoundHoleMode,
      startRound,
      finishRound,
      restartRound,
      deleteRound,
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
      invitationDetails,
      invitePlayer,
      respondToInvitation,
      // Group Chat
      groupChatEnabled,
      setGroupChatEnabled,
      groupChatVisible,
      setGroupChatVisibleForUser,
      showMatchScores,
      setShowMatchScoresForUser,
      groupChatMessages,
      sendGroupChatMessage,
      editChatMessage,
      deleteChatMessage,
      // Player Profiles
      playerProfiles,
      getPlayerProfile,
      getMergedPlayerData,
      players,
      tournamentSetup,
      setTournamentSetup: setTournamentSetupAndPersist,
      playerRoundStatus,
      roundHistory,
      archiveRound,
      resumeRound,
      tournamentHistory,
      archiveTournament,
      strokeAllocations,
      setStrokeAllocations: setStrokeAllocationsAndPersist,
      getAdjustedScore,
      getStrokesForHole,
      resetActiveGame,
      leaveRound,
      getCourseById,
      allCourses,
      maxScoreEnabled,
      setMaxScoreEnabled,
      caddyEnabled,
      setCaddyEnabled,
      caddyEnabledMap,
      setCaddyEnabledForUser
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
