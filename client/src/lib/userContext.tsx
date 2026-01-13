import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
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

const STORAGE_KEY = 'golf_app_user';

export function UserProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<Player | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const player = MOCK_PLAYERS.find(p => p.id === parsed.id);
        return player || null;
      } catch {
        return null;
      }
    }
    return null;
  });
  
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem(STORAGE_KEY) !== null;
  });

  const isAdmin = currentUser?.id === '1';

  const login = (user: Player) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: user.id }));
  };

  const logout = () => {
    setCurrentUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem(STORAGE_KEY);
  };

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: currentUser.id }));
    }
  }, [currentUser]);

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
