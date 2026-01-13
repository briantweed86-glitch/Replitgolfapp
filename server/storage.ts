import { 
  users, players, courses, teams, rounds, scores, bets, betSettlements,
  playerFunds, deposits, tabTransactions, roundInvitations, paymentHistory,
  friendRequests,
  type User, type UpsertUser, type Player, type InsertPlayer,
  type Course, type InsertCourse, type Team, type InsertTeam,
  type Round, type InsertRound, type Score, type InsertScore,
  type Bet, type InsertBet, type Deposit, type InsertDeposit,
  type TabTransaction, type InsertTabTransaction, type InsertRoundInvitation,
  type RoundInvitation, type PlayerFunds, type BetSettlement, type PaymentHistory,
  type InsertFriendRequest, type FriendRequest
} from "@shared/schema";
import { db } from "./db";
import { eq, and, sql, inArray } from "drizzle-orm";

// Extended type for invitations with round info
export type InvitationWithRoundInfo = RoundInvitation & {
  roundName: string;
  roundStatus: 'pending' | 'active' | 'completed';
  roundCreatedBy: string | null;
};

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByPlayerId(playerId: string): Promise<User | undefined>;
  createUser(user: UpsertUser): Promise<User>;
  updateUserPlayerId(userId: string, playerId: string): Promise<void>;

  // Players
  getPlayer(id: string): Promise<Player | undefined>;
  getPlayerByEmail(email: string): Promise<Player | undefined>;
  getAllPlayers(): Promise<Player[]>;
  createPlayer(player: InsertPlayer): Promise<Player>;
  updatePlayer(id: string, player: Partial<InsertPlayer>): Promise<Player | undefined>;

  // Courses
  getCourse(id: string): Promise<Course | undefined>;
  getAllCourses(): Promise<Course[]>;
  createCourse(course: InsertCourse): Promise<Course>;

  // Teams
  getTeam(id: string): Promise<Team | undefined>;
  getAllTeams(): Promise<Team[]>;
  createTeam(team: InsertTeam): Promise<Team>;
  updateTeam(id: string, team: Partial<InsertTeam>): Promise<Team | undefined>;

  // Rounds
  getRound(id: string): Promise<Round | undefined>;
  getAllRounds(): Promise<Round[]>;
  createRound(round: InsertRound): Promise<Round>;
  updateRoundStatus(id: string, status: string): Promise<void>;

  // Scores
  getScore(roundId: string, playerId: string, holeNumber: number): Promise<Score | undefined>;
  getScoresByRound(roundId: string): Promise<Score[]>;
  getScoresByPlayer(playerId: string): Promise<Score[]>;
  createScore(score: InsertScore): Promise<Score>;
  updateScore(id: string, strokes: number): Promise<Score | undefined>;
  upsertScore(score: InsertScore): Promise<Score>;

  // Bets
  getBet(id: string): Promise<Bet | undefined>;
  getBetsByRound(roundId: string): Promise<Bet[]>;
  createBet(bet: InsertBet): Promise<Bet>;
  updateBetStatus(id: string, status: string): Promise<void>;

  // Bet Settlements
  getBetSettlement(fromId: string, toId: string): Promise<number>;
  createBetSettlement(fromId: string, toId: string, amount: number): Promise<BetSettlement>;

  // Player Funds
  getPlayerFunds(playerId: string): Promise<PlayerFunds | undefined>;
  createPlayerFunds(playerId: string): Promise<PlayerFunds>;
  updatePlayerFunds(playerId: string, balance: number, lifetimeDeposits?: number): Promise<void>;
  adjustPlayerBalance(playerId: string, amount: number): Promise<void>;

  // Deposits
  getDeposit(id: string): Promise<Deposit | undefined>;
  getAllDeposits(): Promise<Deposit[]>;
  getPendingDeposits(): Promise<Deposit[]>;
  createDeposit(deposit: InsertDeposit): Promise<Deposit>;
  confirmDeposit(id: string): Promise<void>;

  // Tab Transactions
  getAllTabTransactions(): Promise<TabTransaction[]>;
  createTabTransaction(transaction: InsertTabTransaction): Promise<TabTransaction>;

  // Round Invitations
  getRoundInvitations(roundId: string): Promise<RoundInvitation[]>;
  getPlayerInvitations(playerId: string): Promise<InvitationWithRoundInfo[]>;
  createRoundInvitation(invitation: InsertRoundInvitation): Promise<RoundInvitation>;
  updateInvitationStatus(roundId: string, playerId: string, status: string): Promise<void>;

  // Payment History
  getAllPaymentHistory(): Promise<PaymentHistory[]>;
  createPaymentHistory(fromId: string, toId: string, amount: number, type: string): Promise<PaymentHistory>;

  // Friend Requests
  getFriendRequest(id: string): Promise<FriendRequest | undefined>;
  getPendingFriendRequests(recipientId: string): Promise<FriendRequest[]>;
  getSentFriendRequests(requesterId: string): Promise<FriendRequest[]>;
  createFriendRequest(request: InsertFriendRequest): Promise<FriendRequest>;
  updateFriendRequestStatus(id: string, status: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByPlayerId(playerId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.playerId, playerId));
    return user || undefined;
  }

  async createUser(insertUser: UpsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUserPlayerId(userId: string, playerId: string): Promise<void> {
    await db.update(users).set({ playerId }).where(eq(users.id, userId));
  }

  // Players
  async getPlayer(id: string): Promise<Player | undefined> {
    const [player] = await db.select().from(players).where(eq(players.id, id));
    return player || undefined;
  }

  async getPlayerByEmail(email: string): Promise<Player | undefined> {
    const [player] = await db.select().from(players).where(eq(players.email, email));
    return player || undefined;
  }

  async getAllPlayers(): Promise<Player[]> {
    return await db.select().from(players);
  }

  async createPlayer(insertPlayer: InsertPlayer): Promise<Player> {
    const [player] = await db.insert(players).values([insertPlayer]).returning();
    return player;
  }

  async updatePlayer(id: string, updateData: Partial<InsertPlayer>): Promise<Player | undefined> {
    const [player] = await db.update(players).set(updateData as any).where(eq(players.id, id)).returning();
    return player || undefined;
  }

  // Courses
  async getCourse(id: string): Promise<Course | undefined> {
    const [course] = await db.select().from(courses).where(eq(courses.id, id));
    return course || undefined;
  }

  async getAllCourses(): Promise<Course[]> {
    return await db.select().from(courses);
  }

  async createCourse(insertCourse: InsertCourse): Promise<Course> {
    const [course] = await db.insert(courses).values([insertCourse]).returning();
    return course;
  }

  // Teams
  async getTeam(id: string): Promise<Team | undefined> {
    const [team] = await db.select().from(teams).where(eq(teams.id, id));
    return team || undefined;
  }

  async getAllTeams(): Promise<Team[]> {
    return await db.select().from(teams);
  }

  async createTeam(insertTeam: InsertTeam): Promise<Team> {
    const [team] = await db.insert(teams).values([insertTeam]).returning();
    return team;
  }

  async updateTeam(id: string, updateData: Partial<InsertTeam>): Promise<Team | undefined> {
    const [team] = await db.update(teams).set(updateData as any).where(eq(teams.id, id)).returning();
    return team || undefined;
  }

  // Rounds
  async getRound(id: string): Promise<Round | undefined> {
    const [round] = await db.select().from(rounds).where(eq(rounds.id, id));
    return round || undefined;
  }

  async getAllRounds(): Promise<Round[]> {
    return await db.select().from(rounds);
  }

  async createRound(insertRound: InsertRound): Promise<Round> {
    const [round] = await db.insert(rounds).values(insertRound).returning();
    return round;
  }

  async updateRoundStatus(id: string, status: string): Promise<void> {
    await db.update(rounds).set({ status: status as any }).where(eq(rounds.id, id));
  }

  // Scores
  async getScore(roundId: string, playerId: string, holeNumber: number): Promise<Score | undefined> {
    const [score] = await db.select().from(scores).where(
      and(
        eq(scores.roundId, roundId),
        eq(scores.playerId, playerId),
        eq(scores.holeNumber, holeNumber)
      )
    );
    return score || undefined;
  }

  async getScoresByRound(roundId: string): Promise<Score[]> {
    return await db.select().from(scores).where(eq(scores.roundId, roundId));
  }

  async getScoresByPlayer(playerId: string): Promise<Score[]> {
    return await db.select().from(scores).where(eq(scores.playerId, playerId));
  }

  async createScore(insertScore: InsertScore): Promise<Score> {
    const [score] = await db.insert(scores).values(insertScore).returning();
    return score;
  }

  async updateScore(id: string, strokes: number): Promise<Score | undefined> {
    const [score] = await db.update(scores).set({ strokes }).where(eq(scores.id, id)).returning();
    return score || undefined;
  }

  async upsertScore(insertScore: InsertScore): Promise<Score> {
    const existing = await this.getScore(insertScore.roundId, insertScore.playerId, insertScore.holeNumber);
    if (existing) {
      const [score] = await db.update(scores)
        .set({ strokes: insertScore.strokes })
        .where(eq(scores.id, existing.id))
        .returning();
      return score;
    } else {
      return await this.createScore(insertScore);
    }
  }

  // Bets
  async getBet(id: string): Promise<Bet | undefined> {
    const [bet] = await db.select().from(bets).where(eq(bets.id, id));
    return bet || undefined;
  }

  async getBetsByRound(roundId: string): Promise<Bet[]> {
    return await db.select().from(bets).where(eq(bets.roundId, roundId));
  }

  async createBet(insertBet: InsertBet): Promise<Bet> {
    const [bet] = await db.insert(bets).values(insertBet).returning();
    return bet;
  }

  async updateBetStatus(id: string, status: string): Promise<void> {
    await db.update(bets).set({ status: status as any }).where(eq(bets.id, id));
  }

  // Bet Settlements
  async getBetSettlement(fromId: string, toId: string): Promise<number> {
    const settlements = await db.select().from(betSettlements).where(
      and(
        eq(betSettlements.fromPlayerId, fromId),
        eq(betSettlements.toPlayerId, toId)
      )
    );
    return settlements.reduce((sum, s) => sum + parseFloat(s.amount), 0);
  }

  async createBetSettlement(fromId: string, toId: string, amount: number): Promise<BetSettlement> {
    const [settlement] = await db.insert(betSettlements).values({
      fromPlayerId: fromId,
      toPlayerId: toId,
      amount: amount.toString()
    }).returning();
    return settlement;
  }

  // Player Funds
  async getPlayerFunds(playerId: string): Promise<PlayerFunds | undefined> {
    const [funds] = await db.select().from(playerFunds).where(eq(playerFunds.playerId, playerId));
    return funds || undefined;
  }

  async createPlayerFunds(playerId: string): Promise<PlayerFunds> {
    const [funds] = await db.insert(playerFunds).values({
      playerId,
      balance: '0',
      lifetimeDeposits: '0'
    }).returning();
    return funds;
  }

  async updatePlayerFunds(playerId: string, balance: number, lifetimeDeposits?: number): Promise<void> {
    const updateData: any = { balance: balance.toString(), updatedAt: new Date() };
    if (lifetimeDeposits !== undefined) {
      updateData.lifetimeDeposits = lifetimeDeposits.toString();
    }
    await db.update(playerFunds).set(updateData).where(eq(playerFunds.playerId, playerId));
  }

  async adjustPlayerBalance(playerId: string, amount: number): Promise<void> {
    const funds = await this.getPlayerFunds(playerId);
    if (!funds) {
      await this.createPlayerFunds(playerId);
    }
    await db.update(playerFunds)
      .set({ 
        balance: sql`${playerFunds.balance} + ${amount}`,
        updatedAt: new Date()
      })
      .where(eq(playerFunds.playerId, playerId));
  }

  // Deposits
  async getDeposit(id: string): Promise<Deposit | undefined> {
    const [deposit] = await db.select().from(deposits).where(eq(deposits.id, id));
    return deposit || undefined;
  }

  async getAllDeposits(): Promise<Deposit[]> {
    return await db.select().from(deposits);
  }

  async getPendingDeposits(): Promise<Deposit[]> {
    return await db.select().from(deposits).where(eq(deposits.status, 'pending'));
  }

  async createDeposit(insertDeposit: InsertDeposit): Promise<Deposit> {
    const [deposit] = await db.insert(deposits).values(insertDeposit).returning();
    return deposit;
  }

  async confirmDeposit(id: string): Promise<void> {
    await db.update(deposits).set({ status: 'confirmed' }).where(eq(deposits.id, id));
  }

  // Tab Transactions
  async getAllTabTransactions(): Promise<TabTransaction[]> {
    return await db.select().from(tabTransactions);
  }

  async createTabTransaction(insertTransaction: InsertTabTransaction): Promise<TabTransaction> {
    const [transaction] = await db.insert(tabTransactions).values([insertTransaction]).returning();
    return transaction;
  }

  // Round Invitations
  async getRoundInvitations(roundId: string): Promise<RoundInvitation[]> {
    return await db.select().from(roundInvitations).where(eq(roundInvitations.roundId, roundId));
  }

  async getPlayerInvitations(playerId: string): Promise<InvitationWithRoundInfo[]> {
    const results = await db
      .select({
        id: roundInvitations.id,
        roundId: roundInvitations.roundId,
        playerId: roundInvitations.playerId,
        status: roundInvitations.status,
        createdAt: roundInvitations.createdAt,
        roundName: rounds.name,
        roundStatus: rounds.status,
        roundCreatedBy: rounds.createdBy
      })
      .from(roundInvitations)
      .innerJoin(rounds, eq(roundInvitations.roundId, rounds.id))
      .where(eq(roundInvitations.playerId, playerId));
    
    return results;
  }

  async createRoundInvitation(insertInvitation: InsertRoundInvitation): Promise<RoundInvitation> {
    // Check for existing invitation to prevent duplicates
    const [existing] = await db.select()
      .from(roundInvitations)
      .where(
        and(
          eq(roundInvitations.roundId, insertInvitation.roundId),
          eq(roundInvitations.playerId, insertInvitation.playerId)
        )
      );
    
    if (existing) {
      // Return existing invitation instead of creating duplicate
      return existing;
    }
    
    const [invitation] = await db.insert(roundInvitations).values(insertInvitation).returning();
    return invitation;
  }

  async updateInvitationStatus(roundId: string, playerId: string, status: string): Promise<void> {
    await db.update(roundInvitations)
      .set({ status: status as any })
      .where(
        and(
          eq(roundInvitations.roundId, roundId),
          eq(roundInvitations.playerId, playerId)
        )
      );
  }

  // Payment History
  async getAllPaymentHistory(): Promise<PaymentHistory[]> {
    return await db.select().from(paymentHistory);
  }

  async createPaymentHistory(fromId: string, toId: string, amount: number, type: string): Promise<PaymentHistory> {
    const [payment] = await db.insert(paymentHistory).values({
      fromPlayerId: fromId,
      toPlayerId: toId,
      amount: amount.toString(),
      type
    }).returning();
    return payment;
  }

  // Friend Requests
  async getFriendRequest(id: string): Promise<FriendRequest | undefined> {
    const [request] = await db.select().from(friendRequests).where(eq(friendRequests.id, id));
    return request;
  }

  async getPendingFriendRequests(recipientId: string): Promise<FriendRequest[]> {
    return await db.select().from(friendRequests)
      .where(and(
        eq(friendRequests.recipientId, recipientId),
        eq(friendRequests.status, 'pending')
      ));
  }

  async getSentFriendRequests(requesterId: string): Promise<FriendRequest[]> {
    return await db.select().from(friendRequests)
      .where(eq(friendRequests.requesterId, requesterId));
  }

  async createFriendRequest(insertRequest: InsertFriendRequest): Promise<FriendRequest> {
    const [request] = await db.insert(friendRequests).values(insertRequest).returning();
    return request;
  }

  async updateFriendRequestStatus(id: string, status: string): Promise<void> {
    await db.update(friendRequests)
      .set({ status: status as any })
      .where(eq(friendRequests.id, id));
  }
}

export const storage = new DatabaseStorage();
