import React, { createContext, useContext, useState, ReactNode } from 'react';
import { MOCK_PLAYERS, Player } from './mockData';

interface UserContextType {
  currentUser: Player;
  setCurrentUser: (user: Player) => void;
  isAdmin: boolean;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  // Default to the first player (Brian Tweed) as the logged-in user
  const [currentUser, setCurrentUser] = useState<Player>(MOCK_PLAYERS[0]);

  // Simple admin check: only Player 1 (Brian Tweed) is admin
  const isAdmin = currentUser.id === '1';

  return (
    <UserContext.Provider value={{ currentUser, setCurrentUser, isAdmin }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
}
