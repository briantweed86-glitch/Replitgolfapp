import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { X, ArrowLeft, Check, Minus, Plus } from 'lucide-react';
import { MOCK_COURSES, MOCK_PLAYERS, Player } from '@/lib/mockData';
import { useData } from '@/lib/dataContext';
import { cn } from '@/lib/utils';
import { ScrollArea } from "@/components/ui/scroll-area";

interface GiveStrokesModalProps {
  isOpen: boolean;
  onClose: () => void;
  roundId: string;
  courseId: string;
  playerIds: string[];
}

type ModalStep = 'select-players' | 'assign-strokes';

export function GiveStrokesModal({ isOpen, onClose, roundId, courseId, playerIds }: GiveStrokesModalProps) {
  const { strokeAllocations, setStrokeAllocations } = useData();
  const [step, setStep] = useState<ModalStep>('select-players');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [localAllocations, setLocalAllocations] = useState<Record<string, Record<number, number>>>({});

  const course = MOCK_COURSES.find(c => c.id === courseId);
  const players = playerIds.map(id => MOCK_PLAYERS.find(p => p.id === id)).filter(Boolean) as Player[];

  const togglePlayer = (playerId: string) => {
    setSelectedPlayerIds(prev => 
      prev.includes(playerId) 
        ? prev.filter(id => id !== playerId)
        : [...prev, playerId]
    );
  };

  const handleNext = () => {
    const initialAllocations: Record<string, Record<number, number>> = {};
    selectedPlayerIds.forEach(playerId => {
      initialAllocations[playerId] = strokeAllocations[roundId]?.[playerId] || {};
    });
    setLocalAllocations(initialAllocations);
    setStep('assign-strokes');
  };

  const handleBack = () => {
    setStep('select-players');
  };

  const handleClose = () => {
    setStep('select-players');
    setSelectedPlayerIds([]);
    setLocalAllocations({});
    onClose();
  };

  const updateStroke = (playerId: string, holeNumber: number, delta: number) => {
    setLocalAllocations(prev => {
      const current = prev[playerId]?.[holeNumber] || 0;
      const newValue = Math.max(0, Math.min(2, current + delta));
      return {
        ...prev,
        [playerId]: {
          ...prev[playerId],
          [holeNumber]: newValue
        }
      };
    });
  };

  const hasAnyStrokesAssigned = useMemo(() => {
    return Object.values(localAllocations).some(playerHoles => 
      Object.values(playerHoles).some(strokes => strokes > 0)
    );
  }, [localAllocations]);

  const handleSave = () => {
    setStrokeAllocations(prev => {
      const newAllocations = { ...prev };
      if (!newAllocations[roundId]) {
        newAllocations[roundId] = {};
      }
      Object.entries(localAllocations).forEach(([playerId, holes]) => {
        newAllocations[roundId][playerId] = { ...holes };
      });
      return newAllocations;
    });
    handleClose();
  };

  if (!course) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] p-0 overflow-hidden">
        {step === 'select-players' && (
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between p-4 border-b">
              <h2 className="text-lg font-bold">Select Players</h2>
              <button onClick={handleClose} className="p-1 hover:bg-muted rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-4">
              <p className="text-sm text-muted-foreground mb-4">
                Select players who will receive strokes for this round.
              </p>
              
              <div className="space-y-2">
                {players.map(player => {
                  const isSelected = selectedPlayerIds.includes(player.id);
                  return (
                    <div
                      key={player.id}
                      onClick={() => togglePlayer(player.id)}
                      className={cn(
                        "flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all",
                        isSelected 
                          ? "bg-primary/10 border-primary" 
                          : "bg-card border-border hover:border-primary/50"
                      )}
                      data-testid={`player-stroke-select-${player.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                          {player.avatar}
                        </div>
                        <span className="font-medium">{player.name}</span>
                      </div>
                      {isSelected && (
                        <div className="h-5 w-5 rounded-full bg-primary text-white flex items-center justify-center">
                          <Check size={12} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            
            <div className="p-4 border-t mt-auto">
              <Button 
                onClick={handleNext}
                disabled={selectedPlayerIds.length === 0}
                className={cn(
                  "w-full",
                  selectedPlayerIds.length > 0 && "bg-primary hover:bg-primary/90"
                )}
                data-testid="button-next-strokes"
              >
                Next
              </Button>
            </div>
          </div>
        )}

        {step === 'assign-strokes' && (
          <div className="flex flex-col h-full max-h-[90vh]">
            <div className="flex items-center justify-between p-4 border-b">
              <div className="flex items-center gap-2">
                <button onClick={handleBack} className="p-1 hover:bg-muted rounded-full transition-colors">
                  <ArrowLeft size={20} />
                </button>
                <h2 className="text-lg font-bold">Assign Strokes</h2>
              </div>
              <button onClick={handleClose} className="p-1 hover:bg-muted rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>

            <ScrollArea className="flex-1 p-4">
              <p className="text-sm text-muted-foreground mb-4">
                Tap holes to give strokes (max 2 per hole).
              </p>

              {selectedPlayerIds.map(playerId => {
                const player = MOCK_PLAYERS.find(p => p.id === playerId);
                if (!player) return null;
                
                return (
                  <div key={playerId} className="mb-6">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">
                        {player.avatar}
                      </div>
                      <span className="font-bold text-sm">{player.name}</span>
                    </div>
                    
                    <div className="grid grid-cols-9 gap-1">
                      <div className="col-span-9 grid grid-cols-9 gap-1 text-[10px] font-bold text-muted-foreground mb-1">
                        <div className="text-center">Hole</div>
                        {[1,2,3,4,5,6,7,8,9].map(h => (
                          <div key={h} className="text-center">{h}</div>
                        ))}
                      </div>
                      
                      <div className="text-[10px] font-bold text-muted-foreground text-center self-center">Par</div>
                      {course.holes.slice(0, 9).map(hole => (
                        <div key={hole.number} className="text-center text-[10px] text-muted-foreground">
                          {hole.par}
                        </div>
                      ))}
                      
                      <div className="text-[10px] font-bold text-muted-foreground text-center self-center">Hdcp</div>
                      {course.holes.slice(0, 9).map(hole => (
                        <div key={hole.number} className="text-center text-[10px] text-muted-foreground">
                          {hole.handicap}
                        </div>
                      ))}
                      
                      <div className="text-[10px] font-bold text-primary text-center self-center">+/-</div>
                      {course.holes.slice(0, 9).map(hole => {
                        const strokes = localAllocations[playerId]?.[hole.number] || 0;
                        return (
                          <div key={hole.number} className="flex flex-col items-center gap-0.5">
                            <button 
                              onClick={() => updateStroke(playerId, hole.number, 1)}
                              className="h-5 w-5 rounded bg-green-500/20 text-green-600 flex items-center justify-center hover:bg-green-500/30 transition-colors"
                              disabled={strokes >= 2}
                            >
                              <Plus size={10} />
                            </button>
                            <span className={cn(
                              "text-xs font-bold",
                              strokes > 0 ? "text-primary" : "text-muted-foreground"
                            )}>
                              {strokes}
                            </span>
                            <button 
                              onClick={() => updateStroke(playerId, hole.number, -1)}
                              className="h-5 w-5 rounded bg-red-500/20 text-red-600 flex items-center justify-center hover:bg-red-500/30 transition-colors"
                              disabled={strokes <= 0}
                            >
                              <Minus size={10} />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-9 gap-1 mt-4">
                      <div className="col-span-9 grid grid-cols-9 gap-1 text-[10px] font-bold text-muted-foreground mb-1">
                        <div className="text-center">Hole</div>
                        {[10,11,12,13,14,15,16,17,18].map(h => (
                          <div key={h} className="text-center">{h}</div>
                        ))}
                      </div>
                      
                      <div className="text-[10px] font-bold text-muted-foreground text-center self-center">Par</div>
                      {course.holes.slice(9, 18).map(hole => (
                        <div key={hole.number} className="text-center text-[10px] text-muted-foreground">
                          {hole.par}
                        </div>
                      ))}
                      
                      <div className="text-[10px] font-bold text-muted-foreground text-center self-center">Hdcp</div>
                      {course.holes.slice(9, 18).map(hole => (
                        <div key={hole.number} className="text-center text-[10px] text-muted-foreground">
                          {hole.handicap}
                        </div>
                      ))}
                      
                      <div className="text-[10px] font-bold text-primary text-center self-center">+/-</div>
                      {course.holes.slice(9, 18).map(hole => {
                        const strokes = localAllocations[playerId]?.[hole.number] || 0;
                        return (
                          <div key={hole.number} className="flex flex-col items-center gap-0.5">
                            <button 
                              onClick={() => updateStroke(playerId, hole.number, 1)}
                              className="h-5 w-5 rounded bg-green-500/20 text-green-600 flex items-center justify-center hover:bg-green-500/30 transition-colors"
                              disabled={strokes >= 2}
                            >
                              <Plus size={10} />
                            </button>
                            <span className={cn(
                              "text-xs font-bold",
                              strokes > 0 ? "text-primary" : "text-muted-foreground"
                            )}>
                              {strokes}
                            </span>
                            <button 
                              onClick={() => updateStroke(playerId, hole.number, -1)}
                              className="h-5 w-5 rounded bg-red-500/20 text-red-600 flex items-center justify-center hover:bg-red-500/30 transition-colors"
                              disabled={strokes <= 0}
                            >
                              <Minus size={10} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </ScrollArea>
            
            <div className="p-4 border-t">
              <Button 
                onClick={handleSave}
                disabled={!hasAnyStrokesAssigned}
                className={cn(
                  "w-full",
                  hasAnyStrokesAssigned && "bg-primary hover:bg-primary/90"
                )}
                data-testid="button-save-strokes"
              >
                Save
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
