import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { MOCK_PLAYERS, Player } from './mockData';

interface UserContextType {
  currentUser: Player | null;
  authenticatedUser: Player | null;
  setCurrentUser: (user: Player) => void;
  isAdmin: boolean;
  isAuthenticated: boolean;
  login: (user: Player) => void;
  logout: () => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

const STORAGE_KEY = 'golf_app_user';
const AUTH_USER_KEY = 'golf_app_auth_user';

export function UserProvider({ children }: { children: ReactNode }) {
  const [authenticatedUser, setAuthenticatedUser] = useState<Player | null>(() => {
    const saved = localStorage.getItem(AUTH_USER_KEY);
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

  const [currentUser, setCurrentUserState] = useState<Player | null>(() => {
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
    return localStorage.getItem(AUTH_USER_KEY) !== null;
  });

  const isAdmin = authenticatedUser?.id === '1';

  const setCurrentUser = (user: Player) => {
    setCurrentUserState(user);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: user.id }));
  };

  const login = (user: Player) => {
    setAuthenticatedUser(user);
    setCurrentUserState(user);
    setIsAuthenticated(true);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify({ id: user.id }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: user.id }));
  };

  const logout = () => {
    setAuthenticatedUser(null);
    setCurrentUserState(null);
    setIsAuthenticated(false);
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem(STORAGE_KEY);
  };

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: currentUser.id }));
    }
  }, [currentUser]);

  // Load player profile from database on app startup
  useEffect(() => {
    if (!currentUser?.id) return;
    
    const userId = currentUser.id;
    
    const loadProfile = async () => {
      try {
        const response = await fetch(`/api/player-profiles/${userId}`);
        if (response.ok) {
          const savedProfile = await response.json();
          if (savedProfile) {
            // Only update if profile has meaningful data
            if (savedProfile.name || savedProfile.image || savedProfile.handicap !== null) {
              setCurrentUserState(prev => {
                if (!prev || prev.id !== userId) return prev;
                return {
                  ...prev,
                  name: savedProfile.name || prev.name,
                  handicap: savedProfile.handicap ?? prev.handicap,
                  email: savedProfile.email || prev.email,
                  image: savedProfile.image || prev.image,
                  username: savedProfile.username || prev.username
                };
              });
            }
          }
        }
      } catch (error) {
        console.error('Error loading profile on startup:', error);
      }
    };
    
    loadProfile();
  }, [currentUser?.id]); // Only run when user ID changes

  return (
    <UserContext.Provider value={{ 
      currentUser, 
      authenticatedUser,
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
