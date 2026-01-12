import React, { useState } from 'react';
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Users } from "lucide-react";
import { SelectPlayersContent } from '@/components/select-players-dialog';
import { useData } from '@/lib/dataContext';

export const MiniGameParticipantsSelector = ({ 
    gameId, 
    selectedIds, 
    onToggle,
    disabled
}: { 
    gameId: string, 
    selectedIds: string[], 
    onToggle: (id: string) => void,
    disabled?: boolean
}) => {
    const { players } = useData();
    const [open, setOpen] = useState(false);
    
    // Get player objects for display
    const selectedPlayers = players.filter(p => selectedIds.includes(p.id));

    return (
        <div className="space-y-3">
             <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Participants</h4>
                <Dialog open={open} onOpenChange={setOpen}>
                    <DialogTrigger asChild>
                        <Button variant="outline" size="sm" className="h-7 text-xs gap-1" disabled={disabled}>
                            <Users size={12} />
                            Manage
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Manage Participants</DialogTitle>
                            <DialogDescription>
                                Select players to participate in this mini-game.
                            </DialogDescription>
                        </DialogHeader>
                        <SelectPlayersContent 
                            selectedIds={selectedIds}
                            onToggle={(id) => onToggle(id)}
                            onSave={() => setOpen(false)}
                        />
                    </DialogContent>
                </Dialog>
            </div>
            
            {/* Summary of selected players */}
            {selectedPlayers.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                    {selectedPlayers.map(p => (
                        <div key={p.id} className="flex items-center gap-1.5 bg-background border border-border rounded-full pl-1 pr-2 py-1 shadow-sm">
                             <div className="h-5 w-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">
                                {p.avatar}
                            </div>
                            <span className="text-xs font-medium">{p.name}</span>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-xs text-muted-foreground italic">No participants selected.</p>
            )}
        </div>
    );
};
