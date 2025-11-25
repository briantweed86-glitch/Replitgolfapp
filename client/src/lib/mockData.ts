
export interface Player {
  id: string;
  name: string;
  handicap: number;
  team?: 'usa' | 'europe'; // For Ryder Cup
  avatar: string;
  image?: string; // URL for profile picture
  email?: string;
}

export interface Hole {
  number: number;
  par: number;
  yardage: number;
  handicap: number;
}

export interface Course {
  id: string;
  name: string;
  holes: Hole[];
}

export interface Score {
  playerId: string;
  holeNumber: number;
  strokes: number;
}

export const MOCK_PLAYERS: Player[] = [
  { id: '1', name: 'Alex Morgan', handicap: 4, team: 'usa', avatar: 'AM', email: 'alex@example.com' },
  { id: '2', name: 'Sam Chen', handicap: 8, team: 'europe', avatar: 'SC', email: 'sam@example.com' },
  { id: '3', name: 'Jordan Lee', handicap: 12, team: 'usa', avatar: 'JL', email: 'jordan@example.com' },
  { id: '4', name: 'Casey Smith', handicap: 15, team: 'europe', avatar: 'CS', email: 'casey@example.com' },
  { id: '5', name: 'Taylor Reed', handicap: 6, team: 'usa', avatar: 'TR', email: 'taylor@example.com' },
  { id: '6', name: 'Jamie Doe', handicap: 18, team: 'europe', avatar: 'JD', email: 'jamie@example.com' },
];

export const MOCK_COURSE: Course = {
  id: 'pebble-mock',
  name: 'Cypress Point Mock',
  holes: Array.from({ length: 18 }, (_, i) => ({
    number: i + 1,
    par: [3, 4, 5, 4, 3, 5, 4, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4, 4][i],
    yardage: [160, 380, 520, 410, 185, 550, 390, 420, 400, 415, 510, 170, 395, 405, 190, 530, 425, 440][i],
    handicap: [17, 9, 1, 5, 13, 3, 11, 7, 15, 12, 2, 18, 6, 10, 14, 4, 8, 16][i]
  }))
};

// Generate some mock scores
export const MOCK_SCORES: Score[] = MOCK_PLAYERS.flatMap(player => 
  MOCK_COURSE.holes.map(hole => {
    // Random score based on par and handicap variance
    const variance = Math.floor(Math.random() * 3) - 1 + (player.handicap > 10 ? 1 : 0);
    return {
      playerId: player.id,
      holeNumber: hole.number,
      strokes: hole.par + variance
    };
  })
);

export const MOCK_ROUNDS = [
  { id: 'r1', name: 'Round 1', date: '2025-05-12' },
  { id: 'r2', name: 'Round 2', date: '2025-05-13' },
];
