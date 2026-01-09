import React, { useState, useMemo, useRef } from 'react';
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { X, Check, Minus, Plus, ArrowLeft } from 'lucide-react';
import { MOCK_COURSES, MOCK_PLAYERS, Player } from '@/lib/mockData';
import { useData } from '@/lib/dataContext';
import { cn } from '@/lib/utils';

interface GiveStrokesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: () => void;
  roundId: string;
  courseId: string;
  playerIds: string[];
}

type ModalStep = 'select-players' | 'assign-strokes';

export function GiveStrokesModal({ isOpen, onClose, onSave, roundId, courseId, playerIds }: GiveStrokesModalProps) {
  const { strokeAllocations, setStrokeAllocations } = useData();
  const [step, setStep] = useState<ModalStep>('select-players');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [localAllocations, setLocalAllocations] = useState<Record<string, Record<number, number>>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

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

  const allSelectedPlayersHaveStrokes = useMemo(() => {
    if (selectedPlayerIds.length === 0) return false;
    return selectedPlayerIds.every(playerId => {
      const playerHoles = localAllocations[playerId] || {};
      const totalStrokes = Object.values(playerHoles).reduce((sum, s) => sum + s, 0);
      return totalStrokes > 0;
    });
  }, [localAllocations, selectedPlayerIds]);

  const getTotalStrokes = (playerId: string) => {
    const playerHoles = localAllocations[playerId] || {};
    return Object.values(playerHoles).reduce((sum, s) => sum + s, 0);
  };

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
    setStep('select-players');
    setSelectedPlayerIds([]);
    setLocalAllocations({});
    onSave?.();
  };

  if (!course) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-[95vw] md:max-w-4xl max-h-[90vh] p-0 flex flex-col">
        {step === 'select-players' && (
          <>
            <div className="flex items-center justify-between p-4 border-b shrink-0">
              <h2 className="text-lg font-bold">Select Players</h2>
              <button onClick={handleClose} className="p-1 hover:bg-muted rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto flex-1">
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

              {players.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No players in this round yet.</p>
                  <p className="text-sm">Add players to the round first.</p>
                </div>
              )}
            </div>
            
            <div className="p-4 border-t shrink-0">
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
          </>
        )}

        {step === 'assign-strokes' && (
          <>
            {/* Header with Back Button */}
            <div className="flex items-center justify-between p-4 border-b bg-card shrink-0">
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleBack} 
                  className="p-1.5 hover:bg-muted rounded-full transition-colors"
                  data-testid="button-back-strokes"
                >
                  <ArrowLeft size={20} />
                </button>
                <div>
                  <h2 className="text-lg font-bold">Assign Strokes</h2>
                  <p className="text-xs text-muted-foreground">{course.name}</p>
                </div>
              </div>
              <button onClick={handleClose} className="p-1 hover:bg-muted rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Table Container */}
            <div className="flex-1 min-h-0 overflow-hidden">
              <div 
                ref={scrollRef}
                className="h-full overflow-auto touch-pan-x touch-pan-y"
                style={{ WebkitOverflowScrolling: 'touch' }}
              >
                <div className="p-4 inline-block min-w-full">
                  <div className="border rounded-lg inline-block min-w-max">
                    <table className="text-sm border-collapse">
                      <thead>
                        <tr className="bg-muted/50">
                          <th className="text-left px-3 py-2 font-bold text-xs uppercase tracking-wider text-muted-foreground sticky left-0 bg-muted z-20 min-w-[100px] border-r">Player</th>
                          {course.holes.map(h => (
                            <th key={h.number} className={cn(
                              "px-1 py-2 text-center font-bold w-12",
                              h.number === 9 && "border-r-2 border-border"
                            )}>{h.number}</th>
                          ))}
                          <th className="px-3 py-2 text-center font-bold w-14 border-l-2 border-border">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* Yardage Row */}
                        <tr className="border-t bg-card">
                          <td className="px-3 py-1 text-xs text-muted-foreground font-medium sticky left-0 bg-white z-20 border-r">Yards</td>
                          {course.holes.map(h => (
                            <td key={h.number} className={cn(
                              "px-1 py-1 text-center text-[10px] text-muted-foreground",
                              h.number === 9 && "border-r-2 border-border"
                            )}>{h.yardage}</td>
                          ))}
                          <td className="px-3 py-1 text-center text-[10px] text-muted-foreground border-l-2 border-border">
                            {course.holes.reduce((sum, h) => sum + h.yardage, 0)}
                          </td>
                        </tr>
                        {/* Par Row */}
                        <tr className="border-t bg-card">
                          <td className="px-3 py-1 text-xs text-muted-foreground font-medium sticky left-0 bg-white z-20 border-r">Par</td>
                          {course.holes.map(h => (
                            <td key={h.number} className={cn(
                              "px-1 py-1 text-center text-xs font-medium",
                              h.number === 9 && "border-r-2 border-border"
                            )}>{h.par}</td>
                          ))}
                          <td className="px-3 py-1 text-center text-xs font-medium border-l-2 border-border">
                            {course.holes.reduce((sum, h) => sum + h.par, 0)}
                          </td>
                        </tr>
                        {/* HCP Row */}
                        <tr className="border-t bg-blue-50/50">
                          <td className="px-3 py-1 text-xs text-blue-700 font-bold sticky left-0 bg-blue-100 z-20 border-r">HCP</td>
                          {course.holes.map(h => (
                            <td key={h.number} className={cn(
                              "px-1 py-1 text-center text-xs font-bold text-blue-700",
                              h.number === 9 && "border-r-2 border-border"
                            )}>{h.handicap}</td>
                          ))}
                          <td className="px-3 py-1 text-center border-l-2 border-border"></td>
                        </tr>

                        {/* Player Stroke Rows */}
                        {selectedPlayerIds.map(playerId => {
                          const player = MOCK_PLAYERS.find(p => p.id === playerId);
                          if (!player) return null;
                          const totalStrokes = getTotalStrokes(playerId);
                          
                          return (
                            <tr key={playerId} className="border-t bg-amber-50/50">
                              <td className="px-3 py-2 sticky left-0 bg-amber-100 z-20 border-r">
                                <div className="flex items-center gap-2">
                                  <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold shrink-0">
                                    {player.avatar}
                                  </div>
                                  <span className="text-xs font-bold whitespace-nowrap">{player.name}</span>
                                </div>
                              </td>
                              {course.holes.map(h => {
                                const strokes = localAllocations[playerId]?.[h.number] || 0;
                                return (
                                  <td key={h.number} className={cn(
                                    "px-0.5 py-1 text-center",
                                    h.number === 9 && "border-r-2 border-border"
                                  )}>
                                    <div className="flex flex-col items-center gap-0.5">
                                      <button 
                                        onClick={() => updateStroke(playerId, h.number, 1)}
                                        disabled={strokes >= 2}
                                        className="h-5 w-8 rounded bg-amber-200 hover:bg-amber-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors active:bg-amber-400"
                                      >
                                        <Plus size={12} className="text-amber-800" />
                                      </button>
                                      <span className={cn(
                                        "text-sm font-bold w-8 h-6 flex items-center justify-center rounded",
                                        strokes > 0 ? "bg-amber-300 text-amber-900" : "text-muted-foreground"
                                      )}>
                                        {strokes}
                                      </span>
                                      <button 
                                        onClick={() => updateStroke(playerId, h.number, -1)}
                                        disabled={strokes <= 0}
                                        className="h-5 w-8 rounded bg-amber-200 hover:bg-amber-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors active:bg-amber-400"
                                      >
                                        <Minus size={12} className="text-amber-800" />
                                      </button>
                                    </div>
                                  </td>
                                );
                              })}
                              <td className="px-3 py-2 text-center border-l-2 border-border">
                                <span className={cn(
                                  "text-sm font-bold px-2 py-1 rounded",
                                  totalStrokes > 0 ? "bg-amber-200 text-amber-800" : "text-muted-foreground"
                                )}>
                                  {totalStrokes}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Footer */}
            <div className="p-4 border-t bg-card shrink-0">
              <Button 
                onClick={handleSave}
                disabled={!allSelectedPlayersHaveStrokes}
                className={cn(
                  "w-full",
                  allSelectedPlayersHaveStrokes && "bg-primary hover:bg-primary/90"
                )}
                data-testid="button-save-strokes"
              >
                Save Strokes
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
