import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from '@/hooks/use-auth';
import type { User } from '@shared/models/auth';

export interface Player {
  id: string;
  name: string;
  handicap?: string | null;
  team?: 'usa' | 'europe' | null;
  avatar: string;
  username?: string | null;
  email?: string | null;
  image?: string | null;
  squad?: string[];
}

interface UserContextType {
  user: User | null;
  currentUser: Player | null;
  currentPlayer: Player | null;
  setCurrentUser: (player: Player | null) => void;
  setCurrentPlayer: (player: Player | null) => void;
  isAdmin: boolean;
  isAuthenticated: boolean;
  loading: boolean;
  logout: () => void;
  login: (player: Player) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  
  // Fetch player profile when user changes
  useEffect(() => {
    const fetchPlayer = async () => {
      if (user?.playerId) {
        try {
          const response = await fetch(`/api/players/${user.playerId}`);
          if (response.ok) {
            const player = await response.json();
            setCurrentPlayer(player);
          }
        } catch (error) {
          console.error('Failed to fetch player:', error);
        }
      } else if (user) {
        // Create a temporary player profile from user data
        setCurrentPlayer({
          id: user.id,
          name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'User',
          avatar: user.profileImageUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${user.email}`,
          email: user.email,
          image: user.profileImageUrl,
        });
      } else {
        setCurrentPlayer(null);
      }
    };

    fetchPlayer();
  }, [user]);

  // Check if user is admin (first user or named "Brian Tweed")
  const isAdmin = currentPlayer?.name?.includes('Brian Tweed') || user?.email === 'brian.tweed86@gmail.com';

  // Backward compatibility: login just sets the current player
  const login = (player: Player) => {
    setCurrentPlayer(player);
  };

  return (
    <UserContext.Provider value={{ 
      user: user || null,
      currentUser: currentPlayer,
      currentPlayer, 
      setCurrentUser: setCurrentPlayer,
      setCurrentPlayer, 
      isAdmin: !!isAdmin, 
      isAuthenticated,
      loading: isLoading,
      logout,
      login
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
