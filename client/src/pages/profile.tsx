import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { MOCK_PLAYERS, MOCK_SCORES, Player } from '@/lib/mockData';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Camera, Save, Award, TrendingDown, Calendar, ChevronDown, ShieldCheck } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUser } from '@/lib/userContext';
import { useData } from '@/lib/dataContext';

export default function Profile() {
  const { currentUser, setCurrentUser, isAdmin } = useUser();
  const { teams, rounds } = useData();
  const [isEditing, setIsEditing] = useState(false);
  const { toast } = useToast();

  // Local state for form editing
  const [formData, setFormData] = useState({
    name: currentUser.name,
    handicap: currentUser.handicap,
    email: currentUser.email || '',
    image: currentUser.image
  });

  // Sync form data when currentUser changes
  useEffect(() => {
     setFormData({
      name: currentUser.name,
      handicap: currentUser.handicap,
      email: currentUser.email || '',
      image: currentUser.image
     });
  }, [currentUser]);

  // Update form data when user switches (via context)
  const handleUserSwitch = (newUser: Player) => {
    setCurrentUser(newUser);
    setIsEditing(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'handicap' ? parseFloat(value) : value
    }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, image: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    // In a real app, we'd call an API update here.
    // For now, we just update the local context state.
    // Note: This won't persist across refreshes since MOCK_PLAYERS is static,
    // but it works for the session.
    setCurrentUser({
      ...currentUser,
      name: formData.name,
      handicap: formData.handicap,
      email: formData.email,
      image: formData.image
    });
    setIsEditing(false);
    toast({
      title: "Profile Updated",
      description: "Your profile details have been saved successfully.",
    });
  };

  // --- Team Score Calculation ---
  const myTeam = teams.find(t => t.playerIds.includes(currentUser.id));
  
  const calculateTeamRoundScore = (team: typeof teams[0], round: typeof rounds[0]) => {
    const courseId = round.courseId;
    const roundScores = MOCK_SCORES.filter(s => s.courseId === courseId);
    
    let totalScore = 0;
    
    for (let i = 1; i <= 18; i++) {
        const p1Score = roundScores.find(s => s.playerId === team.playerIds[0] && s.holeNumber === i)?.strokes || 0;
        const p2Score = roundScores.find(s => s.playerId === team.playerIds[1] && s.holeNumber === i)?.strokes || 0;

        if (round.gameType === '2v2') {
            totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Captains Choice') {
            totalScore += Math.min(p1Score, p2Score);
        } else if (round.gameType === 'Two Ball') {
             totalScore += (p1Score + p2Score);
        } else {
             totalScore += (p1Score + p2Score);
        }
    }
    return totalScore;
  };

  // Calculate points for all teams to determine rank
  const teamPoints = teams.map(team => ({ ...team, points: 0 }));

  rounds.forEach(round => {
      const roundResults = teams.map(team => ({
          id: team.id,
          score: calculateTeamRoundScore(team, round)
      })).sort((a, b) => a.score - b.score);

      if (roundResults[0]) teamPoints.find(t => t.id === roundResults[0].id)!.points += 7;
      if (roundResults[1]) teamPoints.find(t => t.id === roundResults[1].id)!.points += 5;
      if (roundResults[2]) teamPoints.find(t => t.id === roundResults[2].id)!.points += 3;
      if (roundResults[3]) teamPoints.find(t => t.id === roundResults[3].id)!.points += 1;
  });

  const myTeamPoints = myTeam ? teamPoints.find(t => t.id === myTeam.id)?.points || 0 : 0;

  // --- Individual Score Calculation ---
  const captainsChoiceCourseIds = rounds
    .filter(r => r.gameType === 'Captains Choice')
    .map(r => r.courseId);

  const individualTotalStrokes = MOCK_SCORES
    .filter(s => s.playerId === currentUser.id && !captainsChoiceCourseIds.includes(s.courseId || ''))
    .reduce((sum, s) => sum + s.strokes, 0);

  return (
    <Layout>
      <div className="p-6 pt-8">
        <div className="mb-8 flex justify-between items-center">
           <div>
             <h1 className="text-3xl font-serif font-bold text-primary mb-1">My Profile</h1>
             
             {/* User Switcher for Demo Purposes */}
             <DropdownMenu>
                <DropdownMenuTrigger asChild>
                   <button className="text-xs text-muted-foreground flex items-center hover:text-primary transition-colors">
                      Viewing: {currentUser.name} <ChevronDown size={12} className="ml-1" />
                   </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                   {MOCK_PLAYERS.map(p => (
                      <DropdownMenuItem key={p.id} onClick={() => handleUserSwitch(p)}>
                         {p.name} {p.id === '1' && <ShieldCheck size={12} className="ml-1 text-primary" />}
                      </DropdownMenuItem>
                   ))}
                </DropdownMenuContent>
             </DropdownMenu>
           </div>

           <Button variant="outline" onClick={() => setIsEditing(!isEditing)}>
             {isEditing ? 'Cancel' : 'Edit Profile'}
           </Button>
        </div>

        {/* Profile Header / Card */}
        <Card className="overflow-hidden border-none shadow-lg bg-gradient-to-br from-primary to-primary/80 text-primary-foreground mb-8">
          <CardContent className="p-6 flex flex-col items-center text-center pt-10 relative">
            
            {/* Admin Badge */}
            {isAdmin && (
               <div className="absolute top-4 right-4 bg-white/20 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                 <ShieldCheck size={10} /> Admin
               </div>
            )}

            {/* Avatar Upload */}
            <div className="relative group mb-4">
              <Avatar className="h-28 w-28 border-4 border-white/20 shadow-xl">
                <AvatarImage src={isEditing ? formData.image : currentUser.image} className="object-cover" />
                <AvatarFallback className="bg-secondary text-primary text-3xl font-bold">
                  {currentUser.avatar}
                </AvatarFallback>
              </Avatar>
              
              {isEditing && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity">
                   <label htmlFor="avatar-upload" className="cursor-pointer p-2">
                     <Camera className="text-white h-8 w-8" />
                     <input 
                       id="avatar-upload" 
                       type="file" 
                       accept="image/*" 
                       className="hidden" 
                       onChange={handleImageUpload}
                     />
                   </label>
                </div>
              )}
              
              {/* Quick Edit Button for Image (Visible if editing) */}
              {isEditing && !formData.image && (
                 <label htmlFor="avatar-upload" className="absolute bottom-0 right-0 bg-white text-primary rounded-full p-2 shadow-md cursor-pointer hover:bg-gray-100 transition-colors">
                    <Camera size={16} />
                 </label>
              )}
            </div>

            {isEditing ? (
              <div className="w-full max-w-xs space-y-4 mt-2">
                <div className="space-y-1">
                  <Label htmlFor="name" className="text-primary-foreground/80 text-xs uppercase tracking-wider">Name</Label>
                  <Input 
                    id="name" 
                    name="name" 
                    value={formData.name} 
                    onChange={handleInputChange} 
                    className="bg-white/10 border-white/20 text-white placeholder:text-white/50 text-center font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="handicap" className="text-primary-foreground/80 text-xs uppercase tracking-wider">Handicap Index</Label>
                  <Input 
                    id="handicap" 
                    name="handicap" 
                    type="number" 
                    step="0.1"
                    value={formData.handicap} 
                    onChange={handleInputChange} 
                    className="bg-white/10 border-white/20 text-white placeholder:text-white/50 text-center font-bold text-2xl h-14"
                  />
                </div>
                <Button onClick={handleSave} className="w-full bg-white text-primary hover:bg-white/90 font-bold mt-4">
                  <Save className="mr-2 h-4 w-4" /> Save Changes
                </Button>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-bold mb-1">{currentUser.name}</h2>
                <div className="flex items-center gap-2 bg-white/20 px-4 py-1 rounded-full backdrop-blur-sm mb-4">
                  <span className="font-bold text-2xl">{currentUser.handicap}</span>
                  <span className="text-xs uppercase tracking-wider opacity-80">Handicap Index</span>
                </div>
                <p className="text-sm opacity-70 flex items-center gap-1">
                   {myTeam ? myTeam.name : 'No Team Assigned'}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 mb-8">
           <Card className="bg-card border-border shadow-sm">
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <Award size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{myTeamPoints}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Team Pts</p>
             </CardContent>
           </Card>
           <Card className="bg-card border-border shadow-sm">
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <TrendingDown size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{individualTotalStrokes}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Ind. Score</p>
             </CardContent>
           </Card>
           <Card className="bg-card border-border shadow-sm col-span-2">
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <Calendar size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{rounds.length}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Rounds</p>
             </CardContent>
           </Card>
           <Card className="col-span-2 bg-card border-border shadow-sm">
             <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                   <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-700">
                      <TrendingDown size={20} />
                   </div>
                   <div className="text-left">
                      <p className="font-bold text-foreground">Handicap Trend</p>
                      <p className="text-xs text-muted-foreground">Down 1.2 strokes last month</p>
                   </div>
                </div>
                <div className="text-right">
                   <p className="text-lg font-bold text-green-600">-1.2</p>
                </div>
             </CardContent>
           </Card>
        </div>
        
      </div>
    </Layout>
  );
}
