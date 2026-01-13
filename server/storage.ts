import { type User, type InsertUser } from "@shared/schema";
import { randomUUID } from "crypto";

// Storage interface - the app uses client-side mock data for authentication
// This is kept minimal since the birthday code login doesn't use the database

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;

  constructor() {
    this.users = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }
}

export const storage = new MemStorage();
