import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { X, ArrowLeft, Check, Minus, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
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
  const [currentHoleIndex, setCurrentHoleIndex] = useState(0);
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);

  const course = MOCK_COURSES.find(c => c.id === courseId);
  const players = playerIds.map(id => MOCK_PLAYERS.find(p => p.id === id)).filter(Boolean) as Player[];
  const currentHole = course?.holes[currentHoleIndex];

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
    setActivePlayerId(null);
  };

  const handleClose = () => {
    setStep('select-players');
    setSelectedPlayerIds([]);
    setLocalAllocations({});
    setActivePlayerId(null);
    setCurrentHoleIndex(0);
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

  const handlePrevHole = () => {
    if (currentHoleIndex > 0) setCurrentHoleIndex(prev => prev - 1);
  };

  const handleNextHole = () => {
    if (currentHoleIndex < 17) setCurrentHoleIndex(prev => prev + 1);
  };

  if (!course || !currentHole) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-md max-h-[90vh] p-0 overflow-hidden">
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

            {/* Hole Navigation - Scorecard Style */}
            <div className="bg-green-50 border-b border-green-100 p-3">
              <div className="flex items-center justify-between mb-2">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={handlePrevHole}
                  disabled={currentHoleIndex === 0}
                  className="h-8 w-8"
                >
                  <ChevronLeft size={20} />
                </Button>
                <div className="text-center">
                  <span className="text-2xl font-bold text-foreground">Hole {currentHole.number}</span>
                  <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                    <span>Par {currentHole.par}</span>
                    <span>{currentHole.yardage} yds</span>
                    <span>Hdcp {currentHole.handicap}</span>
                  </div>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={handleNextHole}
                  disabled={currentHoleIndex === 17}
                  className="h-8 w-8"
                >
                  <ChevronRight size={20} />
                </Button>
              </div>

              {/* Hole Pills */}
              <div className="flex gap-1 overflow-x-auto no-scrollbar py-1">
                {course.holes.map((h, idx) => {
                  const hasStrokesForHole = selectedPlayerIds.some(
                    pid => (localAllocations[pid]?.[h.number] || 0) > 0
                  );
                  return (
                    <button
                      key={h.number}
                      onClick={() => setCurrentHoleIndex(idx)}
                      className={cn(
                        "flex-shrink-0 w-7 h-7 rounded-full text-xs font-bold transition-all",
                        idx === currentHoleIndex 
                          ? "bg-primary text-white ring-2 ring-primary ring-offset-2" 
                          : hasStrokesForHole
                            ? "bg-amber-100 text-amber-700 border border-amber-300"
                            : "bg-white text-muted-foreground border border-border hover:bg-muted"
                      )}
                    >
                      {h.number}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Player Stroke Controls */}
            <ScrollArea className="flex-1 p-4">
              <p className="text-xs text-muted-foreground mb-3">
                Tap a player to adjust strokes (max 2 per hole)
              </p>

              <div className="space-y-2">
                {selectedPlayerIds.map(playerId => {
                  const player = MOCK_PLAYERS.find(p => p.id === playerId);
                  if (!player) return null;
                  
                  const strokes = localAllocations[playerId]?.[currentHole.number] || 0;
                  const isActive = activePlayerId === playerId;
                  
                  return (
                    <div 
                      key={playerId} 
                      className={cn(
                        "rounded-xl border transition-all overflow-hidden",
                        isActive ? "ring-2 ring-primary" : "border-border"
                      )}
                    >
                      <div 
                        onClick={() => setActivePlayerId(isActive ? null : playerId)}
                        className="flex items-center justify-between p-3 cursor-pointer hover:bg-muted/50"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">
                            {player.avatar}
                          </div>
                          <div>
                            <p className="font-bold text-sm">{player.name}</p>
                            <p className="text-xs text-muted-foreground">Hole {currentHole.number} strokes</p>
                          </div>
                        </div>
                        <div className={cn(
                          "h-10 w-10 rounded-full flex items-center justify-center text-lg font-bold",
                          strokes > 0 ? "bg-amber-100 text-amber-700" : "bg-muted text-muted-foreground"
                        )}>
                          {strokes}
                        </div>
                      </div>

                      {/* Expanded +/- Controls */}
                      {isActive && (
                        <div className="bg-muted/30 border-t p-4 animate-in slide-in-from-top-2 duration-200">
                          <div className="flex items-center justify-center gap-6">
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => updateStroke(playerId, currentHole.number, -1)}
                              disabled={strokes <= 0}
                              className="h-14 w-14 rounded-full text-2xl font-bold border-2"
                            >
                              <Minus size={24} />
                            </Button>
                            <div className="text-center">
                              <span className="text-4xl font-bold text-foreground">{strokes}</span>
                              <p className="text-xs text-muted-foreground mt-1">strokes</p>
                            </div>
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => updateStroke(playerId, currentHole.number, 1)}
                              disabled={strokes >= 2}
                              className="h-14 w-14 rounded-full text-2xl font-bold border-2"
                            >
                              <Plus size={24} />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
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
