import { storage } from "./storage";
import bcrypt from "bcrypt";

const SALT_ROUNDS = 10;

// Map player names to their credentials
const PLAYER_CREDENTIALS = [
  { name: 'Brian Tweed', email: 'brian@fairway.com', password: 'brian123' },
  { name: 'Tyler Guenther', email: 'tyler@fairway.com', password: 'tyler123' },
  { name: 'Matt Weissenborn', email: 'matt@fairway.com', password: 'matt123' },
  { name: 'Hunter Tweed', email: 'hunter@fairway.com', password: 'hunter123' },
  { name: 'Chris Belson', email: 'chris@fairway.com', password: 'chris123' },
  { name: 'Stuart Tweed', email: 'stuart@fairway.com', password: 'stuart123' },
  { name: 'Jay Macklin', email: 'jay@fairway.com', password: 'jay123' },
  { name: 'Kenny Millard', email: 'kenny@fairway.com', password: 'kenny123' },
];

async function seedUsers() {
  console.log("🔐 Seeding user accounts...");

  try {
    // Get all players from database
    const players = await storage.getAllPlayers();
    
    for (const cred of PLAYER_CREDENTIALS) {
      // Find the player by name
      const player = players.find(p => p.name === cred.name);
      if (!player) {
        console.log(`  ⚠️  Player not found: ${cred.name}`);
        continue;
      }

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(cred.email);
      if (existingUser) {
        console.log(`  ⏭️  User already exists: ${cred.email}`);
        continue;
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(cred.password, SALT_ROUNDS);

      // Create user
      const user = await storage.createUser({
        email: cred.email,
        password: hashedPassword,
      });

      // Link to player
      await storage.updateUserPlayerId(user.id, player.id);

      console.log(`  ✓ Created user: ${cred.email} (${player.name})`);
    }

    console.log("\n✅ User accounts seeded successfully!");
    console.log("\nYou can now log in with:");
    PLAYER_CREDENTIALS.forEach(cred => {
      console.log(`  ${cred.email} / ${cred.password}`);
    });
  } catch (error) {
    console.error("❌ Error seeding users:", error);
    throw error;
  }
}

seedUsers()
  .then(() => {
    console.log("\nDone!");
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
