import React, { useState } from 'react';
import { MOCK_PLAYERS } from '@/lib/mockData';
import { Button } from '@/components/ui/button';
import { Users, Check, Search } from 'lucide-react';
import { useUser } from '@/lib/userContext';
import { Input } from '@/components/ui/input';

export function SelectPlayersContent({ 
    selectedIds, 
    onToggle, 
    onSave,
    alreadyAssignedIds = []
}: { 
    selectedIds: string[], 
    onToggle: (id: string) => void,
    onSave: () => void,
    alreadyAssignedIds?: string[]
}) {
    const { currentUser } = useUser();
    const [searchQuery, setSearchQuery] = useState('');
    
    // Squad Logic
    const squadIds = currentUser.squad || [];
    
    // Filter out already assigned players (e.g. already in pool or teams for tournament)
    // But allow selecting from 'selectedIds' (which are candidates to be added)
    const availablePlayers = MOCK_PLAYERS.filter(p => !alreadyAssignedIds.includes(p.id));

    // Apply Search Filter
    const filteredPlayers = availablePlayers.filter(p => {
        const query = searchQuery.toLowerCase();
        const matchName = p.name.toLowerCase().includes(query);
        const matchUsername = p.username?.toLowerCase().includes(query);
        return matchName || matchUsername;
    });

    const squadPlayers = filteredPlayers.filter(p => squadIds.includes(p.id));
    const otherPlayers = filteredPlayers.filter(p => !squadIds.includes(p.id) && p.id !== currentUser.id);

    // Current user should usually be handled by caller, but if they are available and not current user...
    // Actually, in tournament setup, current user starts in pool. So they are "already assigned".
    // In round setup, they are auto-selected or required.

    return (
        <div className="space-y-4">
            <h2 className="text-lg font-bold">Add Players</h2>
            
            <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input 
                    placeholder="Search name or @username..." 
                    className="pl-8" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>
            
            {/* Squad Section */}
            {squadPlayers.length > 0 && (
                <div className="space-y-2">
                    <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                        <Users size={12} /> My Squad
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                        {squadPlayers.map(player => {
                            const isSelected = selectedIds.includes(player.id); 
                            return (
                                <div 
                                    key={player.id} 
                                    onClick={() => onToggle(player.id)}
                                    className={`flex items-center gap-2 p-2 rounded border cursor-pointer transition-colors ${isSelected ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary/50'}`}
                                >
                                    <div className={`h-4 w-4 rounded-full border flex items-center justify-center transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                                        {isSelected && <div className="h-2 w-2 bg-white rounded-full" />}
                                    </div>
                                    <span className="text-sm font-medium">{player.name}</span>
                                    {player.username && <span className="text-xs text-muted-foreground ml-1">{player.username}</span>}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Other Players Section */}
            <div className="space-y-2">
                 <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Other Players</h3>
                 <div className="grid grid-cols-2 gap-2">
                    {otherPlayers.map(player => {
                        const isSelected = selectedIds.includes(player.id); 
                        return (
                            <div 
                                key={player.id} 
                                onClick={() => onToggle(player.id)}
                                className={`flex items-center gap-2 p-2 rounded border cursor-pointer transition-colors ${isSelected ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary/50'}`}
                            >
                                <div className={`h-4 w-4 rounded-full border flex items-center justify-center transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                                    {isSelected && <div className="h-2 w-2 bg-white rounded-full" />}
                                </div>
                                <span className="text-sm font-medium">{player.name}</span>
                                {player.username && <span className="text-xs text-muted-foreground ml-1">{player.username}</span>}
                            </div>
                        );
                    })}
                    {otherPlayers.length === 0 && squadPlayers.length === 0 && (
                        <div className="col-span-2 text-center text-sm text-muted-foreground py-4">
                            {searchQuery ? 'No players found matching your search.' : 'No more players available to add.'}
                        </div>
                    )}
                </div>
            </div>
            
            <Button className="w-full" onClick={onSave}>Add Selected</Button>
        </div>
    );
}