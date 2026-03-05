import React, { useState, useEffect, useRef } from 'react';
import Layout from '@/components/layout';
import { Player, type Hole, type TeeColor } from '@/lib/mockData';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { GripVertical, User as UserIcon, ArrowLeft, Shuffle, Trash2, Trophy, Plus, CalendarDays, Search, Users, ArrowRight, X, MapPin, CheckCircle, Check, ChevronDown, Camera, RefreshCw, ChevronRight, Loader2, AlertCircle, Pencil } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useData } from '@/lib/dataContext';
import PlayerAvatar from '@/components/player-avatar';
import { useUser } from '@/lib/userContext';
import { useLocation } from 'wouter';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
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
    if (tournamentSetup.status === 'setup') {
      return { pool: currentUser?.id ? [currentUser.id] : [] };
    }
    const teamEntries = teams.reduce((acc, team) => {
      acc[team.id] = Array.from(new Set(team.playerIds));
      return acc;
    }, {} as Record<string, string[]>);
    const assignedIds = new Set(Object.values(teamEntries).flat());
    const allPlayerIds = players.map(p => p.id);
    const initialPool = allPlayerIds.filter(id => !assignedIds.has(id));
    return {
      pool: initialPool,
      ...teamEntries
    };
  });
  
  const initialCleanupDone = useRef(false);
  useEffect(() => {
      if (initialCleanupDone.current) return;
      if (teams.length > 0 && tournamentSetup.status === 'setup') {
          setTeams([]);
          setItems(prev => ({ pool: prev.pool }));
      }
      initialCleanupDone.current = true;
  }, [teams, tournamentSetup.status]);

  // Helper to get all currently selected IDs (Pool + Teams) - deduplicated
  const getAllSelectedIds = () => {
      const teamIds = Object.keys(items).filter(k => k !== 'pool').flatMap(k => items[k]);
      return Array.from(new Set([...items.pool, ...teamIds]));
  };

  // Effect to ensure items has entries for all current teams (only when past setup)
  useEffect(() => {
      if (teams.length === 0) return;
      if (tournamentSetup.status === 'setup') return;
      setItems(prev => {
          let changed = false;
          const newItems = { ...prev };
          for (const team of teams) {
              if (!(team.id in newItems)) {
                  newItems[team.id] = Array.from(new Set(team.playerIds || []));
                  changed = true;
              }
          }
          return changed ? newItems : prev;
      });
  }, [teams, tournamentSetup.status]);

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
      
      let newItemsSnapshot: { [key: string]: string[] } = {};
      setItems(prev => {
          const newItems = { ...prev };
          if (currentContainer && newItems[currentContainer]) {
              newItems[currentContainer] = newItems[currentContainer].filter(id => id !== playerId);
          }
          newItems[targetTeamId] = [...(newItems[targetTeamId] || []), playerId];
          newItemsSnapshot = newItems;
          return newItems;
      });
      
      setTimeout(() => {
          const updatedTeams = teams.map(t => ({
              ...t,
              playerIds: newItemsSnapshot[t.id] || []
          }));
          setTeams(updatedTeams);
      }, 0);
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
      const shuffled = [...allPlayerIds].sort(() => Math.random() - 0.5);
      
      const newItems: { [key: string]: string[] } = { pool: [] };
      const sortedTeams = [...teams].sort((a, b) => {
          const numA = parseInt(a.id.replace('t', ''));
          const numB = parseInt(b.id.replace('t', ''));
          return numA - numB;
      });
      sortedTeams.forEach(t => newItems[t.id] = []);
      
      const totalPlayers = shuffled.length;
      const teamCount = sortedTeams.length;
      const baseSize = Math.floor(totalPlayers / teamCount);
      const remainder = totalPlayers % teamCount;
      
      let idx = 0;
      sortedTeams.forEach((team, teamIdx) => {
          const size = baseSize + (teamIdx < remainder ? 1 : 0);
          for (let i = 0; i < size; i++) {
              newItems[team.id].push(shuffled[idx]);
              idx++;
          }
      });
      
      setItems(newItems);
      
      const updatedTeams = teams.map(t => ({
          ...t,
          playerIds: newItems[t.id] || []
      }));
      setTeams(updatedTeams);
      toast.success("Teams randomized!");
  };

  const getPlayersPerTeam = () => {
      if (teams.length === 0) return 0;
      const total = selectedIds.length;
      return Math.ceil(total / teams.length);
  };

  const handleSlotChange = (teamId: string, slotIndex: number, newPlayerId: string | null, oldPlayerId: string | null) => {
      setItems(prev => {
          const newItems = { ...prev };
          if (oldPlayerId) {
              newItems[teamId] = newItems[teamId].filter(id => id !== oldPlayerId);
              newItems.pool = [...newItems.pool, oldPlayerId];
          }
          if (newPlayerId) {
              Object.keys(newItems).forEach(key => {
                  newItems[key] = newItems[key].filter(id => id !== newPlayerId);
              });
              const teamPlayers = newItems[teamId] || [];
              teamPlayers.splice(slotIndex, 0, newPlayerId);
              newItems[teamId] = teamPlayers;
          }
          const updatedTeams = teams.map(t => ({
              ...t,
              playerIds: newItems[t.id] || []
          }));
          setTeams(updatedTeams);
          return newItems;
      });
  };

  useEffect(() => {
      if (teams.length === 0) return;
      const poolPlayers = items.pool || [];
      if (poolPlayers.length !== 1) return;
      
      const lastPlayer = poolPlayers[0];
      const playersPerTeam = getPlayersPerTeam();
      
      const sortedTeams = [...teams].sort((a, b) => {
          const numA = parseInt(a.id.replace('t', ''));
          const numB = parseInt(b.id.replace('t', ''));
          return numA - numB;
      });
      
      for (const team of sortedTeams) {
          const teamPlayers = items[team.id] || [];
          if (teamPlayers.length < playersPerTeam) {
              handleSlotChange(team.id, teamPlayers.length, lastPlayer, null);
              return;
          }
      }
      
      const lastTeam = sortedTeams[sortedTeams.length - 1];
      const lastTeamPlayers = items[lastTeam.id] || [];
      handleSlotChange(lastTeam.id, lastTeamPlayers.length, lastPlayer, null);
  }, [items.pool?.length, teams.length]);

  const renderStep3 = () => {
    const allAssigned = (items.pool || []).length === 0;
    const playersPerTeam = getPlayersPerTeam();

    const sortedTeams = [...teams].sort((a, b) => {
        const numA = parseInt(a.id.replace('t', ''));
        const numB = parseInt(b.id.replace('t', ''));
        return numA - numB;
    });

    const availablePlayers = (items.pool || []).map(id => getPlayer(id)).filter(Boolean) as Player[];
    availablePlayers.sort((a, b) => a.name.localeCompare(b.name));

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

          <div className="mb-6 flex items-center gap-4">
            <div className="flex flex-col gap-2 flex-1">
              <label className="text-sm font-medium">Number of Teams</label>
              <Select 
                  value={teams.length === 0 ? "" : teams.length.toString()} 
                  onValueChange={(val) => updateTeamCount(parseInt(val))}
              >
                  <SelectTrigger className="w-full md:w-[200px] bg-background">
                      <SelectValue placeholder="-" />
                  </SelectTrigger>
                  <SelectContent>
                      {Array.from({ length: 11 }, (_, i) => i + 2).map(num => (
                          <SelectItem key={num} value={num.toString()}>{num} Teams</SelectItem>
                      ))}
                  </SelectContent>
              </Select>
            </div>
            {teams.length > 0 && (
                <Button 
                    size="sm" 
                    variant="outline" 
                    className="h-9 text-xs gap-1 mt-6"
                    onClick={handleRandomizeTeams}
                >
                    <Shuffle size={14} /> Randomize
                </Button>
            )}
          </div>

          {teams.length > 0 && (
          <div className="mb-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {sortedTeams.map((team, index) => {
                const teamPlayers = items[team.id] || [];
                const slots = Array.from({ length: playersPerTeam }, (_, i) => teamPlayers[i] || null);

                return (
                    <Card key={team.id} className="border-border shadow-sm">
                    <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                        <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <Input 
                                value={team.name} 
                                onChange={(e) => updateTeamName(team.id, e.target.value)}
                                placeholder={`Team ${index + 1}`}
                                className="font-serif font-bold text-lg h-auto p-0 border-none shadow-none focus-visible:ring-0 bg-transparent w-full"
                            />
                            <Pencil className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        </div>
                        <Badge variant="secondary" className="ml-2">
                            {teamPlayers.length}/{playersPerTeam}
                        </Badge>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {slots.map((playerId, slotIdx) => {
                            const player = playerId ? getPlayer(playerId) : null;
                            return (
                                <Select
                                    key={`${team.id}-slot-${slotIdx}`}
                                    value={playerId || "empty"}
                                    onValueChange={(val) => {
                                        if (val === "empty") {
                                            handleSlotChange(team.id, slotIdx, null, playerId);
                                        } else {
                                            handleSlotChange(team.id, slotIdx, val, playerId);
                                        }
                                    }}
                                >
                                    <SelectTrigger className={cn(
                                        "w-full h-10",
                                        player ? "font-bold" : "text-muted-foreground"
                                    )}>
                                        <div className="flex items-center gap-2">
                                            {player ? (
                                                <>
                                                    <PlayerAvatar playerId={playerId!} name={player.name} avatar={player.avatar} size="sm" className="bg-primary/10 text-primary" />
                                                    <span className="text-sm">{player.name}</span>
                                                </>
                                            ) : (
                                                <span className="text-sm">Player {slotIdx + 1}</span>
                                            )}
                                        </div>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {player && (
                                            <SelectItem value="empty">
                                                <span className="text-muted-foreground">Remove player</span>
                                            </SelectItem>
                                        )}
                                        {availablePlayers.map(ap => (
                                            <SelectItem key={ap.id} value={ap.id}>
                                                <div className="flex items-center gap-2">
                                                    <span>{ap.name}</span>
                                                </div>
                                            </SelectItem>
                                        ))}
                                        {teamPlayers.filter(id => id && id !== playerId).map(id => {
                                            const tp = getPlayer(id);
                                            return tp ? null : null;
                                        })}
                                    </SelectContent>
                                </Select>
                            );
                        })}
                    </CardContent>
                    </Card>
                );
                })}
            </div>

            {availablePlayers.length > 0 && (
                <Card className="border-border mb-8">
                    <CardHeader className="pb-3 border-b bg-muted/20">
                        <h3 className="font-bold text-sm uppercase tracking-wider flex items-center gap-2">
                            <span>Available Players</span>
                            <Badge variant="outline">{availablePlayers.length}</Badge>
                        </h3>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-2">
                        {availablePlayers.map(player => (
                            <div key={player.id} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                                <PlayerAvatar playerId={player.id} name={player.name} avatar={player.avatar} size="md" className="bg-primary/10 text-primary" />
                                <span className="font-bold text-sm">{player.name}</span>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}
            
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
          )}
      </>
    );
  };

  const BUILTIN_IDS = new Set(['norman', 'fazio', 'love', 'dye', 'bryce']);

  const courseListForStep4 = allCourses.map(c => ({
    id: c.id,
    name: c.name,
    source: (BUILTIN_IDS.has(c.id) ? 'builtin' : 'db') as 'db' | 'builtin',
  }));

  type Step4Flow = 'select' | 'pick-update-course' | 'scanning' | 'confirm-new' | 'confirm-update' | 'name-prompt';
  const [step4Flow, setStep4Flow] = useState<Step4Flow>('select');
  const [courseDropdownOpen, setCourseDropdownOpen] = useState(false);
  const [updateCourseId, setUpdateCourseId] = useState('');
  const [isUpdateMode, setIsUpdateMode] = useState(false);
  const [scanResult, setScanResult] = useState<{ courseName: string | null; holes: { number: number; par: number; yardage: number; handicap: number }[]; tees: Record<string, any> | null } | null>(null);
  const [courseName, setCourseName] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [showCourseDeleteConfirm, setShowCourseDeleteConfirm] = useState(false);
  const [deleteCourseId, setDeleteCourseId] = useState('');
  const [updateCourseName, setUpdateCourseName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const generateTees = (baseHoles: Hole[]): Record<TeeColor, Hole[]> => {
    const modify = (holes: Hole[], yardageMod: number, handicapShift: number = 0): Hole[] => {
      return holes.map(h => ({
        ...h,
        yardage: Math.max(50, h.yardage + yardageMod),
        handicap: ((h.handicap + handicapShift - 1) % 18) + 1
      }));
    };
    return {
      'Platinum': modify(baseHoles, 30, 0),
      'Black': baseHoles,
      'Blue': modify(baseHoles, 15, 0),
      'White': modify(baseHoles, -25, 2),
      'Red': modify(baseHoles, -60, 3),
      'Green': modify(baseHoles, -50, 4),
      'Gold': modify(baseHoles, -80, 6)
    };
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleCameraCapture = (isUpdate: boolean) => {
    setIsUpdateMode(isUpdate);
    if (isUpdate && !updateCourseId) {
      toast.error("Please select a course to update first");
      return;
    }
    setScanError(null);
    setScanResult(null);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStep4Flow('scanning');
    setIsScanning(true);
    setScanError(null);
    try {
      const base64 = await fileToBase64(file);
      const res = await fetch('/api/courses/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64 }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to scan scorecard');
      }
      const result = await res.json();
      setScanResult(result);
      if (isUpdateMode) {
        const existingName = courseListForStep4.find(c => c.id === updateCourseId)?.name || '';
        setUpdateCourseName(result.courseName || existingName);
        setStep4Flow('confirm-update');
      } else if (!result.courseName) {
        setCourseName('');
        setStep4Flow('name-prompt');
      } else {
        setCourseName(result.courseName);
        setStep4Flow('confirm-new');
      }
    } catch (err: any) {
      setScanError(err.message || 'Something went wrong');
      setStep4Flow('select');
      toast.error(err.message || 'Failed to scan scorecard');
    } finally {
      setIsScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    try {
      const res = await fetch(`/api/courses/${courseId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete course');
      toast.success("Course removed successfully");
      setSelectedTournamentCourses(prev => prev.filter(id => id !== courseId));
      if (updateCourseId === courseId) setUpdateCourseId('');
      setShowCourseDeleteConfirm(false);
      setDeleteCourseId('');
      setTimeout(() => window.location.reload(), 500);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete course');
    }
  };

  const isDuplicateCourseName = (name: string, excludeId?: string) => {
    return courseListForStep4.some(c => c.name.toLowerCase().trim() === name.toLowerCase().trim() && c.id !== excludeId);
  };

  const handleSaveNewCourse = async () => {
    if (!scanResult) return;
    if (!courseName.trim()) {
      toast.error("Please enter a course name");
      return;
    }
    if (isDuplicateCourseName(courseName.trim())) {
      toast.error("A course with this name already exists");
      return;
    }
    try {
      let tees = scanResult.tees;
      if (!tees) {
        tees = Object.fromEntries(
          Object.entries(generateTees(scanResult.holes as Hole[])).map(([k, v]) => [k, v])
        );
      }
      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: courseName.trim(), holes: scanResult.holes, tees, source: 'scan' }),
      });
      if (!res.ok) throw new Error('Failed to save course');
      const saved = await res.json();
      toast.success("Course added successfully!", { icon: <CheckCircle className="h-5 w-5 text-green-500" /> });
      setSelectedTournamentCourses(prev => prev.length < 4 ? [...prev, saved.id] : prev);
      setStep4Flow('select');
      setTimeout(() => window.location.reload(), 500);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save course');
    }
  };

  const handleUpdateCourse = async () => {
    if (!scanResult || !updateCourseId) return;

    const finalName = updateCourseName.trim();
    if (!finalName) {
      toast.error("Please enter a course name");
      return;
    }
    if (isDuplicateCourseName(finalName, updateCourseId)) {
      toast.error("A course with this name already exists");
      return;
    }

    try {
      let tees = scanResult.tees;
      if (!tees) {
        tees = Object.fromEntries(
          Object.entries(generateTees(scanResult.holes as Hole[])).map(([k, v]) => [k, v])
        );
      }
      const courseInfo = courseListForStep4.find(c => c.id === updateCourseId);
      const isBuiltin = courseInfo?.source === 'builtin';
      if (isBuiltin) {
        const res = await fetch('/api/courses', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: finalName, holes: scanResult.holes, tees, source: 'scan' }),
        });
        if (!res.ok) throw new Error('Failed to save updated course');
      } else {
        const updateData: any = { holes: scanResult.holes, tees, source: 'scan', name: finalName };
        const res = await fetch(`/api/courses/${updateCourseId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updateData),
        });
        if (!res.ok) throw new Error('Failed to update course');
      }
      toast.success("Course updated successfully!", { icon: <CheckCircle className="h-5 w-5 text-green-500" /> });
      setStep4Flow('select');
      setTimeout(() => window.location.reload(), 500);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update course');
    }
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

  const totalPar = scanResult ? scanResult.holes.reduce((sum, h) => sum + h.par, 0) : 0;
  const totalYardage = scanResult ? scanResult.holes.reduce((sum, h) => sum + h.yardage, 0) : 0;
  const frontNine = scanResult ? scanResult.holes.filter(h => h.number <= 9) : [];
  const backNine = scanResult ? scanResult.holes.filter(h => h.number > 9) : [];

  const renderStep4 = () => (
    <div className="pb-32">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileSelected}
        data-testid="input-tournament-camera-capture"
      />

      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (step4Flow === 'select') {
                setStep(3);
              } else {
                setStep4Flow('select');
              }
            }}
            data-testid="button-back-step4"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold">Select Course</h1>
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

      {step4Flow === 'scanning' && (
        <div className="flex flex-col items-center justify-center py-20 gap-6">
          <div className="relative">
            <div className="h-24 w-24 rounded-full bg-green-100 flex items-center justify-center animate-pulse">
              <Camera className="h-12 w-12 text-green-600" />
            </div>
            <div className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full bg-white shadow flex items-center justify-center">
              <Loader2 className="h-5 w-5 text-green-600 animate-spin" />
            </div>
          </div>
          <div className="text-center">
            <h2 className="text-lg font-bold mb-1">Analyzing Scorecard</h2>
            <p className="text-sm text-muted-foreground">Reading course details from your photo...</p>
          </div>
        </div>
      )}

      {step4Flow === 'select' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Choose Courses (up to 4)</label>
            <Popover open={courseDropdownOpen} onOpenChange={setCourseDropdownOpen}>
              <PopoverTrigger asChild>
                <button
                  className="flex h-14 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  data-testid="select-tournament-course-dropdown"
                >
                  <span className={cn(
                    selectedTournamentCourses.length === 0 && "text-muted-foreground"
                  )}>
                    {selectedTournamentCourses.length === 0
                      ? "Select courses..."
                      : `${selectedTournamentCourses.length} course${selectedTournamentCourses.length !== 1 ? 's' : ''} selected`}
                  </span>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <div className="max-h-[300px] overflow-y-auto">
                  {courseListForStep4.map(c => {
                    const isSelected = selectedTournamentCourses.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        onClick={() => toggleTournamentCourse(c.id)}
                        className={cn(
                          "flex w-full items-center gap-2 px-3 py-3 text-sm hover:bg-accent transition-colors",
                          isSelected && "bg-accent/50"
                        )}
                        data-testid={`select-tournament-course-${c.id}`}
                      >
                        <div className={cn(
                          "h-4 w-4 rounded-sm border flex items-center justify-center flex-shrink-0",
                          isSelected ? "bg-green-600 border-green-600 text-white" : "border-muted-foreground/30"
                        )}>
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>
                        <MapPin className="h-4 w-4 text-green-600 flex-shrink-0" />
                        <span className="flex-1 text-left">{c.name}</span>
                        {c.source === 'db' && (
                          <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full ml-1">Scanned</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          {selectedTournamentCourses.length > 0 && (
            <div className="space-y-2">
              {selectedTournamentCourses.map(id => {
                const course = courseListForStep4.find(c => c.id === id);
                if (!course) return null;
                return (
                  <div key={id} className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg" data-testid={`display-selected-tournament-course-${id}`}>
                    <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                    <span className="font-medium text-green-900 text-sm flex-1">{course.name}</span>
                    <button
                      onClick={() => toggleTournamentCourse(id)}
                      className="text-muted-foreground hover:text-destructive"
                      data-testid={`button-remove-tournament-course-${id}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">or scan a scorecard</span>
            </div>
          </div>

          <button
            onClick={() => handleCameraCapture(false)}
            className="w-full flex items-center gap-4 p-5 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all group"
            data-testid="button-tournament-add-new-course"
          >
            <div className="h-14 w-14 rounded-full bg-green-100 flex items-center justify-center text-green-600 group-hover:scale-110 transition-transform">
              <Plus className="h-7 w-7" />
            </div>
            <div className="text-left">
              <h3 className="font-bold text-base">Add New Course</h3>
              <p className="text-sm text-muted-foreground">Take a photo of the scorecard</p>
            </div>
            <Camera className="h-5 w-5 text-muted-foreground ml-auto" />
          </button>

          <button
            onClick={() => {
              setUpdateCourseId('');
              setStep4Flow('pick-update-course');
            }}
            className="w-full flex items-center gap-4 p-5 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all group"
            data-testid="button-tournament-update-course"
          >
            <div className="h-14 w-14 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
              <RefreshCw className="h-7 w-7" />
            </div>
            <div className="text-left">
              <h3 className="font-bold text-base">Update Existing Course</h3>
              <p className="text-sm text-muted-foreground">Re-scan to update course data</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground ml-auto" />
          </button>

          <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-10 pb-20">
            <Button
              size="lg"
              className="w-full h-14 text-lg font-bold bg-green-700 hover:bg-green-800"
              disabled={selectedTournamentCourses.length === 0}
              onClick={() => {
                setTournamentSetup(prev => ({
                  ...prev,
                  tournamentCourses: selectedTournamentCourses,
                }));
                setLocation('/play/tournament-rounds');
              }}
              data-testid="button-to-tournament-rounds"
            >
              <CheckCircle className="h-5 w-5 mr-2" />
              Continue to Round Setup
            </Button>
            {selectedTournamentCourses.length > 0 && (
              <p className="text-center text-sm text-muted-foreground mt-2">
                {selectedTournamentCourses.length} course{selectedTournamentCourses.length !== 1 ? 's' : ''} selected
              </p>
            )}
          </div>
        </div>
      )}

      {step4Flow === 'pick-update-course' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <button
              onClick={() => { setStep4Flow('select'); setUpdateCourseId(''); }}
              className="h-10 w-10 rounded-full bg-muted flex items-center justify-center"
              data-testid="button-back-from-tournament-update-pick"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-lg font-bold">Update a Course</h2>
              <p className="text-sm text-muted-foreground">Select a course, then scan the new scorecard</p>
            </div>
          </div>

          <div className="space-y-3">
            {courseListForStep4.map(c => (
              <button
                key={c.id}
                onClick={() => setUpdateCourseId(c.id)}
                className={cn(
                  "w-full flex items-center gap-4 p-4 rounded-xl border transition-all",
                  updateCourseId === c.id
                    ? "border-blue-500 bg-blue-50 ring-2 ring-blue-200"
                    : "bg-card hover:bg-accent/50"
                )}
                data-testid={`button-tournament-pick-update-${c.id}`}
              >
                <div className={cn(
                  "h-10 w-10 rounded-full flex items-center justify-center",
                  updateCourseId === c.id ? "bg-blue-500 text-white" : "bg-muted text-muted-foreground"
                )}>
                  <MapPin className="h-5 w-5" />
                </div>
                <span className="font-medium text-left flex-1">{c.name}</span>
                {updateCourseId === c.id && (
                  <CheckCircle className="h-5 w-5 text-blue-500" />
                )}
              </button>
            ))}
          </div>

          <Button
            onClick={() => {
              if (!updateCourseId) {
                toast.error("Please select a course to update");
                return;
              }
              handleCameraCapture(true);
            }}
            disabled={!updateCourseId}
            className="w-full h-14 text-lg gap-3 bg-blue-600 hover:bg-blue-700"
            data-testid="button-tournament-scan-for-update"
          >
            <Camera className="h-6 w-6" />
            Scan Scorecard
          </Button>

          {updateCourseId && (
            <Button
              variant="outline"
              onClick={() => {
                setDeleteCourseId(updateCourseId);
                setShowCourseDeleteConfirm(true);
              }}
              className="w-full h-12 bg-red-600 hover:bg-red-700 text-white border-none"
              data-testid="button-tournament-remove-course"
            >
              <Trash2 className="h-5 w-5 mr-2" />
              Remove Course
            </Button>
          )}
        </div>
      )}

      {step4Flow === 'name-prompt' && (
        <div className="space-y-6">
          <div className="text-center py-4">
            <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 mx-auto mb-4">
              <AlertCircle className="h-8 w-8" />
            </div>
            <h2 className="text-lg font-bold mb-2">Course Name Needed</h2>
            <p className="text-sm text-muted-foreground">
              We couldn't find the course name on the scorecard. Please enter it below.
            </p>
          </div>

          <Input
            value={courseName}
            onChange={(e) => setCourseName(e.target.value)}
            placeholder="Enter course name..."
            className="h-14 text-lg"
            autoFocus
            data-testid="input-tournament-course-name"
          />

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setStep4Flow('select')}>
              Cancel
            </Button>
            <Button
              className="flex-1 bg-green-700 hover:bg-green-800"
              disabled={!courseName.trim()}
              onClick={() => setStep4Flow('confirm-new')}
              data-testid="button-tournament-confirm-name"
            >
              Continue
            </Button>
          </div>
        </div>
      )}

      {step4Flow === 'confirm-new' && scanResult && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-600">
              <CheckCircle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Scorecard Scanned</h2>
              <p className="text-sm text-muted-foreground">Review the extracted data below</p>
            </div>
          </div>

          <div className="bg-card border rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <label className="text-xs text-muted-foreground">Course Name</label>
                <Input
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  className="mt-1 h-10 font-bold text-lg border-none p-0 shadow-none focus-visible:ring-0"
                  data-testid="input-tournament-edit-course-name"
                />
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Par</p>
                <p className="text-2xl font-bold text-green-700">{totalPar}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span>{totalYardage.toLocaleString()} yards</span>
              <span>•</span>
              <span>18 holes</span>
              {scanResult.tees && (
                <>
                  <span>•</span>
                  <span>{Object.keys(scanResult.tees).length} tee{Object.keys(scanResult.tees).length !== 1 ? 's' : ''}</span>
                </>
              )}
            </div>
          </div>

          <TournamentHoleDataTable frontNine={frontNine} backNine={backNine} />

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setStep4Flow('select')} data-testid="button-tournament-cancel-save">
              Cancel
            </Button>
            <Button className="flex-1 bg-green-700 hover:bg-green-800" onClick={handleSaveNewCourse} data-testid="button-tournament-save-course">
              <Plus className="h-4 w-4 mr-2" />
              Save Course
            </Button>
          </div>
        </div>
      )}

      {step4Flow === 'confirm-update' && scanResult && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
              <RefreshCw className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Update Course Data</h2>
              <p className="text-sm text-muted-foreground">Review and confirm changes</p>
            </div>
          </div>

          <div className="bg-card border rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex-1">
                <label className="text-xs text-muted-foreground">Course Name</label>
                <Input
                  value={updateCourseName}
                  onChange={(e) => setUpdateCourseName(e.target.value)}
                  className="mt-1 h-10 font-bold text-lg border-none p-0 shadow-none focus-visible:ring-0"
                  data-testid="input-tournament-update-course-name"
                />
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Par</p>
                <p className="text-2xl font-bold text-blue-700">{totalPar}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span>{totalYardage.toLocaleString()} yards</span>
              <span>•</span>
              <span>18 holes</span>
            </div>
          </div>

          <TournamentHoleDataTable frontNine={frontNine} backNine={backNine} />

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setStep4Flow('select')} data-testid="button-tournament-cancel-update">
              Cancel
            </Button>
            <Button className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={handleUpdateCourse} data-testid="button-tournament-confirm-update">
              <RefreshCw className="h-4 w-4 mr-2" />
              Update Course
            </Button>
          </div>
        </div>
      )}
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
              onClick={async () => {
                await resetActiveGame();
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

      <Dialog open={showCourseDeleteConfirm} onOpenChange={setShowCourseDeleteConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Course?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to remove "{courseListForStep4.find(c => c.id === deleteCourseId)?.name}"? This cannot be undone.
          </p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowCourseDeleteConfirm(false)} data-testid="button-tournament-cancel-delete">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => handleDeleteCourse(deleteCourseId)}
              data-testid="button-tournament-confirm-delete"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function TournamentHoleDataTable({ frontNine, backNine }: { frontNine: { number: number; par: number; yardage: number; handicap: number }[]; backNine: { number: number; par: number; yardage: number; handicap: number }[] }) {
  const frontPar = frontNine.reduce((s, h) => s + h.par, 0);
  const backPar = backNine.reduce((s, h) => s + h.par, 0);
  const frontYards = frontNine.reduce((s, h) => s + h.yardage, 0);
  const backYards = backNine.reduce((s, h) => s + h.yardage, 0);

  return (
    <ScrollArea className="w-full">
      <div className="min-w-[600px]">
        <div className="mb-3">
          <h4 className="text-xs font-bold text-muted-foreground uppercase mb-1">Front Nine</h4>
          <div className="bg-card border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-green-50">
                  <th className="px-2 py-1.5 text-left text-xs font-bold">Hole</th>
                  {frontNine.map(h => (
                    <th key={h.number} className="px-2 py-1.5 text-center text-xs font-bold">{h.number}</th>
                  ))}
                  <th className="px-2 py-1.5 text-center text-xs font-bold bg-green-100">Out</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Par</td>
                  {frontNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.par}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">{frontPar}</td>
                </tr>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Yards</td>
                  {frontNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.yardage}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">{frontYards}</td>
                </tr>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Hcp</td>
                  {frontNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.handicap}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">-</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold text-muted-foreground uppercase mb-1">Back Nine</h4>
          <div className="bg-card border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-green-50">
                  <th className="px-2 py-1.5 text-left text-xs font-bold">Hole</th>
                  {backNine.map(h => (
                    <th key={h.number} className="px-2 py-1.5 text-center text-xs font-bold">{h.number}</th>
                  ))}
                  <th className="px-2 py-1.5 text-center text-xs font-bold bg-green-100">In</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Par</td>
                  {backNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.par}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">{backPar}</td>
                </tr>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Yards</td>
                  {backNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.yardage}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">{backYards}</td>
                </tr>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Hcp</td>
                  {backNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.handicap}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">-</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end mt-2 gap-4 text-sm">
          <span className="text-muted-foreground">Total Par: <span className="font-bold text-foreground">{frontPar + backPar}</span></span>
          <span className="text-muted-foreground">Total Yards: <span className="font-bold text-foreground">{(frontYards + backYards).toLocaleString()}</span></span>
        </div>
      </div>
    </ScrollArea>
  );
}
