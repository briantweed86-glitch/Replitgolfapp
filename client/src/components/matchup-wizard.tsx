import React, { useState, useEffect, useMemo } from 'react';
import { Player } from '@/lib/mockData';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useData } from '@/lib/dataContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { GripVertical, User as UserIcon, Shuffle, Trash2, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PairingSetup } from './pairing-setup';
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
        disabled ? "cursor-default opacity-80" : "cursor-grab active:cursor-grabbing hover:border-primary/50"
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

interface MatchupWizardProps {
  selectedPlayerIds: string[];
  roundId: string;
  onClose: () => void;
}

export function MatchupWizard({ selectedPlayerIds, roundId, onClose }: MatchupWizardProps) {
  const { teams, setTeams, updateTeamName, players, ensureTeams } = useData();
  const [step, setStep] = useState<1 | 2>(1);
  
  // Ensure we have at least 2 teams on mount
  useEffect(() => {
    ensureTeams(2);
  }, [ensureTeams]);
  
  // Memoize relevant team IDs based on first 2 teams
  const relevantTeamIds = useMemo(() => {
    if (teams.length >= 2) {
      return [teams[0].id, teams[1].id];
    }
    return [];
  }, [teams]);
  
  // Initialize dnd items with a helper function
  const buildItemsState = (teamIds: string[], selectedIds: string[]): { [key: string]: string[] } => {
    const currentAssignments: Record<string, string[]> = {};
    
    teamIds.forEach(tid => {
      const team = teams.find(t => t.id === tid);
      if (team) {
        currentAssignments[tid] = team.playerIds.filter(pid => selectedIds.includes(pid));
      } else {
        currentAssignments[tid] = [];
      }
    });
    
    const assigned = Object.values(currentAssignments).flat();
    const pool = selectedIds.filter(pid => !assigned.includes(pid));
    
    return { pool, ...currentAssignments };
  };
  
  const [items, setItems] = useState<{ [key: string]: string[] }>(() => 
    buildItemsState(relevantTeamIds, selectedPlayerIds)
  );

  // Sync items when teams become available (after ensureTeams completes)
  useEffect(() => {
    if (relevantTeamIds.length >= 2) {
      setItems(prev => {
        // Only rebuild if we don't have the team containers yet
        if (!prev[relevantTeamIds[0]] || !prev[relevantTeamIds[1]]) {
          return buildItemsState(relevantTeamIds, selectedPlayerIds);
        }
        return prev;
      });
    }
  }, [relevantTeamIds, selectedPlayerIds]);

  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const findContainer = (id: string) => {
    if (id in items) return id;
    return Object.keys(items).find((key) => items[key].includes(id));
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setActiveId(active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    const overId = over?.id;

    if (overId == null || active.id in items) return;

    const overContainer = findContainer(overId as string);
    const activeContainer = findContainer(active.id as string);

    if (!overContainer || !activeContainer) return;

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

    if (activeContainer && overContainer && activeContainer === overContainer) {
      const activeIndex = items[activeContainer].indexOf(active.id as string);
      const overIndex = items[overContainer].indexOf(over?.id as string);

      if (activeIndex !== overIndex) {
        setItems((prev) => ({
          ...prev,
          [activeContainer]: arrayMove(prev[activeContainer], activeIndex, overIndex),
        }));
      }
    }
    setActiveId(null);
  };
  
  // Sync items to global teams whenever items change (or on Next)
  // We'll do it on "Next" to avoid constant context updates during drag
  // But wait, PairingSetup needs global teams. So we must sync before Step 2.
  
  const handleNext = () => {
      const updatedTeams = teams.map(t => {
          if (relevantTeamIds.includes(t.id)) {
              return { ...t, playerIds: items[t.id] || [] };
          }
          return t;
      });
      setTeams(updatedTeams);
      setStep(2);
  };
  
  const handleRandomize = () => {
    const shuffled = [...selectedPlayerIds].sort(() => Math.random() - 0.5);
    const newItems: { [key: string]: string[] } = { pool: [] };
    
    relevantTeamIds.forEach(tid => newItems[tid] = []);
    
    // Distribute evenly between t1 and t2
    shuffled.forEach((pid, idx) => {
        const teamId = relevantTeamIds[idx % relevantTeamIds.length];
        newItems[teamId].push(pid);
    });
    
    setItems(newItems);
  };
  
  const handleClear = () => {
      const clearedItems: { [key: string]: string[] } = { pool: [...selectedPlayerIds] };
      relevantTeamIds.forEach(tid => clearedItems[tid] = []);
      setItems(clearedItems);
  };

  const getPlayer = (id: string) => players.find(p => p.id === id);

  // Show loading state while waiting for teams
  if (relevantTeamIds.length < 2) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
        Setting up teams...
      </div>
    );
  }

  if (step === 2) {
      return (
        <div className="animate-in fade-in slide-in-from-right-4">
            <Button variant="ghost" size="sm" onClick={() => setStep(1)} className="mb-2 -ml-2 text-muted-foreground">
                <ArrowRight className="rotate-180 mr-1" size={14}/> Back to Teams
            </Button>
            <PairingSetup roundId={roundId} onSave={onClose} />
        </div>
      );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Team Setup</h2>
            <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleRandomize}>
                    <Shuffle size={14} className="mr-1"/> Randomize
                </Button>
                <Button variant="outline" size="sm" onClick={handleClear} className="text-destructive hover:text-destructive">
                    <Trash2 size={14}/>
                </Button>
            </div>
        </div>
        
        <p className="text-sm text-muted-foreground -mt-4">
            Drag players to organize Team 1 and Team 2.
        </p>

        <div className="grid grid-cols-2 gap-4">
            {relevantTeamIds.map(tid => {
                const team = teams.find(t => t.id === tid);
                if (!team) return null;
                
                return (
                  <DroppableContainer
                    key={tid}
                    id={tid}
                    items={items[tid] || []}
                    className="h-full"
                  >
                    <Card className="h-full border-border shadow-sm">
                      <CardHeader className="pb-2 p-3">
                        <div className="flex justify-between items-center">
                            <Input 
                              value={team.name} 
                              onChange={(e) => updateTeamName(team.id, e.target.value)}
                              className="font-bold text-sm h-7 p-1 border-none shadow-none focus-visible:ring-0"
                            />
                            <Badge variant="secondary" className="text-xs h-5">
                                {(items[tid] || []).length}
                            </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="p-2 pt-0 min-h-[150px]">
                        <SortableContext 
                          id={tid}
                          items={items[tid] || []} 
                          strategy={verticalListSortingStrategy}
                        >
                          <div className="space-y-2">
                            {(items[tid] || []).map(playerId => {
                              const player = getPlayer(playerId);
                              if (!player) return null;
                              return <DraggablePlayer key={playerId} id={playerId} player={player} />;
                            })}
                            {(items[tid] || []).length === 0 && (
                               <div className="h-24 border-2 border-dashed border-border/50 rounded-lg flex items-center justify-center text-xs text-muted-foreground/50">
                                 Drop Here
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
        
        {/* Pool */}
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-muted-foreground">Unassigned Players</span>
                <Badge variant="outline">{items.pool.length}</Badge>
            </div>
            <DroppableContainer 
              id="pool" 
              items={items.pool} 
              className="bg-secondary/10 border border-dashed border-border rounded-xl p-3 min-h-[80px]"
            >
              <SortableContext 
                 id="pool" 
                 items={items.pool} 
                 strategy={horizontalListSortingStrategy}
              >
                <div className="grid grid-cols-3 gap-2">
                  {items.pool.map(playerId => {
                    const player = getPlayer(playerId);
                    if (!player) return null;
                    return <DraggablePlayer key={playerId} id={playerId} player={player} />;
                  })}
                </div>
              </SortableContext>
            </DroppableContainer>
        </div>
        
        <Button className="w-full" onClick={handleNext} disabled={items.pool.length > 0}>
            Next <ArrowRight size={16} className="ml-2" />
        </Button>
      </div>

      <DragOverlay>
        {activeId ? (
           <div className="opacity-90 rotate-2 scale-105 cursor-grabbing">
              {(() => {
                const player = getPlayer(activeId);
                if (!player) return null;
                return (
                  <div className="flex items-center gap-3 p-2 rounded-lg border bg-card shadow-xl w-[200px]">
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
  );
}
