import { type User, type InsertUser, type PlayerProfile, type InsertPlayerProfile, playerProfiles, type RoundInvitation, type InsertRoundInvitation, roundInvitations, type DbRound, type InsertRound, rounds, type DbScore, type InsertScore, scores, type DbBet, type InsertBet, bets, type DbBettingParticipant, type InsertBettingParticipant, bettingParticipants } from "@shared/schema";
import { db } from "./db";
import { eq, and, or, sql } from "drizzle-orm";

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
  createRound(round: InsertRound): Promise<DbRound>;
  updateRound(id: string, data: Partial<InsertRound>): Promise<DbRound | undefined>;
  deleteRound(id: string): Promise<boolean>;
  // Score methods
  getScoresForRound(roundId: string): Promise<DbScore[]>;
  upsertScore(score: InsertScore): Promise<DbScore>;
  // Bet methods
  getAllBets(): Promise<DbBet[]>;
  getBetsForRound(roundId: string): Promise<DbBet[]>;
  createBet(bet: InsertBet): Promise<DbBet>;
  updateBetStatus(betId: string, status: string, winnerId?: string, result?: string): Promise<DbBet | undefined>;
  // Betting participant methods
  getAllBettingParticipants(): Promise<DbBettingParticipant[]>;
  getBettingParticipantsForRound(roundId: string): Promise<DbBettingParticipant[]>;
  upsertBettingParticipant(participant: InsertBettingParticipant): Promise<DbBettingParticipant>;
  removeBettingParticipant(roundId: string, playerId: string): Promise<boolean>;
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

  async createRound(round: InsertRound): Promise<DbRound> {
    const [result] = await db
      .insert(rounds)
      .values({
        ...round,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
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

  async updateBetStatus(betId: string, status: string, winnerId?: string, result?: string): Promise<DbBet | undefined> {
    const updateData: Record<string, any> = { status };
    if (winnerId !== undefined) updateData.winnerId = winnerId;
    if (result !== undefined) updateData.result = result;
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
}

export const storage = new DatabaseStorage();
