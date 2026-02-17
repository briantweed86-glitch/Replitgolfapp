import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { Player } from '@/lib/mockData';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { GripVertical, User as UserIcon, ArrowLeft, Shuffle, Trash2, Trophy, Plus, CalendarDays, Search, Users, ArrowRight, X, MapPin, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useData } from '@/lib/dataContext';
import PlayerAvatar from '@/components/player-avatar';
import { useUser } from '@/lib/userContext';
import { useLocation } from 'wouter';
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { format } from "date-fns";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  horizontalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { SelectPlayersContent } from '@/components/select-players-dialog';

import { toast } from 'sonner';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DraggablePlayerProps {
  player: Player;
  id: string;
  disabled?: boolean;
  onQuickAssign?: (teamId: string) => void;
  showQuickAssign?: boolean;
  teams?: { id: string; name: string }[];
}

function DraggablePlayer({ player, id, disabled, onQuickAssign, showQuickAssign, teams }: DraggablePlayerProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        "flex items-center justify-between p-2 rounded-lg border bg-card group touch-none",
        disabled ? "cursor-default opacity-80" : "cursor-grab active:cursor-grabbing hover:border-primary/50"
      )}
    >
      <div className="flex items-center gap-3">
        <div>
          <p className="font-bold text-sm leading-tight">{player.name}</p>
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        {showQuickAssign && onQuickAssign && teams && (
            <div className="mr-1" onPointerDown={(e) => e.stopPropagation()}>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-6 px-2 text-[10px] font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground gap-1"
                        >
                            Team <span className="opacity-50">▼</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Move to...</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {teams.map((team) => (
                            <DropdownMenuItem key={team.id} onClick={() => onQuickAssign(team.id)}>
                                {team.name}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        )}
        {!disabled && <GripVertical size={16} className="text-muted-foreground/50 group-hover:text-primary/50" />}
      </div>
    </div>
  );
}

// --- Droppable Container Component ---
interface DroppableContainerProps {
  id: string;
  items: string[];
  title?: string;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

function DroppableContainer({ id, items, title, children, className, disabled }: DroppableContainerProps) {
  const { setNodeRef } = useSortable({
    id,
    data: {
      type: 'container',
    },
    disabled
  });

  return (
    <div ref={setNodeRef} className={className}>
      {children}
    </div>
  );
}

export default function TournamentSetup() {
  const [, setLocation] = useLocation();
  const { isAdmin, currentUser } = useUser();
  const { 
    teams, 
    setTeams, 
    updateTeamName, 
    roundStatus, 
    restartRound,
    tournamentSetup,
    setTournamentSetup,
    resetActiveGame,
    players,
    allCourses
  } = useData();
  
  // Wizard Step State
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(() => {
    if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const stepParam = params.get('step');
        if (stepParam === '2') return 2;
        if (stepParam === '3') return 3;
        if (stepParam === '4') return 4;
    }
    return 1;
  });

  const [selectedTournamentCourses, setSelectedTournamentCourses] = useState<string[]>(
    () => tournamentSetup.tournamentCourses || []
  );

  // Search State for Step 2
  const [playerSearchQuery, setPlayerSearchQuery] = useState('');

  // We need a map of items for dnd-kit
  const [items, setItems] = useState<{ [key: string]: string[] }>(() => {
    // START EMPTY (Only Current User)
    const assignedIds = teams.flatMap(t => t.playerIds);
    
    // Ensure current user is selected initially if not already
    const userId = currentUser?.id;
    const initialPool = userId 
      ? (assignedIds.includes(userId) ? [] : [userId])
      : [];
    
    // Check if we are freshly initialized or coming back
    // If teams are default/empty, start fresh with no teams
    // But preserve pool (selected players)
    
    return {
      pool: initialPool,
      // If teams exist, keep them, otherwise empty
      ...teams.reduce((acc, team) => ({ ...acc, [team.id]: team.playerIds }), {})
    };
  });
  
  // Effect to reset teams if starting fresh (optional but good for "Start at 0")
  useEffect(() => {
      // If we are at step 3 and have teams but they look like mock defaults (and we haven't set up yet)
      // Actually, better: When moving to Step 3, if teams.length > 0 but it's the default mock data, clear it.
      // But for now, user asked "starting number of teams to be zero".
      // Let's just clear teams on mount if we assume this is always a NEW setup.
      // But this component might remount.
      
      // Let's rely on manual clearing or just empty state logic.
      // The issue is `useData` provides `teams` which has MOCK_TEAMS initially.
      
      // Force clear teams on first load of this page to ensure we start fresh?
      // Or checking if tournamentSetup.status is 'setup'?
      
      // Let's just do it once on mount if we are in setup mode
      if (teams.length > 0 && tournamentSetup.status === 'setup' && step === 1) {
          // Check if these are the default mock teams by ID pattern or just blindly clear
          // To be safe, let's clear them so user starts fresh as requested.
          setTeams([]);
          setItems(prev => ({ pool: prev.pool })); // Clear teams from items
      }
  }, []); // Run once on mount

  // Helper to get all currently selected IDs (Pool + Teams)
  const getAllSelectedIds = () => {
      // items.pool is the pool
      // items[teamId] are the teams
      const teamIds = Object.keys(items).filter(k => k !== 'pool').flatMap(k => items[k]);
      return [...items.pool, ...teamIds];
  };

  // Effect to ensure items has entries for all current teams
  useEffect(() => {
      if (teams.length === 0) return;
      setItems(prev => {
          let changed = false;
          const newItems = { ...prev };
          for (const team of teams) {
              if (!(team.id in newItems)) {
                  newItems[team.id] = team.playerIds || [];
                  changed = true;
              }
          }
          return changed ? newItems : prev;
      });
  }, [teams]);

  // Effect to ensure current user is always in the pool when they become available
  useEffect(() => {
      if (!currentUser?.id) return;
      const userId = currentUser.id;
      
      // Use setItems with callback to check current state without causing dependency loop
      setItems(prev => {
          const poolIds = prev.pool || [];
          const teamIds = Object.keys(prev).filter(k => k !== 'pool').flatMap(k => prev[k]);
          const allSelected = [...poolIds, ...teamIds];
          
          // If current user is not already selected, add them to pool
          if (!allSelected.includes(userId)) {
              return {
                  ...prev,
                  pool: [...poolIds, userId]
              };
          }
          return prev;
      });
  }, [currentUser?.id]);

  const selectedIds = getAllSelectedIds();

  // Helper to add player to pool
  const addToPool = (playerId: string) => {
      if (selectedIds.includes(playerId)) return;
      setItems(prev => ({
          ...prev,
          pool: [...prev.pool, playerId]
      }));
  };

  // Helper to remove player from EVERYWHERE
  const removeFromPool = (playerId: string) => {
      setItems(prev => {
          const newItems = { ...prev };
          // Remove from pool
          newItems.pool = newItems.pool.filter(id => id !== playerId);
          // Remove from teams
          Object.keys(newItems).forEach(key => {
              if (key !== 'pool') {
                  newItems[key] = newItems[key].filter(id => id !== playerId);
              }
          });
          return newItems;
      });
      
      // Sync teams context if they were in a team
      const updatedTeams = teams.map(t => ({
          ...t,
          playerIds: t.playerIds.filter(id => id !== playerId)
      }));
      setTeams(updatedTeams);
  };

  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const findContainer = (id: string) => {
    if (id in items) {
      return id;
    }
    return Object.keys(items).find((key) => items[key].includes(id));
  };

  const handleQuickAssign = (playerId: string, targetTeamId: string) => {
      const currentContainer = findContainer(playerId);
      if (currentContainer === targetTeamId) return; 
      
      setItems(prev => {
          const newItems = { ...prev };
          if (currentContainer && newItems[currentContainer]) {
              newItems[currentContainer] = newItems[currentContainer].filter(id => id !== playerId);
          }
          newItems[targetTeamId] = [...(newItems[targetTeamId] || []), playerId];
          
          const updatedTeams = teams.map(t => ({
              ...t,
              playerIds: newItems[t.id] || []
          }));
          setTeams(updatedTeams); 
          return newItems;
      });
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setActiveId(active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    const overId = over?.id;

    if (overId == null || active.id in items) {
      return;
    }

    const overContainer = findContainer(overId as string);
    const activeContainer = findContainer(active.id as string);

    if (!overContainer || !activeContainer) {
      return;
    }

    if (activeContainer !== overContainer) {
      setItems((prev) => {
        const activeItems = prev[activeContainer];
        const overItems = prev[overContainer];
        const overIndex = overItems.indexOf(overId as string);
        const activeIndex = activeItems.indexOf(active.id as string);

        let newIndex;
        if (overId in prev) {
          newIndex = overItems.length + 1;
        } else {
          const isBelowOverItem =
            over &&
            active.rect.current.translated &&
            active.rect.current.translated.top >
              over.rect.top + over.rect.height;

          const modifier = isBelowOverItem ? 1 : 0;

          newIndex = overIndex >= 0 ? overIndex + modifier : overItems.length + 1;
        }

        return {
          ...prev,
          [activeContainer]: [
            ...prev[activeContainer].filter((item) => item !== active.id),
          ],
          [overContainer]: [
            ...prev[overContainer].slice(0, newIndex),
            items[activeContainer][activeIndex],
            ...prev[overContainer].slice(newIndex, prev[overContainer].length),
          ],
        };
      });
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const activeContainer = findContainer(active.id as string);
    const overContainer = over ? findContainer(over.id as string) : null;

    let newItems = { ...items };

    if (
      activeContainer &&
      overContainer &&
      activeContainer === overContainer
    ) {
      const activeIndex = items[activeContainer].indexOf(active.id as string);
      const overIndex = items[overContainer].indexOf(over?.id as string);

      if (activeIndex !== overIndex) {
        newItems = {
          ...items,
          [activeContainer]: arrayMove(items[activeContainer], activeIndex, overIndex),
        };
        setItems(newItems);
      }
    }
    
    setActiveId(null);
    
    const updatedTeams = teams.map(t => ({
      ...t,
      playerIds: items[t.id] || []
    }));
    setTeams(updatedTeams);
  };
  
  const getPlayer = (id: string) => players.find(p => p.id === id);

  // --- Render Steps ---

  const renderStep1 = () => (
      <div className="flex flex-col gap-6 max-w-md mx-auto mt-10">
          <div className="flex justify-end mb-2">
              <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setShowCancelConfirm(true)}
                  data-testid="button-cancel-tournament-setup"
              >
                  Cancel
              </Button>
          </div>
          <div className="text-center mb-4">
              <h2 className="text-2xl font-bold font-serif text-primary">Tournament Details</h2>
              <p className="text-muted-foreground text-sm">Enter the basic info for your event.</p>
          </div>
          
          <div className="space-y-4">
              <div className="space-y-2">
                  <label className="text-sm font-medium">Tournament Name</label>
                  <Input 
                        placeholder="e.g. Myrtle Beach 2025" 
                        value={tournamentSetup.eventName || ''} 
                        onChange={(e) => setTournamentSetup(prev => ({ ...prev, eventName: e.target.value }))}
                        className="bg-background h-12 text-lg"
                    />
              </div>

              <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                      <label className="text-sm font-medium">Start Date</label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                        "w-full justify-start text-left font-normal bg-background h-12",
                                        !tournamentSetup.startDate && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarDays size={18} className="mr-2" />
                                    {tournamentSetup.startDate ? format(tournamentSetup.startDate, "MMM d, yyyy") : <span>Pick date</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <CalendarComponent
                                    mode="single"
                                    selected={tournamentSetup.startDate}
                                    onSelect={(date) => setTournamentSetup(prev => ({ ...prev, startDate: date }))}
                                    disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                                    initialFocus
                                />
                            </PopoverContent>
                        </Popover>
                  </div>
                  <div className="space-y-2">
                      <label className="text-sm font-medium">End Date</label>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                        "w-full justify-start text-left font-normal bg-background h-12",
                                        !tournamentSetup.endDate && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarDays size={18} className="mr-2" />
                                    {tournamentSetup.endDate ? format(tournamentSetup.endDate, "MMM d, yyyy") : <span>Pick date</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <CalendarComponent
                                    mode="single"
                                    selected={tournamentSetup.endDate}
                                    onSelect={(date) => setTournamentSetup(prev => ({ ...prev, endDate: date }))}
                                    defaultMonth={tournamentSetup.startDate}
                                    disabled={(date) => {
                                        const today = new Date(new Date().setHours(0, 0, 0, 0));
                                        const startDate = tournamentSetup.startDate ? new Date(tournamentSetup.startDate.setHours(0, 0, 0, 0)) : today;
                                        return date < startDate;
                                    }}
                                    initialFocus
                                />
                            </PopoverContent>
                        </Popover>
                  </div>
              </div>
          </div>

          <Button 
            size="lg" 
            className="w-full mt-4 font-bold text-lg" 
            onClick={() => setStep(2)}
            disabled={!tournamentSetup.eventName || !tournamentSetup.startDate || !tournamentSetup.endDate}
          >
            Next
          </Button>
      </div>
  );

  const renderStep2 = () => {
      const mySquadIds = currentUser?.squad || [];
      const mySquadPlayers = mySquadIds.map(id => players.find(p => p.id === id)).filter(Boolean) as Player[];
      
      const availablePlayers = players.filter(p => 
          !selectedIds.includes(p.id) && 
          (p.name.toLowerCase().includes(playerSearchQuery.toLowerCase()) || 
           (p.username || '').toLowerCase().includes(playerSearchQuery.toLowerCase()))
      );

      return (
          <div className="flex flex-col gap-6 max-w-2xl mx-auto">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => setStep(1)}>
                        <ArrowLeft size={24} />
                    </Button>
                    <div>
                        <h2 className="text-2xl font-bold font-serif text-primary">Select Players</h2>
                        <p className="text-muted-foreground text-sm">Build your tournament roster.</p>
                    </div>
                </div>
                <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => setShowCancelConfirm(true)}
                    data-testid="button-cancel-tournament-setup"
                >
                    Cancel
                </Button>
              </div>

              {/* Selected Players List */}
              <Card className="border-primary/20 bg-primary/5">
                  <CardHeader className="pb-2">
                      <h3 className="font-bold text-lg flex items-center justify-between">
                          <span>Selected Players</span>
                          <Badge variant="secondary">{selectedIds.length}</Badge>
                      </h3>
                  </CardHeader>
                  <CardContent>
                      <div className="flex flex-wrap gap-2">
                          {selectedIds.map(id => {
                              const p = getPlayer(id);
                              if (!p) return null;
                              return (
                                  <div key={id} className="flex items-center gap-2 bg-background border border-border rounded-full pl-1 pr-3 py-1 shadow-sm">
                                      <PlayerAvatar playerId={id} name={p.name} avatar={p.avatar} size="sm" className="bg-primary/10 text-primary" />
                                      <span className="text-sm font-medium">{p.name}</span>
                                      {currentUser && id !== currentUser.id && (
                                          <button 
                                            onClick={() => removeFromPool(id)}
                                            className="ml-1 text-muted-foreground hover:text-destructive transition-colors"
                                          >
                                              <X size={14} />
                                          </button>
                                      )}
                                  </div>
                              );
                          })}
                      </div>
                  </CardContent>
              </Card>

              {/* Add Players Section */}
              <div className="space-y-6">
                  {/* Search */}
                  <div className="relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input 
                          placeholder="Search for players..." 
                          value={playerSearchQuery}
                          onChange={(e) => setPlayerSearchQuery(e.target.value)}
                          className="pl-9 h-10"
                      />
                  </div>

                  {/* Friends Section */}
                  {(() => {
                      const availableFriends = mySquadPlayers.filter(p => 
                          !selectedIds.includes(p.id) &&
                          (p.name.toLowerCase().includes(playerSearchQuery.toLowerCase()) || 
                           (p.username || '').toLowerCase().includes(playerSearchQuery.toLowerCase()))
                      );
                      if (availableFriends.length === 0) return null;
                      return (
                          <div className="space-y-3">
                              <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                                  <Users size={14} /> Friends
                              </h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {availableFriends.map(p => (
                                      <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border bg-card hover:border-primary/50 transition-colors">
                                          <div className="flex items-center gap-3">
                                              <PlayerAvatar playerId={p.id} name={p.name} avatar={p.avatar} size="md" />
                                              <div>
                                                  <div className="font-bold text-sm">{p.name}</div>
                                              </div>
                                          </div>
                                          <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => addToPool(p.id)}>
                                              Add
                                          </Button>
                                      </div>
                                  ))}
                              </div>
                          </div>
                      );
                  })()}

                  {/* Other Players (non-friends) */}
                  {(() => {
                      const otherPlayers = availablePlayers.filter(p => !mySquadIds.includes(p.id));
                      return (
                          <div className="space-y-3">
                              <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">
                                  {playerSearchQuery ? 'Search Results' : 'Other Players'}
                              </h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-2">
                                  {otherPlayers.length === 0 ? (
                                        <p className="text-muted-foreground text-sm italic py-4">No players found.</p>
                                  ) : (
                                      otherPlayers.map(p => (
                                          <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border bg-card hover:border-primary/50 transition-colors">
                                              <div className="flex items-center gap-3">
                                                  <PlayerAvatar playerId={p.id} name={p.name} avatar={p.avatar} size="md" />
                                                  <div>
                                                      <div className="font-bold text-sm">{p.name}</div>
                                                  </div>
                                              </div>
                                              <Button size="sm" variant="secondary" className="h-7 px-2 font-bold text-primary" onClick={() => addToPool(p.id)}>
                                                  Add
                                              </Button>
                                          </div>
                                      ))
                                  )}
                              </div>
                          </div>
                      );
                  })()}
              </div>

              <div className="pt-4 border-t mt-4 flex justify-end">
                  <Button size="lg" className="px-8 font-bold" onClick={() => setStep(3)}>
                      Next: Assign Teams <ArrowRight size={16} className="ml-2" />
                  </Button>
              </div>
          </div>
      );
  };

  const updateTeamCount = (count: number) => {
      // Create a copy of the current teams (from context, not via functional update since context setter might not support it)
      const currentTeams = [...teams];
      const currentCount = currentTeams.length;
      let newTeams = currentTeams;
      
      if (count > currentCount) {
          // Add teams
          for (let i = currentCount; i < count; i++) {
             newTeams.push({
                 id: `t${i + 1}`,
                 name: `Team ${i + 1}`,
                 playerIds: []
             });
          }
          
          // We need to update local 'items' state too to reflect new containers
          setItems(prevItems => {
              const newItems = { ...prevItems };
              for (let i = currentCount; i < count; i++) {
                  newItems[`t${i+1}`] = [];
              }
              return newItems;
          });

      } else if (count < currentCount) {
          // Remove teams and return players to pool
          const removedTeams = newTeams.slice(count);
          const playersToReturn = removedTeams.flatMap(t => t.playerIds);
          
          newTeams = newTeams.slice(0, count);

          // Update local 'items' state
          setItems(prevItems => {
              const newItems = { ...prevItems };
              // Remove team keys
              removedTeams.forEach(t => delete newItems[t.id]);
              // Add players back to pool
              newItems.pool = [...prevItems.pool, ...playersToReturn];
              return newItems;
          });
      }
      
      // Update context
      setTeams(newTeams);
  };

  const handleRandomizeTeams = () => {
      if (teams.length === 0) {
          toast.error("Please select the number of teams first.");
          return;
      }
      
      const allPlayerIds = getAllSelectedIds();
      // Shuffle
      const shuffled = [...allPlayerIds].sort(() => Math.random() - 0.5);
      
      const newItems = { ...items };
      // Clear current assignments
      newItems.pool = [];
      teams.forEach(t => newItems[t.id] = []);
      
      // Distribute
      shuffled.forEach((pid, index) => {
          const teamIndex = index % teams.length;
          const teamId = teams[teamIndex].id;
          newItems[teamId].push(pid);
      });
      
      setItems(newItems);
      
      // Sync context
      const updatedTeams = teams.map(t => ({
          ...t,
          playerIds: newItems[t.id]
      }));
      setTeams(updatedTeams);
      toast.success("Teams randomized!");
  };

  const renderStep3 = () => {
    const allAssigned = items.pool.length === 0;

    return (
      <>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => setStep(2)}>
                    <ArrowLeft size={24} />
                </Button>
                <h1 className="text-2xl font-bold">Assign Teams</h1>
            </div>
            <Button 
                variant="ghost" 
                size="sm" 
                className="text-muted-foreground hover:text-destructive"
                onClick={() => setShowCancelConfirm(true)}
                data-testid="button-cancel-tournament-setup"
            >
                Cancel
            </Button>
          </div>

          <div className="mb-6 flex flex-col gap-2">
            <label className="text-sm font-medium">Number of Teams</label>
            <Select 
                value={teams.length === 0 ? "" : teams.length.toString()} 
                onValueChange={(val) => updateTeamCount(parseInt(val))}
            >
                <SelectTrigger className="w-full md:w-[200px] bg-background">
                    <SelectValue placeholder="-" />
                </SelectTrigger>
                <SelectContent>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(num => (
                        <SelectItem key={num} value={num.toString()}>{num} Teams</SelectItem>
                    ))}
                </SelectContent>
            </Select>
          </div>

          <div className="mb-8">
            <p className="text-muted-foreground mb-4">Assign each player to a team.</p>
            
             {/* Player Assignment List (Replacing Drop Area for assignment) */}
            <Card className="border-border mb-8">
                <CardHeader className="pb-3 border-b bg-muted/20">
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-sm uppercase tracking-wider flex items-center gap-2">
                            <span>All Players</span>
                            <Badge variant="outline">{selectedIds.length} Total</Badge>
                        </h3>
                        {teams.length > 0 && (
                            <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-7 text-xs gap-1 bg-background"
                                onClick={handleRandomizeTeams}
                            >
                                <Shuffle size={12} /> Randomize
                            </Button>
                        )}
                    </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-2">
                    {selectedIds.sort((a,b) => {
                        const pa = getPlayer(a);
                        const pb = getPlayer(b);
                        if (!pa || !pb) return 0;
                        return pa.name.localeCompare(pb.name);
                    }).map(playerId => {
                        const player = getPlayer(playerId);
                        if (!player) return null;
                        
                        // Find current team
                        const currentContainer = findContainer(playerId);
                        const isAssigned = currentContainer && currentContainer !== 'pool';
                        const currentTeam = teams.find(t => t.id === currentContainer);

                        return (
                            <div key={playerId} className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/5 transition-colors">
                                <div className="flex items-center gap-3">
                                    <PlayerAvatar playerId={playerId} name={player.name} avatar={player.avatar} size="md" className="bg-primary/10 text-primary" />
                                    <div className="flex flex-col">
                                        <span className="font-bold text-sm">{player.name}</span>
                                    </div>
                                </div>
                                
                                <Select 
                                    value={isAssigned ? currentTeam?.id : "unassigned"} 
                                    onValueChange={(val) => handleQuickAssign(playerId, val)}
                                    disabled={teams.length === 0}
                                >
                                    <SelectTrigger className={cn(
                                        "w-[100px] h-8 text-xs font-bold",
                                        isAssigned ? "bg-primary/10 border-primary/20 text-primary" : "text-muted-foreground"
                                    )}>
                                        <SelectValue placeholder={teams.length === 0 ? "-" : "Assign"} />
                                    </SelectTrigger>
                                    <SelectContent align="end">
                                        {teams.map((team, idx) => (
                                            <SelectItem key={team.id} value={team.id}>
                                                Team {idx + 1}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        );
                    })}
                </CardContent>
            </Card>

             {/* Teams Grid (Visualizer) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                {teams.map((team, index) => {
                const teamItems = items[team.id] || [];
                return (
                <DroppableContainer
                    key={team.id}
                    id={team.id}
                    items={teamItems}
                    className="h-full"
                >
                    <Card className={cn(
                        "border-border shadow-sm transition-all h-full flex flex-col hover:shadow-md"
                    )}>
                    <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                        <Input 
                            value={team.name} 
                            onChange={(e) => updateTeamName(team.id, e.target.value)}
                            placeholder={`Team ${index + 1}`}
                            className="font-serif font-bold text-lg h-auto p-0 border-none shadow-none focus-visible:ring-0 bg-transparent w-full"
                        />
                         <Badge variant="secondary" className="ml-2">
                             {teamItems.length}
                         </Badge>
                    </CardHeader>
                    <CardContent className="flex-1 min-h-[100px]">
                        <SortableContext 
                            id={team.id} 
                            items={teamItems} 
                            strategy={verticalListSortingStrategy}
                        >
                        <div className="flex flex-col gap-2">
                            {teamItems.map(playerId => {
                                const player = getPlayer(playerId);
                                if (!player) return null;
                                return <DraggablePlayer key={playerId} id={playerId} player={player} />;
                            })}
                            {teamItems.length === 0 && (
                                <div className="text-center py-8 text-sm text-muted-foreground/30 border-2 border-dashed border-border/50 rounded-lg">
                                    Empty
                                </div>
                            )}
                        </div>
                        </SortableContext>
                    </CardContent>
                    </Card>
                </DroppableContainer>
                );
                })}
            </div>
            
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-10 pb-20">
                 <Button 
                    size="lg" 
                    className="w-full h-12 text-lg font-bold" 
                    disabled={!allAssigned}
                    onClick={() => setStep(4)}
                 >
                    Next: Course Selection <ArrowRight className="ml-2" size={16} />
                 </Button>
            </div>
          </div>
      </>
    );
  };

  const toggleTournamentCourse = (courseId: string) => {
    setSelectedTournamentCourses(prev => {
      if (prev.includes(courseId)) {
        return prev.filter(id => id !== courseId);
      }
      if (prev.length >= 4) {
        toast.error("Maximum of 4 courses allowed");
        return prev;
      }
      return [...prev, courseId];
    });
  };

  const renderStep4 = () => (
    <div className="flex flex-col gap-6 max-w-md mx-auto pb-32">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setStep(3)}>
            <ArrowLeft size={24} />
          </Button>
          <h1 className="text-2xl font-bold">Course Selection</h1>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-destructive"
          onClick={() => setShowCancelConfirm(true)}
          data-testid="button-cancel-tournament-setup"
        >
          Cancel
        </Button>
      </div>

      <p className="text-sm text-muted-foreground text-center">
        Select up to 4 courses for your tournament rounds
      </p>

      <div className="space-y-3">
        {allCourses.map(course => {
          const isSelected = selectedTournamentCourses.includes(course.id);
          return (
            <button
              key={course.id}
              onClick={() => toggleTournamentCourse(course.id)}
              className={cn(
                "w-full flex items-center gap-4 p-4 rounded-xl border transition-all",
                isSelected
                  ? "border-green-500 bg-green-50 ring-2 ring-green-200"
                  : "bg-card hover:bg-accent/50"
              )}
              data-testid={`button-tournament-course-${course.id}`}
            >
              <div className={cn(
                "h-10 w-10 rounded-full flex items-center justify-center",
                isSelected ? "bg-green-500 text-white" : "bg-muted text-muted-foreground"
              )}>
                <MapPin className="h-5 w-5" />
              </div>
              <span className="font-medium text-left flex-1">{course.name}</span>
              {isSelected && (
                <CheckCircle className="h-5 w-5 text-green-500" />
              )}
            </button>
          );
        })}
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-10 pb-20">
        <Button
          size="lg"
          className="w-full h-12 text-lg font-bold"
          disabled={selectedTournamentCourses.length === 0}
          onClick={() => {
            setTournamentSetup(prev => ({
              ...prev,
              tournamentCourses: selectedTournamentCourses,
            }));
            setLocation('/play/tournament-rounds');
          }}
          data-testid="button-to-tournament-setup"
        >
          Tournament Setup <ArrowRight className="ml-2" size={16} />
        </Button>
        {selectedTournamentCourses.length > 0 && (
          <p className="text-center text-sm text-muted-foreground mt-2">
            {selectedTournamentCourses.length} course{selectedTournamentCourses.length !== 1 ? 's' : ''} selected
          </p>
        )}
      </div>
    </div>
  );

  return (
    <Layout>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="p-4 pt-6 min-h-screen pb-32">
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
          {step === 4 && renderStep4()}
        </div>
      </DndContext>
      
      {/* Cancel Setup Confirmation Dialog */}
      <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Tournament Setup?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel tournament setup? Any unsaved changes will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-no">No, Continue Setup</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => {
                resetActiveGame();
                setLocation('/');
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-cancel-yes"
            >
              Yes, Cancel Setup
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
