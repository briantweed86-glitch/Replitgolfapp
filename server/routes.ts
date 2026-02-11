import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage, ConflictError } from "./storage";
import { pool } from "./db";
import { insertPlayerProfileSchema, insertRoundInvitationSchema, insertRoundSchema, insertScoreSchema, insertBetSchema, insertBettingParticipantSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Health check endpoint for debugging database issues
  app.get("/api/health", async (req, res) => {
    try {
      const client = await pool.connect();
      try {
        // Check if tables exist
        const tablesResult = await client.query(`
          SELECT table_name 
          FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name IN ('player_profiles', 'round_invitations', 'rounds', 'scores', 'bets', 'betting_participants')
        `);
        
        const tables = tablesResult.rows.map(r => r.table_name);

        const columnCheck = await client.query(`
          SELECT table_name, column_name 
          FROM information_schema.columns 
          WHERE table_schema = 'public' 
          AND table_name IN ('bets', 'betting_participants')
          ORDER BY table_name, ordinal_position
        `);
        const tableColumns: Record<string, string[]> = {};
        columnCheck.rows.forEach((r: any) => {
          if (!tableColumns[r.table_name]) tableColumns[r.table_name] = [];
          tableColumns[r.table_name].push(r.column_name);
        });
        
        res.json({
          status: "connected",
          database: "ok",
          tables,
          hasPlayerProfiles: tables.includes('player_profiles'),
          hasRoundInvitations: tables.includes('round_invitations'),
          hasRounds: tables.includes('rounds'),
          hasScores: tables.includes('scores'),
          hasBets: tables.includes('bets'),
          hasBettingParticipants: tables.includes('betting_participants'),
          betsColumns: tableColumns['bets'] || [],
          bettingParticipantsColumns: tableColumns['betting_participants'] || [],
          timestamp: new Date().toISOString()
        });
      } finally {
        client.release();
      }
    } catch (error: any) {
      console.error("Health check failed:", error);
      res.status(500).json({
        status: "error",
        database: "failed",
        error: error?.message,
        timestamp: new Date().toISOString()
      });
    }
  });
  // Get all player profiles
  app.get("/api/player-profiles", async (req, res) => {
    try {
      const profiles = await storage.getAllPlayerProfiles();
      res.json(profiles);
    } catch (error) {
      console.error("Error fetching player profiles:", error);
      res.status(500).json({ error: "Failed to fetch player profiles" });
    }
  });

  // Get a specific player profile
  app.get("/api/player-profiles/:playerId", async (req, res) => {
    try {
      const profile = await storage.getPlayerProfile(req.params.playerId);
      if (!profile) {
        res.status(404).json({ error: "Profile not found" });
        return;
      }
      res.json(profile);
    } catch (error) {
      console.error("Error fetching player profile:", error);
      res.status(500).json({ error: "Failed to fetch player profile" });
    }
  });

  // Save/update a player profile
  app.post("/api/player-profiles", async (req, res) => {
    try {
      console.log("Saving profile for:", req.body.playerId);
      const parsed = insertPlayerProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        console.error("Validation failed:", parsed.error);
        res.status(400).json({ error: "Invalid profile data", details: parsed.error });
        return;
      }
      const profile = await storage.upsertPlayerProfile(parsed.data);
      console.log("Profile saved successfully:", profile.playerId);
      res.json(profile);
    } catch (error: any) {
      console.error("Error saving player profile:", error?.message || error);
      res.status(500).json({ error: "Failed to save player profile", message: error?.message });
    }
  });

  // Get all invitations
  app.get("/api/invitations", async (req, res) => {
    try {
      const invitations = await storage.getAllInvitations();
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      res.status(500).json({ error: "Failed to fetch invitations" });
    }
  });

  // Get invitations for a specific player
  app.get("/api/invitations/player/:playerId", async (req, res) => {
    try {
      const invitations = await storage.getInvitationsForPlayer(req.params.playerId);
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching player invitations:", error);
      res.status(500).json({ error: "Failed to fetch invitations" });
    }
  });

  // Get invitations for a specific round
  app.get("/api/invitations/round/:roundId", async (req, res) => {
    try {
      const invitations = await storage.getInvitationsForRound(req.params.roundId);
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching round invitations:", error);
      res.status(500).json({ error: "Failed to fetch invitations" });
    }
  });

  // Create a new invitation
  app.post("/api/invitations", async (req, res) => {
    try {
      const parsed = insertRoundInvitationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid invitation data", details: parsed.error });
        return;
      }
      const invitation = await storage.createInvitation(parsed.data);
      res.json(invitation);
    } catch (error) {
      console.error("Error creating invitation:", error);
      res.status(500).json({ error: "Failed to create invitation" });
    }
  });

  // Update invitation status (accept/decline)
  app.put("/api/invitations/:roundId/:playerId", async (req, res) => {
    try {
      const { status } = req.body;
      if (!status || !['pending', 'accepted', 'declined'].includes(status)) {
        res.status(400).json({ error: "Invalid status" });
        return;
      }
      const invitation = await storage.updateInvitationStatus(
        req.params.roundId,
        req.params.playerId,
        status
      );
      if (!invitation) {
        res.status(404).json({ error: "Invitation not found" });
        return;
      }
      res.json(invitation);
    } catch (error) {
      console.error("Error updating invitation:", error);
      res.status(500).json({ error: "Failed to update invitation" });
    }
  });

  // ============= ROUNDS ROUTES =============
  
  // Get all rounds
  app.get("/api/rounds", async (req, res) => {
    try {
      const rounds = await storage.getAllRounds();
      res.json(rounds);
    } catch (error) {
      console.error("Error fetching rounds:", error);
      res.status(500).json({ error: "Failed to fetch rounds" });
    }
  });

  // Get a specific round
  app.get("/api/rounds/:id", async (req, res) => {
    try {
      const round = await storage.getRound(req.params.id);
      if (!round) {
        res.status(404).json({ error: "Round not found" });
        return;
      }
      res.json(round);
    } catch (error) {
      console.error("Error fetching round:", error);
      res.status(500).json({ error: "Failed to fetch round" });
    }
  });

  // Get rounds for a player
  app.get("/api/rounds/player/:playerId", async (req, res) => {
    try {
      const rounds = await storage.getRoundsForPlayer(req.params.playerId);
      res.json(rounds);
    } catch (error) {
      console.error("Error fetching player rounds:", error);
      res.status(500).json({ error: "Failed to fetch rounds" });
    }
  });

  // Create a new round
  app.post("/api/rounds", async (req, res) => {
    try {
      const parsed = insertRoundSchema.safeParse(req.body);
      if (!parsed.success) {
        console.error("Round validation failed:", parsed.error);
        res.status(400).json({ error: "Invalid round data", details: parsed.error });
        return;
      }
      const round = await storage.createRound(parsed.data);
      console.log("Round created:", round.id);
      res.json(round);
    } catch (error: any) {
      console.error("Error creating round:", error?.message || error);
      res.status(500).json({ error: "Failed to create round", message: error?.message });
    }
  });

  // Update a round
  app.put("/api/rounds/:id", async (req, res) => {
    try {
      const round = await storage.updateRound(req.params.id, req.body);
      if (!round) {
        res.status(404).json({ error: "Round not found" });
        return;
      }
      res.json(round);
    } catch (error) {
      console.error("Error updating round:", error);
      res.status(500).json({ error: "Failed to update round" });
    }
  });

  // Delete a round
  app.delete("/api/rounds/:id", async (req, res) => {
    try {
      const success = await storage.deleteRound(req.params.id);
      if (!success) {
        res.status(404).json({ error: "Round not found" });
        return;
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting round:", error);
      res.status(500).json({ error: "Failed to delete round" });
    }
  });

  // ============= SCORES ROUTES =============
  
  // Get all scores for a round
  app.get("/api/scores/:roundId", async (req, res) => {
    try {
      const scores = await storage.getScoresForRound(req.params.roundId);
      res.json(scores);
    } catch (error) {
      console.error("Error fetching scores:", error);
      res.status(500).json({ error: "Failed to fetch scores" });
    }
  });

  // Save/update a score
  app.post("/api/scores", async (req, res) => {
    try {
      const parsed = insertScoreSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid score data", details: parsed.error });
        return;
      }
      const score = await storage.upsertScore(parsed.data);
      res.json(score);
    } catch (error: any) {
      console.error("Error saving score:", error?.message || error);
      res.status(500).json({ error: "Failed to save score", message: error?.message });
    }
  });

  // ============= BETS ROUTES =============

  app.get("/api/bets", async (req, res) => {
    try {
      const allBets = await storage.getAllBets();
      res.json(allBets);
    } catch (error) {
      console.error("Error fetching bets:", error);
      res.status(500).json({ error: "Failed to fetch bets" });
    }
  });

  app.get("/api/bets/round/:roundId", async (req, res) => {
    try {
      const roundBets = await storage.getBetsForRound(req.params.roundId);
      res.json(roundBets);
    } catch (error) {
      console.error("Error fetching round bets:", error);
      res.status(500).json({ error: "Failed to fetch bets" });
    }
  });

  app.post("/api/bets", async (req, res) => {
    try {
      const parsed = insertBetSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid bet data", details: parsed.error });
        return;
      }
      const bet = await storage.createBet(parsed.data);
      res.json(bet);
    } catch (error: any) {
      if (error instanceof ConflictError) {
        res.status(409).json({ error: "Conflict", message: error.message });
        return;
      }
      console.error("Error creating bet:", error?.message || error);
      res.status(500).json({ error: "Failed to create bet", message: error?.message });
    }
  });

  app.put("/api/bets/:betId", async (req, res) => {
    try {
      const { status, winnerId, result } = req.body;
      if (!status) {
        res.status(400).json({ error: "Status is required" });
        return;
      }
      const bet = await storage.updateBetStatus(req.params.betId, status, winnerId, result);
      if (!bet) {
        res.status(404).json({ error: "Bet not found" });
        return;
      }
      res.json(bet);
    } catch (error) {
      console.error("Error updating bet:", error);
      res.status(500).json({ error: "Failed to update bet" });
    }
  });

  // ============= BETTING PARTICIPANTS ROUTES =============

  app.get("/api/betting-participants", async (req, res) => {
    try {
      const participants = await storage.getAllBettingParticipants();
      res.json(participants);
    } catch (error) {
      console.error("Error fetching betting participants:", error);
      res.status(500).json({ error: "Failed to fetch betting participants" });
    }
  });

  app.post("/api/betting-participants", async (req, res) => {
    try {
      const parsed = insertBettingParticipantSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid participant data", details: parsed.error });
        return;
      }
      const participant = await storage.upsertBettingParticipant(parsed.data);
      res.json(participant);
    } catch (error: any) {
      console.error("Error saving betting participant:", error?.message || error);
      res.status(500).json({ error: "Failed to save betting participant", message: error?.message });
    }
  });

  app.delete("/api/betting-participants/:roundId/:playerId", async (req, res) => {
    try {
      const success = await storage.removeBettingParticipant(req.params.roundId, req.params.playerId);
      res.json({ success });
    } catch (error) {
      console.error("Error removing betting participant:", error);
      res.status(500).json({ error: "Failed to remove betting participant" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
