import React, { useState } from 'react';
import { MOCK_PLAYERS, Player } from '@/lib/mockData';
import { Button } from '@/components/ui/button';
import { Users, Check, Search, X } from 'lucide-react';
import { useUser } from '@/lib/userContext';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export function SelectPlayersContent({ 
    selectedIds, 
    onToggle, 
    onSave,
    alreadyAssignedIds = []
}: { 
    selectedIds: string[], 
    onToggle: (id: string) => void,
    onSave?: () => void,
    alreadyAssignedIds?: string[]
}) {
    const { currentUser } = useUser();
    const [searchQuery, setSearchQuery] = useState('');
    
    // Squad Logic
    const squadIds = currentUser?.squad || [];
    
    // Players that are NOT in the "already assigned" list (e.g. not in team roster if that's passed)
    // But for mini-games, "alreadyAssignedIds" might not be relevant if we are selecting from ALL roster players.
    // The user wants the "same box" as Tournament Setup Step 2.
    // Tournament Setup Step 2 has: Selected List (removable) + Search + Squad + All.
    
    // Let's adapt this to be self-contained selector like Step 2.
    // However, Step 2 manages 'selectedIds' via parent state. Here we accept 'selectedIds' and 'onToggle'.
    
    // Filter available players:
    // In Tournament Setup Step 2, available players are ALL players minus selectedIds.
    // Here, we want to show players that can be toggled.
    
    const allCandidates = MOCK_PLAYERS.filter(p => !alreadyAssignedIds.includes(p.id));

    // Players currently selected (for the top list)
    const currentSelectedPlayers = MOCK_PLAYERS.filter(p => selectedIds.includes(p.id));

    // Available to add (not selected yet)
    const availableToAdd = allCandidates.filter(p => !selectedIds.includes(p.id));

    const filteredAvailable = availableToAdd.filter(p => {
        const query = searchQuery.toLowerCase();
        const matchName = p.name.toLowerCase().includes(query);
        const matchUsername = p.username?.toLowerCase().includes(query);
        return matchName || matchUsername;
    });

    const squadPlayers = filteredAvailable.filter(p => squadIds.includes(p.id));
    const otherPlayers = filteredAvailable.filter(p => !squadIds.includes(p.id));

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-4">
                {/* Search */}
                <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Search for players..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 h-10"
                    />
                </div>

                {/* Selected Players List (if any) */}
                {selectedIds.length > 0 && (
                    <Card className="border-primary/20 bg-primary/5">
                        <CardHeader className="pb-2 py-3">
                            <h3 className="font-bold text-sm flex items-center justify-between">
                                <span>Selected</span>
                                <Badge variant="secondary" className="text-xs">{selectedIds.length}</Badge>
                            </h3>
                        </CardHeader>
                        <CardContent className="py-2 pb-3">
                            <div className="flex flex-wrap gap-2">
                                {currentSelectedPlayers.map(p => (
                                    <div key={p.id} className="flex items-center gap-2 bg-background border border-border rounded-full pl-1 pr-2 py-1 shadow-sm">
                                        <div className="h-5 w-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">
                                            {p.avatar}
                                        </div>
                                        <span className="text-xs font-medium">{p.name}</span>
                                        <button 
                                            onClick={() => onToggle(p.id)}
                                            className="ml-1 text-muted-foreground hover:text-destructive transition-colors"
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Squad Section */}
                {squadPlayers.length > 0 && !searchQuery && (
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                            <Users size={12} /> Friends
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {squadPlayers.map(p => (
                                <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border bg-card hover:border-primary/50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <div className="h-6 w-6 rounded-full bg-secondary text-primary flex items-center justify-center text-[10px] font-bold">
                                            {p.avatar}
                                        </div>
                                        <div>
                                            <div className="font-bold text-xs">{p.name}</div>
                                            <div className="text-[10px] text-muted-foreground">{p.username}</div>
                                        </div>
                                    </div>
                                    <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => onToggle(p.id)}>
                                        Add
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* All / Search Results */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                        {searchQuery ? 'Search Results' : 'All Players'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[200px] overflow-y-auto pr-1">
                        {filteredAvailable.length === 0 ? (
                            <p className="text-muted-foreground text-xs italic py-2">No players found.</p>
                        ) : (
                            filteredAvailable.map(p => (
                                <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border bg-card hover:border-primary/50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <div className="h-6 w-6 rounded-full bg-secondary text-primary flex items-center justify-center text-[10px] font-bold">
                                            {p.avatar}
                                        </div>
                                        <div>
                                            <div className="font-bold text-xs">{p.name}</div>
                                            <div className="text-[10px] text-muted-foreground">{p.username}</div>
                                        </div>
                                    </div>
                                    <Button size="sm" variant="secondary" className="h-6 px-2 text-xs font-bold text-primary" onClick={() => onToggle(p.id)}>
                                        Add
                                    </Button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
            
            {onSave && (
                <Button className="w-full" onClick={onSave}>Done</Button>
            )}
        </div>
    );
}
