import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertPlayerProfileSchema, insertRoundInvitationSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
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

  const httpServer = createServer(app);

  return httpServer;
}
