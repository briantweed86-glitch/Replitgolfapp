import React, { useState, useMemo } from 'react';
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { X, Check, Minus, Plus } from 'lucide-react';
import { MOCK_COURSES, MOCK_PLAYERS, Player } from '@/lib/mockData';
import { useData } from '@/lib/dataContext';
import { cn } from '@/lib/utils';
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

interface GiveStrokesModalProps {
  isOpen: boolean;
  onClose: () => void;
  roundId: string;
  courseId: string;
  playerIds: string[];
}

export function GiveStrokesModal({ isOpen, onClose, roundId, courseId, playerIds }: GiveStrokesModalProps) {
  const { strokeAllocations, setStrokeAllocations } = useData();
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [localAllocations, setLocalAllocations] = useState<Record<string, Record<number, number>>>(() => {
    const initial: Record<string, Record<number, number>> = {};
    playerIds.forEach(playerId => {
      initial[playerId] = strokeAllocations[roundId]?.[playerId] || {};
    });
    return initial;
  });

  const course = MOCK_COURSES.find(c => c.id === courseId);
  const players = playerIds.map(id => MOCK_PLAYERS.find(p => p.id === id)).filter(Boolean) as Player[];
  
  const frontNine = course?.holes.slice(0, 9) || [];
  const backNine = course?.holes.slice(9, 18) || [];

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
    handleClose();
  };

  const handleClose = () => {
    setSelectedPlayerId(null);
    onClose();
  };

  if (!course) return null;

  const selectedPlayer = selectedPlayerId ? MOCK_PLAYERS.find(p => p.id === selectedPlayerId) : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-[95vw] md:max-w-4xl max-h-[90vh] p-0 overflow-hidden">
        <div className="flex flex-col h-full max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b bg-card">
            <div>
              <h2 className="text-lg font-bold">Assign Strokes</h2>
              <p className="text-xs text-muted-foreground">{course.name}</p>
            </div>
            <button onClick={handleClose} className="p-1 hover:bg-muted rounded-full transition-colors">
              <X size={20} />
            </button>
          </div>

          {/* Player Selection */}
          <div className="p-4 border-b bg-muted/30">
            <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Select Player</p>
            <div className="flex flex-wrap gap-2">
              {players.map(player => {
                const isSelected = selectedPlayerId === player.id;
                const totalStrokes = getTotalStrokes(player.id);
                return (
                  <button
                    key={player.id}
                    onClick={() => setSelectedPlayerId(player.id)}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-lg border transition-all",
                      isSelected 
                        ? "bg-primary text-primary-foreground border-primary" 
                        : "bg-card border-border hover:border-primary/50"
                    )}
                    data-testid={`player-stroke-select-${player.id}`}
                  >
                    <div className={cn(
                      "h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold",
                      isSelected ? "bg-white/20 text-white" : "bg-primary/10 text-primary"
                    )}>
                      {player.avatar}
                    </div>
                    <span className="font-medium text-sm">{player.name}</span>
                    {totalStrokes > 0 && (
                      <span className={cn(
                        "ml-1 px-1.5 py-0.5 rounded text-xs font-bold",
                        isSelected ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700"
                      )}>
                        +{totalStrokes}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scorecard Grid */}
          {selectedPlayer ? (
            <ScrollArea className="flex-1">
              <div className="p-4">
                <div className="mb-4 flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">
                    {selectedPlayer.avatar}
                  </div>
                  <span className="font-bold">{selectedPlayer.name}</span>
                  <span className="text-xs text-muted-foreground ml-auto">
                    Total: <span className="font-bold text-amber-600">{getTotalStrokes(selectedPlayer.id)} strokes</span>
                  </span>
                </div>

                {/* Front 9 */}
                <div className="mb-6">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Front 9</h3>
                  <div className="border rounded-lg overflow-hidden">
                    <ScrollArea className="w-full">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-muted/50">
                            <th className="text-left px-3 py-2 font-bold text-xs uppercase tracking-wider text-muted-foreground sticky left-0 bg-muted/50 z-10 min-w-[60px]">Hole</th>
                            {frontNine.map(h => (
                              <th key={h.number} className="px-2 py-2 text-center font-bold min-w-[44px]">{h.number}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-t">
                            <td className="px-3 py-1.5 text-xs text-muted-foreground font-medium sticky left-0 bg-card z-10">Yards</td>
                            {frontNine.map(h => (
                              <td key={h.number} className="px-2 py-1.5 text-center text-xs text-muted-foreground">{h.yardage}</td>
                            ))}
                          </tr>
                          <tr className="border-t">
                            <td className="px-3 py-1.5 text-xs text-muted-foreground font-medium sticky left-0 bg-card z-10">Par</td>
                            {frontNine.map(h => (
                              <td key={h.number} className="px-2 py-1.5 text-center text-xs font-medium">{h.par}</td>
                            ))}
                          </tr>
                          <tr className="border-t bg-blue-50/50">
                            <td className="px-3 py-1.5 text-xs text-blue-700 font-bold sticky left-0 bg-blue-50/50 z-10">HCP</td>
                            {frontNine.map(h => (
                              <td key={h.number} className="px-2 py-1.5 text-center text-xs font-bold text-blue-700">{h.handicap}</td>
                            ))}
                          </tr>
                          <tr className="border-t bg-amber-50">
                            <td className="px-3 py-2 text-xs text-amber-700 font-bold sticky left-0 bg-amber-50 z-10">Strokes</td>
                            {frontNine.map(h => {
                              const strokes = localAllocations[selectedPlayer.id]?.[h.number] || 0;
                              return (
                                <td key={h.number} className="px-1 py-1 text-center">
                                  <div className="flex flex-col items-center gap-0.5">
                                    <button 
                                      onClick={() => updateStroke(selectedPlayer.id, h.number, 1)}
                                      disabled={strokes >= 2}
                                      className="h-5 w-5 rounded bg-amber-200 hover:bg-amber-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                                    >
                                      <Plus size={12} className="text-amber-800" />
                                    </button>
                                    <span className={cn(
                                      "text-sm font-bold w-6 h-6 flex items-center justify-center rounded",
                                      strokes > 0 ? "bg-amber-200 text-amber-800" : "text-muted-foreground"
                                    )}>
                                      {strokes}
                                    </span>
                                    <button 
                                      onClick={() => updateStroke(selectedPlayer.id, h.number, -1)}
                                      disabled={strokes <= 0}
                                      className="h-5 w-5 rounded bg-amber-200 hover:bg-amber-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                                    >
                                      <Minus size={12} className="text-amber-800" />
                                    </button>
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        </tbody>
                      </table>
                      <ScrollBar orientation="horizontal" />
                    </ScrollArea>
                  </div>
                </div>

                {/* Back 9 */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Back 9</h3>
                  <div className="border rounded-lg overflow-hidden">
                    <ScrollArea className="w-full">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-muted/50">
                            <th className="text-left px-3 py-2 font-bold text-xs uppercase tracking-wider text-muted-foreground sticky left-0 bg-muted/50 z-10 min-w-[60px]">Hole</th>
                            {backNine.map(h => (
                              <th key={h.number} className="px-2 py-2 text-center font-bold min-w-[44px]">{h.number}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-t">
                            <td className="px-3 py-1.5 text-xs text-muted-foreground font-medium sticky left-0 bg-card z-10">Yards</td>
                            {backNine.map(h => (
                              <td key={h.number} className="px-2 py-1.5 text-center text-xs text-muted-foreground">{h.yardage}</td>
                            ))}
                          </tr>
                          <tr className="border-t">
                            <td className="px-3 py-1.5 text-xs text-muted-foreground font-medium sticky left-0 bg-card z-10">Par</td>
                            {backNine.map(h => (
                              <td key={h.number} className="px-2 py-1.5 text-center text-xs font-medium">{h.par}</td>
                            ))}
                          </tr>
                          <tr className="border-t bg-blue-50/50">
                            <td className="px-3 py-1.5 text-xs text-blue-700 font-bold sticky left-0 bg-blue-50/50 z-10">HCP</td>
                            {backNine.map(h => (
                              <td key={h.number} className="px-2 py-1.5 text-center text-xs font-bold text-blue-700">{h.handicap}</td>
                            ))}
                          </tr>
                          <tr className="border-t bg-amber-50">
                            <td className="px-3 py-2 text-xs text-amber-700 font-bold sticky left-0 bg-amber-50 z-10">Strokes</td>
                            {backNine.map(h => {
                              const strokes = localAllocations[selectedPlayer.id]?.[h.number] || 0;
                              return (
                                <td key={h.number} className="px-1 py-1 text-center">
                                  <div className="flex flex-col items-center gap-0.5">
                                    <button 
                                      onClick={() => updateStroke(selectedPlayer.id, h.number, 1)}
                                      disabled={strokes >= 2}
                                      className="h-5 w-5 rounded bg-amber-200 hover:bg-amber-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                                    >
                                      <Plus size={12} className="text-amber-800" />
                                    </button>
                                    <span className={cn(
                                      "text-sm font-bold w-6 h-6 flex items-center justify-center rounded",
                                      strokes > 0 ? "bg-amber-200 text-amber-800" : "text-muted-foreground"
                                    )}>
                                      {strokes}
                                    </span>
                                    <button 
                                      onClick={() => updateStroke(selectedPlayer.id, h.number, -1)}
                                      disabled={strokes <= 0}
                                      className="h-5 w-5 rounded bg-amber-200 hover:bg-amber-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
                                    >
                                      <Minus size={12} className="text-amber-800" />
                                    </button>
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        </tbody>
                      </table>
                      <ScrollBar orientation="horizontal" />
                    </ScrollArea>
                  </div>
                </div>
              </div>
            </ScrollArea>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center text-muted-foreground">
                <p className="text-lg font-medium mb-1">Select a player above</p>
                <p className="text-sm">to assign handicap strokes per hole</p>
              </div>
            </div>
          )}
          
          {/* Footer */}
          <div className="p-4 border-t bg-card">
            <Button 
              onClick={handleSave}
              disabled={!hasAnyStrokesAssigned}
              className={cn(
                "w-full",
                hasAnyStrokesAssigned && "bg-primary hover:bg-primary/90"
              )}
              data-testid="button-save-strokes"
            >
              Save Strokes
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
