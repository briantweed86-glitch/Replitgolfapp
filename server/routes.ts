import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { 
  insertPlayerSchema, insertCourseSchema, insertTeamSchema,
  insertRoundSchema, insertScoreSchema, insertBetSchema, insertDepositSchema,
  insertTabTransactionSchema, insertRoundInvitationSchema, insertFriendRequestSchema
} from "@shared/schema";
import { User } from "@shared/models/auth";
import { z } from "zod";

function validateBody<T>(schema: z.Schema<T>, body: unknown): T {
  return schema.parse(body);
}

// Helper to get effective player ID for test mode
// In dev mode, admins can pass X-Test-Player-Id header to view as another player
function getEffectivePlayerId(req: Request, user: User): string | null {
  const isDevMode = process.env.NODE_ENV !== 'production';
  const isAdmin = user.email === 'brian.tweed86@gmail.com';
  const testPlayerId = req.headers['x-test-player-id'] as string | undefined;
  
  // Only allow test mode in dev environment for admins
  if (isDevMode && isAdmin && testPlayerId) {
    return testPlayerId;
  }
  
  return user.playerId || null;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Setup Replit Auth (MUST be before other routes)
  await setupAuth(app);
  registerAuthRoutes(app);

  // ============= PLAYERS =============

  app.get("/api/players", async (req: Request, res: Response) => {
    try {
      const players = await storage.getAllPlayers();
      res.json(players);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/players/:id", async (req: Request, res: Response) => {
    try {
      const player = await storage.getPlayer(req.params.id);
      if (!player) {
        return res.status(404).json({ error: "Player not found" });
      }
      res.json(player);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get players that are not yet linked to any user account (for claiming)
  app.get("/api/players/available/unclaimed", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const allPlayers = await storage.getAllPlayers();
      // Filter to only include players that are not linked to any user
      const unclaimedPlayers = [];
      for (const player of allPlayers) {
        const owner = await storage.getUserByPlayerId(player.id);
        if (!owner) {
          unclaimedPlayers.push(player);
        }
      }
      res.json(unclaimedPlayers);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/players", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const playerData = validateBody(insertPlayerSchema, req.body);
      const user = req.user as User;
      
      // Check if a player with this email already exists
      const emailToCheck = playerData.email || user?.email;
      let player;
      
      if (emailToCheck) {
        const existingPlayer = await storage.getPlayerByEmail(emailToCheck);
        if (existingPlayer) {
          console.log('[Player] Found existing player by email:', emailToCheck, '-> linking to user');
          player = existingPlayer;
        }
      }
      
      // Only create new player if no existing one found
      if (!player) {
        player = await storage.createPlayer(playerData);
        await storage.createPlayerFunds(player.id);
        console.log('[Player] Created new player:', player.id, player.name);
      }
      
      // Link the player to the authenticated user
      if (user?.id) {
        await storage.updateUserPlayerId(user.id, player.id);
        console.log('[Player] Linked user', user.id, 'to player', player.id);
      }
      
      res.json(player);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Link user to existing player (for account claiming)
  app.post("/api/players/:id/link", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const user = req.user as User;
      const playerId = req.params.id;
      
      // Check if player exists
      const player = await storage.getPlayer(playerId);
      if (!player) {
        return res.status(404).json({ error: "Player not found" });
      }
      
      // Security: Check if this player is already linked to another user
      const existingOwner = await storage.getUserByPlayerId(playerId);
      if (existingOwner && existingOwner.id !== user.id) {
        console.log('[Player Link] BLOCKED - Player', playerId, 'already owned by user', existingOwner.id);
        return res.status(403).json({ error: "This player profile is already claimed by another user" });
      }
      
      // Link the user to this player
      await storage.updateUserPlayerId(user.id, playerId);
      console.log('[Player Link] User', user.id, 'linked to player', playerId, player.name);
      
      // Ensure player has funds record
      const existingFunds = await storage.getPlayerFunds(playerId);
      if (!existingFunds) {
        await storage.createPlayerFunds(playerId);
        console.log('[Player Link] Created funds for player', playerId);
      }
      
      res.json(player);
    } catch (error: any) {
      console.error('[Player Link] Error:', error.message);
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/players/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const user = req.user as User;
      const targetPlayerId = req.params.id;
      
      // Check if user is admin (Brian Tweed)
      const isAdmin = user.email === 'brian.tweed86@gmail.com';
      
      // Only allow users to edit their own profile, unless they're admin
      if (!isAdmin && user.playerId !== targetPlayerId) {
        return res.status(403).json({ error: "You can only edit your own profile" });
      }
      
      const player = await storage.updatePlayer(targetPlayerId, req.body);
      if (!player) {
        return res.status(404).json({ error: "Player not found" });
      }
      res.json(player);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= COURSES =============

  app.get("/api/courses", async (req: Request, res: Response) => {
    try {
      const courses = await storage.getAllCourses();
      res.json(courses);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/courses/:id", async (req: Request, res: Response) => {
    try {
      const course = await storage.getCourse(req.params.id);
      if (!course) {
        return res.status(404).json({ error: "Course not found" });
      }
      res.json(course);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/courses", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const courseData = validateBody(insertCourseSchema, req.body);
      const course = await storage.createCourse(courseData);
      res.json(course);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= TEAMS =============

  app.get("/api/teams", async (req: Request, res: Response) => {
    try {
      const teams = await storage.getAllTeams();
      res.json(teams);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/teams", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const teamData = validateBody(insertTeamSchema, req.body);
      const team = await storage.createTeam(teamData);
      res.json(team);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/teams/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const team = await storage.updateTeam(req.params.id, req.body);
      if (!team) {
        return res.status(404).json({ error: "Team not found" });
      }
      res.json(team);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= ROUNDS =============

  app.get("/api/rounds", async (req: Request, res: Response) => {
    try {
      const rounds = await storage.getAllRounds();
      res.json(rounds);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/rounds/:id", async (req: Request, res: Response) => {
    try {
      const round = await storage.getRound(req.params.id);
      if (!round) {
        return res.status(404).json({ error: "Round not found" });
      }
      res.json(round);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/rounds", isAuthenticated, async (req: Request, res: Response) => {
    try {
      console.log('POST /api/rounds - Creating round with data:', JSON.stringify(req.body));
      const roundData = validateBody(insertRoundSchema, req.body);
      const round = await storage.createRound(roundData);
      console.log('Round created successfully:', round.id);
      res.json(round);
    } catch (error: any) {
      console.error('Failed to create round:', error.message);
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/rounds/:id/status", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      await storage.updateRoundStatus(req.params.id, status);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= SCORES =============

  app.get("/api/rounds/:roundId/scores", async (req: Request, res: Response) => {
    try {
      const scores = await storage.getScoresByRound(req.params.roundId);
      res.json(scores);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/players/:playerId/scores", async (req: Request, res: Response) => {
    try {
      const scores = await storage.getScoresByPlayer(req.params.playerId);
      res.json(scores);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/scores", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const scoreData = validateBody(insertScoreSchema, req.body);
      const score = await storage.upsertScore(scoreData);
      res.json(score);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= BETS =============

  app.get("/api/rounds/:roundId/bets", async (req: Request, res: Response) => {
    try {
      const bets = await storage.getBetsByRound(req.params.roundId);
      res.json(bets);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/bets", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const betData = validateBody(insertBetSchema, req.body);
      const bet = await storage.createBet(betData);
      res.json(bet);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/bets/:id/status", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      await storage.updateBetStatus(req.params.id, status);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/bets/settlement/:fromId/:toId", async (req: Request, res: Response) => {
    try {
      const amount = await storage.getBetSettlement(req.params.fromId, req.params.toId);
      res.json({ amount });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/bets/settlement", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { fromId, toId, amount } = req.body;
      const settlement = await storage.createBetSettlement(fromId, toId, amount);
      res.json(settlement);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= PLAYER FUNDS =============

  app.get("/api/players/:playerId/funds", async (req: Request, res: Response) => {
    try {
      let funds = await storage.getPlayerFunds(req.params.playerId);
      if (!funds) {
        funds = await storage.createPlayerFunds(req.params.playerId);
      }
      res.json(funds);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/players/:playerId/funds/adjust", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { amount } = req.body;
      await storage.adjustPlayerBalance(req.params.playerId, amount);
      const funds = await storage.getPlayerFunds(req.params.playerId);
      res.json(funds);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= DEPOSITS =============

  app.get("/api/deposits", async (req: Request, res: Response) => {
    try {
      const deposits = await storage.getAllDeposits();
      res.json(deposits);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/deposits/pending", async (req: Request, res: Response) => {
    try {
      const deposits = await storage.getPendingDeposits();
      res.json(deposits);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/deposits", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const depositData = validateBody(insertDepositSchema, req.body);
      const deposit = await storage.createDeposit(depositData);
      res.json(deposit);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/deposits/:id/confirm", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const deposit = await storage.getDeposit(req.params.id);
      if (!deposit) {
        return res.status(404).json({ error: "Deposit not found" });
      }

      await storage.confirmDeposit(req.params.id);
      
      const amount = parseFloat(deposit.amount);
      await storage.adjustPlayerBalance(deposit.playerId, amount);
      
      const funds = await storage.getPlayerFunds(deposit.playerId);
      if (funds) {
        const newLifetime = parseFloat(funds.lifetimeDeposits) + amount;
        await storage.updatePlayerFunds(deposit.playerId, parseFloat(funds.balance), newLifetime);
      }

      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= TAB TRANSACTIONS =============

  app.get("/api/tabs", async (req: Request, res: Response) => {
    try {
      const tabs = await storage.getAllTabTransactions();
      res.json(tabs);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/tabs", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const tabData = validateBody(insertTabTransactionSchema, req.body);
      const tab = await storage.createTabTransaction(tabData);
      
      const amountPerPlayer = parseFloat(tabData.totalAmount) / tabData.involvedPlayerIds.length;
      for (const playerId of tabData.involvedPlayerIds) {
        await storage.adjustPlayerBalance(playerId, -amountPerPlayer);
      }

      res.json(tab);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= ROUND INVITATIONS =============

  app.get("/api/rounds/:roundId/invitations", async (req: Request, res: Response) => {
    try {
      const invitations = await storage.getRoundInvitations(req.params.roundId);
      res.json(invitations);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/players/:playerId/invitations", isAuthenticated, async (req: Request, res: Response) => {
    try {
      // Users can only fetch their own invitations (or use test mode)
      const user = req.user as User;
      const effectivePlayerId = getEffectivePlayerId(req, user);
      console.log('[Fetch Invitations] Requested playerId:', req.params.playerId);
      console.log('[Fetch Invitations] user.playerId:', user.playerId);
      console.log('[Fetch Invitations] effectivePlayerId:', effectivePlayerId);
      console.log('[Fetch Invitations] NODE_ENV:', process.env.NODE_ENV);
      if (!effectivePlayerId || effectivePlayerId !== req.params.playerId) {
        console.log('[Fetch Invitations] DENIED - playerId mismatch');
        return res.status(403).json({ error: "Not authorized to view these invitations" });
      }
      const invitations = await storage.getPlayerInvitations(req.params.playerId);
      console.log('[Fetch Invitations] Found:', invitations.length, 'invitations for player', req.params.playerId);
      res.json(invitations);
    } catch (error: any) {
      console.error('[Fetch Invitations] Error:', error.message);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/invitations", isAuthenticated, async (req: Request, res: Response) => {
    try {
      console.log('[Invitation] Creating invitation:', req.body);
      const invitationData = validateBody(insertRoundInvitationSchema, req.body);
      const invitation = await storage.createRoundInvitation(invitationData);
      console.log('[Invitation] Created successfully:', invitation);
      res.json(invitation);
    } catch (error: any) {
      console.error('[Invitation] Failed to create:', error.message);
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/invitations/:roundId/:playerId", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { status } = req.body;
      await storage.updateInvitationStatus(req.params.roundId, req.params.playerId, status);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= FRIEND REQUESTS =============

  app.get("/api/players/:playerId/friend-requests", isAuthenticated, async (req: Request, res: Response) => {
    try {
      // Users can only fetch their own friend requests (or use test mode)
      const user = req.user as User;
      const effectivePlayerId = getEffectivePlayerId(req, user);
      if (!effectivePlayerId || effectivePlayerId !== req.params.playerId) {
        return res.status(403).json({ error: "Not authorized to view these friend requests" });
      }
      const requests = await storage.getPendingFriendRequests(req.params.playerId);
      res.json(requests);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/friend-requests", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const user = req.user as User;
      if (!user.playerId) {
        return res.status(403).json({ error: "You must have a player profile to send friend requests" });
      }
      
      const { recipientId } = req.body;
      
      // Prevent self-targeting
      if (recipientId === user.playerId) {
        return res.status(400).json({ error: "You cannot send a friend request to yourself" });
      }
      
      // Check if already friends
      const player = await storage.getPlayer(user.playerId);
      if (player?.squad?.includes(recipientId)) {
        return res.status(400).json({ error: "You are already friends with this player" });
      }
      
      const requestData = validateBody(insertFriendRequestSchema, {
        recipientId,
        requesterId: user.playerId
      });
      
      // Check if request already exists
      const existingRequests = await storage.getSentFriendRequests(user.playerId);
      const alreadySent = existingRequests.some(r => 
        r.recipientId === requestData.recipientId && r.status === 'pending'
      );
      
      if (alreadySent) {
        return res.status(400).json({ error: "Friend request already sent" });
      }
      
      const request = await storage.createFriendRequest(requestData);
      res.json(request);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/friend-requests/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const user = req.user as User;
      if (!user.playerId) {
        return res.status(403).json({ error: "You must have a player profile" });
      }
      
      // Get the friend request and verify ownership
      const friendRequest = await storage.getFriendRequest(req.params.id);
      if (!friendRequest) {
        return res.status(404).json({ error: "Friend request not found" });
      }
      
      // Only the recipient can accept/decline a friend request
      if (friendRequest.recipientId !== user.playerId) {
        return res.status(403).json({ error: "Not authorized to modify this friend request" });
      }
      
      const { status } = req.body;
      await storage.updateFriendRequestStatus(req.params.id, status);
      
      // If accepted, update both players' squad arrays to add each other
      if (status === 'accepted') {
        const requester = await storage.getPlayer(friendRequest.requesterId);
        const recipient = await storage.getPlayer(friendRequest.recipientId);
        
        if (requester && recipient) {
          // Add recipient to requester's squad
          const requesterSquad = requester.squad || [];
          if (!requesterSquad.includes(friendRequest.recipientId)) {
            await storage.updatePlayer(friendRequest.requesterId, {
              squad: [...requesterSquad, friendRequest.recipientId]
            });
          }
          
          // Add requester to recipient's squad
          const recipientSquad = recipient.squad || [];
          if (!recipientSquad.includes(friendRequest.requesterId)) {
            await storage.updatePlayer(friendRequest.recipientId, {
              squad: [...recipientSquad, friendRequest.requesterId]
            });
          }
        }
      }
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // ============= PAYMENT HISTORY =============

  app.get("/api/payments", async (req: Request, res: Response) => {
    try {
      const payments = await storage.getAllPaymentHistory();
      res.json(payments);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/payments", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { fromId, toId, amount, type } = req.body;
      
      await storage.adjustPlayerBalance(fromId, -amount);
      await storage.adjustPlayerBalance(toId, amount);
      
      const payment = await storage.createPaymentHistory(fromId, toId, amount, type);
      
      res.json(payment);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
