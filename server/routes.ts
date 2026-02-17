import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage, ConflictError } from "./storage";
import { pool } from "./db";
import { insertPlayerProfileSchema, insertRoundInvitationSchema, insertRoundSchema, insertScoreSchema, insertBetSchema, insertBettingParticipantSchema, insertTeamSchema, insertMatchPairingSchema, insertGameStatSchema, insertPlayerHoleSchema, insertStrokeAllocationSchema, insertScoreNotificationSchema, insertBetNotificationSchema } from "@shared/schema";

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
  app.get("/api/player-profiles", async (req, res) => {
    try {
      const profiles = await storage.getAllPlayerProfiles();
      const lightweight = profiles.map(p => ({
        playerId: p.playerId,
        name: p.name,
        handicap: p.handicap,
        email: p.email,
        username: p.username,
        hasImage: !!p.image,
      }));
      res.json(lightweight);
    } catch (error) {
      console.error("Error fetching player profiles:", error);
      res.status(500).json({ error: "Failed to fetch player profiles" });
    }
  });

  // Get a specific player profile
  app.get("/api/player-image/:playerId", async (req, res) => {
    try {
      const profile = await storage.getPlayerProfile(req.params.playerId);
      if (!profile?.image) {
        res.status(404).send("No image");
        return;
      }
      const match = profile.image.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        res.status(404).send("Invalid image format");
        return;
      }
      const mimeType = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(buffer);
    } catch (error: any) {
      res.status(500).send("Error loading image");
    }
  });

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

  // Leave a round - removes all player data and removes player from round
  app.post("/api/rounds/:id/leave", async (req, res) => {
    try {
      const roundId = req.params.id;
      const { playerId } = req.body;
      if (!playerId) {
        res.status(400).json({ error: "Missing playerId" });
        return;
      }

      await Promise.all([
        storage.deleteScoresForPlayer(roundId, playerId),
        storage.deleteGameStatsForPlayer(roundId, playerId),
        storage.deletePlayerHolesForPlayer(roundId, playerId),
      ]);

      try {
        await storage.updateInvitationStatus(roundId, playerId, 'declined');
      } catch (e) {
        // Invitation may not exist, ignore
      }

      const round = await storage.getRound(roundId);
      if (round && round.playerIds) {
        const updatedPlayerIds = round.playerIds.filter((pid: string) => pid !== playerId);
        await storage.updateRound(roundId, { playerIds: updatedPlayerIds });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error leaving round:", error);
      res.status(500).json({ error: "Failed to leave round" });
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

  // Delete a score
  app.delete("/api/scores", async (req, res) => {
    try {
      const { roundId, playerId, holeNumber } = req.body;
      if (!roundId || !playerId || holeNumber == null) {
        res.status(400).json({ error: "Missing roundId, playerId, or holeNumber" });
        return;
      }
      await storage.deleteScore(roundId, playerId, holeNumber);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting score:", error?.message || error);
      res.status(500).json({ error: "Failed to delete score" });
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
      try {
        await storage.createBetNotification({
          betId: bet.id,
          roundId: bet.roundId,
          fromPlayerId: bet.initiatorId,
          toPlayerId: bet.targetId,
          type: 'new_bet',
          betType: bet.type,
          amount: bet.amount,
          holeNumber: bet.holeNumber,
        });
      } catch (notifError) {
        console.error("Error creating bet notification:", notifError);
      }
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
      if (!status && !result) {
        res.status(400).json({ error: "Status or result is required" });
        return;
      }
      const bet = await storage.updateBetStatus(req.params.betId, status || undefined, winnerId, result);
      if (!bet) {
        res.status(404).json({ error: "Bet not found" });
        return;
      }
      if (status === 'accepted' || status === 'rejected') {
        try {
          await storage.createBetNotification({
            betId: bet.id,
            roundId: bet.roundId,
            fromPlayerId: bet.targetId,
            toPlayerId: bet.initiatorId,
            type: status === 'accepted' ? 'bet_accepted' : 'bet_rejected',
            betType: bet.type,
            amount: bet.amount,
            holeNumber: bet.holeNumber,
          });
        } catch (notifError) {
          console.error("Error creating bet response notification:", notifError);
        }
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

  // ============= TEAMS ROUTES =============

  app.get("/api/teams", async (req, res) => {
    try {
      const teams = await storage.getAllTeams();
      res.json(teams);
    } catch (error) {
      console.error("Error fetching teams:", error);
      res.status(500).json({ error: "Failed to fetch teams" });
    }
  });

  app.post("/api/teams", async (req, res) => {
    try {
      const parsed = insertTeamSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid team data", details: parsed.error });
        return;
      }
      const team = await storage.upsertTeam(parsed.data);
      res.json(team);
    } catch (error: any) {
      console.error("Error saving team:", error?.message || error);
      res.status(500).json({ error: "Failed to save team" });
    }
  });

  app.delete("/api/teams/:id", async (req, res) => {
    try {
      const success = await storage.deleteTeam(req.params.id);
      res.json({ success });
    } catch (error) {
      console.error("Error deleting team:", error);
      res.status(500).json({ error: "Failed to delete team" });
    }
  });

  // ============= MATCH PAIRINGS ROUTES =============

  app.get("/api/match-pairings", async (req, res) => {
    try {
      const pairings = await storage.getAllPairings();
      res.json(pairings);
    } catch (error) {
      console.error("Error fetching pairings:", error);
      res.status(500).json({ error: "Failed to fetch pairings" });
    }
  });

  app.post("/api/match-pairings", async (req, res) => {
    try {
      const parsed = insertMatchPairingSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid pairing data", details: parsed.error });
        return;
      }
      const pairing = await storage.upsertPairing(parsed.data);
      res.json(pairing);
    } catch (error: any) {
      console.error("Error saving pairing:", error?.message || error);
      res.status(500).json({ error: "Failed to save pairing" });
    }
  });

  app.delete("/api/match-pairings/:roundId", async (req, res) => {
    try {
      const success = await storage.deletePairingsForRound(req.params.roundId);
      res.json({ success });
    } catch (error) {
      console.error("Error deleting pairings:", error);
      res.status(500).json({ error: "Failed to delete pairings" });
    }
  });

  // ============= GAME STATS ROUTES =============

  app.get("/api/game-stats", async (req, res) => {
    try {
      const stats = await storage.getAllGameStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching game stats:", error);
      res.status(500).json({ error: "Failed to fetch game stats" });
    }
  });

  app.post("/api/game-stats", async (req, res) => {
    try {
      const parsed = insertGameStatSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid game stat data", details: parsed.error });
        return;
      }
      const stat = await storage.upsertGameStat(parsed.data);
      res.json(stat);
    } catch (error: any) {
      console.error("Error saving game stat:", error?.message || error);
      res.status(500).json({ error: "Failed to save game stat" });
    }
  });

  // ============= PLAYER HOLES ROUTES =============

  app.get("/api/player-holes", async (req, res) => {
    try {
      const holes = await storage.getAllPlayerHoles();
      res.json(holes);
    } catch (error) {
      console.error("Error fetching player holes:", error);
      res.status(500).json({ error: "Failed to fetch player holes" });
    }
  });

  app.post("/api/player-holes", async (req, res) => {
    try {
      const parsed = insertPlayerHoleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid player hole data", details: parsed.error });
        return;
      }
      const hole = await storage.upsertPlayerHole(parsed.data);
      res.json(hole);
    } catch (error: any) {
      console.error("Error saving player hole:", error?.message || error);
      res.status(500).json({ error: "Failed to save player hole" });
    }
  });

  // ============= STROKE ALLOCATIONS ROUTES =============

  app.get("/api/stroke-allocations", async (req, res) => {
    try {
      const allocations = await storage.getAllStrokeAllocations();
      res.json(allocations);
    } catch (error) {
      console.error("Error fetching stroke allocations:", error);
      res.status(500).json({ error: "Failed to fetch stroke allocations" });
    }
  });

  app.post("/api/stroke-allocations", async (req, res) => {
    try {
      const parsed = insertStrokeAllocationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid stroke allocation data", details: parsed.error });
        return;
      }
      const allocation = await storage.upsertStrokeAllocation(parsed.data);
      res.json(allocation);
    } catch (error: any) {
      console.error("Error saving stroke allocation:", error?.message || error);
      res.status(500).json({ error: "Failed to save stroke allocation" });
    }
  });

  // ============= APP STATE ROUTES =============

  app.get("/api/app-state", async (req, res) => {
    try {
      const states = await storage.getAllAppState();
      res.json(states);
    } catch (error) {
      console.error("Error fetching app state:", error);
      res.status(500).json({ error: "Failed to fetch app state" });
    }
  });

  app.get("/api/app-state/:key", async (req, res) => {
    try {
      const state = await storage.getAppState(req.params.key);
      if (!state) {
        res.status(404).json({ error: "State not found" });
        return;
      }
      res.json(state);
    } catch (error) {
      console.error("Error fetching app state:", error);
      res.status(500).json({ error: "Failed to fetch app state" });
    }
  });

  app.put("/api/app-state/:key", async (req, res) => {
    try {
      const { value } = req.body;
      if (value === undefined) {
        res.status(400).json({ error: "Value is required" });
        return;
      }
      const state = await storage.upsertAppState(req.params.key, value);
      res.json(state);
    } catch (error: any) {
      console.error("Error saving app state:", error?.message || error);
      res.status(500).json({ error: "Failed to save app state" });
    }
  });

  // Score Notifications
  app.post("/api/score-notifications", async (req, res) => {
    try {
      const parsed = insertScoreNotificationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid notification data", details: parsed.error });
        return;
      }
      const notification = await storage.createScoreNotification(parsed.data);
      res.json(notification);
    } catch (error: any) {
      console.error("Error creating score notification:", error?.message || error);
      res.status(500).json({ error: "Failed to create score notification" });
    }
  });

  app.get("/api/score-notifications", async (req, res) => {
    try {
      const since = req.query.since ? new Date(req.query.since as string) : new Date(Date.now() - 60000);
      const notifications = await storage.getRecentScoreNotifications(since);
      res.json(notifications);
    } catch (error: any) {
      console.error("Error fetching score notifications:", error?.message || error);
      res.status(500).json({ error: "Failed to fetch score notifications" });
    }
  });

  // Bet Notifications
  app.get("/api/bet-notifications", async (req, res) => {
    try {
      const since = req.query.since ? new Date(req.query.since as string) : new Date(Date.now() - 60000);
      const notifications = await storage.getRecentBetNotifications(since);
      res.json(notifications);
    } catch (error: any) {
      console.error("Error fetching bet notifications:", error?.message || error);
      res.status(500).json({ error: "Failed to fetch bet notifications" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
