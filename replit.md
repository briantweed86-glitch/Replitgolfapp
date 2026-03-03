# Fairway - Golf Companion App

## Overview

Fairway is a modern golf companion web application built for tracking scores, managing multi-round tournaments, team-based games, and live leaderboards. The app supports various golf game formats (2v2, Singles, Two Ball, Captains Choice, Stroke Play), mini-games (longest drive, closest to pin), and a betting/wagering system between players.

The application uses a React frontend with a Node.js/Express backend, PostgreSQL database via Drizzle ORM, and is optimized for mobile-first usage during golf rounds.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: React Context API for global state (UserContext, DataContext)
- **Data Fetching**: TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS v4 with CSS variables for theming
- **Drag & Drop**: @dnd-kit for sortable player/team management

**Key Design Decisions**:
- Mobile-first responsive design with bottom navigation
- Client-side authentication using birthday codes (stored in localStorage)
- Heavy use of React Context for sharing game state (scores, teams, rounds, bets)
- Mock data patterns in `mockData.ts` for players, courses, and rounds

### Backend Architecture

- **Runtime**: Node.js with Express
- **Language**: TypeScript with ES modules
- **API Style**: RESTful JSON APIs under `/api/*` prefix
- **Development**: Vite dev server with HMR, proxied through Express
- **Production**: Vite builds static assets, Express serves them

**Server Structure**:
- `server/app.ts` - Express app setup with middleware
- `server/routes.ts` - API route definitions
- `server/storage.ts` - Database access layer (storage interface pattern)
- `server/db.ts` - Drizzle database connection

### Data Storage

- **Database**: PostgreSQL (via Neon serverless driver or standard pg)
- **ORM**: Drizzle ORM with push-based migrations
- **Schema Location**: `shared/schema.ts` (shared between client/server)

**Current Tables**:
- `users` - Basic user profile (currently minimal usage)
- `player_profiles` - Editable player data (name, handicap, image, username, email, venmoUsername)
- `round_invitations` - Tracks round invitations between players (roundId, playerId, invitedBy, status)
- `rounds` - Round data (name, courseId, date, gameType, createdBy, status, playerIds)
- `scores` - Individual hole scores (roundId, playerId, holeNumber, strokes)
- `bets` - Betting records (id, roundId, holeNumber, initiatorId, targetId, amount, status, type, winnerId, result)
- `betting_participants` - Players opted into betting for a round (roundId, playerId, startHole)
- `teams` - Team definitions (id, name, playerIds[], updatedAt)
- `match_pairings` - Match pairings per round (id, roundId, team1PlayerIds[], team2PlayerIds[])
- `game_stats` - Mini-game statistics (id, roundId, playerId, holeNumber, statType, value) - covers drive_distance, closest_pin, gir, lost_balls
- `player_holes` - Current hole tracking per player (id, roundId, playerId, holeIndex)
- `stroke_allocations` - Handicap stroke allocations (id, roundId, playerId, holeNumber, strokes)
- `app_state` - Key-value JSONB storage for complex configs (key, value, updatedAt) - stores miniGameSettings, tournamentSetup, tournamentHistory, roundHistory, playerRoundStatus, funds, lifetimeDeposits, deposits, settlements, manualDebts, pendingDebtPayments, pendingBetPayments, tabTransactions, paymentHistory
- `score_notifications` - Birdie/eagle/albatross/hole-in-one notifications (roundId, playerId, holeNumber, strokes, par, type, createdAt) - unique on (round_id, player_id, hole_number, type)
- `bet_notifications` - Bet action notifications (betId, roundId, fromPlayerId, toPlayerId, type, betType, amount, holeNumber, createdAt) - types: new_bet, bet_accepted, bet_rejected
- `chat_messages` - Group chat messages (id, tournamentId, playerId, text, imageData, replyToId, editedAt, createdAt)

**Caddy Feature** (rules-based bet suggestion engine):
- Toggle on/off from Bets tab, state persisted via `app_state` key `caddyEnabled`
- Engine in `client/src/lib/caddyEngine.ts` analyzes scoring trends (hot/cold streaks, bogey runs, score-to-par comparisons)
- Notification component in `client/src/components/caddy-notification.tsx` renders swipeable suggestion cards
- Bet suggestions: stay on screen until user sends (green) or rejects (red), auto-dismiss if hole is played by either player, swipe-down to dismiss
- Funds suggestions: auto-fade after 10 seconds, tap or swipe-down to dismiss
- Bet amounts match user's existing betting patterns for the round
- Mounted globally via layout.tsx, appears on any tab when enabled

**Real-Time Sync Architecture**:
- Player profiles sync across all devices via 10-second polling (fetchBulkData in DataContext)
- getMergedPlayerData helper combines MOCK_PLAYERS with synced database profiles
- Profile pictures, handicaps, and names update in real-time on leaderboard and other views
- Invitations sync with 5-second polling
- Scores: Active round polls every 5s; inactive/completed rounds fetched once on load
- Bets sync across all devices via 5-second polling
- Rounds sync with 8-second polling
- Bet notifications (pending bets badge) appear in real-time on all devices
- Optimistic updates with local-only bet preservation during polling
- Teams, pairings, game stats, player holes, stroke allocations sync via 10-second bulk polling
- App state (tournament config, mini-game settings, round history, player round status) syncs via 10-second polling with JSONB storage
- Score notifications (birdie/eagle/albatross/hole-in-one) sync via 10-second polling with toast pop-ups on all devices
- Bet notifications (new bet, accepted, rejected) sync via 10-second polling with toast pop-ups targeted to specific players
- Courses sync every 60 seconds (rarely change)
- All mutator functions persist changes to DB with optimistic local updates
- resetActiveGame persists resets to all app_state keys in the database

### Authentication

- Simple birthday code authentication (4-digit codes mapped to player IDs)
- No server-side sessions - authentication state stored in localStorage
- Player selection from predefined roster (MOCK_PLAYERS)

## External Dependencies

### Core Services
- **PostgreSQL Database**: Required for player profile persistence (DATABASE_URL environment variable)
- **Neon Serverless**: Optional serverless Postgres driver (`@neondatabase/serverless`)

### Key NPM Packages
- **UI**: Radix UI primitives, shadcn/ui components, Lucide icons
- **Charts**: Recharts for score visualization
- **Forms**: React Hook Form with Zod validation
- **Dates**: date-fns for date formatting
- **QR Codes**: qrcode package for Venmo QR code generation
- **Notifications**: Sonner for toast notifications

### Build Tools
- **Vite**: Frontend bundling and dev server
- **esbuild**: Production server bundling
- **Drizzle Kit**: Database schema management (`db:push` command)

### Replit-Specific
- `@replit/vite-plugin-runtime-error-modal` - Error overlay in development
- `@replit/vite-plugin-cartographer` - Development tooling
- Custom `vite-plugin-meta-images` for OpenGraph image handling