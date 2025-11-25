
export type GameType = 'Two Ball' | '2v2' | 'Captains Choice';

export interface Team {
  id: string;
  name: string;
  playerIds: string[];
}

export interface Player {
  id: string;
  name: string;
  handicap: number;
  team?: 'usa' | 'europe'; // For Ryder Cup (Deprecated for new mode but kept for type safety)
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

export type TeeColor = 'Platinum' | 'Black' | 'White' | 'Green' | 'Gold';

export interface Course {
  id: string;
  name: string;
  holes: Hole[]; // Default (usually Black for backward compat)
  tees: Record<TeeColor, Hole[]>;
}

export interface Score {
  playerId: string;
  holeNumber: number;
  strokes: number;
  courseId?: string;
}

export const MOCK_PLAYERS: Player[] = [
  { id: '1', name: 'Brian Tweed', handicap: 8, team: 'usa', avatar: 'BT', email: 'brian@example.com' },
  { id: '2', name: 'Tyler Guenther', handicap: 10, team: 'europe', avatar: 'TG', email: 'tyler@example.com' },
  { id: '3', name: 'Matt Weissenborn', handicap: 12, team: 'usa', avatar: 'MW', email: 'matt@example.com' },
  { id: '4', name: 'Hunter Tweed', handicap: 5, team: 'europe', avatar: 'HT', email: 'hunter@example.com' },
  { id: '5', name: 'Chris Belson', handicap: 15, team: 'usa', avatar: 'CB', email: 'chris@example.com' },
  { id: '6', name: 'Stuart Tweed', handicap: 9, team: 'europe', avatar: 'ST', email: 'stuart@example.com' },
  { id: '7', name: 'Jay Macklin', handicap: 18, team: 'usa', avatar: 'JM', email: 'jay@example.com' },
  { id: '8', name: 'Steve Barth', handicap: 14, team: 'europe', avatar: 'SB', email: 'steve@example.com' },
];

// Global Teams (4 teams of 2)
export const MOCK_TEAMS: Team[] = [
  { id: 't1', name: 'Team 1', playerIds: ['1', '2'] },
  { id: 't2', name: 'Team 2', playerIds: ['3', '4'] },
  { id: 't3', name: 'Team 3', playerIds: ['5', '6'] },
  { id: 't4', name: 'Team 4', playerIds: ['7', '8'] },
];

// Helper to generate tee variations for the prototype
// In a real app, these would be hardcoded from the scorecard data
const generateTees = (baseHoles: Hole[]): Record<TeeColor, Hole[]> => {
  const modify = (holes: Hole[], yardageMod: number, handicapShift: number = 0): Hole[] => {
    return holes.map(h => ({
      ...h,
      yardage: Math.max(50, h.yardage + yardageMod),
      // Simple logic to just shift handicap rotation slightly for variety
      handicap: ((h.handicap + handicapShift - 1) % 18) + 1 
    }));
  };

  return {
    'Platinum': modify(baseHoles, 30, 0),
    'Black': baseHoles, // Using the provided data as Black
    'White': modify(baseHoles, -25, 2),
    'Green': modify(baseHoles, -50, 4),
    'Gold': modify(baseHoles, -80, 6)
  };
};

// NORMAN COURSE
const NORMAN_BASE: Hole[] = [
  { number: 1, par: 4, yardage: 352, handicap: 11 },
  { number: 2, par: 4, yardage: 386, handicap: 9 },
  { number: 3, par: 3, yardage: 170, handicap: 13 },
  { number: 4, par: 4, yardage: 393, handicap: 5 },
  { number: 5, par: 5, yardage: 559, handicap: 7 },
  { number: 6, par: 4, yardage: 433, handicap: 1 },
  { number: 7, par: 3, yardage: 148, handicap: 15 },
  { number: 8, par: 4, yardage: 321, handicap: 17 },
  { number: 9, par: 5, yardage: 522, handicap: 3 },
  { number: 10, par: 3, yardage: 182, handicap: 14 },
  { number: 11, par: 4, yardage: 385, handicap: 6 },
  { number: 12, par: 4, yardage: 419, handicap: 2 },
  { number: 13, par: 4, yardage: 396, handicap: 4 },
  { number: 14, par: 4, yardage: 354, handicap: 18 },
  { number: 15, par: 5, yardage: 475, handicap: 10 },
  { number: 16, par: 3, yardage: 160, handicap: 16 },
  { number: 17, par: 4, yardage: 359, handicap: 12 },
  { number: 18, par: 5, yardage: 506, handicap: 8 }
];

// FAZIO COURSE
const FAZIO_BASE: Hole[] = [
  { number: 1, par: 4, yardage: 360, handicap: 9 },
  { number: 2, par: 4, yardage: 432, handicap: 1 },
  { number: 3, par: 3, yardage: 142, handicap: 17 },
  { number: 4, par: 5, yardage: 529, handicap: 7 },
  { number: 5, par: 4, yardage: 441, handicap: 3 },
  { number: 6, par: 3, yardage: 142, handicap: 13 },
  { number: 7, par: 5, yardage: 503, handicap: 5 },
  { number: 8, par: 3, yardage: 150, handicap: 15 },
  { number: 9, par: 4, yardage: 364, handicap: 11 },
  { number: 10, par: 5, yardage: 521, handicap: 4 },
  { number: 11, par: 3, yardage: 154, handicap: 16 },
  { number: 12, par: 5, yardage: 511, handicap: 6 },
  { number: 13, par: 4, yardage: 357, handicap: 2 },
  { number: 14, par: 4, yardage: 353, handicap: 10 },
  { number: 15, par: 4, yardage: 312, handicap: 14 },
  { number: 16, par: 3, yardage: 172, handicap: 18 },
  { number: 17, par: 4, yardage: 367, handicap: 8 },
  { number: 18, par: 4, yardage: 427, handicap: 12 }
];

// LOVE COURSE
const LOVE_BASE: Hole[] = [
  { number: 1, par: 4, yardage: 352, handicap: 13 },
  { number: 2, par: 5, yardage: 486, handicap: 7 },
  { number: 3, par: 3, yardage: 172, handicap: 15 },
  { number: 4, par: 4, yardage: 291, handicap: 17 },
  { number: 5, par: 4, yardage: 443, handicap: 1 },
  { number: 6, par: 4, yardage: 367, handicap: 9 },
  { number: 7, par: 4, yardage: 415, handicap: 5 },
  { number: 8, par: 5, yardage: 515, handicap: 3 },
  { number: 9, par: 3, yardage: 210, handicap: 11 },
  { number: 10, par: 4, yardage: 347, handicap: 16 },
  { number: 11, par: 3, yardage: 126, handicap: 18 },
  { number: 12, par: 4, yardage: 421, handicap: 2 },
  { number: 13, par: 5, yardage: 468, handicap: 8 },
  { number: 14, par: 4, yardage: 402, handicap: 10 },
  { number: 15, par: 3, yardage: 172, handicap: 14 },
  { number: 16, par: 4, yardage: 361, handicap: 12 },
  { number: 17, par: 4, yardage: 420, handicap: 6 },
  { number: 18, par: 5, yardage: 567, handicap: 4 }
];

// DYE COURSE
const DYE_BASE: Hole[] = [
  { number: 1, par: 4, yardage: 375, handicap: 6 },
  { number: 2, par: 4, yardage: 350, handicap: 14 },
  { number: 3, par: 3, yardage: 165, handicap: 12 },
  { number: 4, par: 4, yardage: 360, handicap: 18 },
  { number: 5, par: 5, yardage: 564, handicap: 10 },
  { number: 6, par: 3, yardage: 175, handicap: 8 },
  { number: 7, par: 4, yardage: 435, handicap: 2 },
  { number: 8, par: 5, yardage: 486, handicap: 16 },
  { number: 9, par: 4, yardage: 410, handicap: 4 },
  { number: 10, par: 4, yardage: 315, handicap: 13 },
  { number: 11, par: 4, yardage: 402, handicap: 1 },
  { number: 12, par: 5, yardage: 494, handicap: 15 },
  { number: 13, par: 4, yardage: 354, handicap: 17 },
  { number: 14, par: 4, yardage: 429, handicap: 3 },
  { number: 15, par: 3, yardage: 204, handicap: 7 },
  { number: 16, par: 5, yardage: 526, handicap: 11 },
  { number: 17, par: 3, yardage: 175, handicap: 9 },
  { number: 18, par: 4, yardage: 415, handicap: 5 }
];

export const MOCK_COURSES: Course[] = [
  { 
    id: 'norman', 
    name: 'Norman Course', 
    holes: NORMAN_BASE,
    tees: generateTees(NORMAN_BASE)
  },
  { 
    id: 'fazio', 
    name: 'Fazio Course', 
    holes: FAZIO_BASE,
    tees: generateTees(FAZIO_BASE)
  },
  { 
    id: 'love', 
    name: 'Love Course', 
    holes: LOVE_BASE,
    tees: generateTees(LOVE_BASE)
  },
  { 
    id: 'dye', 
    name: 'Dye Course', 
    holes: DYE_BASE,
    tees: generateTees(DYE_BASE)
  }
];

// Default to Love course for dashboard initial state
export const MOCK_COURSE = MOCK_COURSES[2]; 

// Generate some mock scores for ALL courses
export const MOCK_SCORES: Score[] = MOCK_PLAYERS.flatMap(player => 
  MOCK_COURSES.flatMap(course => 
    course.holes.map(hole => {
      // Mock Data: Scores generally around par/bogey
      const variance = Math.floor(Math.random() * 3) - 1 + (player.handicap > 10 ? 1 : 0);
      return {
        playerId: player.id,
        holeNumber: hole.number,
        strokes: hole.par + variance,
        courseId: course.id 
      };
    })
  )
);

export interface Round {
  id: string;
  name: string;
  courseId: string;
  date: string;
  gameType: string;
}

export const MOCK_ROUNDS: Round[] = [
  { id: 'r1', name: 'Round 1', courseId: 'norman', date: '2025-05-12', gameType: 'Two Ball' },
  { id: 'r2', name: 'Round 2', courseId: 'fazio', date: '2025-05-13', gameType: '2v2' },
  { id: 'r3', name: 'Round 3', courseId: 'love', date: '2025-05-14', gameType: 'Captains Choice' },
  { id: 'r4', name: 'Round 4', courseId: 'dye', date: '2025-05-15', gameType: 'Two Ball' },
];
