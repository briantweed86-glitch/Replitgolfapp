import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, jsonb, real, numeric, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const teamTypeEnum = pgEnum("team_type", ["usa", "europe"]);
export const depositStatusEnum = pgEnum("deposit_status", ["pending", "confirmed"]);
export const inviteStatusEnum = pgEnum("invite_status", ["pending", "accepted", "rejected"]);
export const gameTypeEnum = pgEnum("game_type", ["Two Ball", "2v2", "Captains Choice", "Stroke Play"]);
export const roundStatusEnum = pgEnum("round_status", ["pending", "active", "completed"]);
export const betStatusEnum = pgEnum("bet_status", ["pending", "accepted", "rejected", "settled"]);

// Users table - matches production database structure
// Note: The app uses client-side birthday code authentication, not this table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull(),
  password: text("password").notNull(),
  playerId: varchar("player_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Player profiles - stores editable profile data that persists across refreshes
export const playerProfiles = pgTable("player_profiles", {
  playerId: varchar("player_id").primaryKey(), // Matches MOCK_PLAYERS id (e.g., '1', '2', etc.)
  name: text("name"),
  handicap: real("handicap"),
  image: text("image"), // URL for profile picture
  username: text("username"),
  email: text("email"),
  venmoUsername: text("venmo_username"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertPlayerProfileSchema = createInsertSchema(playerProfiles);
export const updatePlayerProfileSchema = insertPlayerProfileSchema.partial().required({ playerId: true });
export type InsertPlayerProfile = z.infer<typeof insertPlayerProfileSchema>;
export type PlayerProfile = typeof playerProfiles.$inferSelect;

// Round invitations - tracks which players are invited to which rounds
export const roundInvitations = pgTable("round_invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull(),
  playerId: varchar("player_id").notNull(),
  invitedBy: varchar("invited_by").notNull(),
  status: inviteStatusEnum("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRoundInvitationSchema = createInsertSchema(roundInvitations).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertRoundInvitation = z.infer<typeof insertRoundInvitationSchema>;
export type RoundInvitation = typeof roundInvitations.$inferSelect;

// Rounds table - stores round data for persistence across refreshes
export const rounds = pgTable("rounds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  courseId: varchar("course_id").notNull(),
  date: text("date").notNull(),
  gameType: gameTypeEnum("game_type").notNull().default("Stroke Play"),
  createdBy: varchar("created_by"),
  status: roundStatusEnum("status").notNull().default("pending"),
  playerIds: text("player_ids").array(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRoundSchema = createInsertSchema(rounds).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertRound = z.infer<typeof insertRoundSchema>;
export type DbRound = typeof rounds.$inferSelect;

// Scores table - stores individual hole scores for real-time syncing across devices
export const scores = pgTable("scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull(),
  playerId: varchar("player_id").notNull(),
  holeNumber: integer("hole_number").notNull(),
  strokes: integer("strokes").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertScoreSchema = createInsertSchema(scores).omit({ id: true, createdAt: true });
export type InsertScore = z.infer<typeof insertScoreSchema>;
export type DbScore = typeof scores.$inferSelect;

export const bets = pgTable("bets", {
  id: varchar("id").primaryKey(),
  roundId: varchar("round_id").notNull(),
  holeNumber: integer("hole_number").notNull(),
  initiatorId: varchar("initiator_id").notNull(),
  targetId: varchar("target_id").notNull(),
  amount: integer("amount").notNull(),
  status: varchar("status").notNull().default("pending"),
  type: varchar("type").notNull(),
  winnerId: varchar("winner_id"),
  result: varchar("result"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBetSchema = createInsertSchema(bets).omit({ createdAt: true });
export type InsertBet = z.infer<typeof insertBetSchema>;
export type DbBet = typeof bets.$inferSelect;

export const bettingParticipants = pgTable("betting_participants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull(),
  playerId: varchar("player_id").notNull(),
  startHole: integer("start_hole").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBettingParticipantSchema = createInsertSchema(bettingParticipants).omit({ id: true, createdAt: true });
export type InsertBettingParticipant = z.infer<typeof insertBettingParticipantSchema>;
export type DbBettingParticipant = typeof bettingParticipants.$inferSelect;

export const teams = pgTable("teams", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  playerIds: jsonb("player_ids").notNull().$type<string[]>(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTeamSchema = createInsertSchema(teams).omit({ createdAt: true, updatedAt: true });
export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type DbTeam = typeof teams.$inferSelect;

export const matchPairings = pgTable("match_pairings", {
  id: varchar("id").primaryKey(),
  roundId: varchar("round_id").notNull(),
  team1PlayerIds: text("team1_player_ids").array().notNull(),
  team2PlayerIds: text("team2_player_ids").array().notNull(),
});

export const insertMatchPairingSchema = createInsertSchema(matchPairings);
export type InsertMatchPairing = z.infer<typeof insertMatchPairingSchema>;
export type DbMatchPairing = typeof matchPairings.$inferSelect;

export const gameStats = pgTable("game_stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull(),
  playerId: varchar("player_id").notNull(),
  holeNumber: integer("hole_number").notNull(),
  statType: varchar("stat_type").notNull(),
  value: text("value").notNull(),
});

export const insertGameStatSchema = createInsertSchema(gameStats).omit({ id: true });
export type InsertGameStat = z.infer<typeof insertGameStatSchema>;
export type DbGameStat = typeof gameStats.$inferSelect;

export const playerHoles = pgTable("player_holes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull(),
  playerId: varchar("player_id").notNull(),
  holeIndex: integer("hole_index").notNull(),
});

export const insertPlayerHoleSchema = createInsertSchema(playerHoles).omit({ id: true });
export type InsertPlayerHole = z.infer<typeof insertPlayerHoleSchema>;
export type DbPlayerHole = typeof playerHoles.$inferSelect;

export const strokeAllocations = pgTable("stroke_allocations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull(),
  playerId: varchar("player_id").notNull(),
  holeNumber: integer("hole_number").notNull(),
  strokes: integer("strokes").notNull(),
});

export const insertStrokeAllocationSchema = createInsertSchema(strokeAllocations).omit({ id: true });
export type InsertStrokeAllocation = z.infer<typeof insertStrokeAllocationSchema>;
export type DbStrokeAllocation = typeof strokeAllocations.$inferSelect;

export const scoreNotifications = pgTable("score_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull(),
  playerId: varchar("player_id").notNull(),
  holeNumber: integer("hole_number").notNull(),
  strokes: integer("strokes").notNull(),
  par: integer("par").notNull(),
  type: varchar("type").notNull(), // 'birdie', 'eagle', 'albatross', 'hole_in_one'
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertScoreNotificationSchema = createInsertSchema(scoreNotifications).omit({ id: true, createdAt: true });
export type InsertScoreNotification = z.infer<typeof insertScoreNotificationSchema>;
export type DbScoreNotification = typeof scoreNotifications.$inferSelect;

export const betNotifications = pgTable("bet_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  betId: varchar("bet_id").notNull(),
  roundId: varchar("round_id").notNull(),
  fromPlayerId: varchar("from_player_id").notNull(),
  toPlayerId: varchar("to_player_id").notNull(),
  type: varchar("type").notNull(),
  betType: varchar("bet_type").notNull(),
  amount: integer("amount").notNull(),
  holeNumber: integer("hole_number"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBetNotificationSchema = createInsertSchema(betNotifications).omit({ id: true, createdAt: true });
export type InsertBetNotification = z.infer<typeof insertBetNotificationSchema>;
export type DbBetNotification = typeof betNotifications.$inferSelect;

export const appState = pgTable("app_state", {
  key: varchar("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAppStateSchema = createInsertSchema(appState).omit({ updatedAt: true });
export type InsertAppState = z.infer<typeof insertAppStateSchema>;
export type DbAppState = typeof appState.$inferSelect;

export const players = pgTable("players", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  handicap: numeric("handicap"),
  team: teamTypeEnum("team"),
  avatar: text("avatar").notNull(),
  username: text("username"),
  email: text("email"),
  image: text("image"),
  squad: jsonb("squad").default(sql`'[]'::jsonb`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const courses = pgTable("courses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  holes: jsonb("holes").notNull(),
  tees: jsonb("tees"),
  source: text("source").default("manual"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCourseSchema = createInsertSchema(courses).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCourse = z.infer<typeof insertCourseSchema>;
export type DbCourse = typeof courses.$inferSelect;

export const betSettlements = pgTable("bet_settlements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fromPlayerId: varchar("from_player_id").notNull(),
  toPlayerId: varchar("to_player_id").notNull(),
  amount: numeric("amount").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const deposits = pgTable("deposits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  playerId: varchar("player_id").notNull(),
  amount: numeric("amount").notNull(),
  status: depositStatusEnum("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const playerFunds = pgTable("player_funds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  playerId: varchar("player_id").notNull(),
  balance: numeric("balance").notNull().default("0"),
  lifetimeDeposits: numeric("lifetime_deposits").notNull().default("0"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const paymentHistory = pgTable("payment_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fromPlayerId: varchar("from_player_id").notNull(),
  toPlayerId: varchar("to_player_id").notNull(),
  amount: numeric("amount").notNull(),
  type: text("type").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const tabTransactions = pgTable("tab_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  initiatorId: varchar("initiator_id").notNull(),
  involvedPlayerIds: jsonb("involved_player_ids").notNull(),
  totalAmount: numeric("total_amount").notNull(),
  categories: jsonb("categories").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tournamentId: varchar("tournament_id").notNull(),
  playerId: varchar("player_id").notNull(),
  text: text("text"),
  imageData: text("image_data"),
  replyToId: varchar("reply_to_id"),
  editedAt: timestamp("edited_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({ id: true, editedAt: true, createdAt: true });
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type DbChatMessage = typeof chatMessages.$inferSelect;
