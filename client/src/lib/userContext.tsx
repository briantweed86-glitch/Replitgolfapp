import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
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
  testModePlayer: Player | null;
  setTestModePlayer: (player: Player | null) => void;
  realPlayer: Player | null;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [playerLoading, setPlayerLoading] = useState(true);
  const playerLoadingCompletedRef = useRef(false);
  
  // Dev test mode - allows switching to view as different players
  const [testModePlayer, setTestModePlayer] = useState<Player | null>(null);
  
  // Fetch player profile when user changes
  useEffect(() => {
    let isMounted = true;
    let timeoutId: NodeJS.Timeout | null = null;
    
    // Reset the ref when effect runs
    playerLoadingCompletedRef.current = false;
    
    const completeLoading = () => {
      if (isMounted && !playerLoadingCompletedRef.current) {
        playerLoadingCompletedRef.current = true;
        setPlayerLoading(false);
      }
    };
    
    const fetchPlayer = async () => {
      console.log('[UserContext] fetchPlayer called, isLoading:', isLoading, 'user:', user?.id, 'user.playerId:', user?.playerId);
      
      // If auth is still loading, wait for it
      if (isLoading) {
        console.log('[UserContext] Auth still loading, skipping player fetch');
        return;
      }
      
      // Not authenticated - no need to fetch player
      if (!user) {
        console.log('[UserContext] No user, setting currentPlayer to null');
        setCurrentPlayer(null);
        completeLoading();
        return;
      }
      
      // User exists but no playerId - needs profile setup
      if (!user.playerId) {
        console.log('[UserContext] User has no playerId, needs profile setup');
        setCurrentPlayer(null);
        completeLoading();
        return;
      }
      
      // User has playerId - fetch the player profile
      console.log('[UserContext] Fetching player profile for playerId:', user.playerId);
      try {
        const response = await fetch(`/api/players/${user.playerId}`, {
          credentials: 'include',
        });
        
        if (!isMounted) return;
        
        if (response.ok) {
          const player = await response.json();
          console.log('[UserContext] Player fetched successfully:', player.id, player.name);
          setCurrentPlayer(player);
        } else {
          // Player not found or error - user needs to set up profile again
          console.warn('[UserContext] Player not found for playerId:', user.playerId, 'status:', response.status);
          setCurrentPlayer(null);
        }
      } catch (error) {
        console.error('[UserContext] Failed to fetch player:', error);
        if (isMounted) {
          setCurrentPlayer(null);
        }
      } finally {
        completeLoading();
      }
    };

    // Set a timeout fallback - if loading doesn't complete in 5 seconds, force it
    timeoutId = setTimeout(() => {
      if (isMounted && !playerLoadingCompletedRef.current) {
        console.warn('Player loading timeout - forcing completion');
        completeLoading();
      }
    }, 5000);

    fetchPlayer();
    
    return () => {
      isMounted = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [user, isLoading]);

  // Check if user is admin (first user or named "Brian Tweed")
  const isAdmin = currentPlayer?.name?.includes('Brian Tweed') || user?.email === 'brian.tweed86@gmail.com';

  // Backward compatibility: login just sets the current player
  const login = (player: Player) => {
    setCurrentPlayer(player);
  };

  // Overall loading: true while auth is loading OR while player is loading (for authenticated users)
  const overallLoading = isLoading || (isAuthenticated && playerLoading);
  
  // If test mode is active, use the test player instead of the real one
  const effectivePlayer = testModePlayer || currentPlayer;

  return (
    <UserContext.Provider value={{ 
      user: user || null,
      currentUser: effectivePlayer,
      currentPlayer: effectivePlayer, 
      setCurrentUser: setCurrentPlayer,
      setCurrentPlayer, 
      isAdmin: !!isAdmin, 
      isAuthenticated,
      loading: overallLoading,
      logout,
      login,
      testModePlayer,
      setTestModePlayer,
      realPlayer: currentPlayer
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
