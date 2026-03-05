import React, { useState, useRef, useEffect } from 'react';
import Layout from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Trophy, Calendar, Flag, ChevronRight, Sun, Wind, MapPin, Crown, Users, Award, MessageCircle, Send, X, Pencil, CloudRain, Cloud, CloudSnow, CloudLightning, CloudFog, Loader2, Image as ImageIcon, Video, Upload, Download, Plus, Play, Sunrise, Sunset, Target, MoveRight, AlertOctagon, TrendingUp, ChevronDown, User, History, CheckCircle, Settings, Database } from 'lucide-react';
import { MOCK_COURSE, MOCK_COURSES, MOCK_SCORES, MOCK_TEAMS, MOCK_ROUNDS, MediaItem } from '@/lib/mockData';
import { useUser } from '@/lib/userContext';
import heroImage from '@assets/stock_images/golf_course_myrtle_b_2aeba3c7.jpg';
import { Link, useLocation } from 'wouter';
import { useData } from '@/lib/dataContext';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogTrigger, DialogTitle } from "@/components/ui/dialog";
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import media1 from '@assets/stock_images/golf_course_scenic_v_c3500d5d.jpg';
import media2 from '@assets/stock_images/golf_swing_action_sh_774061f9.jpg';
import media3 from '@assets/stock_images/golf_course_scenic_v_41be208d.jpg';
import media4 from '@assets/stock_images/golf_swing_action_sh_f543c729.jpg';
import media5 from '@assets/stock_images/golf_course_scenic_v_5f0b5df5.jpg';
import { ProfileView } from '@/components/profile-view';
import { ScoreSymbol } from '@/components/score-symbol';
import { TouchScroll } from '@/components/touch-scroll';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import PlayerAvatar from '@/components/player-avatar';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Helper function for real-time match status calculation
const calculateMatchStatus = (
    match: any, 
    activeRound: any, 
    scores: Record<string, number>,
    getAdjustedScore?: (roundId: string, playerId: string, holeNumber: number, actualScore: number) => number
) => {
    if (!activeRound || !match) return { status: 'tied', text: 'VS', holesPlayed: 0, diff: 0, t1Wins: 0, t2Wins: 0 };

    let holesPlayed = 0;
    let netStrokeDiff = 0;

    const getScore = (playerId: string, holeNum: number): number | undefined => {
        const actualScore = scores[`${activeRound.id}-${playerId}-${holeNum}`];
        if (actualScore === undefined) return undefined;
        if (getAdjustedScore) {
            return getAdjustedScore(activeRound.id, playerId, holeNum, actualScore);
        }
        return actualScore;
    };

    for (let i = 1; i <= 18; i++) {
        const allPlayers = [...match.team1PlayerIds, ...match.team2PlayerIds];
        const allHaveScores = allPlayers.every(pid => scores[`${activeRound.id}-${pid}-${i}`] !== undefined);

        if (!allHaveScores) break;

        let t1Score: number | null = null;
        let t2Score: number | null = null;
        
        if (activeRound.gameType === '2v2') {
             const t1Vals = match.team1PlayerIds.map((pid: string) => getScore(pid, i)).filter((s): s is number => s !== undefined);
             const t2Vals = match.team2PlayerIds.map((pid: string) => getScore(pid, i)).filter((s): s is number => s !== undefined);
             if (t1Vals.length === 2) t1Score = t1Vals.reduce((a: number, b: number) => a + b, 0);
             if (t2Vals.length === 2) t2Score = t2Vals.reduce((a: number, b: number) => a + b, 0);
        } else {
             const t1Vals = match.team1PlayerIds.map((pid: string) => getScore(pid, i)).filter((s): s is number => s !== undefined);
             const t2Vals = match.team2PlayerIds.map((pid: string) => getScore(pid, i)).filter((s): s is number => s !== undefined);
             if (t1Vals.length > 0) t1Score = Math.min(...t1Vals);
             if (t2Vals.length > 0) t2Score = Math.min(...t2Vals);
        }

        if (t1Score !== null && t2Score !== null) {
            holesPlayed++;
            netStrokeDiff += (t2Score - t1Score);
        }
    }

    const diff = Math.abs(netStrokeDiff);
    let status = 'tied';
    let text = holesPlayed > 0 ? `THRU ${holesPlayed}` : 'VS';

    if (netStrokeDiff > 0) {
        status = 't1';
        text = `THRU ${holesPlayed}`;
    } else if (netStrokeDiff < 0) {
        status = 't2';
        text = `THRU ${holesPlayed}`;
    }

    return { status, text, holesPlayed, diff, t1Wins: 0, t2Wins: 0 };
};

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { currentUser, setCurrentUser } = useUser();
  const { activeRoundId, rounds, teams, scores, pairings, driveDistances, closestPinDistances, lostBalls, miniGameSettings, bettingState, updateRoundGameType, roundStatus, tournamentSetup, invitations, startRound, finishRound, setActiveRoundId, archiveTournament, setTournamentSetup, players } = useData();
  const bettingSettings = bettingState || {};
  
  // Check if current user is the tournament creator
  const isTournamentCreator = currentUser && tournamentSetup.createdBy === currentUser.id;
  
  
  // Chat State
  const [messages, setMessages] = useState([
    { id: 1, senderId: '2', text: 'Anyone want to grab breakfast before the round?', timestamp: '7:30 AM' },
    { id: 2, senderId: '3', text: 'I is down. Meet at the clubhouse?', timestamp: '7:32 AM' },
    { id: 3, senderId: '1', text: 'Sounds good to me!', timestamp: '7:35 AM' },
  ]);
  const [newMessage, setNewMessage] = useState('');
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null);
  const [weather, setWeather] = useState<any>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [showForecast, setShowForecast] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);

  // Media State
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([
    { id: 'm1', type: 'image', url: media1, caption: 'Morning view on hole 4', uploaderId: '1', timestamp: '8:15 AM' },
    { id: 'm2', type: 'image', url: media2, caption: 'Hunter driving on the 7th', uploaderId: '2', timestamp: '9:30 AM' },
    { id: 'm3', type: 'video', url: media3, caption: 'Team 2 celebration (Mock Video)', uploaderId: '3', timestamp: '12:45 PM' },
    { id: 'm4', type: 'image', url: media4, caption: 'Sand trap recovery', uploaderId: '4', timestamp: '1:20 PM' },
    { id: 'm5', type: 'image', url: media5, caption: 'Sunset at the clubhouse', uploaderId: '1', timestamp: '6:00 PM' },
  ]);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
             const isVideo = file.type.startsWith('video/');
             const newItem: MediaItem = {
                 id: `m${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                 type: isVideo ? 'video' : 'image',
                 url: event.target.result as string,
                 caption: `Uploaded by ${currentUser?.name || 'Unknown'}`,
                 uploaderId: currentUser?.id || '',
                 timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
             };
             setMediaItems(prev => [newItem, ...prev]);
          }
        };
        reader.readAsDataURL(file);
    });
  };

  const [tournamentResultOpen, setTournamentResultOpen] = useState(false);
  const [restoringSnapshot, setRestoringSnapshot] = useState(false);
  const [expandedRoundId, setExpandedRoundId] = useState<string | null>(() => {
    const activeRound = rounds.find(r => roundStatus[r.id] === 'active');
    return activeRound?.id || null;
  });

  const isSimulationLoaded = rounds.length > 0 && tournamentSetup.status === 'active';

  const handleToggleSimulation = async () => {
    if (restoringSnapshot) return;
    setRestoringSnapshot(true);
    try {
      if (isSimulationLoaded) {
        const res = await fetch('/api/reset-all-data', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
          window.location.reload();
        }
      } else {
        const res = await fetch('/api/snapshots/barefoot-resort-sim-v1/restore', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
          window.location.reload();
        }
      }
    } catch (e) {
      console.error('Toggle simulation failed:', e);
    } finally {
      setRestoringSnapshot(false);
    }
  };

  // Active Game Logic
  let displayedRound = rounds.find(r => roundStatus[r.id] === 'active');
  let headerTitle = "Active Game";
  let isNextGame = false;

  if (!displayedRound) {
      displayedRound = rounds.find(r => roundStatus[r.id] === 'pending');
      if (displayedRound) {
          headerTitle = "Next Game";
          if (tournamentSetup.status === 'active') {
             headerTitle = `Pending ${displayedRound.name} Start`;
          }
          isNextGame = true;
      } else {
          displayedRound = rounds[rounds.length - 1];
          headerTitle = "Game Completed";
      }
  }

  const handleStartNextRound = (nextRoundIdx: number) => {
      const currentRound = rounds[nextRoundIdx - 1];
      if (currentRound) {
          finishRound(currentRound.id);
      }
      
      const nextRound = rounds[nextRoundIdx];
      if (nextRound) {
          startRound(nextRound.id);
          setActiveRoundId(nextRound.id);
      }
  };
  
  // Calculate active game scores
  const calculateActiveRoundTeamScore = (team: typeof teams[0]) => {
    return getTeamRoundScore(team, displayedRound!);
  };

  // Shared helper for team score calculation
  const getTeamRoundScore = (team: typeof teams[0] | undefined, round: typeof rounds[0]) => {
    if (!round || !team) return 0;
    const course = MOCK_COURSES.find(c => c.id === round.courseId);
    if (!course) return 0;
    
    // Check if any scores exist for this round
    let hasAnyScores = false;
    for (let i = 1; i <= 18; i++) {
        team.playerIds.forEach(pid => {
            if (scores[`${round.id}-${pid}-${i}`] !== undefined) {
                hasAnyScores = true;
            }
        });
        if (hasAnyScores) break;
    }

    // Points-based scoring (2v2, Two Ball)
    if (round.gameType === '2v2' || round.gameType === 'Two Ball') {
        const roundPairings = pairings[round.id];
        if (!roundPairings || roundPairings.length === 0) return 0;

        // If no scores at all for this team, return 0 points (pending match start)
        // Wait, we need to check opponent scores too? 
        // If NO scores exist for anyone involved in the match, it's 0-0.
        // But checking just this team is a good proxy, or check the match.
        
        let points = 0;
        let matchPlayed = false;
        
        roundPairings.forEach(match => {
            // Check if ANY scores exist for THIS match
            let matchHasScores = false;
            const allMatchPlayers = [...match.team1PlayerIds, ...match.team2PlayerIds];
            
            for (let i = 1; i <= 18; i++) {
                 for (const pid of allMatchPlayers) {
                     if (scores[`${round.id}-${pid}-${i}`] !== undefined) {
                         matchHasScores = true;
                         matchPlayed = true;
                         break;
                     }
                 }
                 if (matchHasScores) break;
            }

            if (!matchHasScores) return; // Skip point calculation for unstarted matches

            // Identify if this match matters for the current team
            // We calculate the winner of the match, and if the current team won, add a point.
            
            // Calculate T1 Pair Score
            let t1Score = 0;
            for (let i = 1; i <= 18; i++) {
                const hole = course.holes.find(h => h.number === i);
                const par = hole ? hole.par : 4;
                
                let holePlayed = false;
                for (const pid of allMatchPlayers) {
                    if (scores[`${round.id}-${pid}-${i}`] !== undefined) {
                        holePlayed = true;
                        break;
                    }
                }
                
                if (holePlayed) {
                     const p1Val = scores[`${round.id}-${match.team1PlayerIds[0]}-${i}`] || par;
                     const p2Val = scores[`${round.id}-${match.team1PlayerIds[1]}-${i}`] || par;
                     
                     if (round.gameType === '2v2') {
                         t1Score += (p1Val + p2Val);
                     } else {
                         // Two Ball / Best Ball
                         t1Score += Math.min(p1Val, p2Val);
                     }
                }
            }

            // Calculate T2 Pair Score
            let t2Score = 0;
            for (let i = 1; i <= 18; i++) {
                const hole = course.holes.find(h => h.number === i);
                const par = hole ? hole.par : 4;
                
                let holePlayed = false;
                for (const pid of allMatchPlayers) {
                    if (scores[`${round.id}-${pid}-${i}`] !== undefined) {
                        holePlayed = true;
                        break;
                    }
                }

                if (holePlayed) {
                    const p1Val = scores[`${round.id}-${match.team2PlayerIds[0]}-${i}`] || par;
                    const p2Val = scores[`${round.id}-${match.team2PlayerIds[1]}-${i}`] || par;
                    
                    if (round.gameType === '2v2') {
                        t2Score += (p1Val + p2Val);
                    } else {
                        // Two Ball / Best Ball
                        t2Score += Math.min(p1Val, p2Val);
                    }
                }
            }

            // Award points (Projected) - check if current team's players are in team1 or team2 of match
            const isTeam1 = match.team1PlayerIds.some((id: string) => team.playerIds.includes(id));
            if (isTeam1) {
                if (t1Score < t2Score) points += 1;
                else if (t1Score === t2Score) points += 0.5;
            } else {
                if (t2Score < t1Score) points += 1;
                else if (t2Score === t1Score) points += 0.5;
            }
        });
        return matchPlayed ? points : 0;
    } 
    
    // Stroke-based scoring (Captains Choice, etc)
    let totalScore = 0;
    let anyHolePlayed = false;

    // Stroke Play: Team score/standings do not update
    if (round.gameType === 'Stroke Play') return 0;
    
    for (let i = 1; i <= 18; i++) {
        const hole = course.holes.find(h => h.number === i);
        const par = hole ? hole.par : 4;
        
        // Check if hole is played by anyone in team
        let holePlayed = false;
        team.playerIds.forEach(pid => {
             if (scores[`${round.id}-${pid}-${i}`] !== undefined) holePlayed = true;
        });

        if (holePlayed) {
            anyHolePlayed = true;
            if (round.gameType === 'Captains Choice') {
                // 4v4 Scramble: Best score of the group (all 4 players)
                const playerScores = team.playerIds.map(pid => {
                    const key = `${round.id}-${pid}-${i}`;
                    return scores[key] || par; // If one played, others might be empty, default to par is risky but scramble usually has one score entered for all?
                    // Actually for Scramble, usually we enter score for one person or all.
                    // If holePlayed is true, at least one person has score.
                    // We should take the MIN of existing scores.
                });
                // Filter out undefined/nulls from map if we want?
                // But scores[key] || par handles undefined.
                // However if I entered a 3 for P1, and P2 is undefined (Par 4), min is 3. Correct.
                totalScore += Math.min(...playerScores);
            } else {
                 const p1Key = `${round.id}-${team.playerIds[0]}-${i}`;
                 const p2Key = `${round.id}-${team.playerIds[1]}-${i}`;
                 const p1Score = scores[p1Key] || par;
                 const p2Score = scores[p2Key] || par;
                 totalScore += (p1Score + p2Score);
            }
        }
    }
    return anyHolePlayed ? totalScore : 0;
  };

  const activeGameStandings = teams.map(team => ({
    ...team,
    score: getTeamRoundScore(team, displayedRound!)
  })).sort((a, b) => {
      // If points based, Higher is better. If strokes, Lower is better.
      if (displayedRound?.gameType === '2v2' || displayedRound?.gameType === 'Two Ball') {
          return b.score - a.score;
      }
      return a.score - b.score;
  });


  // Weather Fetching
  useEffect(() => {
    const fetchWeather = async () => {
      try {
        const res = await fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=33.6891&longitude=-78.8867&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,precipitation&daily=sunrise,sunset&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America/New_York'
        );
        const data = await res.json();
        setWeather(data);
      } catch (error) {
        console.error("Failed to fetch weather", error);
      } finally {
        setLoadingWeather(false);
      }
    };
    
    fetchWeather();
    // Refresh every 15 minutes
    const interval = setInterval(fetchWeather, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const getWeatherIcon = (code: number) => {
    if (code === 0 || code === 1) return <Sun size={20} />;
    if (code === 2 || code === 3) return <Cloud size={20} />;
    if ([45, 48].includes(code)) return <CloudFog size={20} />;
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return <CloudRain size={20} />;
    if ([71, 73, 75, 77, 85, 86].includes(code)) return <CloudSnow size={20} />;
    if ([95, 96, 99].includes(code)) return <CloudLightning size={20} />;
    return <Sun size={20} />;
  };

  const getWindDirection = (degrees: number) => {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return directions[Math.round(degrees / 45) % 8];
  };

  const formatTime = (isoString: string) => {
    if (!isoString) return '--:--';
    return new Date(isoString).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };

  const getHourlyForecast = () => {
    if (!weather?.hourly) return [];
    
    // Find current hour index based on current time
    // API returns times in local time (America/New_York) due to timezone parameter
    const now = new Date();
    
    // We need to match the "YYYY-MM-DDTHH:00" format of the API response
    // But since the API returns New York time, and the user's browser might be in a different timezone,
    // we should ideally convert 'now' to New York time string to match.
    // However, for simplicity in this frontend-only mockup, we'll try to find the closest time 
    // by parsing the API strings and comparing timestamps.
    // Note: Parsing "YYYY-MM-DDTHH:00" without Z usually assumes local time in browser.
    // If the browser is in NY, it matches. If not, there might be offset issues.
    // Let's assume the user is "at the event" (in the timezone) or just use the index logic which is robust enough for mockups.
    
    // Better approach: Find the first time in the array that is effectively "current" or "future"
    // Since the API returns past hours too (starting from 00:00 today), we scan for the current hour.
    
    const currentHourISO = now.toISOString().slice(0, 13); // UTC hour e.g. 2025-12-08T15
    
    // Open-Meteo with timezone returns local time strings.
    // Let's just find the index where the time string's hour matches the current local hour of the user?
    // Or simpler: compare parsed dates.
    
    let startIndex = 0;
    const nowTime = now.getTime();
    
    // Find the slot that is closest to now (or just passed)
    // The array is sorted.
    for (let i = 0; i < weather.hourly.time.length; i++) {
        const timeStr = weather.hourly.time[i];
        const timeDate = new Date(timeStr); // Parsed as local time usually
        
        // If the weather time is in the future, we found our start (or the previous one was current)
        if (timeDate.getTime() > nowTime) {
            startIndex = Math.max(0, i - 1); // Start from the current hour (which is the one just before the future one)
            break;
        }
    }

    // Get next 8 hours including current
    const next8Hours = [];
    for (let i = 0; i < 8; i++) {
        const idx = startIndex + i;
        if (idx < weather.hourly.time.length) {
            next8Hours.push({
                time: weather.hourly.time[idx],
                temp: weather.hourly.temperature_2m[idx],
                code: weather.hourly.weather_code[idx],
                precip: weather.hourly.precipitation_probability[idx],
                wind: weather.hourly.wind_speed_10m[idx]
            });
        }
    }
    return next8Hours;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Scroll to top on mount
  useEffect(() => {
     window.scrollTo(0, 0);
     scrollToBottom(); // Scroll to bottom initially for chat
  }, []);

  // Only auto-scroll for NEW messages or editing
  const isFirstLoad = useRef(true);

  useEffect(() => {
    if (isFirstLoad.current) {
        isFirstLoad.current = false;
        return;
    }
    scrollToBottom();
  }, [messages, editingMessageId]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    
    if (editingMessageId) {
      setMessages(messages.map(msg => 
        msg.id === editingMessageId ? { ...msg, text: newMessage } : msg
      ));
      setEditingMessageId(null);
    } else {
      const now = new Date();
      const timeString = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      
      setMessages([...messages, { 
        id: Date.now(), 
        senderId: currentUser?.id || '', 
        text: newMessage, 
        timestamp: timeString 
      }]);
    }
    setNewMessage('');
  };

  const handleStartLongPress = (msg: typeof messages[0]) => {
    if (msg.senderId !== currentUser?.id) return;
    
    longPressTimer.current = setTimeout(() => {
      setEditingMessageId(msg.id);
      setNewMessage(msg.text);
      if (navigator.vibrate) navigator.vibrate(50);
    }, 500);
  };

  const handleEndLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const cancelEdit = () => {
    setEditingMessageId(null);
    setNewMessage('');
  };

  // --- Leaderboard Logic ---
  
  // 1. Overall Score Leader (Individual Stroke Play)
  const captainsChoiceCourseIds = rounds
    .filter(r => r.gameType === 'Captains Choice')
    .map(r => r.courseId);

  const playerStats = players.map(player => {
    let totalStrokes = 0;
    rounds.forEach(r => {
        if (r.gameType === 'Captains Choice') return;
        const course = MOCK_COURSES.find(c => c.id === r.courseId);
        if (!course) return;
        
        course.holes.forEach(h => {
            const key = `${r.id}-${player.id}-${h.number}`;
            const s = scores[key];
            if (s) totalStrokes += s;
        });
    });

    return { ...player, totalStrokes };
  }).sort((a, b) => {
      if (a.totalStrokes === 0 && b.totalStrokes === 0) return 0;
      return a.totalStrokes - b.totalStrokes;
  });

  const leaderScore = playerStats[0]?.totalStrokes || 0;

  // 2. Team Leaderboard Calculation (Points System) - Real-time update using calculateMatchStatus
  const teamPoints = teams.map(team => ({ ...team, points: 0 }));

  rounds.forEach(round => {
      const course = MOCK_COURSES.find(c => c.id === round.courseId);
      if (!course) return;

      const roundPairings = pairings[round.id] || [];

      if (round.gameType === '2v2' || round.gameType === 'Two Ball') {
        // Use calculateMatchStatus for real-time updates (same as leaderboard)
        roundPairings.forEach(match => {
            const statusData = calculateMatchStatus(match, round, scores);
            
            // Only count points if at least 1 hole has been played
            if (statusData.holesPlayed > 0) {
                // Determine which team each pair belongs to
                const t1Team = teams.find(t => 
                    match.team1PlayerIds.some((id: string) => t.playerIds.includes(id))
                );
                const t2Team = teams.find(t => 
                    match.team2PlayerIds.some((id: string) => t.playerIds.includes(id))
                );
                
                if (statusData.status === 't1' && t1Team) {
                    const tp = teamPoints.find(t => t.id === t1Team.id);
                    if (tp) tp.points += 1;
                } else if (statusData.status === 't2' && t2Team) {
                    const tp = teamPoints.find(t => t.id === t2Team.id);
                    if (tp) tp.points += 1;
                } else if (statusData.status === 'tied') {
                    // Tie - 0.5 each
                    if (t1Team) {
                        const tp1 = teamPoints.find(t => t.id === t1Team.id);
                        if (tp1) tp1.points += 0.5;
                    }
                    if (t2Team) {
                        const tp2 = teamPoints.find(t => t.id === t2Team.id);
                        if (tp2) tp2.points += 0.5;
                    }
                }
            }
        });
      } else if (round.gameType === 'Captains Choice') {
        // Captain's Choice is 4v4 (Team vs Team)
        // Check if any scores exist
        let hasScores = false;
        for (const team of teams) {
            for (const pid of team.playerIds) {
                if (scores[`${round.id}-${pid}-1`] !== undefined) {
                    hasScores = true;
                    break;
                }
            }
            if (hasScores) break;
        }
        
        if (hasScores && teams.length >= 2) {
            const team1 = teams[0];
            const team2 = teams[1];
            const t1Score = getTeamRoundScore(team1, round);
            const t2Score = getTeamRoundScore(team2, round);
            
            // Lower score wins 1 point
            if (t1Score < t2Score && t1Score > 0) {
                const tp = teamPoints.find(t => t.id === team1.id);
                if (tp) tp.points += 1;
            } else if (t2Score < t1Score && t2Score > 0) {
                const tp = teamPoints.find(t => t.id === team2.id);
                if (tp) tp.points += 1;
            } else if (t1Score === t2Score && t1Score > 0) {
                const tp1 = teamPoints.find(t => t.id === team1.id);
                if (tp1) tp1.points += 0.5;
                const tp2 = teamPoints.find(t => t.id === team2.id);
                if (tp2) tp2.points += 0.5;
            }
        }
      }
      // Stroke Play: Do not update team points
  });

  const sortedTeams = [...teamPoints].sort((a, b) => b.points - a.points || (a.name || '').localeCompare(b.name || ''));
  const leaderPoints = sortedTeams[0]?.points || 0;

  // 3. Mini Games Leaderboard
  const miniGamePoints: Record<string, number> = {};
  players.forEach(p => miniGamePoints[p.id] = 0);

  // Longest Drive (1pt)
  MOCK_ROUNDS.forEach(round => {
      // Allow mini games in Captains Choice if desired
      // if (round.gameType === 'Captains Choice') return;
      
      const course = MOCK_COURSES.find(c => c.id === round.courseId);
      if (!course) return;

      const gameSettings = miniGameSettings[round.id]?.games['longest-drive'];
      const participants = gameSettings?.participants; // Array of IDs or undefined

      course.holes.forEach(hole => {
          if (hole.par === 5) {
              let maxDist = 0;
              // 1. Find the max distance among PARTICIPATING players
              players.forEach(p => {
                  // Filter by participation if defined
                  if (participants && !participants.includes(p.id)) return;

                  const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                  if (dist > maxDist) {
                      maxDist = dist;
                  }
              });

              // 2. Award points to ALL players who tied for max distance (and are participants)
              if (maxDist > 0) {
                  players.forEach(p => {
                      if (participants && !participants.includes(p.id)) return;

                      const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                      if (dist === maxDist) {
                          miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) + 1;
                      }
                  });
              }
          }
      });
  });

  // Closest to Pin (3pts)
  MOCK_ROUNDS.forEach(round => {
      const course = MOCK_COURSES.find(c => c.id === round.courseId);
      if (!course) return;

      const gameSettings = miniGameSettings[round.id]?.games['closest-pin'];
      const participants = gameSettings?.participants;

      course.holes.forEach(hole => {
          if (hole.par === 3) {
              let minDist = Infinity;
              let hasValidEntry = false;

              // 1. Find the min distance
              players.forEach(p => {
                  if (participants && !participants.includes(p.id)) return;

                  const dist = closestPinDistances[`${round.id}-${p.id}-${hole.number}`];
                  if (dist !== undefined && dist !== null) {
                      hasValidEntry = true;
                      if (dist < minDist) {
                          minDist = dist;
                      }
                  }
              });

              // 2. Award points to ALL players who tied for min distance
              if (hasValidEntry) {
                  players.forEach(p => {
                      if (participants && !participants.includes(p.id)) return;

                      const dist = closestPinDistances[`${round.id}-${p.id}-${hole.number}`];
                      if (dist !== undefined && dist !== null && dist === minDist) {
                          miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) + 3;
                      }
                  });
              }
          }
      });
  });

  // Lost Balls (-0.25pts)
  players.forEach(p => {
      MOCK_ROUNDS.forEach(round => {
          const gameSettings = miniGameSettings[round.id]?.games['lost-balls'];
          const participants = gameSettings?.participants;

          // if (round.gameType === 'Captains Choice') return;
          const course = MOCK_COURSES.find(c => c.id === round.courseId);
          if (!course) return;
          
          // Check participation
          if (participants && !participants.includes(p.id)) return;

          course.holes.forEach(hole => {
              const count = lostBalls[`${round.id}-${p.id}-${hole.number}`] || 0;
              if (count > 0) {
                  miniGamePoints[p.id] = (miniGamePoints[p.id] || 0) - (count * 0.25);
              }
          });
      });
  });

  const sortedMiniGameLeaders = Object.entries(miniGamePoints)
      .map(([playerId, score]) => ({
          player: players.find(p => p.id === playerId)!,
          score
      }))
      .sort((a, b) => b.score - a.score);

  const topMiniGameScore = sortedMiniGameLeaders[0]?.score || 0;
  
  // --- Betting Leaderboard Calculation ---
  const bettingPoints: Record<string, number> = {};
  const participatingPlayers = new Set<string>();

  // 1. Identify all players who have EVER participated in betting across all rounds
  Object.keys(bettingSettings).forEach(roundId => {
      const roundState = bettingSettings[roundId];
      if (roundState && roundState.participants) {
          Object.keys(roundState.participants).forEach(pid => participatingPlayers.add(pid));
      }
  });

  // 2. Initialize points for these players (default 0)
  participatingPlayers.forEach(pid => {
      bettingPoints[pid] = 0;
  });
  
  // 3. Calculate scores across ALL rounds
  Object.keys(bettingSettings).forEach(roundId => {
      const roundState = bettingSettings[roundId];
      if (!roundState) return;
      
      // Starting balance for participants in this specific round
      Object.entries(roundState.participants).forEach(([playerId, startHole]) => {
          const startingBalance = 19 - startHole; 
          bettingPoints[playerId] = (bettingPoints[playerId] || 0) + startingBalance;
      });
      
      // Process bets
      roundState.bets.forEach(bet => {
          // Ensure players involved in bets are tracked (even if not explicitly in participants list for some reason)
          if (bettingPoints[bet.initiatorId] === undefined) bettingPoints[bet.initiatorId] = 0;
          if (bettingPoints[bet.targetId] === undefined) bettingPoints[bet.targetId] = 0;

          if (bet.status === 'rejected') {
              // No penalty for rejection
          } else if (bet.status === 'accepted') {
              const initiatorScore = scores[`${bet.roundId}-${bet.initiatorId}-${bet.holeNumber}`];
              const targetScore = scores[`${bet.roundId}-${bet.targetId}-${bet.holeNumber}`];
              
              if (initiatorScore !== undefined && targetScore !== undefined) {
                  const amount = bet.amount || 1;
                  if (initiatorScore < targetScore) {
                      bettingPoints[bet.initiatorId] += amount;
                      bettingPoints[bet.targetId] -= amount;
                  } else if (initiatorScore > targetScore) {
                      bettingPoints[bet.targetId] += amount;
                      bettingPoints[bet.initiatorId] -= amount;
                  } else {
                       // Tie - Initiator pays (as per rules in games.tsx/summary)
                       bettingPoints[bet.targetId] += amount;
                       bettingPoints[bet.initiatorId] -= amount;
                  }
              }
          }
      });
  });
  
  // --- Betting Stats Calculation ---
  const playerBetStats: Record<string, { totalBets: number, rejectedBets: number }> = {};
  players.forEach(p => playerBetStats[p.id] = { totalBets: 0, rejectedBets: 0 });

  Object.values(bettingState || {}).forEach(roundState => {
      roundState.bets.forEach(bet => {
          // Gambling Addict: Initiator + Acceptor
          if (playerBetStats[bet.initiatorId]) {
              playerBetStats[bet.initiatorId].totalBets += 1;
          }
          
          if (bet.status === 'accepted') {
              if (playerBetStats[bet.targetId]) {
                  playerBetStats[bet.targetId].totalBets += 1;
              }
          }

          // Scared Money: Rejector
          if (bet.status === 'rejected') {
              if (playerBetStats[bet.targetId]) {
                  playerBetStats[bet.targetId].rejectedBets += 1;
              }
          }
      });
  });

  // Find max values
  let maxBets = 0;
  let maxRejected = 0;

  Object.values(playerBetStats).forEach(stats => {
      if (stats.totalBets > maxBets) maxBets = stats.totalBets;
      if (stats.rejectedBets > maxRejected) maxRejected = stats.rejectedBets;
  });

  const sortedBettingLeaders = Object.entries(bettingPoints)
    .map(([playerId, score]) => ({
        player: players.find(p => p.id === playerId)!,
        score,
        isAddict: maxBets > 0 && playerBetStats[playerId]?.totalBets === maxBets,
        isScared: maxRejected > 0 && playerBetStats[playerId]?.rejectedBets === maxRejected
    }))
    .filter(item => item.player) // Safety check
    .sort((a, b) => b.score - a.score);

  // --- Win Probability Chart Logic ---
  const calculateWinProbability = () => {
    const data: { hole: number, t1: number, t2: number, label: string }[] = [];
    
    // Iterate through holes 1-18 for the active round
    if (!displayedRound) return data;
    const course = MOCK_COURSES.find(c => c.id === displayedRound.courseId);
    if (!course) return data;

    // We need to calculate the cumulative score difference hole by hole
    // This logic mimics the "Active Game" calculation but breaks it down per hole
    
    let cumulativeScoreDiff = 0; // Positive = T1 winning, Negative = T2 winning
    
    for (let i = 1; i <= 18; i++) {
        // Check if ALL players in the match have completed this hole
        let holeComplete = true;
        for (const team of teams) {
             for (const pid of team.playerIds) {
                 if (scores[`${displayedRound.id}-${pid}-${i}`] === undefined) {
                     holeComplete = false;
                     break;
                 }
             }
             if (!holeComplete) break;
        }
        
        if (!holeComplete) break; // Stop calculation if hole is not fully completed

        // Calculate score for this hole for T1 and T2
        // We reuse the logic from getTeamRoundScore but just for this hole
        
        // ... (We need to replicate the scoring logic per hole) ...
        // To avoid code duplication and complexity, let's just get the raw aggregate score for the hole
        // For simplicity in this visualization:
        // 2v2/Two Ball: Points won on this hole? Or just aggregate stroke difference as a proxy?
        // Let's use Points Won on this hole for Match Play.
        
        let holePointsT1 = 0;
        let holePointsT2 = 0;
        
        if (displayedRound.gameType === '2v2' || displayedRound.gameType === 'Two Ball') {
             const roundPairings = pairings[displayedRound.id] || [];
             roundPairings.forEach(match => {
                 // Calculate T1 pair score for this hole
                 const p1T1 = scores[`${displayedRound.id}-${match.team1PlayerIds[0]}-${i}`] || course.holes.find(h=>h.number===i)!.par;
                 const p2T1 = scores[`${displayedRound.id}-${match.team1PlayerIds[1]}-${i}`] || course.holes.find(h=>h.number===i)!.par;
                 const t1HoleScore = Math.min(p1T1, p2T1); // Best Ball

                 // Calculate T2 pair score
                 const p1T2 = scores[`${displayedRound.id}-${match.team2PlayerIds[0]}-${i}`] || course.holes.find(h=>h.number===i)!.par;
                 const p2T2 = scores[`${displayedRound.id}-${match.team2PlayerIds[1]}-${i}`] || course.holes.find(h=>h.number===i)!.par;
                 const t2HoleScore = Math.min(p1T2, p2T2);

                 if (t1HoleScore < t2HoleScore) holePointsT1 += 1;
                 else if (t2HoleScore < t1HoleScore) holePointsT2 += 1;
                 else { holePointsT1 += 0.5; holePointsT2 += 0.5; }
             });
             
             // Net difference for this hole
             const diff = holePointsT1 - holePointsT2;
             cumulativeScoreDiff += diff;
             
        } else {
             // Stroke play (Captains Choice)
             // T1 Score
             const t1Team = teams[0];
             const t2Team = teams[1];
             
             // Skip if teams are not properly set up
             if (!t1Team || !t2Team || !t1Team.playerIds?.length || !t2Team.playerIds?.length) {
                 break;
             }
             
             const t1Scores = t1Team.playerIds.map(pid => scores[`${displayedRound.id}-${pid}-${i}`] || 99);
             const t1HoleScore = Math.min(...t1Scores); // Scramble best score
             
             const t2Scores = t2Team.playerIds.map(pid => scores[`${displayedRound.id}-${pid}-${i}`] || 99);
             const t2HoleScore = Math.min(...t2Scores);
             
             // For stroke play, lower is better. 
             // If T1 < T2, T1 gains. 
             const diff = t2HoleScore - t1HoleScore; // Positive if T1 is lower (better)
             cumulativeScoreDiff += diff;
        }

        // Convert cumulative diff to probability
        // Heuristic: Each point/stroke diff swings prob by ~5-10%?
        // Let's use a simple sigmoid-ish clamp.
        // 50 + (diff * 10)
        
        let newProb = 50 + (cumulativeScoreDiff * 10);
        newProb = Math.max(5, Math.min(95, newProb)); // Clamp 5-95
        
        data.push({
            hole: i,
            t1: newProb,
            t2: 100 - newProb,
            label: `Hole ${i}`
        });
    }
    
    // If no holes played, maybe show projected flatline?
    // Just return what we have.
    return data;
  };

  const winProbData = calculateWinProbability();
  const lastDataPoint = winProbData[winProbData.length - 1];
  const currentT1Prob = lastDataPoint && !isNaN(lastDataPoint.t1) ? lastDataPoint.t1 : 50;
  const currentT2Prob = lastDataPoint && !isNaN(lastDataPoint.t2) ? lastDataPoint.t2 : 50;

  const [expandedLeaderboard, setExpandedLeaderboard] = useState(false);
  const [expandedMiniGames, setExpandedMiniGames] = useState(false);
  const [selectedHistoryRound, setSelectedHistoryRound] = useState<typeof rounds[0] | null>(null);
  const [showAllRoundsModal, setShowAllRoundsModal] = useState(false);

  // --- Recent Rounds Logic ---
  const completedRounds = rounds.filter(r => roundStatus[r.id] === 'completed').reverse();
  const allRoundsForHistory = [...rounds].sort((a, b) => {
    const statusOrder = { completed: 0, active: 1, pending: 2 };
    const sa = statusOrder[roundStatus[a.id] as keyof typeof statusOrder] ?? 2;
    const sb = statusOrder[roundStatus[b.id] as keyof typeof statusOrder] ?? 2;
    return sa - sb;
  });
  const [showAllHistory, setShowAllHistory] = useState(false);
  const visibleHistory = showAllHistory ? completedRounds : completedRounds.slice(0, 3);

  const getPlayerRoundTotal = (roundId: string, playerId: string, numHoles: number = 18) => {
    let total = 0;
    let hasAnyScore = false;
    for (let h = 1; h <= numHoles; h++) {
      const s = scores[`${roundId}-${playerId}-${h}`];
      if (s !== undefined) { total += s; hasAnyScore = true; }
    }
    return hasAnyScore ? total : 0;
  };

  const getCourseName = (courseId: string) => {
    const course = MOCK_COURSES.find(c => c.id === courseId);
    return course?.name || courseId;
  };

  const getRoundPar = (courseId: string) => {
    const course = MOCK_COURSES.find(c => c.id === courseId);
    if (!course) return 72;
    return course.holes.reduce((sum, h) => sum + h.par, 0);
  };

  return (
      <Layout>
          <div className="min-h-screen bg-slate-50 pb-20">
            
            {/* Header */}
            <div className="bg-primary p-4 shadow-sm border-b border-primary/10 flex justify-between items-center sticky top-0 z-10 text-primary-foreground">
                <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
                    <DialogTrigger asChild>
                        <div className="flex items-center gap-3 cursor-pointer group" data-testid="button-open-profile">
                            <div className="relative">
                                <Avatar className="h-16 w-16 border-2 border-primary-foreground/20 transition-transform group-hover:scale-105">
                                    <AvatarImage src={currentUser?.image} alt={currentUser?.name || ''} className="object-cover" />
                                    <AvatarFallback className="bg-primary-foreground/10 text-primary-foreground font-bold text-xl">
                                        {(currentUser?.name || '').substring(0, 2).toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                            </div>

                            <div className="text-left">
                                <div className="font-bold text-sm text-primary-foreground leading-tight mb-1">{currentUser?.name || ''}</div>
                                <span className="text-[10px] font-bold text-primary-foreground/90 uppercase tracking-wide group-hover:underline group-hover:text-white">
                                    Profile
                                </span>
                            </div>
                        </div>
                    </DialogTrigger>
                    <DialogContent className="max-w-3xl h-[90vh] p-0">
                         <ProfileView />
                    </DialogContent>
                </Dialog>

                <h1 className="text-2xl font-black text-primary-foreground">A Golf App</h1>
            </div>

            <div className="p-4 space-y-6">
            
            {/* Recent Rounds - Above Active Game */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                 <div className="flex items-center gap-2">
                   <History size={18} className="text-accent-foreground" />
                   <h2 className="text-lg font-serif font-semibold">Recent Rounds</h2>
                 </div>
                 {completedRounds.length > 3 && (
                    <Button variant="ghost" size="sm" onClick={() => setShowAllHistory(!showAllHistory)} className="text-xs h-6">
                        {showAllHistory ? 'Show Less' : 'View All'}
                    </Button>
                 )}
              </div>
              <Card className="overflow-hidden border-border shadow-sm group hover:shadow-md transition-all">
                 <CardContent className="p-0">
                     {/* Green Header */}
                     <div className="bg-primary p-4 flex justify-between items-center text-primary-foreground">
                        <div className="font-bold text-lg">History</div>
                        <button 
                          onClick={() => setShowAllRoundsModal(true)}
                          className="text-sm font-medium text-primary-foreground/90 hover:text-primary-foreground transition-colors"
                          data-testid="button-show-all-rounds"
                        >
                          Show all
                        </button>
                     </div>
                     
                     <div className="divide-y divide-border bg-card">
                        {visibleHistory.length > 0 ? (
                            visibleHistory.map(round => {
                                const myTotal = currentUser ? getPlayerRoundTotal(round.id, currentUser.id) : 0;
                                const par = getRoundPar(round.courseId);
                                const diff = myTotal - par;
                                const diffStr = diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
                                return (
                                <div key={round.id} className="p-4 flex justify-between items-center hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => setSelectedHistoryRound(round)} data-testid={`history-round-${round.id}`}>
                                    <div>
                                        <div className="font-bold text-sm">{getCourseName(round.courseId)}</div>
                                        <div className="text-xs text-muted-foreground flex items-center gap-1">
                                            <Calendar size={10} />
                                            {round.gameType}
                                        </div>
                                    </div>
                                    <div className="text-right flex items-center gap-2">
                                        {myTotal > 0 && (
                                          <div>
                                            <div className="font-bold text-sm">{myTotal}</div>
                                            <div className={cn("text-xs font-medium", diff < 0 ? "text-red-500" : diff > 0 ? "text-blue-600" : "text-muted-foreground")}>{diffStr}</div>
                                          </div>
                                        )}
                                        <ChevronRight size={16} className="text-muted-foreground" />
                                    </div>
                                </div>
                                );
                            })
                        ) : (
                            <div className="p-8 flex flex-col items-center justify-center text-center space-y-2">
                                <div className="bg-secondary/50 p-3 rounded-full">
                                    <History className="w-6 h-6 text-muted-foreground opacity-50" />
                                </div>
                                <p className="text-sm font-medium text-muted-foreground">No completed rounds yet</p>
                                <p className="text-xs text-muted-foreground/70">Complete your first round to see history here.</p>
                            </div>
                        )}
                     </div>
                 </CardContent>
              </Card>
            </div>

            {/* Dev: Load Simulation when no tournament */}
            {import.meta.env.DEV && tournamentSetup.status !== 'active' && (
                <Button
                    variant="outline"
                    className="w-full border-dashed border-2 h-12 gap-2 text-muted-foreground"
                    onClick={handleToggleSimulation}
                    disabled={restoringSnapshot}
                    data-testid="button-load-simulation"
                >
                    {restoringSnapshot ? <Loader2 size={16} className="animate-spin" /> : <Database size={16} />}
                    Load Test Simulation
                </Button>
            )}

            {/* Active Tournament Box */}
            {tournamentSetup.status === 'active' && (
               <div className="space-y-2 mb-6">
                   {/* Header */}
                   <div className="bg-primary rounded-t-xl p-4 shadow-sm">
                       <div className="flex justify-between items-center">
                           <div className="flex items-center gap-2 text-primary-foreground">
                                <Trophy size={20} className="text-yellow-300 fill-yellow-300" />
                                <h2 className="font-bold text-lg">Active Tournament</h2>
                           </div>
                           <div className="flex items-center gap-1">
                               {import.meta.env.DEV && (
                                   <Button
                                       size="icon"
                                       variant="ghost"
                                       className="h-8 w-8 text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10"
                                       onClick={handleToggleSimulation}
                                       disabled={restoringSnapshot}
                                       title={isSimulationLoaded ? "Clear Simulation" : "Load Simulation"}
                                       data-testid="button-toggle-simulation"
                                   >
                                       {restoringSnapshot ? <Loader2 size={18} className="animate-spin" /> : <Database size={18} />}
                                   </Button>
                               )}
                               <Link href="/play/tournament-rounds">
                                   <Button size="icon" variant="ghost" className="h-8 w-8 text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10">
                                       <Settings size={18} />
                                   </Button>
                               </Link>
                           </div>
                       </div>
                       <div className="text-primary-foreground/80 text-sm font-semibold mt-1">
                           {tournamentSetup.eventName || 'Championship'}
                       </div>
                   </div>

                   {/* Content Box */}
                   <Card className="rounded-t-none rounded-b-xl border-t-0 shadow-sm mt-0 border-primary/20 relative overflow-hidden">
                       
                       {/* Finalize Tournament Overlay */}
                       {(() => {
                           const totalRounds = parseInt(tournamentSetup.rounds || '0');
                           const allRoundsComplete = Array.from({ length: totalRounds }).every((_, idx) => {
                               const round = rounds[idx];
                               if (!round) return false;
                               const rId = round.id;
                               if (roundStatus[rId] === 'completed' || round.status === 'completed') return true;
                               
                               const participatingPlayerIds = teams.flatMap(t => t.playerIds);
                               const playersToCheck = participatingPlayerIds.length > 0 ? participatingPlayerIds : players.map(p => p.id);
                               return playersToCheck.every(pid => scores[`${rId}-${pid}-18`] !== undefined);
                           });

                           if (allRoundsComplete && totalRounds > 0) {
                               return (
                                   <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-20 flex items-center justify-center p-6 animate-in fade-in duration-500">
                                       <Button 
                                            size="lg" 
                                            className="w-full max-w-xs h-16 text-lg font-black shadow-2xl animate-bounce hover:scale-105 transition-transform bg-gradient-to-r from-yellow-400 to-amber-500 text-yellow-950 border-2 border-yellow-200"
                                            onClick={() => setTournamentResultOpen(true)}
                                       >
                                           <Trophy className="mr-2 h-6 w-6" />
                                           Finalize Tournament
                                       </Button>
                                   </div>
                               );
                           }
                           return null;
                       })()}

                       <CardContent className="p-0 divide-y divide-border">
                           {Array.from({ length: parseInt(tournamentSetup.rounds || '0') }).map((_, idx) => {
                               const roundNum = idx + 1;
                               const round = rounds[idx];
                               const rId = round?.id || `r${roundNum}`;
                               const status = roundStatus[rId] || round?.status;
                               const isActive = status === 'active';
                               const isCompleted = status === 'completed';
                               const isExpanded = expandedRoundId === rId;
                               const roundPairingsData = pairings[rId] || [];
                               const course = MOCK_COURSES.find(c => c.id === round?.courseId);
                               const gameType = round?.gameType || tournamentSetup.roundConfigs?.[idx] || 'Stroke Play';

                               const isScoresComplete = (() => {
                                   const participatingPlayerIds = teams.flatMap(t => t.playerIds);
                                   const playersToCheck = participatingPlayerIds.length > 0 ? participatingPlayerIds : players.map(p => p.id);
                                   if (playersToCheck.length === 0) return false;
                                   return playersToCheck.every(pid => scores[`${rId}-${pid}-18`] !== undefined);
                               })();

                               return (
                                   <div key={rId} className={cn(
                                       "flex flex-col transition-colors",
                                       isActive ? "bg-primary/5" : ""
                                   )}>
                                       <div
                                           className={cn(
                                               "p-4 flex justify-between items-center cursor-pointer hover:bg-secondary/30 transition-colors",
                                               isExpanded && "border-b border-border"
                                           )}
                                           onClick={() => setExpandedRoundId(isExpanded ? null : rId)}
                                           data-testid={`round-row-${rId}`}
                                       >
                                           <div className="flex items-center gap-3">
                                                <div className={cn(
                                                    "h-8 w-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0",
                                                    isActive ? "bg-primary text-primary-foreground" :
                                                    isCompleted ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                                                )}>
                                                    {roundNum}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-sm">Round {roundNum}</div>
                                                    <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                                                        <span>{gameType}</span>
                                                        {course && <><span>·</span><span>{course.name}</span></>}
                                                    </div>
                                                </div>
                                           </div>

                                           <div className="flex items-center gap-2">
                                               <div className="text-sm font-medium">
                                                   {isActive && !isScoresComplete && (
                                                       <span className="text-amber-600 flex items-center gap-1.5 animate-pulse">
                                                           <Loader2 size={14} className="animate-spin" />
                                                           In Progress
                                                       </span>
                                                   )}
                                                   {isActive && isScoresComplete && (
                                                       <span className="text-primary font-bold flex items-center gap-1.5">
                                                           <CheckCircle size={14} className="fill-primary/20" />
                                                           Complete
                                                       </span>
                                                   )}
                                                   {isCompleted && (
                                                       <span className="text-muted-foreground flex items-center gap-1.5">
                                                           <CheckCircle size={14} />
                                                           Finished
                                                       </span>
                                                   )}
                                                   {!isActive && !isCompleted && (
                                                       (() => {
                                                           const prevRound = idx > 0 ? rounds[idx - 1] : null;
                                                           const prevRoundStatus = prevRound ? (roundStatus[prevRound.id] || prevRound.status) : null;
                                                           const isNextUp = idx === 0 || prevRoundStatus === 'completed' || prevRoundStatus === 'active';
                                                           if (isNextUp && isTournamentCreator) {
                                                               return (
                                                                   <Button
                                                                       size="sm"
                                                                       className="h-7 text-xs gap-1 font-bold animate-pulse"
                                                                       onClick={(e) => {
                                                                           e.stopPropagation();
                                                                           startRound(rId);
                                                                           setActiveRoundId(rId);
                                                                           setLocation('/scorecard');
                                                                       }}
                                                                   >
                                                                       <Play size={10} className="fill-current" />
                                                                       Start
                                                                   </Button>
                                                               );
                                                           } else if (isNextUp) {
                                                               return <span className="text-amber-600 text-xs font-medium">Pending Start</span>;
                                                           }
                                                           return <span className="text-muted-foreground opacity-50">Pending</span>;
                                                       })()
                                                   )}
                                               </div>
                                               <ChevronDown size={16} className={cn(
                                                   "text-muted-foreground transition-transform",
                                                   isExpanded && "rotate-180"
                                               )} />
                                           </div>
                                       </div>

                                       {isExpanded && round && (
                                           <div className="px-4 pb-4 pt-2 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
                                               {(gameType === '2v2' || gameType === 'Two Ball') && roundPairingsData.length > 0 && (
                                                   <div className="space-y-2">
                                                       <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Matchups</p>
                                                       {roundPairingsData.map((match: any, mIdx: number) => {
                                                           const statusData = calculateMatchStatus(match, round, scores);
                                                           const t1Team = teams.find(t => match.team1PlayerIds.some((id: string) => t.playerIds.includes(id)));
                                                           const t2Team = teams.find(t => match.team2PlayerIds.some((id: string) => t.playerIds.includes(id)));

                                                           return (
                                                               <div key={mIdx} className="bg-secondary/20 rounded-lg border border-border overflow-hidden">
                                                                   <div className="p-3 space-y-2">
                                                                       <div className="flex items-center justify-between">
                                                                           <div className="flex items-center gap-2 flex-1 min-w-0">
                                                                               <div className="flex -space-x-1.5">
                                                                                   {match.team1PlayerIds.map((pid: string) => {
                                                                                       const p = players.find(pl => pl.id === pid);
                                                                                       return p ? <PlayerAvatar key={pid} playerId={pid} name={p.name} avatar={p.avatar} image={p.image} size="xs" className="ring-2 ring-card" /> : null;
                                                                                   })}
                                                                               </div>
                                                                               <span className="text-xs font-bold truncate">{t1Team?.name || 'Team 1'}</span>
                                                                           </div>
                                                                           <div className={cn(
                                                                               "px-2 py-0.5 rounded text-xs font-bold mx-2 shrink-0",
                                                                               statusData.status === 't1' ? "bg-primary/10 text-primary" :
                                                                               statusData.status === 't2' ? "bg-red-500/10 text-red-600" :
                                                                               "bg-muted text-muted-foreground"
                                                                           )}>
                                                                               {statusData.holesPlayed === 0 ? 'VS' :
                                                                                statusData.status === 'tied' ? `AS THRU ${statusData.holesPlayed}` :
                                                                                statusData.status === 't1' ? `${statusData.diff} UP` : `${statusData.diff} DN`}
                                                                           </div>
                                                                           <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                                                                               <span className="text-xs font-bold truncate">{t2Team?.name || 'Team 2'}</span>
                                                                               <div className="flex -space-x-1.5">
                                                                                   {match.team2PlayerIds.map((pid: string) => {
                                                                                       const p = players.find(pl => pl.id === pid);
                                                                                       return p ? <PlayerAvatar key={pid} playerId={pid} name={p.name} avatar={p.avatar} image={p.image} size="xs" className="ring-2 ring-card" /> : null;
                                                                                   })}
                                                                               </div>
                                                                           </div>
                                                                       </div>
                                                                       {statusData.holesPlayed > 0 && (
                                                                           <div className="text-[10px] text-center text-muted-foreground">
                                                                               {isCompleted ? `Final · ${statusData.holesPlayed} holes` : `Thru ${statusData.holesPlayed} holes`}
                                                                           </div>
                                                                       )}
                                                                   </div>
                                                               </div>
                                                           );
                                                       })}
                                                   </div>
                                               )}

                                               {gameType === 'Captains Choice' && teams.length >= 2 && (
                                                   <div className="space-y-2">
                                                       <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Team Scores (Best Ball)</p>
                                                       {teams.map((team, tIdx) => {
                                                           let teamTotal = 0;
                                                           let holesPlayed = 0;
                                                           let coursePar = 0;
                                                           if (course) {
                                                               course.holes.forEach(h => {
                                                                   const playerScores = team.playerIds
                                                                       .map((pid: string) => scores[`${rId}-${pid}-${h.number}`])
                                                                       .filter((s: any) => s !== undefined);
                                                                   if (playerScores.length > 0) {
                                                                       teamTotal += Math.min(...playerScores);
                                                                       holesPlayed++;
                                                                       coursePar += h.par;
                                                                   }
                                                               });
                                                           }
                                                           const diff = teamTotal - coursePar;
                                                           const diffDisplay = holesPlayed === 0 ? '-' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;

                                                           return (
                                                               <div key={team.id} className="bg-secondary/20 rounded-lg border border-border p-3">
                                                                   <div className="flex items-center justify-between">
                                                                       <div className="flex items-center gap-2">
                                                                           <span className="font-mono text-xs font-bold text-muted-foreground w-4">{tIdx + 1}</span>
                                                                           <span className="text-sm font-bold">{team.name}</span>
                                                                           <div className="flex -space-x-1 ml-1">
                                                                               {team.playerIds.map((pid: string) => {
                                                                                   const p = players.find(pl => pl.id === pid);
                                                                                   return p ? <PlayerAvatar key={pid} playerId={pid} name={p.name} avatar={p.avatar} image={p.image} size="xs" className="ring-2 ring-card" /> : null;
                                                                               })}
                                                                           </div>
                                                                       </div>
                                                                       <div className="text-right">
                                                                           <span className={cn("text-sm font-bold", diff < 0 ? "text-red-500" : diff > 0 ? "text-foreground" : "text-muted-foreground")}>{diffDisplay}</span>
                                                                           {holesPlayed > 0 && <span className="text-[10px] text-muted-foreground ml-1">({teamTotal})</span>}
                                                                       </div>
                                                                   </div>
                                                                   {holesPlayed > 0 && (
                                                                       <div className="text-[10px] text-muted-foreground mt-1">
                                                                           {isCompleted ? `Final · ${holesPlayed} holes` : `Thru ${holesPlayed} holes`}
                                                                       </div>
                                                                   )}
                                                               </div>
                                                           );
                                                       })}
                                                   </div>
                                               )}

                                               {gameType === 'Stroke Play' && (
                                                   <div className="space-y-2">
                                                       <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Players</p>
                                                       {players.map(player => {
                                                           let total = 0, holesPlayed = 0, coursePar = 0;
                                                           if (course) {
                                                               course.holes.forEach(h => {
                                                                   const s = scores[`${rId}-${player.id}-${h.number}`];
                                                                   if (s !== undefined) { total += s; holesPlayed++; coursePar += h.par; }
                                                               });
                                                           }
                                                           const diff = total - coursePar;
                                                           const diffDisplay = holesPlayed === 0 ? '-' : diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
                                                           return (
                                                               <div key={player.id} className="flex items-center justify-between p-2 bg-secondary/20 rounded-lg border border-border">
                                                                   <div className="flex items-center gap-2">
                                                                       <PlayerAvatar playerId={player.id} name={player.name} avatar={player.avatar} image={player.image} size="sm" />
                                                                       <span className="text-xs font-bold">{player.name}</span>
                                                                   </div>
                                                                   <div className="text-right">
                                                                       <span className={cn("text-sm font-bold", diff < 0 ? "text-red-500" : "text-foreground")}>{diffDisplay}</span>
                                                                       {holesPlayed > 0 && <span className="text-[10px] text-muted-foreground ml-1">({total})</span>}
                                                                   </div>
                                                               </div>
                                                           );
                                                       })}
                                                   </div>
                                               )}

                                               {isActive && isScoresComplete && idx < parseInt(tournamentSetup.rounds) - 1 && isTournamentCreator && (() => {
                                                   const nextRound = rounds[idx + 1];
                                                   const nextStatus = nextRound ? (roundStatus[nextRound.id] || nextRound.status) : undefined;
                                                   return !nextStatus || nextStatus === 'pending';
                                               })() && (
                                                   <div className="pt-1">
                                                       <Button
                                                           className="w-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-md"
                                                           size="sm"
                                                           onClick={() => handleStartNextRound(roundNum)}
                                                       >
                                                           Start Round {roundNum + 1}
                                                           <ChevronRight size={16} className="ml-1" />
                                                       </Button>
                                                   </div>
                                               )}
                                           </div>
                                       )}
                                   </div>
                               );
                           })}
                       </CardContent>
                   </Card>
               </div>
            )}

            {/* Team Leaderboard (Points) - Only show if Teams are Setup */}
            {teams.length > 0 && (tournamentSetup.status === 'active' || (displayedRound && pairings[displayedRound.id]?.length > 0)) && (
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                   <Users size={18} className="text-accent-foreground" />
                   <h2 className="text-lg font-serif font-semibold">Team Standings</h2>
                </div>
              </div>
              <Card className="border-border shadow-sm bg-white/80 backdrop-blur-sm">
                <CardContent className="p-0 divide-y divide-border">
                  {sortedTeams.map((team, index) => {
                    const pointsBehind = leaderPoints - team.points;
                    return (
                      <div key={team.id} className="flex items-center justify-between p-3">
                        <div className="flex items-center gap-3">
                          <div className="font-mono text-xs font-bold text-muted-foreground w-4 text-center">{index + 1}</div>
                          <div>
                            <span className="text-sm font-bold text-foreground block">{team.name}</span>
                            <div className="flex -space-x-1 mt-1">
                               {team.playerIds.map(pid => {
                                  const p = players.find(pl => pl.id === pid);
                                  return p ? (
                                    <PlayerAvatar key={pid} playerId={pid} name={p.name} avatar={p.avatar} size="xs" className="h-4 w-4 border border-white" />
                                  ) : null;
                               })}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-sm">
                          <span className="font-bold text-foreground">{team.points}</span>
                          <span className="text-muted-foreground text-xs w-8 text-right">
                             pts
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
              <p className="text-[10px] text-muted-foreground text-right px-2">
                Points: Match Wins (1pt/win, 0.5pts/tie)
              </p>
            </div>
            )}

            {/* Games Summary Box */}
            <div className="space-y-4">
                 <Card className="overflow-hidden">
                    <CardContent className="p-0">
                        <div className="bg-primary p-4 flex justify-between items-center text-primary-foreground">
                            <div className="flex items-center gap-2">
                                <Trophy size={24} className="text-accent" />
                                <h2 className="text-lg font-bold text-primary-foreground">Games Summary</h2>
                            </div>
                        </div>
                        
                        <div className="space-y-4 p-6">
                            {/* Game Types */}
                            <div>
                                <h3 className="text-sm font-bold text-primary mb-2 flex items-center gap-1">
                                    <Calendar size={14} /> Game Types
                                </h3>
                                <div className="grid gap-2">
                                    <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                                    <div className="flex justify-between items-baseline mb-1">
                                        <span className="text-sm font-bold">2v2 Matches</span>
                                        <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Points</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        1 point available for each pairing. The pair with the lowest combined score wins a point for their team.
                                        <br/><span className="font-medium text-foreground">Win: 1pt | Tie: 0.5pts</span>
                                    </p>
                                    </div>
                                    <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                                    <div className="flex justify-between items-baseline mb-1">
                                        <span className="text-sm font-bold">Two Ball</span>
                                        <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Points</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        Best score of the pair counts against the best score of the opposing pair.
                                        <br/><span className="font-medium text-foreground">Win: 1pt | Tie: 0.5pts</span>
                                    </p>
                                    </div>
                                    <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                                    <div className="flex justify-between items-baseline mb-1">
                                        <span className="text-sm font-bold">Singles</span>
                                        <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Points</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        Head-to-head 1v1 matches. Lowest score wins the match.
                                        <br/><span className="font-medium text-foreground">Win: 1pt | Tie: 0.5pts</span>
                                    </p>
                                    </div>
                                    <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                                    <div className="flex justify-between items-baseline mb-1">
                                        <span className="text-sm font-bold">Captains Choice</span>
                                        <span className="text-[10px] bg-orange-500/10 text-orange-600 px-1.5 py-0.5 rounded-full font-bold">Scramble</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        4-player Scramble. All players tee off, pick best shot, play from there.
                                        <br/><span className="font-medium text-foreground">Win: 1pt (Lowest Team Score) | Tie: 0.5pts</span>
                                    </p>
                                    </div>
                                    <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                                    <div className="flex justify-between items-baseline mb-1">
                                        <span className="text-sm font-bold">Stroke Play</span>
                                        <span className="text-[10px] bg-purple-500/10 text-purple-600 px-1.5 py-0.5 rounded-full font-bold">Individual</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        Standard individual play. Every shot counts.
                                        <br/><span className="font-medium text-foreground">No Team Points Awarded</span>
                                    </p>
                                    </div>
                                </div>
                            </div>
            
                            {/* Mini Games */}
                            <div>
                                <h3 className="text-sm font-bold text-accent-foreground mb-2 flex items-center gap-1">
                                    <Target size={14} /> Mini Games Breakdown
                                </h3>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="bg-secondary/30 p-2 rounded-md border border-border/50 flex flex-col justify-between">
                                    <span className="text-xs font-bold text-foreground">Longest Drive</span>
                                    <div className="flex justify-between items-end mt-1">
                                        <span className="text-[10px] text-muted-foreground">Par 5s Only</span>
                                        <span className="text-sm font-bold text-green-600">+1.0</span>
                                    </div>
                                    </div>
                                    <div className="bg-secondary/30 p-2 rounded-md border border-border/50 flex flex-col justify-between">
                                    <span className="text-xs font-bold text-foreground">Closest to Pin</span>
                                    <div className="flex justify-between items-end mt-1">
                                        <span className="text-[10px] text-muted-foreground">Par 3s Only</span>
                                        <span className="text-sm font-bold text-green-600">+3.0</span>
                                    </div>
                                    </div>
                                    <div className="bg-red-50 p-2 rounded-md border border-red-100 flex flex-col justify-between">
                                    <div className="flex justify-between items-start">
                                        <span className="text-xs font-bold text-red-900">Lost Ball</span>
                                        <span className="text-sm font-bold text-red-600">-0.25</span>
                                    </div>
                                    <span className="text-[10px] text-red-700/70 mt-0.5">Penalty per ball</span>
                                    </div>
                                    <div className="bg-green-50 p-2 rounded-md border border-green-100 flex flex-col justify-between">
                                    <div className="flex justify-between items-start">
                                        <span className="text-xs font-bold text-green-900">Betting</span>
                                        <span className="text-sm font-bold text-green-600">Custom</span>
                                    </div>
                                    <span className="text-[10px] text-green-700/70 mt-0.5">Let's Gamble</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                 </Card>
            </div>

            {/* Tournament Results Dialog */}
            <Dialog open={tournamentResultOpen} onOpenChange={setTournamentResultOpen}>
                <DialogContent className="max-w-md bg-gradient-to-b from-background to-secondary/20 border-primary/20 max-h-[90vh] overflow-y-auto">
                    <div className="text-center space-y-4 pt-4">
                         <div className="mx-auto bg-yellow-100 p-4 rounded-full w-20 h-20 flex items-center justify-center border-4 border-yellow-200 shadow-xl animate-in zoom-in duration-500">
                             <Trophy className="w-10 h-10 text-yellow-600 fill-yellow-600" />
                         </div>
                         <div>
                             <h2 className="text-3xl font-black tracking-tight text-foreground">Tournament Complete!</h2>
                             <p className="text-muted-foreground font-medium">{tournamentSetup.eventName || 'Championship'}</p>
                         </div>

                         {/* Calculate & Display Results */}
                         {(() => {
                             // Determine Winning Team using the calculated teamPoints (which includes points property)
                             // We need to ensure we use teamPoints variable calculated in the component scope
                             // However, teamPoints might not be sorted. Let's find the one with max points.
                             
                             // Re-calculate points here to be safe and explicit within this closure if needed, 
                             // OR just access teamPoints if it's in scope.
                             // teamPoints is defined in the component body.
                             
                             // Sort teams by points
                             const rankedTeams = [...teamPoints].sort((a, b) => b.points - a.points);
                             const winningTeam = rankedTeams[0];
                             const isTie = rankedTeams.every(t => t.points === winningTeam.points);
                             
                             // Mini Game Winners (Mock Logic or Real Logic if implemented)
                             // For mockup, let's grab active mini games
                             const activeMiniGames = Object.entries(miniGameSettings || {}).flatMap(([rid, setting]) => 
                                 Object.entries(setting?.games || {}).filter(([_, g]) => g.enabled).map(([gid, g]) => ({ rid, gid, ...g }))
                             );
                             
                             return (
                                 <div className="space-y-6 py-4">
                                     <div className="bg-card border border-border/50 rounded-xl p-6 shadow-sm relative overflow-hidden">
                                         <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50"></div>
                                         <div className="text-sm uppercase tracking-widest font-bold text-muted-foreground mb-2">Winning Team</div>
                                         <div className="text-4xl font-black text-primary mb-1">
                                             {isTie ? 'Draw!' : winningTeam.name}
                                         </div>
                                         {!isTie && <div className="text-lg font-medium text-foreground/80">{winningTeam.points} Points</div>}
                                     </div>

                                     {/* Mini Game Winners - Simplified for Mockup */}
                                     <div className="grid grid-cols-2 gap-3">
                                         <Button variant="outline" className="h-auto py-3 flex flex-col gap-1 border-primary/20 hover:bg-primary/5">
                                             <Target className="h-5 w-5 text-primary mb-1" />
                                             <span className="font-bold text-sm">Mini Games</span>
                                             <span className="text-[10px] text-muted-foreground">View Winners</span>
                                         </Button>
                                         <Button variant="outline" className="h-auto py-3 flex flex-col gap-1 border-primary/20 hover:bg-primary/5">
                                             <Users className="h-5 w-5 text-primary mb-1" />
                                             <span className="font-bold text-sm">MVP</span>
                                             <span className="text-[10px] text-muted-foreground">Player Stats</span>
                                         </Button>
                                     </div>

                                     <Button 
                                        size="lg" 
                                        className="w-full font-bold text-lg shadow-lg shadow-primary/20"
                                        onClick={() => {
                                            // Construct history item
                                            const historyItem = {
                                                id: `tourney-${Date.now()}`,
                                                name: tournamentSetup.eventName || 'Championship',
                                                date: Date.now(),
                                                winner: { 
                                                    type: 'team' as const, 
                                                    name: isTie ? 'Draw' : winningTeam.name, 
                                                    score: winningTeam.points, 
                                                    id: winningTeam.id 
                                                },
                                                miniGameWinners: {
                                                    // Mock Data for now as calculating real winners requires complex logic over all rounds
                                                    'longest-drive': { winner: 'Hunter Tweed', value: '315 yds' },
                                                    'closest-pin': { winner: 'Brian Tweed', value: '4 ft 2 in' }
                                                },
                                                rounds: rounds.slice(0, parseInt(tournamentSetup.rounds || '0')).map(r => ({
                                                    name: r.name,
                                                    course: MOCK_COURSES.find(c => c.id === r.courseId)?.name || 'Unknown',
                                                    winner: 'Team 1' // Mock
                                                }))
                                            };
                                            
                                            // Save to history
                                            archiveTournament(historyItem);
                                            
                                            // Reset Tournament Status or redirect
                                            setTournamentSetup(prev => ({ ...prev, status: 'completed' }));
                                            setTournamentResultOpen(false);
                                            
                                            // Optional: Navigate to history page
                                            setLocation('/round-history');
                                        }}
                                     >
                                         Save & Close
                                     </Button>
                                 </div>
                             );
                         })()}
                    </div>
                </DialogContent>
            </Dialog>
            </div>

          </div>

          {/* All Rounds Modal */}
          {showAllRoundsModal && (
            <div className="fixed inset-0 z-50" style={{ touchAction: 'auto' }}>
              <div className="absolute inset-0 bg-black/80 animate-in fade-in-0" onClick={() => setShowAllRoundsModal(false)} />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-lg bg-background rounded-lg shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95">
                <div className="flex flex-col max-h-[85vh]">
                  <div className="bg-primary p-4 text-primary-foreground shrink-0 relative flex items-center justify-between">
                    <div>
                      <h2 className="font-serif font-bold text-lg">All Rounds</h2>
                      <div className="text-xs opacity-80">{allRoundsForHistory.length} round{allRoundsForHistory.length !== 1 ? 's' : ''}</div>
                    </div>
                    <button onClick={() => setShowAllRoundsModal(false)} className="text-primary-foreground/70 hover:text-primary-foreground p-1">
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto divide-y divide-border bg-card">
                    {allRoundsForHistory.length > 0 ? (
                      allRoundsForHistory.map(round => {
                        const myTotal = currentUser ? getPlayerRoundTotal(round.id, currentUser.id) : 0;
                        const par = getRoundPar(round.courseId);
                        const diff = myTotal - par;
                        const diffStr = diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
                        const status = roundStatus[round.id];
                        return (
                          <div 
                            key={round.id} 
                            className="p-4 flex justify-between items-center hover:bg-muted/30 transition-colors cursor-pointer" 
                            onClick={() => {
                              setShowAllRoundsModal(false);
                              setSelectedHistoryRound(round);
                            }}
                            data-testid={`all-rounds-${round.id}`}
                          >
                            <div>
                              <div className="font-bold text-sm">{getCourseName(round.courseId)}</div>
                              <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                                <Calendar size={10} />
                                <span>{round.gameType}</span>
                                {status && status !== 'completed' && (
                                  <span className={cn(
                                    "ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase",
                                    status === 'active' ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"
                                  )}>
                                    {status === 'active' ? 'In Progress' : 'Pending'}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-right flex items-center gap-2">
                              {myTotal > 0 && (
                                <div>
                                  <div className="font-bold text-sm">{myTotal}</div>
                                  <div className={cn("text-xs font-medium", diff < 0 ? "text-red-500" : diff > 0 ? "text-blue-600" : "text-muted-foreground")}>{diffStr}</div>
                                </div>
                              )}
                              <ChevronRight size={16} className="text-muted-foreground" />
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-8 flex flex-col items-center justify-center text-center space-y-2">
                        <div className="bg-secondary/50 p-3 rounded-full">
                          <History className="w-6 h-6 text-muted-foreground opacity-50" />
                        </div>
                        <p className="text-sm font-medium text-muted-foreground">No rounds yet</p>
                        <p className="text-xs text-muted-foreground/70">Start a round to see it here.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Round History Scorecard Detail - Custom Modal (no Radix Dialog to block scrolling) */}
          {selectedHistoryRound && (() => {
            const course = MOCK_COURSES.find(c => c.id === selectedHistoryRound.courseId);
            if (!course) return null;
            const roundPlayers = selectedHistoryRound.playerIds?.length 
              ? players.filter(p => selectedHistoryRound.playerIds!.includes(p.id))
              : players;
            const totalPar = course.holes.reduce((s, h) => s + h.par, 0);

            return (
              <div className="fixed inset-0 z-50" style={{ touchAction: 'auto' }}>
                <div className="absolute inset-0 bg-black/80 animate-in fade-in-0" onClick={() => setSelectedHistoryRound(null)} />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-lg bg-background rounded-lg shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95">
                  <div className="flex flex-col max-h-[85vh]">
                    <div className="bg-emerald-700 p-4 text-white shrink-0 relative">
                      <h2 className="font-serif font-bold text-lg text-white">{course.name}</h2>
                      <div className="text-xs opacity-80 flex items-center gap-2">
                        <span>{selectedHistoryRound.gameType}</span>
                        <span>•</span>
                        <span>Par {totalPar}</span>
                      </div>
                      <button onClick={() => setSelectedHistoryRound(null)} className="absolute right-3 top-3 text-white/70 hover:text-white p-1">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-3">
                      {roundPlayers.map(player => {
                        let roundTotal = 0;
                        let roundScoreToPar = 0;
                        let holesPlayedInRound = 0;

                        course.holes.forEach(h => {
                          const score = scores[`${selectedHistoryRound.id}-${player.id}-${h.number}`];
                          if (score !== undefined) {
                            roundTotal += score;
                            roundScoreToPar += (score - h.par);
                            holesPlayedInRound++;
                          }
                        });

                        const scoreToParDisplay = holesPlayedInRound === 0 ? '-' : (roundScoreToPar === 0 ? 'E' : (roundScoreToPar > 0 ? `+${roundScoreToPar}` : roundScoreToPar));

                        return (
                          <div key={player.id} className="space-y-1.5">
                            <div className="flex items-center justify-between px-1">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                                  {player.name.split(' ').map(w => w[0]).join('')}
                                </div>
                                <span className="text-xs font-bold">{player.name}</span>
                              </div>
                              <span className={cn("text-xs font-bold", roundScoreToPar < 0 ? "text-red-500" : roundScoreToPar > 0 ? "text-foreground" : "text-muted-foreground")}>
                                {scoreToParDisplay}
                              </span>
                            </div>
                            <div className="bg-green-50 border border-green-200 p-2 rounded-lg">
                              <div className="flex items-center">
                                <div className="flex flex-col justify-center items-center px-3 border-r border-green-200 shrink-0 min-w-[60px]">
                                  <span className="text-[10px] text-green-800 font-semibold uppercase tracking-wider">Score</span>
                                  <span className="text-lg font-bold text-foreground">
                                    {roundTotal > 0 ? roundTotal : '-'}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden no-scrollbar pl-3 py-1" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x' }}>
                                  <div className="flex gap-1.5 pr-2 py-1 w-max">
                                    {course.holes.map((h) => {
                                      const score = scores[`${selectedHistoryRound.id}-${player.id}-${h.number}`];
                                      let bgClass = "bg-white/60 border-transparent";
                                      let textClass = "text-muted-foreground";
                                      let borderClass = "";

                                      if (score !== undefined) {
                                        const diff = score - h.par;
                                        if (diff < 0) { bgClass = "bg-red-100"; borderClass = "border-red-200"; textClass = "text-red-700 font-bold"; }
                                        else if (diff > 0) { bgClass = "bg-slate-100"; borderClass = "border-slate-200"; textClass = "text-slate-700 font-bold"; }
                                        else { bgClass = "bg-white"; borderClass = "border-border"; textClass = "text-foreground font-bold"; }
                                      }

                                      return (
                                        <div
                                          key={h.number}
                                          className={`flex flex-col items-center justify-center w-8 h-10 rounded border text-xs transition-all ${bgClass} ${borderClass || "border-transparent"}`}
                                        >
                                          <span className="text-[8px] text-muted-foreground uppercase opacity-70">{h.number}</span>
                                          {score !== undefined ? (
                                            <ScoreSymbol score={score} par={h.par} textClassName={textClass} />
                                          ) : (
                                            <span className={textClass}>-</span>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
      </Layout>
  );
}