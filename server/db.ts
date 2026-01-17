import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle(pool, { schema });

// Ensure required tables exist (runs on app startup)
export async function ensureSchema(): Promise<void> {
  const client = await pool.connect();
  try {
    // Create player_profiles table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS player_profiles (
        player_id VARCHAR PRIMARY KEY,
        name TEXT,
        handicap INTEGER,
        image TEXT,
        username TEXT,
        email TEXT,
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Create round_invitations table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS round_invitations (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        round_id VARCHAR NOT NULL,
        player_id VARCHAR NOT NULL,
        invited_by VARCHAR NOT NULL DEFAULT 'system',
        status VARCHAR NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);

    console.log("Database schema verified");
  } catch (error) {
    console.error("Error ensuring schema:", error);
    throw error;
  } finally {
    client.release();
  }
}
