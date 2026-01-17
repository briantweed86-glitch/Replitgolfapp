import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertPlayerProfileSchema } from "@shared/schema";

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
      const parsed = insertPlayerProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid profile data", details: parsed.error });
        return;
      }
      const profile = await storage.upsertPlayerProfile(parsed.data);
      res.json(profile);
    } catch (error) {
      console.error("Error saving player profile:", error);
      res.status(500).json({ error: "Failed to save player profile" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
