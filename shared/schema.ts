import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, decimal, pgEnum, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// Export auth models (users and sessions tables for Replit Auth)
export * from "./models/auth";

// Enums
export const teamTypeEnum = pgEnum('team_type', ['usa', 'europe']);
export const gameTypeEnum = pgEnum('game_type', ['Two Ball', '2v2', 'Captains Choice', 'Stroke Play', 'Singles']);
export const betStatusEnum = pgEnum('bet_status', ['pending', 'accepted', 'rejected', 'settled']);
export const depositStatusEnum = pgEnum('deposit_status', ['pending', 'confirmed']);
export const roundStatusEnum = pgEnum('round_status', ['pending', 'active', 'completed']);
export const inviteStatusEnum = pgEnum('invite_status', ['pending', 'accepted', 'rejected', 'withdrawn']);

// Players table - golf player profiles
export const players = pgTable("players", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  handicap: decimal("handicap", { precision: 4, scale: 1 }),
  team: teamTypeEnum("team"),
  avatar: text("avatar").notNull(),
  username: text("username"),
  email: text("email"),
  image: text("image"),
  squad: jsonb("squad").default([]).$type<string[]>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Courses table
export const courses = pgTable("courses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  holes: jsonb("holes").notNull().$type<Array<{number: number, par: number, yardage: number, handicap: number}>>(),
  tees: jsonb("tees").notNull().$type<Record<string, Array<{number: number, par: number, yardage: number, handicap: number}>>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Teams table
export const teams = pgTable("teams", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  playerIds: jsonb("player_ids").notNull().$type<string[]>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Rounds table
export const rounds = pgTable("rounds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  courseId: varchar("course_id").notNull().references(() => courses.id),
  date: text("date").notNull(),
  gameType: gameTypeEnum("game_type").notNull(),
  status: roundStatusEnum("status").default('pending').notNull(),
  createdBy: varchar("created_by").references(() => players.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Scores table
export const scores = pgTable("scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull().references(() => rounds.id, { onDelete: 'cascade' }),
  playerId: varchar("player_id").notNull().references(() => players.id),
  holeNumber: integer("hole_number").notNull(),
  strokes: integer("strokes").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Bets table
export const bets = pgTable("bets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull().references(() => rounds.id, { onDelete: 'cascade' }),
  initiatorId: varchar("initiator_id").notNull().references(() => players.id),
  targetId: varchar("target_id").notNull().references(() => players.id),
  holeNumber: integer("hole_number").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: betStatusEnum("status").default('pending').notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Bet settlements table
export const betSettlements = pgTable("bet_settlements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fromPlayerId: varchar("from_player_id").notNull().references(() => players.id),
  toPlayerId: varchar("to_player_id").notNull().references(() => players.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Player funds/wallet table
export const playerFunds = pgTable("player_funds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  playerId: varchar("player_id").notNull().unique().references(() => players.id),
  balance: decimal("balance", { precision: 10, scale: 2 }).default('0').notNull(),
  lifetimeDeposits: decimal("lifetime_deposits", { precision: 10, scale: 2 }).default('0').notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Deposits table
export const deposits = pgTable("deposits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  playerId: varchar("player_id").notNull().references(() => players.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  status: depositStatusEnum("status").default('pending').notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Tab transactions table
export const tabTransactions = pgTable("tab_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  initiatorId: varchar("initiator_id").notNull().references(() => players.id),
  involvedPlayerIds: jsonb("involved_player_ids").notNull().$type<string[]>(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  categories: jsonb("categories").notNull().$type<string[]>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Round invitations table
export const roundInvitations = pgTable("round_invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roundId: varchar("round_id").notNull().references(() => rounds.id, { onDelete: 'cascade' }),
  playerId: varchar("player_id").notNull().references(() => players.id),
  status: inviteStatusEnum("status").default('pending').notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Friend requests table
export const friendRequests = pgTable("friend_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  requesterId: varchar("requester_id").notNull().references(() => players.id),
  recipientId: varchar("recipient_id").notNull().references(() => players.id),
  status: inviteStatusEnum("status").default('pending').notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Payment history table
export const paymentHistory = pgTable("payment_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fromPlayerId: varchar("from_player_id").notNull().references(() => players.id),
  toPlayerId: varchar("to_player_id").notNull().references(() => players.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  type: text("type").notNull(), // 'bet', 'tab', 'manual'
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Insert schemas
export const insertPlayerSchema = createInsertSchema(players).omit({ id: true, createdAt: true });
export const insertCourseSchema = createInsertSchema(courses).omit({ id: true, createdAt: true });
export const insertTeamSchema = createInsertSchema(teams).omit({ id: true, createdAt: true });
export const insertRoundSchema = createInsertSchema(rounds).omit({ id: true, createdAt: true });
export const insertScoreSchema = createInsertSchema(scores).omit({ id: true, createdAt: true });
export const insertBetSchema = createInsertSchema(bets).omit({ id: true, createdAt: true, status: true });
export const insertDepositSchema = createInsertSchema(deposits).omit({ id: true, createdAt: true, status: true });
export const insertTabTransactionSchema = createInsertSchema(tabTransactions).omit({ id: true, createdAt: true });
export const insertRoundInvitationSchema = createInsertSchema(roundInvitations).omit({ id: true, createdAt: true, status: true });
export const insertFriendRequestSchema = createInsertSchema(friendRequests).omit({ id: true, createdAt: true, status: true });

// Types (User and UpsertUser are exported from ./models/auth)

export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type Player = typeof players.$inferSelect;

export type InsertCourse = z.infer<typeof insertCourseSchema>;
export type Course = typeof courses.$inferSelect;

export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type Team = typeof teams.$inferSelect;

export type InsertRound = z.infer<typeof insertRoundSchema>;
export type Round = typeof rounds.$inferSelect;

export type InsertScore = z.infer<typeof insertScoreSchema>;
export type Score = typeof scores.$inferSelect;

export type InsertBet = z.infer<typeof insertBetSchema>;
export type Bet = typeof bets.$inferSelect;

export type InsertDeposit = z.infer<typeof insertDepositSchema>;
export type Deposit = typeof deposits.$inferSelect;

export type InsertTabTransaction = z.infer<typeof insertTabTransactionSchema>;
export type TabTransaction = typeof tabTransactions.$inferSelect;

export type InsertRoundInvitation = z.infer<typeof insertRoundInvitationSchema>;
export type RoundInvitation = typeof roundInvitations.$inferSelect;

export type PlayerFunds = typeof playerFunds.$inferSelect;
export type BetSettlement = typeof betSettlements.$inferSelect;
export type PaymentHistory = typeof paymentHistory.$inferSelect;

export type InsertFriendRequest = z.infer<typeof insertFriendRequestSchema>;
export type FriendRequest = typeof friendRequests.$inferSelect;
