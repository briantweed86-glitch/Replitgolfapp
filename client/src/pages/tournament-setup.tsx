import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { MOCK_PLAYERS, Player } from '@/lib/mockData';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { GripVertical, User as UserIcon, ArrowLeft, Shuffle, Trash2, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { useLocation } from 'wouter';
import { Dialog, DialogContent } from "@/components/ui/dialog";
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

// --- Draggable Player Component ---
interface DraggablePlayerProps {
  player: Player;
  id: string;
  disabled?: boolean;
}

function DraggablePlayer({ player, id, disabled }: DraggablePlayerProps) {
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
        disabled ? "cursor-default opacity-60" : "cursor-grab active:cursor-grabbing hover:border-primary/50"
      )}
    >
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-primary font-bold text-xs border border-border">
          {player.avatar}
        </div>
        <div>
          <p className="font-bold text-sm leading-tight">{player.name}</p>
        </div>
      </div>
      {!disabled && <GripVertical size={16} className="text-muted-foreground/50 group-hover:text-primary/50" />}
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
  const { isAdmin } = useUser();
  const { teams, setTeams, updateTeamName, activeRoundId, roundStatus, restartRound } = useData();
  
  // Round In Progress State
  const [showRoundInProgress, setShowRoundInProgress] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  useEffect(() => {
    if (roundStatus[activeRoundId] === 'active') {
        setShowRoundInProgress(true);
    }
  }, [roundStatus, activeRoundId]);

  const handleCancelRound = () => {
      restartRound(activeRoundId);
      setShowCancelConfirm(false);
      setShowRoundInProgress(false);
      setLocation('/play');
  };

  // We need a map of items for dnd-kit
  const [items, setItems] = useState<{ [key: string]: string[] }>(() => {
    // Calculate unassigned players
    const assignedIds = teams.flatMap(t => t.playerIds);
    const poolIds = MOCK_PLAYERS
      .filter(p => !assignedIds.includes(p.id))
      .map(p => p.id);

    return {
      pool: poolIds,
      ...teams.reduce((acc, team) => ({ ...acc, [team.id]: team.playerIds }), {})
    };
  });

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
  
  // Disable DnD if round is active
  const isRoundActive = roundStatus[activeRoundId] === 'active';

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

  const handleClearTeams = () => {
      const allPlayerIds = MOCK_PLAYERS.map(p => p.id);
      
      const newItems: { [key: string]: string[] } = {
          pool: allPlayerIds,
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
      <Dialog open={showRoundInProgress} onOpenChange={(open) => { if(!open) setLocation('/play'); }}>
          <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
              <div className="flex flex-col items-center text-center space-y-4 py-4">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <Trophy size={24} />
                  </div>
                  <div className="space-y-2">
                      <h3 className="text-lg font-bold">Round in Progress</h3>
                      <p className="text-sm text-muted-foreground">
                          You currently have an active round. Would you like to continue scoring, cancel it, or edit future round settings?
                      </p>
                  </div>
                  <div className="flex flex-col w-full gap-2 pt-2">
                      <Button className="w-full gap-2" onClick={() => setLocation('/scorecard')}>
                          Go to Round <ArrowLeft className="h-4 w-4 rotate-180" />
                      </Button>
                      <Button variant="secondary" className="w-full gap-2" onClick={() => setLocation('/play/tournament-rounds')}>
                          Edit Tournament Settings
                      </Button>
                      <Button variant="outline" className="w-full text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" onClick={() => setShowCancelConfirm(true)}>
                          Cancel Round
                      </Button>
                  </div>
              </div>
          </DialogContent>
      </Dialog>

      <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
          <AlertDialogContent>
              <AlertDialogHeader>
                  <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                      This will cancel the current round and clear all scores. This action cannot be undone.
                  </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                  <AlertDialogCancel>Keep Round</AlertDialogCancel>
                  <AlertDialogAction onClick={handleCancelRound} className="bg-red-600 hover:bg-red-700">Yes, Cancel Round</AlertDialogAction>
              </AlertDialogFooter>
          </AlertDialogContent>
      </AlertDialog>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="p-6 pt-8 min-h-screen pb-32">
          <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => setLocation('/play')}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">Tournament Setup</h1>
          </div>
          
          <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <p className="text-muted-foreground">Drag and drop players to organize teams.</p>
            <div className="flex gap-2">
                <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleRandomize}
                    className="gap-2"
                    disabled={isRoundActive}
                >
                    <Shuffle size={14} /> Randomize
                </Button>
                <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleClearTeams}
                    className="gap-2 text-destructive hover:text-destructive"
                    disabled={isRoundActive}
                >
                    <Trash2 size={14} /> Clear
                </Button>
            </div>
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
                    <Input 
                      value={team.name} 
                      onChange={(e) => updateTeamName(team.id, e.target.value)}
                      placeholder="Team Name"
                      className="font-serif font-bold text-lg h-auto p-0 border-none shadow-none focus-visible:ring-0 bg-transparent w-full"
                    />
                    <Badge variant="secondary" className="bg-secondary text-primary">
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
                          return <DraggablePlayer key={playerId} id={playerId} player={player} disabled={isRoundActive} />;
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

          {/* Unassigned / Bench Area */}
          <div className="mt-8 mb-24">
            <div className="flex items-center gap-2 mb-4">
               <UserIcon size={18} className="text-muted-foreground" />
               <h2 className="font-bold text-lg text-muted-foreground">Player Pool</h2>
               <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{items.pool.length} Players</span>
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
                    return <DraggablePlayer key={playerId} id={playerId} player={player} disabled={isRoundActive} />;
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
                      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-primary font-bold text-xs border border-border">
                        {player.avatar}
                      </div>
                      <div>
                        <p className="font-bold text-sm leading-tight">{player.name}</p>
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
