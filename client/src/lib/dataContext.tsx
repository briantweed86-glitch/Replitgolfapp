import React, { createContext, useContext, useState, ReactNode } from 'react';
import { MOCK_ROUNDS, MOCK_TEAMS, Team, Round } from './mockData';

interface DataContextType {
  rounds: typeof MOCK_ROUNDS;
  teams: Team[];
  updateRoundGameType: (roundId: string, gameType: string) => void;
  updateTeamName: (teamId: string, name: string) => void;
  setTeams: (teams: Team[]) => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const [rounds, setRounds] = useState(MOCK_ROUNDS);
  const [teams, setTeams] = useState<Team[]>(MOCK_TEAMS);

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

  return (
    <DataContext.Provider value={{ 
      rounds, 
      teams, 
      updateRoundGameType, 
      updateTeamName,
      setTeams 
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
