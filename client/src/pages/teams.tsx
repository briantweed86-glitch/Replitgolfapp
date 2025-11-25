import React, { useState } from 'react';
import Layout from '@/components/layout';
import { MOCK_PLAYERS, MOCK_TEAMS, Player, Team } from '@/lib/mockData';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Shuffle, GripVertical, User as UserIcon, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useData } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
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
          <p className="text-[10px] text-muted-foreground">{player.handicap} HCP</p>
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


export default function Teams() {
  const { isAdmin } = useUser();
  const { teams, setTeams, updateTeamName } = useData();
  
  // Initial State Setup
  // We need to track which container each player is in.
  // Containers: 'pool' (unassigned) and 't1', 't2', 't3', 't4' (teams)
  
  // Initialize with all players in teams based on MOCK_TEAMS
  // const [teams, setTeams] = useState<Team[]>(MOCK_TEAMS);
  
  // Calculate unassigned players (initially empty if all in teams)
  // But for this demo, let's assume we might want to move them out?
  // Or just move between teams.
  // The request said "list the players below".
  // Let's create a "pool" state.
  const [pool, setPool] = useState<string[]>([]); // Array of player IDs
  
  // We need a map of items for dnd-kit
  // NOTE: This needs to be in sync with `teams` from context.
  // We initialize it from context, but we also need to update it when DND happens.
  // AND update the context when DND ends.
  
  const [items, setItems] = useState<{ [key: string]: string[] }>(() => ({
    pool: [],
    ...teams.reduce((acc, team) => ({ ...acc, [team.id]: team.playerIds }), {})
  }));

  // Sync items when teams change (e.g. from other tabs? or initial load)
  // Actually, local dnd state `items` drives the UI. 
  // We should sync `teams` context on DragEnd.
  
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
    if (!isAdmin) return;
    const { active } = event;
    setActiveId(active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (!isAdmin) return;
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
    if (!isAdmin) return;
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
    } else {
        // DragOver handles the cross-container movement logic mostly, 
        // but setItems in handleDragOver updates state.
        // We just need to make sure we capture the final state here.
        // Actually, setItems is async.
        // We should rely on `items` state being updated by DragOver?
        // No, DragOver updates the visual state.
        // We need to persist the final structure to the `teams` context.
    }
    
    setActiveId(null);
    
    // Sync back to teams context
    // We map the `items` back to the `teams` structure
    // Exclude 'pool'
    
    // Wait, since setItems in dragOver is async, we might not have the latest `items` here instantly if we just set it?
    // Actually, dnd-kit examples show using `items` directly.
    
    // Let's update the global teams context based on the *current* items state
    // But `items` might be stale if we just set it?
    // No, react batching.
    
    // For simplicity in this mock, let's assume the `items` state is our source of truth for the UI
    // and we just push it to context for other tabs to see.
    // We need to do this carefully.
    
    // Let's trigger the update in a useEffect or just use the newItems we calculated if we did arrayMove.
    // If we didn't do arrayMove (cross container), `items` is already updated by handleDragOver?
    // Yes, handleDragOver calls setItems.
    
    // So we just need to broadcast the new state.
    // But we can't do it inside render or synchronously if state is pending.
    // Let's use a useEffect to sync `items` -> `setTeams`? 
    // That might cause loops if setTeams updates `teams` which updates `items`.
    
    // Better: Just construct the new teams array here.
    const updatedTeams = teams.map(t => ({
      ...t,
      playerIds: items[t.id] || []
    }));
    setTeams(updatedTeams);
  };
  
  // Helper to get player object
  const getPlayer = (id: string) => MOCK_PLAYERS.find(p => p.id === id);

  return (
    <Layout>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="p-6 pt-8 min-h-screen bg-muted/30 pb-32">
          <div className="mb-8 flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-serif font-bold text-primary mb-2">Teams</h1>
              <p className="text-muted-foreground">Drag and drop players to organize teams.</p>
            </div>
            {!isAdmin && (
                <Badge variant="outline" className="gap-1 text-muted-foreground">
                  <Lock size={10} /> Read Only
                </Badge>
            )}
          </div>

          {/* Teams Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {teams.map((team, index) => (
              <DroppableContainer
                key={team.id}
                id={team.id}
                items={items[team.id]}
                disabled={!isAdmin}
                className="h-full"
              >
                <Card className="border-border shadow-sm hover:shadow-md transition-all h-full flex flex-col">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                    <Input 
                      value={team.name} 
                      onChange={(e) => updateTeamName(team.id, e.target.value)}
                      placeholder="Team Name"
                      className={cn(
                        "font-serif font-bold text-lg h-auto p-0 border-none shadow-none focus-visible:ring-0 bg-transparent w-full"
                      )}
                    />
                    <Badge variant="secondary" className="bg-secondary text-primary">
                      {items[team.id]?.length}/2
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
                          return <DraggablePlayer key={playerId} id={playerId} player={player} disabled={!isAdmin} />;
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
          <div className="mt-8">
            <div className="flex items-center gap-2 mb-4">
               <UserIcon size={18} className="text-muted-foreground" />
               <h2 className="font-bold text-lg text-muted-foreground">Player Pool</h2>
               <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground">{items.pool.length} Players</span>
            </div>
            
            <DroppableContainer 
              id="pool" 
              items={items.pool} 
              disabled={!isAdmin}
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
                    return <DraggablePlayer key={playerId} id={playerId} player={player} disabled={!isAdmin} />;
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
                        <p className="text-[10px] text-muted-foreground">{player.handicap} HCP</p>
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
