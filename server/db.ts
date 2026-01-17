import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Configure pool with SSL for production
const poolConfig: pg.PoolConfig = {
  connectionString: process.env.DATABASE_URL,
};

// Handle SSL for production (Neon and other cloud providers require SSL)
if (process.env.NODE_ENV === 'production' || process.env.DATABASE_URL?.includes('neon')) {
  poolConfig.ssl = { rejectUnauthorized: false };
}

export const pool = new Pool(poolConfig);
export const db = drizzle(pool, { schema });

// Ensure required tables exist (runs on app startup)
export async function ensureSchema(): Promise<void> {
  console.log("Checking database connection...");
  let client;
  try {
    client = await pool.connect();
    console.log("Database connected successfully");
    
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
    console.log("player_profiles table verified");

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
    console.log("round_invitations table verified");

    console.log("Database schema verified successfully");
  } catch (error: any) {
    console.error("Error ensuring schema:", error?.message || error);
    // Don't throw - let the app continue and fail on individual queries
    // This allows the app to start even if there's a transient DB issue
  } finally {
    if (client) {
      client.release();
    }
  }
}
