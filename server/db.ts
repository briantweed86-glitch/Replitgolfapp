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
  max: 5,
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
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'player_profiles' AND column_name = 'venmo_username'
        ) THEN
          ALTER TABLE player_profiles ADD COLUMN venmo_username TEXT;
        END IF;
      END $$;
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

    // Create rounds table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS rounds (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        course_id VARCHAR NOT NULL,
        date TEXT NOT NULL,
        game_type VARCHAR NOT NULL DEFAULT 'Stroke Play',
        created_by VARCHAR NOT NULL,
        status VARCHAR NOT NULL DEFAULT 'pending',
        player_ids TEXT[],
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    
    // Add missing columns if they don't exist (for existing tables)
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'rounds' AND column_name = 'player_ids'
        ) THEN
          ALTER TABLE rounds ADD COLUMN player_ids TEXT[];
        END IF;
        
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'rounds' AND column_name = 'updated_at'
        ) THEN
          ALTER TABLE rounds ADD COLUMN updated_at TIMESTAMP DEFAULT NOW();
        END IF;
        
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'rounds' AND column_name = 'created_by'
        ) THEN
          ALTER TABLE rounds ADD COLUMN created_by VARCHAR NOT NULL DEFAULT 'system';
        END IF;
        
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'rounds' AND column_name = 'status'
        ) THEN
          ALTER TABLE rounds ADD COLUMN status VARCHAR NOT NULL DEFAULT 'pending';
        END IF;
      END $$;
    `);
    console.log("rounds table verified");

    // Create bets table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS bets (
        id VARCHAR PRIMARY KEY,
        round_id VARCHAR NOT NULL,
        hole_number INTEGER NOT NULL,
        initiator_id VARCHAR NOT NULL,
        target_id VARCHAR NOT NULL,
        amount INTEGER NOT NULL,
        status VARCHAR NOT NULL DEFAULT 'pending',
        type VARCHAR NOT NULL,
        winner_id VARCHAR,
        result VARCHAR,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log("bets table verified");

    // Create betting_participants table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS betting_participants (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        round_id VARCHAR NOT NULL,
        player_id VARCHAR NOT NULL,
        start_hole INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log("betting_participants table verified");

    // Verify and add missing columns for bets table
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'bets' AND column_name = 'winner_id'
        ) THEN
          ALTER TABLE bets ADD COLUMN winner_id VARCHAR;
        END IF;
        
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'bets' AND column_name = 'result'
        ) THEN
          ALTER TABLE bets ADD COLUMN result VARCHAR;
        END IF;
        
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'bets' AND column_name = 'created_at'
        ) THEN
          ALTER TABLE bets ADD COLUMN created_at TIMESTAMP DEFAULT NOW();
        END IF;
      END $$;
    `);
    console.log("bets columns verified");

    // Verify and add missing columns for betting_participants table
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'betting_participants' AND column_name = 'created_at'
        ) THEN
          ALTER TABLE betting_participants ADD COLUMN created_at TIMESTAMP DEFAULT NOW();
        END IF;
      END $$;
    `);
    console.log("betting_participants columns verified");

    // Create teams table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS teams (
        id VARCHAR PRIMARY KEY,
        name TEXT NOT NULL,
        player_ids TEXT[] NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log("teams table verified");

    // Create match_pairings table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS match_pairings (
        id VARCHAR PRIMARY KEY,
        round_id VARCHAR NOT NULL,
        team1_player_ids TEXT[] NOT NULL,
        team2_player_ids TEXT[] NOT NULL
      );
    `);
    console.log("match_pairings table verified");

    // Create game_stats table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS game_stats (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        round_id VARCHAR NOT NULL,
        player_id VARCHAR NOT NULL,
        hole_number INTEGER NOT NULL,
        stat_type VARCHAR NOT NULL,
        value TEXT NOT NULL
      );
    `);
    console.log("game_stats table verified");

    // Create player_holes table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS player_holes (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        round_id VARCHAR NOT NULL,
        player_id VARCHAR NOT NULL,
        hole_index INTEGER NOT NULL
      );
    `);
    console.log("player_holes table verified");

    // Create stroke_allocations table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS stroke_allocations (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        round_id VARCHAR NOT NULL,
        player_id VARCHAR NOT NULL,
        hole_number INTEGER NOT NULL,
        strokes INTEGER NOT NULL
      );
    `);
    console.log("stroke_allocations table verified");

    // Create app_state table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS app_state (
        key VARCHAR PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    console.log("app_state table verified");

    await client.query(`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        tournament_id VARCHAR NOT NULL,
        player_id VARCHAR NOT NULL,
        text TEXT,
        image_data TEXT,
        reply_to_id VARCHAR,
        edited_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);
    console.log("chat_messages table verified");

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
