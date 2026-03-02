
export type GameType = 'Two Ball' | '2v2' | 'Captains Choice' | 'Stroke Play';

export interface Team {
  id: string;
  name: string;
  playerIds: string[];
}

export interface Player {
  id: string;
  name: string;
  handicap?: number;
  team?: 'usa' | 'europe'; // For Ryder Cup (Deprecated for new mode but kept for type safety)
  avatar: string;
  username?: string; // New username field
  image?: string; // URL for profile picture
  email?: string;
  squad?: string[]; // List of player IDs in their squad
}

export interface Hole {
  number: number;
  par: number;
  yardage: number;
  handicap: number;
}

export type TeeColor = 'Platinum' | 'Black' | 'Blue' | 'White' | 'Red' | 'Green' | 'Gold';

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
  { id: '1', name: 'Brian Tweed', handicap: undefined, team: 'usa', avatar: 'BT', username: '@btweed', email: 'brian@example.com', squad: ['2', '3', '4', '5', '6', '7', '8', '9'] },
  { id: '2', name: 'Tyler Guenther', handicap: undefined, team: 'europe', avatar: 'TG', username: '@tylerg', email: 'tyler@example.com', squad: ['1', '3', '4', '5', '6', '7', '8', '9'] },
  { id: '3', name: 'Matt Weissenborn', handicap: undefined, team: 'usa', avatar: 'MW', username: '@mattw', email: 'matt@example.com', squad: ['1', '2', '4', '5', '6', '7', '8', '9'] },
  { id: '4', name: 'Hunter Tweed', handicap: undefined, team: 'europe', avatar: 'HT', username: '@hunter', email: 'hunter@example.com', squad: ['1', '2', '3', '5', '6', '7', '8', '9'] },
  { id: '5', name: 'Chris Belson', handicap: undefined, team: 'usa', avatar: 'CB', username: '@cbelson', email: 'chris@example.com', squad: ['1', '2', '3', '4', '6', '7', '8', '9'] },
  { id: '6', name: 'Stuart Tweed', handicap: undefined, team: 'europe', avatar: 'ST', username: '@stuart', email: 'stuart@example.com', squad: ['1', '2', '3', '4', '5', '7', '8', '9'] },
  { id: '7', name: 'Jay Macklin', handicap: undefined, team: 'usa', avatar: 'JM', username: '@jmacklin', email: 'jay@example.com', squad: ['1', '2', '3', '4', '5', '6', '8', '9'] },
  { id: '8', name: 'Curtis Smith', handicap: undefined, team: 'europe', avatar: 'CS', username: '@csmith', email: 'curtis@example.com', squad: ['1', '2', '3', '4', '5', '6', '7', '9'] },
  { id: '9', name: 'Justin Atkinson', handicap: undefined, team: 'usa', avatar: 'JA', username: '@jatkinson', email: 'justin@example.com', squad: ['1', '2', '3', '4', '5', '6', '7', '8'] },
];

