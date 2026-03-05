import { type User, type InsertUser, type PlayerProfile, type InsertPlayerProfile, playerProfiles, type RoundInvitation, type InsertRoundInvitation, roundInvitations, type DbRound, type InsertRound, rounds, type DbScore, type InsertScore, scores, type DbBet, type InsertBet, bets, type DbBettingParticipant, type InsertBettingParticipant, bettingParticipants, teams, matchPairings, gameStats, playerHoles, strokeAllocations, appState, scoreNotifications, betNotifications, type DbTeam, type InsertTeam, type DbMatchPairing, type InsertMatchPairing, type DbGameStat, type InsertGameStat, type DbPlayerHole, type InsertPlayerHole, type DbStrokeAllocation, type InsertStrokeAllocation, type DbAppState, type InsertAppState, type DbScoreNotification, type InsertScoreNotification, type DbBetNotification, type InsertBetNotification, courses, type DbCourse, type InsertCourse, chatMessages, type DbChatMessage, type InsertChatMessage } from "@shared/schema";
import { db } from "./db";
import { eq, and, or, sql, gt } from "drizzle-orm";

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getPlayerProfile(playerId: string): Promise<PlayerProfile | undefined>;
  getAllPlayerProfiles(): Promise<PlayerProfile[]>;
  upsertPlayerProfile(profile: InsertPlayerProfile): Promise<PlayerProfile>;
  // Invitation methods
  getInvitationsForPlayer(playerId: string): Promise<RoundInvitation[]>;
  getInvitationsForRound(roundId: string): Promise<RoundInvitation[]>;
  getAllInvitations(): Promise<RoundInvitation[]>;
  createInvitation(invitation: InsertRoundInvitation): Promise<RoundInvitation>;
  updateInvitationStatus(roundId: string, playerId: string, status: string): Promise<RoundInvitation | undefined>;
  // Round methods
  getAllRounds(): Promise<DbRound[]>;
  getRound(id: string): Promise<DbRound | undefined>;
  getRoundsForPlayer(playerId: string): Promise<DbRound[]>;
  createRound(round: InsertRound, explicitId?: string): Promise<DbRound>;
  updateRound(id: string, data: Partial<InsertRound>): Promise<DbRound | undefined>;
  deleteRound(id: string): Promise<boolean>;
  // Score methods
  getScoresForRound(roundId: string): Promise<DbScore[]>;
  upsertScore(score: InsertScore): Promise<DbScore>;
  deleteScore(roundId: string, playerId: string, holeNumber: number): Promise<boolean>;
  deleteScoresForPlayer(roundId: string, playerId: string): Promise<boolean>;
  // Bet methods
  getAllBets(): Promise<DbBet[]>;
  getBetsForRound(roundId: string): Promise<DbBet[]>;
  createBet(bet: InsertBet): Promise<DbBet>;
  updateBetStatus(betId: string, status: string | undefined, winnerId?: string, result?: string): Promise<DbBet | undefined>;
  // Betting participant methods
  getAllBettingParticipants(): Promise<DbBettingParticipant[]>;
  getBettingParticipantsForRound(roundId: string): Promise<DbBettingParticipant[]>;
  upsertBettingParticipant(participant: InsertBettingParticipant): Promise<DbBettingParticipant>;
  removeBettingParticipant(roundId: string, playerId: string): Promise<boolean>;
  // Teams
  getAllTeams(): Promise<DbTeam[]>;
  upsertTeam(team: InsertTeam): Promise<DbTeam>;
  deleteTeam(id: string): Promise<boolean>;
  // Match Pairings
  getPairingsForRound(roundId: string): Promise<DbMatchPairing[]>;
  getAllPairings(): Promise<DbMatchPairing[]>;
  upsertPairing(pairing: InsertMatchPairing): Promise<DbMatchPairing>;
  deletePairingsForRound(roundId: string): Promise<boolean>;
  // Game Stats
  getAllGameStats(): Promise<DbGameStat[]>;
  upsertGameStat(stat: InsertGameStat): Promise<DbGameStat>;
  deleteGameStatsForPlayer(roundId: string, playerId: string): Promise<boolean>;
  // Player Holes
  getAllPlayerHoles(): Promise<DbPlayerHole[]>;
  upsertPlayerHole(ph: InsertPlayerHole): Promise<DbPlayerHole>;
  deletePlayerHolesForPlayer(roundId: string, playerId: string): Promise<boolean>;
  // Stroke Allocations
  getAllStrokeAllocations(): Promise<DbStrokeAllocation[]>;
  upsertStrokeAllocation(sa: InsertStrokeAllocation): Promise<DbStrokeAllocation>;
  // Score Notifications
  createScoreNotification(notification: InsertScoreNotification): Promise<DbScoreNotification>;
  getRecentScoreNotifications(since: Date): Promise<DbScoreNotification[]>;
  // Bet Notifications
  createBetNotification(notification: InsertBetNotification): Promise<DbBetNotification>;
  getRecentBetNotifications(since: Date): Promise<DbBetNotification[]>;
  // App State
  getAppState(key: string): Promise<DbAppState | undefined>;
  getAllAppState(): Promise<DbAppState[]>;
  upsertAppState(key: string, value: any): Promise<DbAppState>;
  // Courses
  getAllCourses(): Promise<DbCourse[]>;
  getCourse(id: string): Promise<DbCourse | undefined>;
  createCourse(course: InsertCourse): Promise<DbCourse>;
  updateCourse(id: string, data: Partial<InsertCourse>): Promise<DbCourse | undefined>;
  deleteCourse(id: string): Promise<boolean>;
  getChatMessages(tournamentId: string): Promise<DbChatMessage[]>;
  createChatMessage(msg: InsertChatMessage): Promise<DbChatMessage>;
  updateChatMessage(id: string, text: string): Promise<DbChatMessage | undefined>;
  deleteChatMessage(id: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    return undefined;
  }

  async getPlayerProfile(playerId: string): Promise<PlayerProfile | undefined> {
    const [profile] = await db
      .select()
      .from(playerProfiles)
      .where(eq(playerProfiles.playerId, playerId));
    return profile;
  }

  async getAllPlayerProfiles(): Promise<PlayerProfile[]> {
    return db.select().from(playerProfiles);
  }

  async upsertPlayerProfile(profile: InsertPlayerProfile): Promise<PlayerProfile> {
    const [result] = await db
      .insert(playerProfiles)
      .values({
        ...profile,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: playerProfiles.playerId,
        set: {
          name: profile.name,
          handicap: profile.handicap,
          image: profile.image,
          username: profile.username,
          email: profile.email,
          venmoUsername: profile.venmoUsername,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result;
  }

  async getInvitationsForPlayer(playerId: string): Promise<RoundInvitation[]> {
    return db
      .select()
      .from(roundInvitations)
      .where(eq(roundInvitations.playerId, playerId));
  }

  async getInvitationsForRound(roundId: string): Promise<RoundInvitation[]> {
    return db
      .select()
      .from(roundInvitations)
      .where(eq(roundInvitations.roundId, roundId));
  }

  async getAllInvitations(): Promise<RoundInvitation[]> {
    return db.select().from(roundInvitations);
  }

  async createInvitation(invitation: InsertRoundInvitation): Promise<RoundInvitation> {
    // Check if invitation already exists
    const [existing] = await db
      .select()
      .from(roundInvitations)
      .where(
        and(
          eq(roundInvitations.roundId, invitation.roundId),
          eq(roundInvitations.playerId, invitation.playerId)
        )
      );
    
    if (existing) {
      // Update existing invitation
      const [updated] = await db
        .update(roundInvitations)
        .set({
          status: invitation.status,
          invitedBy: invitation.invitedBy,
          updatedAt: new Date(),
        })
        .where(eq(roundInvitations.id, existing.id))
        .returning();
      return updated;
    }

    const [result] = await db
      .insert(roundInvitations)
      .values(invitation)
      .returning();
    return result;
  }

  async updateInvitationStatus(roundId: string, playerId: string, status: string): Promise<RoundInvitation | undefined> {
    const [result] = await db
      .update(roundInvitations)
      .set({ status, updatedAt: new Date() })
      .where(
        and(
          eq(roundInvitations.roundId, roundId),
          eq(roundInvitations.playerId, playerId)
        )
      )
      .returning();
    return result;
  }

  // Round methods
  async getAllRounds(): Promise<DbRound[]> {
    return db.select().from(rounds);
  }

  async getRound(id: string): Promise<DbRound | undefined> {
    const [round] = await db
      .select()
      .from(rounds)
      .where(eq(rounds.id, id));
    return round;
  }

  async getRoundsForPlayer(playerId: string): Promise<DbRound[]> {
    // Get rounds where player is creator or in playerIds array
    return db
      .select()
      .from(rounds)
      .where(
        or(
          eq(rounds.createdBy, playerId),
          sql`${playerId} = ANY(${rounds.playerIds})`
        )
      );
  }

  async createRound(round: InsertRound, explicitId?: string): Promise<DbRound> {
    const values: any = {
      ...round,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    if (explicitId) {
      values.id = explicitId;
    }
    const [result] = await db
      .insert(rounds)
      .values(values)
      .returning();
    return result;
  }

  async updateRound(id: string, data: Partial<InsertRound>): Promise<DbRound | undefined> {
    const [result] = await db
      .update(rounds)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(rounds.id, id))
      .returning();
    return result;
  }

  async deleteRound(id: string): Promise<boolean> {
    const result = await db
      .delete(rounds)
      .where(eq(rounds.id, id))
      .returning();
    return result.length > 0;
  }

  // Score methods
  async getScoresForRound(roundId: string): Promise<DbScore[]> {
    return db
      .select()
      .from(scores)
      .where(eq(scores.roundId, roundId));
  }

  async upsertScore(score: InsertScore): Promise<DbScore> {
    const [existing] = await db
      .select()
      .from(scores)
      .where(
        and(
          eq(scores.roundId, score.roundId),
          eq(scores.playerId, score.playerId),
          eq(scores.holeNumber, score.holeNumber)
        )
      );

    if (existing) {
      const [updated] = await db
        .update(scores)
        .set({ strokes: score.strokes })
        .where(eq(scores.id, existing.id))
        .returning();
      return updated;
    }

    const [result] = await db
      .insert(scores)
      .values(score)
      .returning();
    return result;
  }

  async deleteScore(roundId: string, playerId: string, holeNumber: number): Promise<boolean> {
    const result = await db
      .delete(scores)
      .where(
        and(
          eq(scores.roundId, roundId),
          eq(scores.playerId, playerId),
          eq(scores.holeNumber, holeNumber)
        )
      );
    return true;
  }

  async deleteScoresForPlayer(roundId: string, playerId: string): Promise<boolean> {
    await db
      .delete(scores)
      .where(
        and(
          eq(scores.roundId, roundId),
          eq(scores.playerId, playerId)
        )
      );
    return true;
  }

  // Bet methods
  async getAllBets(): Promise<DbBet[]> {
    return db.select().from(bets);
  }

  async getBetsForRound(roundId: string): Promise<DbBet[]> {
    return db.select().from(bets).where(eq(bets.roundId, roundId));
  }

  async createBet(bet: InsertBet): Promise<DbBet> {
    const [existingById] = await db.select().from(bets).where(eq(bets.id, bet.id));
    if (existingById) {
      return existingById;
    }

    const [semanticDuplicate] = await db.select().from(bets).where(
      and(
        eq(bets.roundId, bet.roundId),
        eq(bets.holeNumber, bet.holeNumber),
        eq(bets.initiatorId, bet.initiatorId),
        eq(bets.targetId, bet.targetId),
        eq(bets.type, bet.type),
        eq(bets.status, 'pending')
      )
    );
    if (semanticDuplicate) {
      throw new ConflictError('A pending bet already exists for this matchup on this hole');
    }

    const [result] = await db.insert(bets).values(bet).returning();
    return result;
  }

  async updateBetStatus(betId: string, status: string | undefined, winnerId?: string, result?: string): Promise<DbBet | undefined> {
    const updateData: Record<string, any> = {};
    if (status !== undefined) updateData.status = status;
    if (winnerId !== undefined) updateData.winnerId = winnerId;
    if (result !== undefined) updateData.result = result;
    if (Object.keys(updateData).length === 0) return undefined;
    const [updated] = await db.update(bets).set(updateData).where(eq(bets.id, betId)).returning();
    return updated;
  }

  // Betting participant methods
  async getAllBettingParticipants(): Promise<DbBettingParticipant[]> {
    return db.select().from(bettingParticipants);
  }

  async getBettingParticipantsForRound(roundId: string): Promise<DbBettingParticipant[]> {
    return db.select().from(bettingParticipants).where(eq(bettingParticipants.roundId, roundId));
  }

  async upsertBettingParticipant(participant: InsertBettingParticipant): Promise<DbBettingParticipant> {
    const [existing] = await db.select().from(bettingParticipants).where(
      and(
        eq(bettingParticipants.roundId, participant.roundId),
        eq(bettingParticipants.playerId, participant.playerId)
      )
    );
    if (existing) {
      const [updated] = await db.update(bettingParticipants)
        .set({ startHole: participant.startHole })
        .where(eq(bettingParticipants.id, existing.id))
        .returning();
      return updated;
    }
    const [result] = await db.insert(bettingParticipants).values(participant).returning();
    return result;
  }

  async removeBettingParticipant(roundId: string, playerId: string): Promise<boolean> {
    const result = await db.delete(bettingParticipants).where(
      and(
        eq(bettingParticipants.roundId, roundId),
        eq(bettingParticipants.playerId, playerId)
      )
    ).returning();
    return result.length > 0;
  }

  // Teams
  async getAllTeams(): Promise<DbTeam[]> {
    return db.select().from(teams);
  }

  async upsertTeam(team: InsertTeam): Promise<DbTeam> {
    const [result] = await db
      .insert(teams)
      .values({ ...team, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: teams.id,
        set: {
          name: team.name,
          playerIds: team.playerIds,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result;
  }

  async deleteTeam(id: string): Promise<boolean> {
    const result = await db.delete(teams).where(eq(teams.id, id)).returning();
    return result.length > 0;
  }

  // Match Pairings
  async getPairingsForRound(roundId: string): Promise<DbMatchPairing[]> {
    return db.select().from(matchPairings).where(eq(matchPairings.roundId, roundId));
  }

  async getAllPairings(): Promise<DbMatchPairing[]> {
    return db.select().from(matchPairings);
  }

  async upsertPairing(pairing: InsertMatchPairing): Promise<DbMatchPairing> {
    const [result] = await db
      .insert(matchPairings)
      .values(pairing)
      .onConflictDoUpdate({
        target: matchPairings.id,
        set: {
          team1PlayerIds: pairing.team1PlayerIds,
          team2PlayerIds: pairing.team2PlayerIds,
        },
      })
      .returning();
    return result;
  }

  async deletePairingsForRound(roundId: string): Promise<boolean> {
    const result = await db.delete(matchPairings).where(eq(matchPairings.roundId, roundId)).returning();
    return result.length > 0;
  }

  // Game Stats
  async getAllGameStats(): Promise<DbGameStat[]> {
    return db.select().from(gameStats);
  }

  async upsertGameStat(stat: InsertGameStat): Promise<DbGameStat> {
    const [existing] = await db
      .select()
      .from(gameStats)
      .where(
        and(
          eq(gameStats.roundId, stat.roundId),
          eq(gameStats.playerId, stat.playerId),
          eq(gameStats.holeNumber, stat.holeNumber),
          eq(gameStats.statType, stat.statType)
        )
      );

    if (existing) {
      const [updated] = await db
        .update(gameStats)
        .set({ value: stat.value })
        .where(eq(gameStats.id, existing.id))
        .returning();
      return updated;
    }

    const [result] = await db.insert(gameStats).values(stat).returning();
    return result;
  }

  async deleteGameStatsForPlayer(roundId: string, playerId: string): Promise<boolean> {
    await db
      .delete(gameStats)
      .where(
        and(
          eq(gameStats.roundId, roundId),
          eq(gameStats.playerId, playerId)
        )
      );
    return true;
  }

  // Player Holes
  async getAllPlayerHoles(): Promise<DbPlayerHole[]> {
    return db.select().from(playerHoles);
  }

  async upsertPlayerHole(ph: InsertPlayerHole): Promise<DbPlayerHole> {
    const [existing] = await db
      .select()
      .from(playerHoles)
      .where(
        and(
          eq(playerHoles.roundId, ph.roundId),
          eq(playerHoles.playerId, ph.playerId)
        )
      );

    if (existing) {
      const [updated] = await db
        .update(playerHoles)
        .set({ holeIndex: ph.holeIndex })
        .where(eq(playerHoles.id, existing.id))
        .returning();
      return updated;
    }

    const [result] = await db.insert(playerHoles).values(ph).returning();
    return result;
  }

  async deletePlayerHolesForPlayer(roundId: string, playerId: string): Promise<boolean> {
    await db
      .delete(playerHoles)
      .where(
        and(
          eq(playerHoles.roundId, roundId),
          eq(playerHoles.playerId, playerId)
        )
      );
    return true;
  }

  // Stroke Allocations
  async getAllStrokeAllocations(): Promise<DbStrokeAllocation[]> {
    return db.select().from(strokeAllocations);
  }

  async upsertStrokeAllocation(sa: InsertStrokeAllocation): Promise<DbStrokeAllocation> {
    const [existing] = await db
      .select()
      .from(strokeAllocations)
      .where(
        and(
          eq(strokeAllocations.roundId, sa.roundId),
          eq(strokeAllocations.playerId, sa.playerId),
          eq(strokeAllocations.holeNumber, sa.holeNumber)
        )
      );

    if (existing) {
      const [updated] = await db
        .update(strokeAllocations)
        .set({ strokes: sa.strokes })
        .where(eq(strokeAllocations.id, existing.id))
        .returning();
      return updated;
    }

    const [result] = await db.insert(strokeAllocations).values(sa).returning();
    return result;
  }

  // Score Notifications
  async createScoreNotification(notification: InsertScoreNotification): Promise<DbScoreNotification> {
    const existing = await db
      .select()
      .from(scoreNotifications)
      .where(
        and(
          eq(scoreNotifications.roundId, notification.roundId),
          eq(scoreNotifications.playerId, notification.playerId),
          eq(scoreNotifications.holeNumber, notification.holeNumber),
          eq(scoreNotifications.type, notification.type)
        )
      );
    if (existing.length > 0) {
      return existing[0];
    }
    const [result] = await db.insert(scoreNotifications).values(notification).returning();
    return result;
  }

  async getRecentScoreNotifications(since: Date): Promise<DbScoreNotification[]> {
    return db
      .select()
      .from(scoreNotifications)
      .where(gt(scoreNotifications.createdAt, since))
      .orderBy(scoreNotifications.createdAt);
  }

  // Bet Notifications
  async createBetNotification(notification: InsertBetNotification): Promise<DbBetNotification> {
    const [result] = await db.insert(betNotifications).values(notification).returning();
    return result;
  }

  async getRecentBetNotifications(since: Date): Promise<DbBetNotification[]> {
    return db
      .select()
      .from(betNotifications)
      .where(gt(betNotifications.createdAt, since))
      .orderBy(betNotifications.createdAt);
  }

  // App State
  async getAppState(key: string): Promise<DbAppState | undefined> {
    const [result] = await db
      .select()
      .from(appState)
      .where(eq(appState.key, key));
    return result;
  }

  async getAllAppState(): Promise<DbAppState[]> {
    return db.select().from(appState);
  }

  async upsertAppState(key: string, value: any): Promise<DbAppState> {
    const [result] = await db
      .insert(appState)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appState.key,
        set: {
          value,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result;
  }

  // Courses
  async getAllCourses(): Promise<DbCourse[]> {
    return db.select().from(courses);
  }

  async getCourse(id: string): Promise<DbCourse | undefined> {
    const [result] = await db.select().from(courses).where(eq(courses.id, id));
    return result;
  }

  async createCourse(course: InsertCourse): Promise<DbCourse> {
    const [result] = await db.insert(courses).values(course).returning();
    return result;
  }

  async updateCourse(id: string, data: Partial<InsertCourse>): Promise<DbCourse | undefined> {
    const [result] = await db
      .update(courses)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(courses.id, id))
      .returning();
    return result;
  }

  async deleteCourse(id: string): Promise<boolean> {
    const result = await db.delete(courses).where(eq(courses.id, id)).returning();
    return result.length > 0;
  }

  async getChatMessages(tournamentId: string): Promise<DbChatMessage[]> {
    return db.select().from(chatMessages).where(eq(chatMessages.tournamentId, tournamentId));
  }

  async createChatMessage(msg: InsertChatMessage): Promise<DbChatMessage> {
    const [result] = await db.insert(chatMessages).values(msg).returning();
    return result;
  }

  async updateChatMessage(id: string, text: string): Promise<DbChatMessage | undefined> {
    const [result] = await db
      .update(chatMessages)
      .set({ text, editedAt: new Date() })
      .where(eq(chatMessages.id, id))
      .returning();
    return result;
  }

  async deleteChatMessage(id: string): Promise<boolean> {
    const result = await db.delete(chatMessages).where(eq(chatMessages.id, id)).returning();
    return result.length > 0;
  }
}

export const storage = new DatabaseStorage();
