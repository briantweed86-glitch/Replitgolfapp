import React, { createContext, useContext, useState, ReactNode } from 'react';
import { MOCK_ROUNDS, MOCK_TEAMS, Team, Round } from './mockData';

interface DataContextType {
  rounds: typeof MOCK_ROUNDS;
  teams: Team[];
  updateRoundGameType: (roundId: string, gameType: string) => void;
  updateTeamName: (teamId: string, name: string) => void;
  setTeams: (teams: Team[]) => void;
  scores: Record<string, number>;
  playerHoles: Record<string, number>;
  updateScore: (key: string, value: number) => void;
  updatePlayerHole: (playerId: string, holeIndex: number) => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const [rounds, setRounds] = useState(MOCK_ROUNDS);
  const [teams, setTeams] = useState<Team[]>(MOCK_TEAMS);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [playerHoles, setPlayerHoles] = useState<Record<string, number>>({});

  const updateRoundGameType = (roundId: string, gameType: string) => {
    setRounds(prev => prev.map(r => 
      r.id === roundId ? { ...r, gameType } : r
    ));
  };

  const updateTeamName = (teamId: string, name: string) => {
    setTeams(prev => prev.map(t => 
      t.id === teamId ? { ...t, name } : t
    ));
  };

  const updateScore = (key: string, value: number) => {
    setScores(prev => ({ ...prev, [key]: value }));
  };

  const updatePlayerHole = (playerId: string, holeIndex: number) => {
    setPlayerHoles(prev => ({ ...prev, [playerId]: holeIndex }));
  };

  return (
    <DataContext.Provider value={{ 
      rounds, 
      teams, 
      scores,
      playerHoles,
      updateRoundGameType, 
      updateTeamName,
      setTeams,
      updateScore,
      updatePlayerHole
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