// Global Teams (2 teams of 4)
export const MOCK_TEAMS: Team[] = [
  { id: 't1', name: 'Team 1', playerIds: [] },
  { id: 't2', name: 'Team 2', playerIds: [] },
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
    'Blue': modify(baseHoles, 15, 0),
    'White': modify(baseHoles, -25, 2),
    'Red': modify(baseHoles, -60, 3),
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

// BRYCE GOLF COURSE - Blue Tees (Tips) - Par 71 (36 out, 35 in) - 6260 yards
// Yardages: Front 3314, Back 2946
const BRYCE_BLUE: Hole[] = [
  { number: 1, par: 5, yardage: 573, handicap: 1 },
  { number: 2, par: 4, yardage: 373, handicap: 5 },
  { number: 3, par: 3, yardage: 180, handicap: 15 },
  { number: 4, par: 4, yardage: 316, handicap: 13 },
  { number: 5, par: 5, yardage: 395, handicap: 7 },
  { number: 6, par: 4, yardage: 511, handicap: 3 },
  { number: 7, par: 3, yardage: 392, handicap: 9 },
  { number: 8, par: 4, yardage: 180, handicap: 17 },
  { number: 9, par: 4, yardage: 394, handicap: 11 },
  { number: 10, par: 4, yardage: 354, handicap: 6 },
  { number: 11, par: 3, yardage: 177, handicap: 14 },
  { number: 12, par: 4, yardage: 310, handicap: 12 },
  { number: 13, par: 5, yardage: 548, handicap: 2 },
  { number: 14, par: 4, yardage: 371, handicap: 10 },
  { number: 15, par: 3, yardage: 144, handicap: 18 },
  { number: 16, par: 5, yardage: 529, handicap: 4 },
  { number: 17, par: 4, yardage: 357, handicap: 8 },
  { number: 18, par: 3, yardage: 156, handicap: 16 }
];

// BRYCE GOLF COURSE - White Tees - Par 71 - 6027 yards
// Yardages: Front 3177, Back 2850
const BRYCE_WHITE: Hole[] = [
  { number: 1, par: 5, yardage: 558, handicap: 1 },
  { number: 2, par: 4, yardage: 365, handicap: 5 },
  { number: 3, par: 3, yardage: 168, handicap: 15 },
  { number: 4, par: 4, yardage: 310, handicap: 13 },
  { number: 5, par: 5, yardage: 383, handicap: 7 },
  { number: 6, par: 4, yardage: 472, handicap: 3 },
  { number: 7, par: 3, yardage: 376, handicap: 9 },
  { number: 8, par: 4, yardage: 164, handicap: 17 },
  { number: 9, par: 4, yardage: 381, handicap: 11 },
  { number: 10, par: 4, yardage: 337, handicap: 6 },
  { number: 11, par: 3, yardage: 167, handicap: 14 },
  { number: 12, par: 4, yardage: 301, handicap: 12 },
  { number: 13, par: 5, yardage: 534, handicap: 2 },
  { number: 14, par: 4, yardage: 362, handicap: 10 },
  { number: 15, par: 3, yardage: 139, handicap: 18 },
  { number: 16, par: 5, yardage: 517, handicap: 4 },
  { number: 17, par: 4, yardage: 346, handicap: 8 },
  { number: 18, par: 3, yardage: 147, handicap: 16 }
];

// BRYCE GOLF COURSE - Gold Tees - Par 70 (hole 5 is par 4 from gold) - 5297 yards
// Yardages: Front 2692, Back 2605
const BRYCE_GOLD: Hole[] = [
  { number: 1, par: 5, yardage: 463, handicap: 1 },
  { number: 2, par: 4, yardage: 308, handicap: 5 },
  { number: 3, par: 3, yardage: 156, handicap: 15 },
  { number: 4, par: 4, yardage: 298, handicap: 13 },
  { number: 5, par: 4, yardage: 295, handicap: 7 },
  { number: 6, par: 4, yardage: 378, handicap: 3 },
  { number: 7, par: 3, yardage: 316, handicap: 9 },
  { number: 8, par: 4, yardage: 157, handicap: 17 },
  { number: 9, par: 4, yardage: 321, handicap: 11 },
  { number: 10, par: 4, yardage: 329, handicap: 6 },
  { number: 11, par: 3, yardage: 161, handicap: 14 },
  { number: 12, par: 4, yardage: 296, handicap: 12 },
  { number: 13, par: 5, yardage: 434, handicap: 2 },
  { number: 14, par: 4, yardage: 354, handicap: 10 },
  { number: 15, par: 3, yardage: 135, handicap: 18 },
  { number: 16, par: 5, yardage: 424, handicap: 4 },
  { number: 17, par: 4, yardage: 339, handicap: 8 },
  { number: 18, par: 3, yardage: 133, handicap: 16 }
];

// BRYCE GOLF COURSE - Red Tees - Par 71 - 5175 yards
// Yardages: Front 2630, Back 2545
const BRYCE_RED: Hole[] = [
  { number: 1, par: 5, yardage: 458, handicap: 1 },
  { number: 2, par: 4, yardage: 302, handicap: 5 },
  { number: 3, par: 3, yardage: 143, handicap: 15 },
  { number: 4, par: 4, yardage: 286, handicap: 13 },
  { number: 5, par: 5, yardage: 291, handicap: 7 },
  { number: 6, par: 4, yardage: 372, handicap: 3 },
  { number: 7, par: 3, yardage: 313, handicap: 9 },
  { number: 8, par: 4, yardage: 149, handicap: 17 },
  { number: 9, par: 4, yardage: 316, handicap: 11 },
  { number: 10, par: 4, yardage: 321, handicap: 6 },
  { number: 11, par: 3, yardage: 156, handicap: 14 },
  { number: 12, par: 4, yardage: 291, handicap: 12 },
  { number: 13, par: 5, yardage: 427, handicap: 2 },
  { number: 14, par: 4, yardage: 346, handicap: 10 },
  { number: 15, par: 3, yardage: 131, handicap: 18 },
  { number: 16, par: 5, yardage: 421, handicap: 4 },
  { number: 17, par: 4, yardage: 119, handicap: 8 },
  { number: 18, par: 3, yardage: 333, handicap: 16 }
];

// BRYCE GOLF COURSE - Green Tees (Forward) - Par 70 - 3993 yards
// Yardages: Front 2094, Back 1899
const BRYCE_GREEN: Hole[] = [
  { number: 1, par: 5, yardage: 376, handicap: 1 },
  { number: 2, par: 4, yardage: 251, handicap: 5 },
  { number: 3, par: 3, yardage: 77, handicap: 15 },
  { number: 4, par: 4, yardage: 230, handicap: 13 },
  { number: 5, par: 4, yardage: 246, handicap: 7 },
  { number: 6, par: 4, yardage: 324, handicap: 3 },
  { number: 7, par: 3, yardage: 240, handicap: 9 },
  { number: 8, par: 4, yardage: 77, handicap: 17 },
  { number: 9, par: 4, yardage: 273, handicap: 11 },
  { number: 10, par: 4, yardage: 254, handicap: 6 },
  { number: 11, par: 3, yardage: 113, handicap: 14 },
  { number: 12, par: 4, yardage: 369, handicap: 12 },
  { number: 13, par: 5, yardage: 261, handicap: 2 },
  { number: 14, par: 4, yardage: 97, handicap: 10 },
  { number: 15, par: 3, yardage: 254, handicap: 18 },
  { number: 16, par: 5, yardage: 246, handicap: 4 },
  { number: 17, par: 4, yardage: 90, handicap: 8 },
  { number: 18, par: 3, yardage: 215, handicap: 16 }
];

// Custom tees for Bryce (maps to app's tee colors)
const BRYCE_TEES: Record<TeeColor, Hole[]> = {
  'Platinum': BRYCE_BLUE,
  'Black': BRYCE_BLUE,
  'Blue': BRYCE_BLUE,
  'White': BRYCE_WHITE,
  'Red': BRYCE_RED,
  'Green': BRYCE_GREEN,
  'Gold': BRYCE_GOLD
};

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
  },
  { 
    id: 'bryce', 
    name: 'Bryce Golf Course', 
    holes: BRYCE_WHITE,
    tees: BRYCE_TEES
  }
];

// Default to Love course for dashboard initial state
export const MOCK_COURSE = MOCK_COURSES[2]; 

// Generate some mock scores for ALL courses
export const MOCK_SCORES: Score[] = [];

export interface Round {
  id: string;
  name: string;
  courseId: string;
  date: string;
  gameType: string;
  createdBy?: string;
  playerIds?: string[];
}

export interface Match {
  id: string;
  roundId: string;
  team1PlayerIds: string[];
  team2PlayerIds: string[];
}

export interface MediaItem {
  id: string;
  type: 'image' | 'video';
  url: string;
  thumbnail?: string;
  caption: string;
  uploaderId: string;
  timestamp: string;
}

export const MOCK_ROUNDS: Round[] = [
  { id: 'r1', name: 'Round 1', courseId: 'norman', date: '2025-05-12', gameType: 'Stroke Play' },
  { id: 'r2', name: 'Round 2', courseId: 'fazio', date: '2025-05-13', gameType: 'Two Ball' },
  { id: 'r3', name: 'Round 3', courseId: 'love', date: '2025-05-14', gameType: '2v2' },
  { id: 'r4', name: 'Round 4', courseId: 'dye', date: '2025-05-15', gameType: 'Captains Choice' },
];
