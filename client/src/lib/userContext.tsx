import React, { createContext, useContext, useState, ReactNode } from 'react';
import { MOCK_PLAYERS, Player } from './mockData';

interface UserContextType {
  currentUser: Player | null;
  setCurrentUser: (user: Player) => void;
  isAdmin: boolean;
  isAuthenticated: boolean;
  login: (user: Player) => void;
  logout: () => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<Player | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const isAdmin = currentUser?.id === '1';

  const login = (user: Player) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
  };

  const logout = () => {
    setCurrentUser(null);
    setIsAuthenticated(false);
  };

  return (
    <UserContext.Provider value={{ 
      currentUser, 
      setCurrentUser, 
      isAdmin, 
      isAuthenticated,
      login,
      logout
    }}>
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
