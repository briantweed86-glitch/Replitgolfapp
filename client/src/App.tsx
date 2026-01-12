import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ErrorBoundary } from "@/components/error-boundary";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Leaderboard from "@/pages/leaderboard";
import Scorecard from "@/pages/scorecard";
import Games from "@/pages/games";
import Teams from "@/pages/teams";
import Media from "@/pages/media";
import MiniGames from "@/pages/minigames";
import PlayGolf from "@/pages/play-golf";
import RoundSetup from "@/pages/round-setup";
import TournamentSetup from "@/pages/tournament-setup";
import TournamentRounds from "@/pages/tournament-rounds";
import Login from "@/pages/login";
import ProfileSetup from "@/pages/profile-setup";
import { UserProvider, useUser } from "@/lib/userContext";
import { DataProvider } from "@/lib/dataContext";

import RoundHistory from "@/pages/round-history";
import Bets from "@/pages/bets";

function ProtectedRoute({ component: Component, allowWithoutProfile = false }: { component: React.ComponentType; allowWithoutProfile?: boolean }) {
  const { isAuthenticated, loading, currentUser } = useUser();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }
  
  if (!allowWithoutProfile && !currentUser) {
    return <Redirect to="/profile-setup" />;
  }
  
  return <Component />;
}

function Router() {
  const { isAuthenticated, loading } = useUser();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/login">
        {isAuthenticated ? <Redirect to="/" /> : <Login />}
      </Route>
      <Route path="/profile-setup">
        <ProtectedRoute component={ProfileSetup} allowWithoutProfile={true} />
      </Route>
      <Route path="/">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/leaderboard">
        <ProtectedRoute component={Leaderboard} />
      </Route>
      <Route path="/scorecard">
        <ProtectedRoute component={Scorecard} />
      </Route>
      <Route path="/bets">
        <ProtectedRoute component={Bets} />
      </Route>
      <Route path="/round-history">
        <ProtectedRoute component={RoundHistory} />
      </Route>
      <Route path="/games">
        <ProtectedRoute component={Games} />
      </Route>
      <Route path="/minigames">
        <ProtectedRoute component={MiniGames} />
      </Route>
      <Route path="/teams">
        <ProtectedRoute component={Teams} />
      </Route>
      <Route path="/media">
        <ProtectedRoute component={Media} />
      </Route>
      <Route path="/play">
        <ProtectedRoute component={PlayGolf} />
      </Route>
      <Route path="/play/round-setup">
        <ProtectedRoute component={RoundSetup} />
      </Route>
      <Route path="/play/tournament-setup">
        <ProtectedRoute component={TournamentSetup} />
      </Route>
      <Route path="/play/tournament-rounds">
        <ProtectedRoute component={TournamentRounds} />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <DataProvider>
          <UserProvider>
            <TooltipProvider>
              <Toaster />
              <SonnerToaster />
              <Router />
            </TooltipProvider>
          </UserProvider>
        </DataProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
