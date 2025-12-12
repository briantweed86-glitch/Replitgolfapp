import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Leaderboard from "@/pages/leaderboard";
import Scorecard from "@/pages/scorecard";
import Games from "@/pages/games";
import Teams from "@/pages/teams";
// import Profile from "@/pages/profile"; // Removed as it is now a component
import Media from "@/pages/media";
import MiniGames from "@/pages/minigames";
import PlayGolf from "@/pages/play-golf";
import RoundSetup from "@/pages/round-setup";
import TournamentSetup from "@/pages/tournament-setup";
import TournamentRounds from "@/pages/tournament-rounds";
import { UserProvider } from "@/lib/userContext";
import { DataProvider } from "@/lib/dataContext";

import RoundHistory from "@/pages/round-history";
import Bets from "@/pages/bets";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/play" component={PlayGolf} />
      {/* <Route path="/dashboard" component={Dashboard} /> Removed duplicate */}
      <Route path="/leaderboard" component={Leaderboard} />
      <Route path="/scorecard" component={Scorecard} />
      <Route path="/bets" component={Bets} />
      <Route path="/round-history" component={RoundHistory} />
      <Route path="/games" component={Games} />
      <Route path="/minigames" component={MiniGames} />
      <Route path="/teams" component={Teams} />
      <Route path="/media" component={Media} />
      <Route path="/play" component={PlayGolf} />
      <Route path="/play/round-setup" component={RoundSetup} />
      <Route path="/play/tournament-setup" component={TournamentSetup} />
      <Route path="/play/tournament-rounds" component={TournamentRounds} />
      {/* <Route path="/profile" component={Profile} /> */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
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
  );
}

export default App;
