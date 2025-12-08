import React, { useState, useRef, useEffect } from 'react';
import Layout from '@/components/layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Trophy, Calendar, Flag, ChevronRight, Sun, Wind, MapPin, Crown, Users, Award, MessageCircle, Send, X, Pencil, CloudRain, Cloud, CloudSnow, CloudLightning, CloudFog, Loader2, Image as ImageIcon, Video, Upload, Download, Plus, Play, Sunrise, Sunset, Target, MoveRight, AlertOctagon, TrendingUp, ChevronDown } from 'lucide-react';
import { MOCK_PLAYERS, MOCK_COURSE, MOCK_COURSES, MOCK_SCORES, MOCK_TEAMS, MOCK_ROUNDS, MediaItem } from '@/lib/mockData';
import { useUser } from '@/lib/userContext';
import heroImage from '@assets/stock_images/golf_course_myrtle_b_2aeba3c7.jpg';
import { Link } from 'wouter';
import { useData } from '@/lib/dataContext';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import media1 from '@assets/stock_images/golf_course_scenic_v_c3500d5d.jpg';
import media2 from '@assets/stock_images/golf_swing_action_sh_774061f9.jpg';
import media3 from '@assets/stock_images/golf_course_scenic_v_41be208d.jpg';
import media4 from '@assets/stock_images/golf_swing_action_sh_f543c729.jpg';
import media5 from '@assets/stock_images/golf_course_scenic_v_5f0b5df5.jpg';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Dashboard() {
  const { currentUser } = useUser();
  const { activeRoundId, rounds, teams, scores, pairings, driveDistances, closestPinDistances, lostBalls, miniGameSettings, bettingState, updateRoundGameType, roundStatus } = useData();
  const bettingSettings = bettingState;
  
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
                 caption: `Uploaded by ${currentUser.name}`,
                 uploaderId: currentUser.id,
                 timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
             };
             setMediaItems(prev => [newItem, ...prev]);
          }
        };
        reader.readAsDataURL(file);
    });
  };

  // Active Game Logic
  let displayedRound = rounds.find(r => roundStatus[r.id] === 'active');
  let headerTitle = "Active Game";
  let isNextGame = false;

  if (!displayedRound) {
      displayedRound = rounds.find(r => roundStatus[r.id] === 'pending');
      if (displayedRound) {
          headerTitle = "Next Game";
          isNextGame = true;
      } else {
          displayedRound = rounds[rounds.length - 1];
          headerTitle = "Game Completed";
      }
  }
  
  // Calculate active game scores
  const calculateActiveRoundTeamScore = (team: typeof teams[0]) => {
    return getTeamRoundScore(team, displayedRound!);
  };

  // Shared helper for team score calculation
  const getTeamRoundScore = (team: typeof teams[0], round: typeof rounds[0]) => {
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
            
            // Calculate T1 Pair Score (Best Ball)
            let t1Score = 0;
            for (let i = 1; i <= 18; i++) {
                const hole = course.holes.find(h => h.number === i);
                const par = hole ? hole.par : 4;
                
                // Only count holes where at least one player has a score? 
                // Or follow "Current Standing" logic:
                // If a hole has NO scores from anyone, it's unplayed.
                // We should only sum played holes?
                
                // Let's check if the hole is "played" by at least one person in the match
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
                     t1Score += Math.min(p1Val, p2Val);
                }
            }

            // Calculate T2 Pair Score (Best Ball)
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
                    t2Score += Math.min(p1Val, p2Val);
                }
            }

            // Award points (Projected)
            if (team.id === 't1') {
                if (t1Score < t2Score) points += 1;
                else if (t1Score === t2Score) points += 0.5;
            } else if (team.id === 't2') {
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
    
    // Find current hour index
    const now = new Date();
    const currentHourStr = now.toISOString().slice(0, 13); // Match YYYY-MM-DDTHH
    
    // Simple find index based on string matching or just take the first few if searching fails
    // API returns hourly time in ISO format
    let startIndex = weather.hourly.time.findIndex((t: string) => t.startsWith(currentHourStr));
    
    if (startIndex === -1) {
        // Fallback: Try to find closest time or just start from 0 if it's future/past?
        // Since API returns 7 days, if we can't find 'now', it might be timezone offset issue.
        // Let's just find the first time that is > now.
        startIndex = weather.hourly.time.findIndex((t: string) => new Date(t) > now);
        if (startIndex === -1) startIndex = 0;
    }

    const next5Hours = [];
    for (let i = 0; i < 5; i++) {
        const idx = startIndex + i;
        if (idx < weather.hourly.time.length) {
            next5Hours.push({
                time: weather.hourly.time[idx],
                temp: weather.hourly.temperature_2m[idx],
                code: weather.hourly.weather_code[idx],
                precip: weather.hourly.precipitation_probability[idx],
                wind: weather.hourly.wind_speed_10m[idx]
            });
        }
    }
    return next5Hours;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Scroll to top on mount
  useEffect(() => {
     window.scrollTo(0, 0);
  }, []);

  // Only auto-scroll for NEW messages or editing, but maybe we should prevent this on initial load?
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
        senderId: currentUser.id, 
        text: newMessage, 
        timestamp: timeString 
      }]);
    }
    setNewMessage('');
  };

  const handleStartLongPress = (msg: typeof messages[0]) => {
    if (msg.senderId !== currentUser.id) return;
    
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

  const playerStats = MOCK_PLAYERS.map(player => {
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

  // 2. Team Leaderboard Calculation (Points System)
  const teamPoints = teams.map(team => ({ ...team, points: 0 }));

  rounds.forEach(round => {
      // Logic to check if round is complete:
      // For simplicity, we check if the round ID is NOT the active round ID.
      // This assumes previous rounds are complete when user moves to a new active round.
      // Alternatively, checking if score exists for hole 18 for at least one player in a match?
      
      // Let's implement the check: Only count if round is NOT active OR if active but actually complete (optional).
      // User request: "Don't update... until after each round is complete."
      // Simplest interpretation: If it's the active round, don't count it yet.
      // Wait, if I finish the round, it's still active until I switch.
      // So I should check if it's "complete" by checking scores.
      
      const course = MOCK_COURSES.find(c => c.id === round.courseId);
      if (!course) return;

      // Check if hole 18 has been played by at least one person?
      // Or check if ALL holes have scores?
      // Let's check if hole 18 has ANY score recorded for this round.
      let isRoundComplete = false;
      for (const team of teams) {
          for (const pid of team.playerIds) {
             if (scores[`${round.id}-${pid}-18`] !== undefined) {
                 isRoundComplete = true;
                 break;
             }
          }
          if (isRoundComplete) break;
      }

      if (!isRoundComplete) return;

      const roundResults = teams.map(team => ({
          id: team.id,
          score: getTeamRoundScore(team, round)
      })).sort((a, b) => {
        if (round.gameType === '2v2' || round.gameType === 'Two Ball') {
            return b.score - a.score; // Higher is better (Points)
        }
        return a.score - b.score; // Lower is better (Strokes)
      });

      if (round.gameType === '2v2' || round.gameType === 'Two Ball') {
        // For Points-based games, we directly add the score (which IS the points earned)
        // roundResults already contains { id, score: points }
        roundResults.forEach(result => {
            const team = teamPoints.find(t => t.id === result.id);
            if (team) team.points += result.score;
        });
      } else if (round.gameType === 'Captains Choice') {
        // Captain's Choice is 4v4 (Team vs Team)
        // Calculate score for both teams
        const t1Score = getTeamRoundScore(teams.find(t => t.id === 't1')!, round);
        const t2Score = getTeamRoundScore(teams.find(t => t.id === 't2')!, round);
        
        // Lower score wins 1 point
        if (t1Score < t2Score) {
            teamPoints.find(t => t.id === 't1')!.points += 1;
        } else if (t2Score < t1Score) {
            teamPoints.find(t => t.id === 't2')!.points += 1;
        } else if (t1Score === t2Score && t1Score > 0) {
            // Tie
            teamPoints.find(t => t.id === 't1')!.points += 0.5;
            teamPoints.find(t => t.id === 't2')!.points += 0.5;
        }
      } else if (round.gameType === 'Stroke Play') {
          // Do not update team points
      }
  });

  const sortedTeams = [...teamPoints].sort((a, b) => b.points - a.points);
  const leaderPoints = sortedTeams[0]?.points || 0;

  // 3. Mini Games Leaderboard
  const miniGamePoints: Record<string, number> = {};
  MOCK_PLAYERS.forEach(p => miniGamePoints[p.id] = 0);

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
              MOCK_PLAYERS.forEach(p => {
                  // Filter by participation if defined
                  if (participants && !participants.includes(p.id)) return;

                  const dist = driveDistances[`${round.id}-${p.id}-${hole.number}`] || 0;
                  if (dist > maxDist) {
                      maxDist = dist;
                  }
              });

              // 2. Award points to ALL players who tied for max distance (and are participants)
              if (maxDist > 0) {
                  MOCK_PLAYERS.forEach(p => {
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
              MOCK_PLAYERS.forEach(p => {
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
                  MOCK_PLAYERS.forEach(p => {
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
  MOCK_PLAYERS.forEach(p => {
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
          player: MOCK_PLAYERS.find(p => p.id === playerId)!,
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
  MOCK_PLAYERS.forEach(p => playerBetStats[p.id] = { totalBets: 0, rejectedBets: 0 });

  Object.values(bettingState).forEach(roundState => {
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
        player: MOCK_PLAYERS.find(p => p.id === playerId)!,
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
             const t1Team = teams.find(t => t.id === 't1')!;
             const t1Scores = t1Team.playerIds.map(pid => scores[`${displayedRound.id}-${pid}-${i}`] || 99);
             const t1HoleScore = Math.min(...t1Scores); // Scramble best score
             
             // T2 Score
             const t2Team = teams.find(t => t.id === 't2')!;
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

  return (
    <Layout>
      {/* Hero Section */}
      <div className="relative h-72 w-full overflow-hidden rounded-b-[2.5rem] shadow-xl">
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent z-10" />
        <img 
          src={heroImage} 
          alt="Love Course at Barefoot Resort" 
          className="w-full h-full object-cover"
        />
        <div className="absolute bottom-0 left-0 right-0 p-6 z-20 text-white">
          <p className="text-sm font-medium uppercase tracking-widest opacity-90 mb-1">Myrtle Beach, SC</p>
          <h1 className="text-3xl font-serif font-bold mb-2">Barefoot Resort</h1>
          <div className="flex items-center gap-4 text-sm opacity-90">
            <span className="flex items-center gap-1"><Calendar size={14} /> March 4th-7th, 2026</span>
            <span className="flex items-center gap-1"><Flag size={14} /> 72 Holes</span>
          </div>
        </div>
      </div>

      <div className="px-6 mt-4 relative z-30 space-y-6">
        {/* Weather Widget (Real-time) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1">
              <MapPin size={12} className="text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Myrtle Beach, SC</span>
            </div>
            {!loadingWeather && (
              <span className="text-[10px] text-muted-foreground animate-pulse">● Live</span>
            )}
          </div>
          
          <Dialog open={showForecast} onOpenChange={setShowForecast}>
             <div className="grid grid-cols-4 gap-2">
                <Card 
                    className="bg-secondary/30 border-none shadow-sm cursor-pointer hover:bg-secondary/50 transition-colors"
                    onClick={() => setShowForecast(true)}
                >
                  <CardContent className="p-2 flex flex-col items-center justify-center gap-1 min-h-[64px]">
                    {loadingWeather ? (
                      <Loader2 size={16} className="animate-spin text-muted-foreground" />
                    ) : (
                      <>
                        <div className="bg-white/50 p-1.5 rounded-full text-orange-500">
                          {React.cloneElement(getWeatherIcon(weather?.current?.weather_code || 0), { size: 16 })}
                        </div>
                        <p className="font-bold text-xs text-foreground leading-none">{Math.round(weather?.current?.temperature_2m || 0)}°</p>
                      </>
                    )}
                  </CardContent>
                </Card>
                <Card 
                    className="bg-secondary/30 border-none shadow-sm cursor-pointer hover:bg-secondary/50 transition-colors"
                    onClick={() => setShowForecast(true)}
                >
                  <CardContent className="p-2 flex flex-col justify-center items-center min-h-[64px] h-full">
                    {loadingWeather ? (
                       <Loader2 size={16} className="animate-spin text-muted-foreground" />
                    ) : (
                      <div className="flex flex-col items-center gap-1 w-full">
                        <div className="flex items-center gap-1">
                          <Sunrise size={12} className="text-orange-400" />
                          <span className="text-[10px] font-bold text-foreground leading-none">{formatTime(weather?.daily?.sunrise?.[0]).split(' ')[0]}</span>
                        </div>
                        <div className="w-full h-px bg-border/30"></div>
                        <div className="flex items-center gap-1">
                          <Sunset size={12} className="text-blue-400" />
                          <span className="text-[10px] font-bold text-foreground leading-none">{formatTime(weather?.daily?.sunset?.[0]).split(' ')[0]}</span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
                <Card 
                    className="bg-secondary/30 border-none shadow-sm cursor-pointer hover:bg-secondary/50 transition-colors"
                    onClick={() => setShowForecast(true)}
                >
                  <CardContent className="p-2 flex flex-col items-center justify-center gap-1 min-h-[64px]">
                    {loadingWeather ? (
                       <Loader2 size={16} className="animate-spin text-muted-foreground" />
                    ) : (
                      <>
                        <div className="bg-white/50 p-1.5 rounded-full text-blue-500">
                          <Wind size={16} />
                        </div>
                        <p className="font-bold text-[10px] text-foreground leading-none text-center">
                          {Math.round(weather?.current?.wind_speed_10m || 0)} <span className="text-[8px] font-normal text-muted-foreground">{getWindDirection(weather?.current?.wind_direction_10m || 0)}</span>
                        </p>
                      </>
                    )}
                  </CardContent>
                </Card>
                <Card 
                    className="bg-secondary/30 border-none shadow-sm cursor-pointer hover:bg-secondary/50 transition-colors"
                    onClick={() => setShowForecast(true)}
                >
                  <CardContent className="p-2 flex flex-col items-center justify-center gap-1 min-h-[64px]">
                    {loadingWeather ? (
                       <Loader2 size={16} className="animate-spin text-muted-foreground" />
                    ) : (
                      <>
                        <div className="bg-white/50 p-1.5 rounded-full text-blue-400">
                          <CloudRain size={16} />
                        </div>
                        <p className="font-bold text-xs text-foreground leading-none">
                          {weather?.current?.precipitation || 0}%
                        </p>
                      </>
                    )}
                  </CardContent>
                </Card>
             </div>
             
             <DialogContent className="max-w-md bg-white/95 backdrop-blur-md">
                 <div className="space-y-4">
                     <div className="flex items-center justify-between border-b pb-2">
                         <h3 className="font-serif font-bold text-lg">5-Hour Forecast</h3>
                         <span className="text-xs text-muted-foreground">Myrtle Beach, SC</span>
                     </div>
                     <div className="grid grid-cols-5 gap-2">
                         {getHourlyForecast().map((hour: any, i: number) => (
                             <div key={i} className="flex flex-col items-center gap-2 p-2 rounded-lg bg-secondary/20 border border-border/50">
                                 <span className="text-xs font-bold text-muted-foreground">
                                     {new Date(hour.time).toLocaleTimeString([], { hour: 'numeric' })}
                                 </span>
                                 <div className="text-orange-500 my-1">
                                     {React.cloneElement(getWeatherIcon(hour.code), { size: 24 })}
                                 </div>
                                 <div className="flex flex-col items-center gap-0.5">
                                     <span className="text-sm font-bold">{Math.round(hour.temp)}°</span>
                                     
                                     <div className="flex items-center gap-1 text-[10px] text-blue-500 font-medium mt-1">
                                         <CloudRain size={10} />
                                         <span>{hour.precip}%</span>
                                     </div>
                                     <div className="flex items-center gap-1 text-[10px] text-slate-500 font-medium">
                                         <Wind size={10} />
                                         <span>{Math.round(hour.wind)}</span>
                                     </div>
                                 </div>
                             </div>
                         ))}
                     </div>
                     <div className="text-[10px] text-center text-muted-foreground pt-2">
                         Forecast provided by Open-Meteo
                     </div>
                 </div>
             </DialogContent>
          </Dialog>
        </div>

        {/* Team Leaderboard (Points) */}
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
                              const p = MOCK_PLAYERS.find(pl => pl.id === pid);
                              return p ? (
                                <div key={pid} className="h-4 w-4 rounded-full bg-secondary border border-white flex items-center justify-center text-[8px] font-bold text-primary" title={p.name}>
                                   {p.avatar}
                                </div>
                              ) : null;
                           })}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm">
                      <span className="font-bold text-foreground">{team.points}</span>
                      <span className="text-muted-foreground text-xs w-8 text-right">
                         {index === 0 ? 'pts' : `(-${pointsBehind})`}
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

        {/* Active Game Preview */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-serif font-semibold">{headerTitle}</h2>
            <Link href="/games">
              <a className="text-xs text-primary font-medium hover:underline">Manage</a>
            </Link>
          </div>
          {displayedRound && (
          <Card className="overflow-hidden border-border shadow-sm group cursor-pointer hover:shadow-md transition-all">
            <CardContent className="p-0">
              <div className="bg-primary p-4 flex justify-between items-center text-primary-foreground">
                <div>
                  <div className="font-bold text-lg text-primary-foreground flex items-center gap-2">
                    {displayedRound.gameType}
                  </div>
                  <p className="text-xs opacity-80">{displayedRound.name}</p>
                </div>
                <Trophy size={24} className="text-accent" />
              </div>
              
              {displayedRound.gameType === 'Stroke Play' ? (
                  <div className="p-6 text-center text-muted-foreground text-sm italic bg-card">
                      <p>Individual scoring active.</p>
                      <p className="text-xs mt-1 opacity-70">Team standings are not updated for this round.</p>
                  </div>
              ) : (
              <div className="p-0 bg-card">
                  <div className="divide-y divide-border">
                     {activeGameStandings.map((team, idx) => (
                        <div key={team.id} className="flex justify-between items-center p-3 text-sm">
                           <div className="flex items-center gap-3">
                              <div className={`font-mono text-xs font-bold w-4 text-center ${idx === 0 ? 'text-accent-foreground' : 'text-muted-foreground'}`}>
                                {idx + 1}
                              </div>
                              <div>
                                 <span className="font-bold text-foreground">{team.name}</span>
                              </div>
                           </div>
                           <div className="font-bold text-foreground">
                              {(displayedRound.gameType === '2v2' || displayedRound.gameType === 'Two Ball') 
                                ? `${team.score} pts` 
                                : (team.score > 0 ? `${team.score}` : 'E')}
                           </div>
                        </div>
                     ))}
                  </div>
              </div>
              )}
            </CardContent>
          </Card>
          )}
        </div>

        {/* Win Probability Chart */}
        <div className="space-y-2">
            <div className="flex justify-between items-center px-1">
                <div className="flex items-center gap-2">
                    <TrendingUp size={18} className="text-accent-foreground" />
                    <h2 className="text-lg font-serif font-semibold">Match Prediction {displayedRound ? `- ${displayedRound.name}` : ''}</h2>
                </div>
            </div>
            <Card className="bg-[#1e293b] border-none shadow-lg overflow-hidden text-white">
                <CardContent className="p-4">
                    <div className="flex justify-between items-center mb-6">
                        <div className="flex items-center gap-3">
                           <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                                <span className="font-bold text-blue-400 text-xs">T1</span>
                           </div>
                           <div>
                                <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest mb-0.5">Team 1</p>
                                <h3 className="text-2xl font-bold text-white">{currentT1Prob.toFixed(0)}%</h3>
                           </div>
                        </div>
                        <div className="flex items-center gap-3 text-right">
                            <div>
                                <p className="text-[10px] text-gray-400 font-medium uppercase tracking-widest mb-0.5">Team 2</p>
                                <h3 className="text-2xl font-bold text-white">{currentT2Prob.toFixed(0)}%</h3>
                            </div>
                            <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20">
                                <span className="font-bold text-red-400 text-xs">T2</span>
                            </div>
                        </div>
                    </div>
                    
                    <div className="h-[200px] w-full mt-2 relative">
                        {/* Custom Grid Lines */}
                        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20">
                            <div className="w-full border-t border-dashed border-gray-500"></div>
                            <div className="w-full border-t border-dashed border-gray-500"></div>
                            <div className="w-full border-t border-dashed border-gray-500"></div>
                            <div className="w-full border-t border-dashed border-gray-500"></div>
                            <div className="w-full border-t border-dashed border-gray-500"></div>
                        </div>

                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={winProbData} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorT1" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#007AFF" stopOpacity={0.2}/>
                                        <stop offset="95%" stopColor="#007AFF" stopOpacity={0}/>
                                    </linearGradient>
                                    <linearGradient id="colorT2" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#FF3B30" stopOpacity={0.2}/>
                                        <stop offset="95%" stopColor="#FF3B30" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <XAxis 
                                    dataKey="hole" 
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                                    domain={[1, 18]}
                                    type="number"
                                    ticks={[1, 9, 18]}
                                    interval={0}
                                    dy={10}
                                    tickFormatter={(value) => value === 1 ? `Hole ${value}` : value}
                                />
                                <YAxis 
                                    orientation="right"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                                    domain={[0, 100]} 
                                    ticks={[0, 25, 50, 75, 100]}
                                    tickFormatter={(value) => `${value}%`}
                                />
                                <Tooltip 
                                    cursor={{ stroke: '#64748b', strokeWidth: 1, strokeDasharray: '4 4' }}
                                    content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                            return (
                                                <div className="bg-[#1e293b] border border-slate-700 p-3 rounded-lg shadow-2xl text-xs min-w-[140px]">
                                                    <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-700">
                                                        <span className="font-medium text-slate-400">{payload[0].payload.label}</span>
                                                    </div>
                                                    <div className="space-y-1.5">
                                                        <div className="flex justify-between items-center">
                                                            <div className="flex items-center gap-1.5">
                                                                <div className="w-2 h-2 rounded-full bg-[#007AFF]"></div>
                                                                <span className="text-slate-300">Team 1</span>
                                                            </div>
                                                            <span className="font-mono font-bold text-white">{payload[0].value}%</span>
                                                        </div>
                                                        <div className="flex justify-between items-center">
                                                            <div className="flex items-center gap-1.5">
                                                                <div className="w-2 h-2 rounded-full bg-[#FF3B30]"></div>
                                                                <span className="text-slate-300">Team 2</span>
                                                            </div>
                                                            <span className="font-mono font-bold text-white">{payload[1].value}%</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        }
                                        return null;
                                    }}
                                />
                                <ReferenceLine y={50} stroke="#475569" strokeDasharray="3 3" />
                                <Area 
                                    type="stepAfter" 
                                    dataKey="t1" 
                                    stroke="#007AFF" 
                                    strokeWidth={2}
                                    fill="url(#colorT1)" 
                                    animationDuration={500}
                                    activeDot={{ r: 4, fill: '#007AFF', stroke: '#fff', strokeWidth: 2 }}
                                    isAnimationActive={false}
                                />
                                <Area 
                                    type="stepAfter" 
                                    dataKey="t2" 
                                    stroke="#FF3B30" 
                                    strokeWidth={2}
                                    fill="url(#colorT2)" 
                                    animationDuration={500}
                                    activeDot={{ r: 4, fill: '#FF3B30', stroke: '#fff', strokeWidth: 2 }}
                                    isAnimationActive={false}
                                />
                            </AreaChart>
                        </ResponsiveContainer>

                        {/* Current Value Indicators (Custom Overlay) */}
                        {winProbData.length > 0 && (
                                <div className="absolute right-[50px] top-0 bottom-[20px] pointer-events-none" style={{ width: '1px' }}>
                                   {/* Calculate rough positions based on linear scaling 0-100 */}
                                   <div 
                                     className="absolute right-0 translate-x-1/2 flex items-center transition-all duration-500"
                                     style={{ 
                                         bottom: `${currentT1Prob}%`,
                                         zIndex: currentT1Prob > currentT2Prob ? 20 : 10
                                     }}
                                   >
                                      <div className="bg-[#007AFF] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-lg border border-white/20 whitespace-nowrap">
                                         {currentT1Prob.toFixed(0)}%
                                      </div>
                                   </div>
                                   <div 
                                     className="absolute right-0 translate-x-1/2 flex items-center transition-all duration-500"
                                     style={{ 
                                         bottom: `${currentT2Prob}%`,
                                         zIndex: currentT2Prob > currentT1Prob ? 20 : 10
                                     }}
                                   >
                                      <div className="bg-[#FF3B30] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-lg border border-white/20 whitespace-nowrap">
                                         {currentT2Prob.toFixed(0)}%
                                      </div>
                                   </div>
                                </div>
                            )}
                    </div>
                </CardContent>
            </Card>
        </div>

        {/* Overall Score Leader */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
               <Crown size={18} className="text-accent-foreground" />
               <h2 className="text-lg font-serif font-semibold">Overall Score Leader</h2>
            </div>
            <Button 
               variant="ghost" 
               size="sm" 
               className="text-xs text-primary font-medium hover:bg-primary/5 h-6 px-2"
               onClick={() => setExpandedLeaderboard(!expandedLeaderboard)}
            >
               {expandedLeaderboard ? 'Show Less' : 'View Full'}
            </Button>
          </div>
          <Card className="border-border shadow-sm bg-white/80 backdrop-blur-sm">
            <CardContent className="p-0 divide-y divide-border">
              {(expandedLeaderboard ? playerStats : playerStats.slice(0, 3)).map((player, index) => {
                const strokesBehind = player.totalStrokes - leaderScore;
                return (
                  <div key={player.id} className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="font-mono text-xs font-bold text-muted-foreground w-4 text-center">{index + 1}</div>
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-secondary flex items-center justify-center text-[10px] font-bold text-primary border border-primary/10">
                          {player.avatar}
                        </div>
                        <span className="text-sm font-medium text-foreground">{player.name}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm">
                      <span className="font-bold text-foreground">{player.totalStrokes}</span>
                      <span className="text-muted-foreground text-xs w-8 text-right">
                        {index === 0 ? '(-)' : `(+${strokesBehind})`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Mini Games Leaderboard */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
               <Target size={18} className="text-accent-foreground" />
               <h2 className="text-lg font-serif font-semibold">Mini Games Leaderboard</h2>
            </div>
            <Button 
               variant="ghost" 
               size="sm" 
               className="text-xs text-primary font-medium hover:bg-primary/5 h-6 px-2"
               onClick={() => setExpandedMiniGames(!expandedMiniGames)}
            >
               {expandedMiniGames ? 'Show Less' : 'View Full'}
            </Button>
          </div>
          <Card className="border-border shadow-sm bg-white/80 backdrop-blur-sm">
            <CardContent className="p-0 divide-y divide-border">
              {(expandedMiniGames ? sortedMiniGameLeaders : sortedMiniGameLeaders.slice(0, 3)).map(({ player, score }, index) => {
                const pointsBehind = topMiniGameScore - score;
                return (
                  <div key={player.id} className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="font-mono text-xs font-bold text-muted-foreground w-4 text-center">{index + 1}</div>
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-secondary flex items-center justify-center text-[10px] font-bold text-primary border border-primary/10">
                          {player.avatar}
                        </div>
                        <span className="text-sm font-medium text-foreground">{player.name}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm">
                      <span className="font-bold text-foreground">{score.toFixed(2).replace(/\.00$/, '')}</span>
                      <span className="text-muted-foreground text-xs w-8 text-right">
                        {index === 0 ? 'pts' : `(-${pointsBehind.toFixed(2).replace(/\.00$/, '')})`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
          <div className="flex gap-3 justify-end px-2 flex-wrap">
            <span className="text-[10px] text-muted-foreground flex items-center gap-1"><MoveRight size={10} className="text-blue-500"/> Longest (+1)</span>
            <span className="text-[10px] text-muted-foreground flex items-center gap-1"><Target size={10} className="text-red-500"/> Closest (+3)</span>
            <span className="text-[10px] text-muted-foreground flex items-center gap-1"><AlertOctagon size={10} className="text-amber-500"/> Lost Ball (-0.25)</span>
          </div>
        </div>


        {/* Betting Leaderboard */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
               <div className="h-5 w-5 rounded-full bg-green-100 flex items-center justify-center text-green-700">
                  <span className="font-bold text-xs">$</span>
               </div>
               <h2 className="text-lg font-serif font-semibold">Betting Scoreboard</h2>
            </div>
          </div>
          <Card className="border-border shadow-sm bg-white/80 backdrop-blur-sm">
            <CardContent className="p-0 divide-y divide-border">
              {sortedBettingLeaders.map(({ player, score, isAddict, isScared }, index) => {
                const isPositive = score >= 0;
                return (
                  <div key={player.id} className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="font-mono text-xs font-bold text-muted-foreground w-4 text-center">{index + 1}</div>
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-secondary flex items-center justify-center text-[10px] font-bold text-primary border border-primary/10">
                          {player.avatar}
                        </div>
                        <span className="text-sm font-medium text-foreground">
                          {player.name}
                          {isAddict && <span className="ml-1 text-[10px] text-amber-600 font-bold">(Gambling Addict)</span>}
                          {isScared && <span className="ml-1 text-[10px] text-blue-500 font-bold">(Scared Money)</span>}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-sm">
                      <span className={cn("font-bold", isPositive ? "text-green-600" : "text-red-600")}>
                        {score < 0 ? '-' : ''}${Math.abs(score).toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })}
              {sortedBettingLeaders.length === 0 && (
                  <div className="p-4 text-center text-muted-foreground text-sm">No active bets yet. Enable Betting in Games tab.</div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Games & Mini Games Summary */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
             <Trophy size={18} className="text-accent-foreground" />
             <h2 className="text-lg font-serif font-semibold">Games Summary</h2>
          </div>
          <Card className="border-border shadow-sm bg-white/95 backdrop-blur-sm">
            <CardContent className="p-4 space-y-4">
               {/* Daily Games */}
               <div>
                  <h3 className="text-sm font-bold text-primary mb-2 flex items-center gap-1">
                     <Calendar size={14} /> Daily Games
                  </h3>
                  <div className="grid gap-2">
                     <div className="bg-secondary/30 p-2 rounded-md border border-border/50">
                        <div className="flex justify-between items-baseline mb-1">
                           <span className="text-sm font-bold">2v2 Matches</span>
                           <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Points</span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                           Teams compete in match play. Best ball of partners vs Best ball of opponents.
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
                           <span className="text-sm font-bold text-green-600">+/- $1</span>
                        </div>
                        <span className="text-[10px] text-green-700/70 mt-0.5">Per match won/lost</span>
                     </div>
                  </div>
               </div>
            </CardContent>
          </Card>
        </div>

      </div>
    </Layout>
  );
}