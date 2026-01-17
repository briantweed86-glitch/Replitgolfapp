import { type User, type InsertUser, type PlayerProfile, type InsertPlayerProfile, playerProfiles } from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getPlayerProfile(playerId: string): Promise<PlayerProfile | undefined>;
  getAllPlayerProfiles(): Promise<PlayerProfile[]>;
  upsertPlayerProfile(profile: InsertPlayerProfile): Promise<PlayerProfile>;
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
}

export const storage = new DatabaseStorage();
