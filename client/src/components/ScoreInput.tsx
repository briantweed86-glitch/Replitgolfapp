import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trophy, Target, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ScoreInputProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  holeNumber: number;
  par: number;
  currentScore: number | undefined;
  onScoreChange: (score: number) => void;
  currentBallsLost: number | undefined;
  onBallsLostChange: (count: number) => void;
  isLongDrive: boolean;
  currentDriveDistance: number | undefined;
  onDriveDistanceChange: (dist: number | undefined) => void;
  isClosestPin: boolean;
  currentPinDistance: number | undefined;
  onPinDistanceChange: (dist: number | undefined) => void;
  canEdit: boolean;
}

export default function ScoreInput({
  isOpen,
  onClose,
  playerName,
  holeNumber,
  par,
  currentScore,
  onScoreChange,
  currentBallsLost,
  onBallsLostChange,
  isLongDrive,
  currentDriveDistance,
  onDriveDistanceChange,
  isClosestPin,
  currentPinDistance,
  onPinDistanceChange,
  canEdit
}: ScoreInputProps) {
  
  const scores = Array.from({ length: 10 }, (_, i) => i + 1);
  const ballsLostOptions = Array.from({ length: 11 }, (_, i) => i); // 0 to 10

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="text-center flex flex-col gap-1">
            <span className="text-lg font-bold">{playerName}</span>
            <span className="text-sm font-normal text-muted-foreground">Hole {holeNumber} - Par {par}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-2">
          {/* Score Selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-center block text-muted-foreground">Score</label>
            <ScrollArea className="h-24 w-full rounded-md border border-border bg-secondary/20">
              <div className="flex items-center justify-center gap-2 p-4 min-w-full">
                {scores.map((score) => (
                  <Button
                    key={score}
                    variant={currentScore === score ? "default" : "outline"}
                    className={cn(
                      "h-12 w-12 rounded-full text-lg font-bold shrink-0 transition-all",
                      currentScore === score ? "scale-110 shadow-md ring-2 ring-primary ring-offset-2" : "hover:bg-secondary"
                    )}
                    onClick={() => canEdit && onScoreChange(score)}
                    disabled={!canEdit}
                  >
                    {score}
                  </Button>
                ))}
              </div>
            </ScrollArea>
          </div>

          {/* Mini Games Inputs */}
          {(isLongDrive || isClosestPin) && (
            <div className="grid grid-cols-1 gap-4">
              {isLongDrive && (
                <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg border border-blue-100 dark:border-blue-900/50">
                  <label className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase mb-2 flex items-center gap-1">
                    <Trophy size={14} /> Longest Drive (Yards)
                  </label>
                  <Input 
                    type="number" 
                    placeholder="Enter yards..." 
                    className="bg-white dark:bg-black/20 border-blue-200 dark:border-blue-800"
                    value={currentDriveDistance || ''}
                    onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value) : undefined;
                        onDriveDistanceChange(val);
                    }}
                    disabled={!canEdit}
                  />
                </div>
              )}

              {isClosestPin && (
                <div className="bg-red-50 dark:bg-red-950/20 p-3 rounded-lg border border-red-100 dark:border-red-900/50">
                  <label className="text-xs font-bold text-red-600 dark:text-red-400 uppercase mb-2 flex items-center gap-1">
                    <Target size={14} /> Closest to Pin (Feet)
                  </label>
                  <Input 
                    type="number" 
                    placeholder="Enter feet..." 
                    className="bg-white dark:bg-black/20 border-red-200 dark:border-red-800"
                    value={currentPinDistance || ''}
                    onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value) : undefined;
                        onPinDistanceChange(val);
                    }}
                    disabled={!canEdit}
                  />
                </div>
              )}
            </div>
          )}

          {/* Balls Lost Selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-center block text-muted-foreground flex items-center justify-center gap-1">
               <Info size={14} /> Balls Lost
            </label>
            <ScrollArea className="h-16 w-full rounded-md border border-border bg-secondary/10">
               <div className="flex items-center justify-center gap-2 p-2 min-w-full">
                  {ballsLostOptions.map((count) => (
                    <Button
                      key={count}
                      variant={currentBallsLost === count ? "secondary" : "ghost"}
                      size="sm"
                      className={cn(
                        "h-10 w-10 rounded-lg text-sm font-medium shrink-0",
                        currentBallsLost === count ? "bg-foreground text-background" : "text-muted-foreground"
                      )}
                      onClick={() => canEdit && onBallsLostChange(count)}
                      disabled={!canEdit}
                    >
                      {count}
                    </Button>
                  ))}
               </div>
            </ScrollArea>
          </div>
        </div>
        
        <div className="flex justify-end">
            <Button onClick={onClose} className="w-full">Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
