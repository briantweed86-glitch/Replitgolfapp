# Fairway - Golf Companion Application

## Overview

Fairway is a modern golf companion web application that allows users to track scores, manage games, create tournaments, place bets with friends, and view live leaderboards. The app supports multiple game formats (Singles, 2v2, Two Ball, Captains Choice, Stroke Play), team management, mini-games (longest drive, closest pin), and a betting/wagering system with virtual funds.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: React Context API (UserContext, DataContext) + TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS v4 with CSS variables for theming
- **Drag & Drop**: @dnd-kit for sortable/draggable player lists and team management
- **Build Tool**: Vite with custom plugins for Replit integration

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ES modules
- **API Pattern**: RESTful JSON API under `/api/*` routes
- **Authentication**: Replit Auth (OpenID Connect) with Passport.js strategy
- **Session Management**: express-session with PostgreSQL-backed session store (connect-pg-simple)

### Data Storage
- **Database**: PostgreSQL (via Neon serverless driver for production compatibility)
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: `shared/schema.ts` defines all tables
- **Key Tables**: users, sessions, players, courses, teams, rounds, scores, bets, deposits, playerFunds, tabTransactions, roundInvitations

### Authentication & Authorization
- **Auth Provider**: Replit Auth using OpenID Connect
- **Session Storage**: PostgreSQL sessions table with 1-week TTL
- **User-Player Linking**: Users table has optional `playerId` foreign key to link authenticated users to golf player profiles
- **Protected Routes**: `isAuthenticated` middleware guards API endpoints; frontend uses `ProtectedRoute` wrapper component

### Key Data Relationships
- Players have funds (virtual currency for betting)
- Rounds belong to courses and contain scores per player per hole
- Bets are placed between players on specific holes within rounds
- Teams group players for team-based game formats
- Round invitations allow players to invite others to join active rounds

## External Dependencies

### Third-Party Services
- **Replit Auth**: OpenID Connect provider for user authentication (issuer: replit.com/oidc)
- **Neon Database**: Serverless PostgreSQL database (@neondatabase/serverless)

### Key NPM Packages
- **Database**: drizzle-orm, drizzle-kit, pg, @neondatabase/serverless
- **Auth**: passport, openid-client, express-session, connect-pg-simple
- **Frontend**: react, @tanstack/react-query, wouter, @radix-ui/*, @dnd-kit/*
- **Styling**: tailwindcss, class-variance-authority, clsx
- **Validation**: zod, @hookform/resolvers
- **Charts**: recharts (for score progression charts)

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string
- `SESSION_SECRET`: Secret for signing session cookies
- `ISSUER_URL`: OpenID Connect issuer (defaults to https://replit.com/oidc)
- `REPL_ID`: Replit deployment identifier (auto-set by Replit)