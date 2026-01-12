import { storage } from "./storage";
import { MOCK_PLAYERS, MOCK_COURSES, MOCK_TEAMS } from "../client/src/lib/mockData";

async function seed() {
  console.log("🌱 Seeding database...");

  try {
    // Create players
    console.log("Creating players...");
    const createdPlayers = [];
    for (const mockPlayer of MOCK_PLAYERS) {
      const player = await storage.createPlayer({
        name: mockPlayer.name,
        handicap: mockPlayer.handicap?.toString(),
        team: mockPlayer.team,
        avatar: mockPlayer.avatar,
        username: mockPlayer.username,
        email: mockPlayer.email,
        image: mockPlayer.image,
        squad: mockPlayer.squad || []
      });
      createdPlayers.push(player);
      
      // Initialize player funds
      await storage.createPlayerFunds(player.id);
      
      console.log(`  ✓ Created player: ${player.name}`);
    }

    // Create courses
    console.log("\nCreating courses...");
    for (const mockCourse of MOCK_COURSES) {
      const course = await storage.createCourse({
        name: mockCourse.name,
        holes: mockCourse.holes as any,
        tees: mockCourse.tees as any
      });
      console.log(`  ✓ Created course: ${course.name}`);
    }

    // Create teams
    console.log("\nCreating teams...");
    for (const mockTeam of MOCK_TEAMS) {
      const team = await storage.createTeam({
        name: mockTeam.name,
        playerIds: mockTeam.playerIds
      });
      console.log(`  ✓ Created team: ${team.name}`);
    }

    console.log("\n✅ Database seeded successfully!");
  } catch (error) {
    console.error("❌ Error seeding database:", error);
    throw error;
  }
}

seed()
  .then(() => {
    console.log("Done!");
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
