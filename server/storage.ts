import { type User, type InsertUser, type PlayerProfile, type InsertPlayerProfile, playerProfiles, type RoundInvitation, type InsertRoundInvitation, roundInvitations } from "@shared/schema";
import { db } from "./db";
import { eq, and } from "drizzle-orm";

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
}

export const storage = new DatabaseStorage();
