import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { MOCK_PLAYERS, Player } from '@/lib/mockData';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { GripVertical, User as UserIcon, ArrowLeft, Shuffle, Trash2, Trophy, Plus, CalendarDays, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { useLocation } from 'wouter';
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { format } from "date-fns";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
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
          <p className="font-bold text-sm leading-tight">{player.username || player.name}</p>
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
    activeRoundId, 
    roundStatus, 
    restartRound,
    tournamentSetup,
    setTournamentSetup
  } = useData();
  
  // Local state for tee time parsing/display
  // Initialize from context if available, otherwise default
  const [teeHour, setTeeHour] = useState("8");
  const [teeMinute, setTeeMinute] = useState("00");
  const [teeAmPm, setTeeAmPm] = useState("AM");

  // Sync local state to context when changed
  useEffect(() => {
    const timeString = `${teeHour}:${teeMinute} ${teeAmPm}`;
    setTournamentSetup(prev => ({ ...prev, teeTime: timeString }));
  }, [teeHour, teeMinute, teeAmPm, setTournamentSetup]);

  // Dialog State
  const [isAddPlayerOpen, setIsAddPlayerOpen] = useState(false);
  const [pendingAddIds, setPendingAddIds] = useState<string[]>([]);

  // We need a map of items for dnd-kit
  const [items, setItems] = useState<{ [key: string]: string[] }>(() => {
    // START EMPTY (Only Current User)
    // User requested "add a player then assign".
    // So Pool starts with just Current User (creator) if not assigned, or empty if assigned.
    
    const assignedIds = teams.flatMap(t => t.playerIds);
    let poolIds: string[] = [];
    
    if (!assignedIds.includes(currentUser.id)) {
        poolIds = [currentUser.id];
    }

    return {
      pool: poolIds,
      ...teams.reduce((acc, team) => ({ ...acc, [team.id]: team.playerIds }), {})
    };
  });

  const [activeId, setActiveId] = useState<string | null>(null);

  const handleAddPlayers = () => {
      // Add pending players to pool
      setItems(prev => ({
          ...prev,
          pool: [...prev.pool, ...pendingAddIds]
      }));
      setPendingAddIds([]);
      setIsAddPlayerOpen(false);
  };

  const handleTogglePending = (id: string) => {
      setPendingAddIds(prev => 
          prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
      );
  };

  // Get all currently tracked IDs (pool + teams) to exclude from add list
  const trackedIds = [
      ...items.pool,
      ...Object.keys(items).filter(k => k !== 'pool').flatMap(k => items[k])
  ];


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
      
      // Find where player is currently (should be pool, but could be other team)
      const currentContainer = findContainer(playerId);
      
      if (currentContainer === targetTeamId) return; // Already there
      
      // Update items
      setItems(prev => {
          const newItems = { ...prev };
          
          // Remove from old
          if (currentContainer && newItems[currentContainer]) {
              newItems[currentContainer] = newItems[currentContainer].filter(id => id !== playerId);
          }
          
          // Add to new
          newItems[targetTeamId] = [...(newItems[targetTeamId] || []), playerId];
          
          // Check Auto-fill Logic
          // We assume 2 main teams for this quick assign feature
          if (teams.length >= 2) {
              const team1Id = teams[0].id;
              const team2Id = teams[1].id;
              
              const t1Count = newItems[team1Id].length;
              const t2Count = newItems[team2Id].length;
              const poolCount = newItems.pool.length;
              const total = t1Count + t2Count + poolCount;
              const half = Math.ceil(total / 2);
              
              if (poolCount > 0) {
                  if (t1Count >= half) {
                      // Fill rest to Team 2
                      newItems[team2Id] = [...newItems[team2Id], ...newItems.pool];
                      newItems.pool = [];
                      toast.success("Remaining players auto-assigned to Team 2");
                  } else if (t2Count >= half) {
                      // Fill rest to Team 1
                      newItems[team1Id] = [...newItems[team1Id], ...newItems.pool];
                      newItems.pool = [];
                      toast.success("Remaining players auto-assigned to Team 1");
                  }
              }
          }
          
          // Sync back to teams context immediately for responsiveness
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
    
    // Sync back to teams context
    const updatedTeams = teams.map(t => ({
      ...t,
      playerIds: items[t.id] || []
    }));
    setTeams(updatedTeams);
  };
  
  // Helper to get player object
  const getPlayer = (id: string) => MOCK_PLAYERS.find(p => p.id === id);

  const allPlayersAssigned = items.pool.length === 0;

  const handleRandomize = () => {
    // Collect all player IDs
    const allPlayerIds = MOCK_PLAYERS.map(p => p.id);
    
    // Shuffle array
    const shuffled = [...allPlayerIds].sort(() => Math.random() - 0.5);
    
    // Distribute to teams (max 4 per team)
    const newItems: { [key: string]: string[] } = { pool: [] };
    
    // Clear existing team assignments in newItems
    teams.forEach(t => {
        newItems[t.id] = [];
    });
    
    let currentTeamIndex = 0;
    
    shuffled.forEach(playerId => {
        const teamId = teams[currentTeamIndex].id;
        
        // If team is full (4 players), move to next team
        if (newItems[teamId].length >= 4) {
            currentTeamIndex++;
        }
        
        // If we ran out of teams, put remaining in pool
        if (currentTeamIndex >= teams.length) {
            newItems.pool.push(playerId);
        } else {
            newItems[teams[currentTeamIndex].id].push(playerId);
        }
    });
    
    setItems(newItems);
    
    // Sync back to teams context
    const updatedTeams = teams.map(t => ({
      ...t,
      playerIds: newItems[t.id] || []
    }));
    setTeams(updatedTeams);
  };

  const handleAddTeam = () => {
    const newTeamId = `t${teams.length + 1}`;
    const newTeam = {
      id: newTeamId,
      name: `Team ${teams.length + 1}`,
      playerIds: []
    };
    
    // Update local dnd items state
    setItems(prev => ({
        ...prev,
        [newTeamId]: []
    }));
    
    // Update context
    setTeams([...teams, newTeam]);
  };

  const handleClearTeams = () => {
      // Clear teams but KEEP current user in pool
      // Actually, per "require add", maybe we clear everything except current user?
      
      const newItems: { [key: string]: string[] } = {
          pool: [currentUser.id], // Reset to just me
      };
      
      teams.forEach(t => {
          newItems[t.id] = [];
      });
      
      setItems(newItems);
      
      // Sync back to teams context
      const updatedTeams = teams.map(t => ({
          ...t,
          playerIds: []
      }));
      setTeams(updatedTeams);
  };

  return (
    <Layout>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="p-6 pt-8 min-h-screen pb-32">
          <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => setLocation('/')}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">Tournament Setup</h1>
          </div>
          
          <div className="mb-8 flex flex-col gap-4">
            <p className="text-muted-foreground">Add players to the pool, then drag them to organize teams.</p>
            
            {/* Event Name and Date Pickers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                    placeholder="Tournament Name" 
                    value={tournamentSetup.eventName || ''} 
                    onChange={(e) => setTournamentSetup(prev => ({ ...prev, eventName: e.target.value }))}
                    className="bg-background"
                />
                <div className="grid grid-cols-2 gap-2">
                    {/* Start Date */}
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn(
                                    "w-full justify-start text-left font-normal bg-background px-3",
                                    !tournamentSetup.startDate && "text-muted-foreground"
                                )}
                            >
                                <CalendarDays size={16} className="mr-2" />
                                {tournamentSetup.startDate ? format(tournamentSetup.startDate, "MMM d") : <span>Start</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                            <CalendarComponent
                                mode="single"
                                selected={tournamentSetup.startDate}
                                onSelect={(date) => setTournamentSetup(prev => ({ ...prev, startDate: date }))}
                                initialFocus
                            />
                        </PopoverContent>
                    </Popover>

                    {/* End Date */}
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn(
                                    "w-full justify-start text-left font-normal bg-background px-3",
                                    !tournamentSetup.endDate && "text-muted-foreground"
                                )}
                            >
                                <CalendarDays size={16} className="mr-2" />
                                {tournamentSetup.endDate ? format(tournamentSetup.endDate, "MMM d") : <span>End</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                            <CalendarComponent
                                mode="single"
                                selected={tournamentSetup.endDate}
                                onSelect={(date) => setTournamentSetup(prev => ({ ...prev, endDate: date }))}
                                initialFocus
                            />
                        </PopoverContent>
                    </Popover>
                </div>

                {/* Tee Time Picker */}
                <Popover>
                    <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={cn(
                                "w-full justify-start text-left font-normal bg-background px-3"
                            )}
                        >
                            <Clock size={16} className="mr-2" />
                            {`${teeHour}:${teeMinute} ${teeAmPm}`}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                        <div className="flex h-64 divide-x">
                            <ScrollArea className="w-16">
                                <div className="flex flex-col p-2">
                                    {Array.from({ length: 12 }, (_, i) => i + 1).map((hour) => (
                                        <Button
                                            key={hour}
                                            variant="ghost"
                                            size="sm"
                                            className={cn(
                                                "w-full justify-center font-normal",
                                                teeHour === hour.toString() && "bg-primary text-primary-foreground font-bold hover:bg-primary hover:text-primary-foreground"
                                            )}
                                            onClick={() => setTeeHour(hour.toString())}
                                        >
                                            {hour}
                                        </Button>
                                    ))}
                                </div>
                                <ScrollBar orientation="vertical" className="invisible" />
                            </ScrollArea>
                            <ScrollArea className="w-16">
                                <div className="flex flex-col p-2">
                                    {Array.from({ length: 12 }, (_, i) => i * 5).map((minute) => (
                                        <Button
                                            key={minute}
                                            variant="ghost"
                                            size="sm"
                                            className={cn(
                                                "w-full justify-center font-normal",
                                                teeMinute === minute.toString().padStart(2, '0') && "bg-primary text-primary-foreground font-bold hover:bg-primary hover:text-primary-foreground"
                                            )}
                                            onClick={() => setTeeMinute(minute.toString().padStart(2, '0'))}
                                        >
                                            {minute.toString().padStart(2, '0')}
                                        </Button>
                                    ))}
                                </div>
                                <ScrollBar orientation="vertical" className="invisible" />
                            </ScrollArea>
                            <div className="flex flex-col p-2 w-16 bg-muted/20">
                                {['AM', 'PM'].map((ampm) => (
                                    <Button
                                        key={ampm}
                                        variant="ghost"
                                        size="sm"
                                        className={cn(
                                            "w-full justify-center font-normal mb-1",
                                            teeAmPm === ampm && "bg-primary text-primary-foreground font-bold hover:bg-primary hover:text-primary-foreground"
                                        )}
                                        onClick={() => setTeeAmPm(ampm)}
                                    >
                                        {ampm}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </PopoverContent>
                </Popover>
            </div>
          </div>
          
          {/* Unassigned / Bench Area */}
          <div className="mt-8 mb-8">
            <div className="flex items-center justify-between mb-4">
               <div className="flex items-center gap-2">
                   <UserIcon size={18} className="text-muted-foreground" />
                   <h2 className="font-bold text-lg text-muted-foreground">Player Pool</h2>
                   <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{items.pool.length} Players</span>
               </div>
               <div className="flex gap-2">
                    <Dialog open={isAddPlayerOpen} onOpenChange={setIsAddPlayerOpen}>
                        <DialogContent>
                            <SelectPlayersContent 
                                selectedIds={pendingAddIds}
                                onToggle={handleTogglePending}
                                onSave={handleAddPlayers}
                                alreadyAssignedIds={trackedIds}
                            />
                        </DialogContent>
                    </Dialog>
                    <Button size="sm" onClick={() => setIsAddPlayerOpen(true)} className="gap-1 h-8">
                        <Plus size={14} /> Add Players
                    </Button>
                    <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={handleClearTeams}
                        className="gap-2 text-destructive hover:text-destructive h-8"
                    >
                        <Trash2 size={14} /> Clear
                    </Button>
               </div>
            </div>
            
            <DroppableContainer 
              id="pool" 
              items={items.pool} 
              className="bg-white/5 border border-dashed border-border rounded-xl p-4 min-h-[120px]"
            >
              <SortableContext 
                 id="pool" 
                 items={items.pool} 
                 strategy={horizontalListSortingStrategy}
              >
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {items.pool.map(playerId => {
                    const player = getPlayer(playerId);
                    if (!player) return null;
                    return (
                        <DraggablePlayer 
                            key={playerId} 
                            id={playerId} 
                            player={player} 
                            showQuickAssign={true}
                            teams={teams}
                            onQuickAssign={(teamId) => handleQuickAssign(playerId, teamId)}
                        />
                    );
                  })}
                  {items.pool.length === 0 && (
                    <div className="col-span-full flex items-center justify-center h-20 text-sm text-muted-foreground/40 italic">
                      All players assigned to teams
                    </div>
                  )}
                </div>
              </SortableContext>
            </DroppableContainer>
          </div>

          {/* Teams Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {teams.map((team, index) => (
              <DroppableContainer
                key={team.id}
                id={team.id}
                items={items[team.id]}
                className="h-full"
              >
                <Card className={cn(
                    "border-border shadow-sm transition-all h-full flex flex-col hover:shadow-md"
                )}>
                  <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                    <div className="flex items-center w-full gap-2">
                        <Input 
                          value={team.name} 
                          onChange={(e) => updateTeamName(team.id, e.target.value)}
                          placeholder="Team Name"
                          className="font-serif font-bold text-lg h-auto p-0 border-none shadow-none focus-visible:ring-0 bg-transparent w-full"
                        />
                        {/* Allow deleting extra teams (beyond initial 2) */}
                        {index >= 2 && (
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-6 w-6 text-muted-foreground hover:text-destructive"
                                onClick={() => {
                                    // Move players back to pool first
                                    const teamPlayers = items[team.id] || [];
                                    setItems(prev => {
                                        const next = { ...prev };
                                        delete next[team.id];
                                        next.pool = [...prev.pool, ...teamPlayers];
                                        return next;
                                    });
                                    
                                    // Remove team
                                    setTeams(teams.filter(t => t.id !== team.id));
                                }}
                            >
                                <Trash2 size={14} />
                            </Button>
                        )}
                    </div>
                    <Badge variant="secondary" className="bg-secondary text-primary whitespace-nowrap ml-2">
                      {items[team.id]?.length}/4
                    </Badge>
                  </CardHeader>
                  <CardContent className="pt-2 flex-1 min-h-[120px]">
                    <SortableContext 
                      id={team.id}
                      items={items[team.id]} 
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-2 h-full">
                        {items[team.id].map(playerId => {
                          const player = getPlayer(playerId);
                          if (!player) return null;
                          return <DraggablePlayer key={playerId} id={playerId} player={player} />;
                        })}
                        {items[team.id].length === 0 && (
                           <div className="h-full border-2 border-dashed border-border/50 rounded-lg flex items-center justify-center text-xs text-muted-foreground/50 min-h-[80px]">
                             Drop Player Here
                           </div>
                        )}
                      </div>
                    </SortableContext>
                  </CardContent>
                </Card>
              </DroppableContainer>
            ))}
          </div>
          
          <div className="flex justify-center mb-24">
              <Button 
                variant="outline" 
                className="gap-2 border-dashed border-2 w-full md:w-auto min-w-[200px]"
                onClick={handleAddTeam}
              >
                <Plus size={16} /> Add Team
              </Button>
          </div>
          
          {/* Next Button */}
          <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/80 backdrop-blur border-t border-border z-10 pb-20">
              <Button 
                className="w-full h-12 text-lg font-bold" 
                size="lg"
                disabled={!allPlayersAssigned}
                onClick={() => {
                    setLocation('/play/tournament-rounds');
                }}
              >
                Next
              </Button>
          </div>

        </div>

        {/* Drag Overlay */}
        <DragOverlay>
          {activeId ? (
             <div className="opacity-90 rotate-2 scale-105 cursor-grabbing">
                {(() => {
                  const player = getPlayer(activeId);
                  if (!player) return null;
                  return (
                    <div className="flex items-center gap-3 p-2 rounded-lg border bg-card shadow-xl">
                      <div>
                        <p className="font-bold text-sm leading-tight">{player.username || player.name}</p>
                      </div>
                    </div>
                  );
                })()}
             </div>
          ) : null}
        </DragOverlay>

      </DndContext>
    </Layout>
  );
}
