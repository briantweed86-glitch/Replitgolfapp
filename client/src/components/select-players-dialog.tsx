import React, { useState } from 'react';
import { Player } from '@/lib/mockData';
import { Button } from '@/components/ui/button';
import { Users, Check, Search, X } from 'lucide-react';
import { useUser } from '@/lib/userContext';
import { useData } from '@/lib/dataContext';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import PlayerAvatar from '@/components/player-avatar';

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
    const { players } = useData();
    const [searchQuery, setSearchQuery] = useState('');
    
    const squadIds = currentUser?.squad || [];
    
    const allCandidates = players.filter(p => !alreadyAssignedIds.includes(p.id));

    const currentSelectedPlayers = players.filter(p => selectedIds.includes(p.id));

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
                                        <PlayerAvatar playerId={p.id} name={p.name} avatar={p.avatar} size="xs" className="bg-primary/10 text-primary" />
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

                {/* Friends Section */}
                {squadPlayers.length > 0 && (
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                            <Users size={12} /> Friends
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {squadPlayers.map(p => (
                                <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border bg-card hover:border-primary/50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <PlayerAvatar playerId={p.id} name={p.name} avatar={p.avatar} size="sm" />
                                        <div>
                                            <div className="font-bold text-xs">{p.name}</div>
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

                {/* Other Players (non-friends) */}
                <div className="space-y-2">
                    <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                        {searchQuery ? 'Search Results' : 'Other Players'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
                        {otherPlayers.length === 0 ? (
                            <p className="text-muted-foreground text-xs italic py-2">No players found.</p>
                        ) : (
                            otherPlayers.map(p => (
                                <div key={p.id} className="flex items-center justify-between p-2 rounded-lg border bg-card hover:border-primary/50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <PlayerAvatar playerId={p.id} name={p.name} avatar={p.avatar} size="sm" />
                                        <div>
                                            <div className="font-bold text-xs">{p.name}</div>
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
