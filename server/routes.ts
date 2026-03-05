import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage, ConflictError } from "./storage";
import { pool } from "./db";
import { insertPlayerProfileSchema, insertRoundInvitationSchema, insertRoundSchema, insertScoreSchema, insertBetSchema, insertBettingParticipantSchema, insertTeamSchema, insertMatchPairingSchema, insertGameStatSchema, insertPlayerHoleSchema, insertStrokeAllocationSchema, insertScoreNotificationSchema, insertBetNotificationSchema, insertCourseSchema, insertChatMessageSchema } from "@shared/schema";
import { openai } from "./replit_integrations/image/client";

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
        venmoUsername: p.venmoUsername,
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
      const { id: explicitId, ...rest } = req.body;
      const parsed = insertRoundSchema.safeParse(rest);
      if (!parsed.success) {
        console.error("Round validation failed:", parsed.error);
        res.status(400).json({ error: "Invalid round data", details: parsed.error });
        return;
      }
      const round = await storage.createRound(parsed.data, explicitId);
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
      const fundsState = await storage.getAppState('funds');
      const funds: Record<string, number> = fundsState?.value || {};
      const initiatorBalance = funds[parsed.data.initiatorId] || 0;
      const betAmount = Number(parsed.data.amount) || 0;
      if (betAmount > 0 && initiatorBalance < betAmount) {
        res.status(400).json({ error: "Insufficient funds", balance: initiatorBalance, required: betAmount });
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
      const teamData = { ...parsed.data };
      if (teamData.playerIds) {
        teamData.playerIds = Array.from(new Set(teamData.playerIds));
      }
      const team = await storage.upsertTeam(teamData);
      res.json(team);
    } catch (error: any) {
      console.error("Error saving team:", error?.message || error);
      res.status(500).json({ error: "Failed to save team" });
    }
  });

  app.delete("/api/teams", async (req, res) => {
    try {
      const client = await pool.connect();
      try {
        await client.query('DELETE FROM teams');
        res.json({ success: true });
      } finally {
        client.release();
      }
    } catch (error: any) {
      console.error("Error deleting all teams:", error);
      res.status(500).json({ error: "Failed to delete all teams" });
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

  app.delete("/api/match-pairings", async (req, res) => {
    try {
      const client = await pool.connect();
      try {
        await client.query('DELETE FROM match_pairings');
        res.json({ success: true });
      } finally {
        client.release();
      }
    } catch (error: any) {
      console.error("Error deleting all pairings:", error);
      res.status(500).json({ error: "Failed to delete all pairings" });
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

  app.post("/api/funds/adjust", async (req, res) => {
    try {
      const { playerId, amount } = req.body;
      if (!playerId || amount === undefined) {
        res.status(400).json({ error: "playerId and amount are required" });
        return;
      }
      const fundsState = await storage.getAppState('funds');
      const funds: Record<string, number> = fundsState?.value ? { ...fundsState.value } : {};
      const current = funds[playerId] || 0;
      const newBalance = current + Number(amount);
      if (newBalance < 0) {
        res.status(400).json({ error: "Insufficient funds", balance: current, adjustment: amount });
        return;
      }
      funds[playerId] = newBalance;
      await storage.upsertAppState('funds', funds);
      res.json({ playerId, balance: newBalance, funds });
    } catch (error: any) {
      console.error("Error adjusting funds:", error?.message || error);
      res.status(500).json({ error: "Failed to adjust funds" });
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

  // ---- Courses CRUD ----
  app.get("/api/courses", async (req, res) => {
    try {
      const allCourses = await storage.getAllCourses();
      res.json(allCourses);
    } catch (error: any) {
      console.error("Error fetching courses:", error?.message || error);
      res.status(500).json({ error: "Failed to fetch courses" });
    }
  });

  app.get("/api/courses/:id", async (req, res) => {
    try {
      const course = await storage.getCourse(req.params.id);
      if (!course) {
        res.status(404).json({ error: "Course not found" });
        return;
      }
      res.json(course);
    } catch (error: any) {
      console.error("Error fetching course:", error?.message || error);
      res.status(500).json({ error: "Failed to fetch course" });
    }
  });

  app.post("/api/courses", async (req, res) => {
    try {
      const parsed = insertCourseSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid course data", details: parsed.error });
        return;
      }
      const course = await storage.createCourse(parsed.data);
      res.json(course);
    } catch (error: any) {
      console.error("Error creating course:", error?.message || error);
      res.status(500).json({ error: "Failed to create course" });
    }
  });

  app.patch("/api/courses/:id", async (req, res) => {
    try {
      const { name, holes, tees, source } = req.body;
      const updateData: Record<string, any> = {};
      if (name !== undefined) {
        if (typeof name !== 'string' || name.trim().length === 0) {
          res.status(400).json({ error: "Course name must be a non-empty string" });
          return;
        }
        updateData.name = name.trim();
      }
      if (holes !== undefined) {
        if (!Array.isArray(holes) || holes.length < 1 || holes.length > 18) {
          res.status(400).json({ error: "Holes must be an array of 1-18 items" });
          return;
        }
        for (const h of holes) {
          if (!h.number || !h.par || !h.yardage || typeof h.handicap !== 'number') {
            res.status(400).json({ error: "Each hole must have number, par, yardage, and handicap" });
            return;
          }
        }
        updateData.holes = holes;
      }
      if (tees !== undefined) updateData.tees = tees;
      if (source !== undefined) updateData.source = source;

      const course = await storage.updateCourse(req.params.id, updateData);
      if (!course) {
        res.status(404).json({ error: "Course not found" });
        return;
      }
      res.json(course);
    } catch (error: any) {
      console.error("Error updating course:", error?.message || error);
      res.status(500).json({ error: "Failed to update course" });
    }
  });

  app.delete("/api/courses/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteCourse(req.params.id);
      res.json({ success: deleted });
    } catch (error: any) {
      console.error("Error deleting course:", error?.message || error);
      res.status(500).json({ error: "Failed to delete course" });
    }
  });

  // ---- AI Scorecard Scan ----
  app.post("/api/courses/scan", async (req, res) => {
    try {
      const { image } = req.body;
      if (!image || typeof image !== "string") {
        res.status(400).json({ error: "Base64 image data required" });
        return;
      }

      const prompt = `You are analyzing a photograph of a golf course scorecard. Extract the following information precisely:

1. **Course Name** - The name of the golf course. If not visible, return null.
2. **Holes** - An array of exactly 18 hole objects, each containing:
   - number (1-18)
   - par (integer, typically 3-5)
   - yardage (integer, the yardage for the tee shown)
   - handicap (integer 1-18, the hole handicap/difficulty ranking)

Important rules:
- Read the numbers carefully. Yardage is usually 100-600. Par is 3, 4, or 5. Handicap is 1-18.
- If the scorecard only shows 9 holes (front or back), still return 18 holes. For the missing 9, estimate reasonable values.
- If multiple tee colors are shown, extract the data for ALL visible tees and include in "tees" object.
- The tee names should be the color shown on the scorecard (e.g., "Blue", "White", "Red", "Gold", "Green", "Black").

Return ONLY valid JSON in this exact format:
{
  "courseName": "Name Here" or null,
  "holes": [{"number": 1, "par": 4, "yardage": 380, "handicap": 7}, ...],
  "tees": {
    "Blue": [{"number": 1, "par": 4, "yardage": 380, "handicap": 7}, ...],
    "White": [{"number": 1, "par": 4, "yardage": 350, "handicap": 7}, ...]
  }
}

If only one tee is visible, put it in "tees" under its color name AND also as the main "holes" array.
Do not include any text outside the JSON object.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: {
                  url: image.startsWith("data:") ? image : `data:image/jpeg;base64,${image}`,
                },
              },
            ],
          },
        ],
        max_tokens: 4096,
      });

      const content = response.choices[0]?.message?.content || "";
      
      // Parse the JSON from the response
      let parsed;
      try {
        // Try to extract JSON from the response (handle markdown code blocks)
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, content];
        parsed = JSON.parse(jsonMatch[1]!.trim());
      } catch (parseError) {
        console.error("Failed to parse AI response:", content);
        res.status(422).json({ error: "Could not parse scorecard data from image. Please try a clearer photo." });
        return;
      }

      // Validate basic structure
      if (!parsed.holes || !Array.isArray(parsed.holes) || parsed.holes.length < 9) {
        res.status(422).json({ error: "Could not extract enough hole data. Please try a clearer photo." });
        return;
      }

      res.json({
        courseName: parsed.courseName || null,
        holes: parsed.holes,
        tees: parsed.tees || null,
      });
    } catch (error: any) {
      console.error("Error scanning scorecard:", error?.message || error);
      res.status(500).json({ error: "Failed to analyze scorecard image" });
    }
  });

  app.get("/api/chat-messages/:tournamentId", async (req, res) => {
    try {
      const messages = await storage.getChatMessages(req.params.tournamentId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching chat messages:", error);
      res.status(500).json({ error: "Failed to fetch chat messages" });
    }
  });

  app.post("/api/chat-messages", async (req, res) => {
    try {
      const parsed = insertChatMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid chat message data", details: parsed.error });
        return;
      }
      const message = await storage.createChatMessage(parsed.data);
      res.json(message);
    } catch (error) {
      console.error("Error creating chat message:", error);
      res.status(500).json({ error: "Failed to create chat message" });
    }
  });

  app.put("/api/chat-messages/:id", async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: "Text is required" });
        return;
      }
      const message = await storage.updateChatMessage(req.params.id, text);
      if (!message) {
        res.status(404).json({ error: "Message not found" });
        return;
      }
      res.json(message);
    } catch (error) {
      console.error("Error updating chat message:", error);
      res.status(500).json({ error: "Failed to update chat message" });
    }
  });

  app.delete("/api/chat-messages/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteChatMessage(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: "Message not found" });
        return;
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting chat message:", error);
      res.status(500).json({ error: "Failed to delete chat message" });
    }
  });

  app.post("/api/reset-all-data", async (req, res) => {
    try {
      const client = await pool.connect();
      try {
        await client.query('DELETE FROM chat_messages');
        await client.query('DELETE FROM scores');
        await client.query('DELETE FROM game_stats');
        await client.query('DELETE FROM player_holes');
        await client.query('DELETE FROM stroke_allocations');
        await client.query('DELETE FROM betting_participants');
        await client.query('DELETE FROM bet_settlements');
        await client.query('DELETE FROM bets');
        await client.query('DELETE FROM match_pairings');
        await client.query('DELETE FROM teams');
        await client.query('DELETE FROM round_invitations');
        await client.query('DELETE FROM rounds');
        await client.query('DELETE FROM player_profiles');
        await client.query('DELETE FROM app_state');
        await client.query('DELETE FROM score_notifications');
        await client.query('DELETE FROM bet_notifications');
        await client.query('DELETE FROM deposits');
        await client.query('DELETE FROM player_funds');
        await client.query('DELETE FROM payment_history');
        await client.query('DELETE FROM tab_transactions');
        res.json({ success: true, message: "All data cleared" });
      } finally {
        client.release();
      }
    } catch (error) {
      console.error("Error resetting data:", error);
      res.status(500).json({ error: "Failed to reset data" });
    }
  });

  const SNAPSHOT_TABLES = [
    'app_state', 'player_profiles', 'rounds', 'round_invitations', 'teams',
    'match_pairings', 'scores', 'bets', 'betting_participants', 'bet_settlements',
    'game_stats', 'player_holes', 'stroke_allocations', 'score_notifications',
    'bet_notifications', 'chat_messages', 'deposits', 'player_funds',
    'payment_history', 'tab_transactions'
  ];

  app.post("/api/snapshots", async (req, res) => {
    try {
      const { name } = req.body;
      if (!name) return res.status(400).json({ error: "Name is required" });
      const client = await pool.connect();
      try {
        await client.query(`CREATE TABLE IF NOT EXISTS simulation_snapshots (
          id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
          name VARCHAR NOT NULL UNIQUE,
          data JSONB NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        )`);
        const snapshot: Record<string, any[]> = {};
        for (const table of SNAPSHOT_TABLES) {
          try {
            const result = await client.query(`SELECT * FROM ${table}`);
            snapshot[table] = result.rows;
          } catch { snapshot[table] = []; }
        }
        await client.query(
          `INSERT INTO simulation_snapshots (name, data) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET data = $2, created_at = NOW()`,
          [name, JSON.stringify(snapshot)]
        );
        res.json({ success: true, name });
      } finally { client.release(); }
    } catch (error) {
      console.error("Error saving snapshot:", error);
      res.status(500).json({ error: "Failed to save snapshot" });
    }
  });

  app.get("/api/snapshots", async (req, res) => {
    try {
      const client = await pool.connect();
      try {
        await client.query(`CREATE TABLE IF NOT EXISTS simulation_snapshots (
          id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::text,
          name VARCHAR NOT NULL UNIQUE,
          data JSONB NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        )`);
        const result = await client.query(`SELECT id, name, created_at FROM simulation_snapshots ORDER BY created_at DESC`);
        res.json(result.rows);
      } finally { client.release(); }
    } catch (error) {
      res.status(500).json({ error: "Failed to list snapshots" });
    }
  });

  app.post("/api/snapshots/:name/restore", async (req, res) => {
    try {
      const { name } = req.params;
      const client = await pool.connect();
      try {
        const result = await client.query(`SELECT data FROM simulation_snapshots WHERE name = $1`, [name]);
        if (result.rows.length === 0) return res.status(404).json({ error: "Snapshot not found" });
        const snapshot = result.rows[0].data;

        const deleteOrder = [
          'chat_messages', 'scores', 'game_stats', 'player_holes', 'stroke_allocations',
          'betting_participants', 'bet_settlements', 'bets', 'match_pairings', 'teams',
          'round_invitations', 'rounds', 'player_profiles', 'app_state',
          'score_notifications', 'bet_notifications', 'deposits', 'player_funds',
          'payment_history', 'tab_transactions'
        ];
        for (const table of deleteOrder) {
          try { await client.query(`DELETE FROM ${table}`); } catch {}
        }

        const colTypesResult = await client.query(`
          SELECT table_name, column_name, data_type FROM information_schema.columns
          WHERE table_schema = 'public' AND data_type IN ('jsonb', 'ARRAY')
        `);
        const jsonbCols = new Set<string>();
        const arrayCols = new Set<string>();
        for (const r of colTypesResult.rows) {
          const key = `${r.table_name}.${r.column_name}`;
          if (r.data_type === 'jsonb') jsonbCols.add(key);
          else if (r.data_type === 'ARRAY') arrayCols.add(key);
        }

        for (const table of SNAPSHOT_TABLES) {
          const rows = snapshot[table];
          if (!rows || rows.length === 0) continue;
          const cols = Object.keys(rows[0]);
          for (const row of rows) {
            const vals = cols.map((col, i) => {
              const key = `${table}.${col}`;
              if (jsonbCols.has(key)) return `$${i + 1}::jsonb`;
              return `$${i + 1}`;
            });
            const colNames = cols.map(c => `"${c}"`);
            try {
              await client.query(
                `INSERT INTO ${table} (${colNames.join(',')}) VALUES (${vals.join(',')})`,
                cols.map(c => {
                  const v = row[c];
                  if (v === null) return null;
                  const key = `${table}.${c}`;
                  if (jsonbCols.has(key)) return JSON.stringify(v);
                  if (arrayCols.has(key) && Array.isArray(v)) {
                    return `{${v.map((item: any) => `"${String(item).replace(/"/g, '\\"')}"`).join(',')}}`;
                  }
                  if (typeof v === 'object' && !Array.isArray(v)) return JSON.stringify(v);
                  return v;
                })
              );
            } catch (e: any) {
              if (!e.message?.includes('duplicate key')) console.error(`Error inserting into ${table}:`, e.message);
            }
          }
        }
        res.json({ success: true, name });
      } finally { client.release(); }
    } catch (error) {
      console.error("Error restoring snapshot:", error);
      res.status(500).json({ error: "Failed to restore snapshot" });
    }
  });

  app.delete("/api/snapshots/:name", async (req, res) => {
    try {
      const client = await pool.connect();
      try {
        await client.query(`DELETE FROM simulation_snapshots WHERE name = $1`, [req.params.name]);
        res.json({ success: true });
      } finally { client.release(); }
    } catch (error) {
      res.status(500).json({ error: "Failed to delete snapshot" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
