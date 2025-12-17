import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { MOCK_COURSES } from "@/lib/mockData";
import { ScrollArea } from "@/components/ui/scroll-area";

interface MiniGameHoleSelectorProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string | undefined;
  parFilter: number; // 3 or 5
  selectedHoles: number[];
  onToggleHole: (holeNumber: number) => void;
  gameTitle: string;
}

export function MiniGameHoleSelector({
  isOpen,
  onOpenChange,
  courseId,
  parFilter,
  selectedHoles,
  onToggleHole,
  gameTitle
}: MiniGameHoleSelectorProps) {
  const course = MOCK_COURSES.find(c => c.id === courseId);
  const relevantHoles = course?.holes.filter(h => h.par === parFilter) || [];

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Select Holes for {gameTitle}</DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-hidden py-2">
            <p className="text-sm text-muted-foreground mb-4">
                Enable the specific Par {parFilter} holes for this game.
            </p>
            <ScrollArea className="h-[300px] pr-4">
                <div className="grid gap-3">
                    {relevantHoles.map(hole => (
                        <div key={hole.number} className="flex items-center justify-between p-3 border rounded-lg bg-card hover:bg-accent/5 transition-colors">
                            <div className="flex flex-col gap-1">
                                <span className="font-bold text-base">Hole {hole.number}</span>
                                <span className="text-xs text-muted-foreground flex items-center gap-2">
                                    <span className="bg-secondary px-1.5 py-0.5 rounded text-[10px] font-bold">Par {hole.par}</span>
                                    <span>{hole.yardage} yards</span>
                                </span>
                            </div>
                            <Switch
                                checked={selectedHoles.includes(hole.number)}
                                onCheckedChange={() => onToggleHole(hole.number)}
                            />
                        </div>
                    ))}
                    {relevantHoles.length === 0 && (
                        <div className="text-center py-8 text-muted-foreground">
                            No Par {parFilter} holes found on this course.
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
        <DialogFooter>
            <Button onClick={() => onOpenChange(false)} className="w-full sm:w-auto">Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
