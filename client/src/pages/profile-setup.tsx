import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useUser } from '@/lib/userContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Camera, User, Save, UserPlus, Link2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { Player } from '@/lib/mockData';

export default function ProfileSetup() {
  const { user, currentUser, setCurrentUser, loading } = useUser();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [mode, setMode] = useState<'choose' | 'create' | 'link'>('choose');
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [unclaimedPlayers, setUnclaimedPlayers] = useState<Player[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(true);
  
  // Fetch unclaimed players when component mounts
  useEffect(() => {
    const fetchUnclaimedPlayers = async () => {
      try {
        const response = await fetch('/api/players/available/unclaimed', {
          credentials: 'include',
        });
        if (response.ok) {
          const players = await response.json();
          setUnclaimedPlayers(players);
        }
      } catch (error) {
        console.error('Failed to fetch unclaimed players:', error);
      } finally {
        setLoadingPlayers(false);
      }
    };
    fetchUnclaimedPlayers();
  }, []);
  
  // Redirect to home if user already has a profile
  useEffect(() => {
    if (!loading && currentUser) {
      navigate('/');
    }
  }, [currentUser, loading, navigate]);
  
  const [formData, setFormData] = useState({
    name: user?.firstName && user?.lastName 
      ? `${user.firstName} ${user.lastName}` 
      : currentUser?.name || '',
    handicap: '',
    image: user?.profileImageUrl || currentUser?.image || '',
  });
  const [saving, setSaving] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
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

  const handleLinkExisting = async () => {
    if (!selectedPlayer) {
      toast({
        title: "Select a Player",
        description: "Please select which player profile is yours.",
        variant: "destructive"
      });
      return;
    }

    setSaving(true);
    
    try {
      // Link user to existing player
      const response = await fetch(`/api/players/${selectedPlayer}/link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to link player');
      }

      const player = await response.json();
      
      // Update user context
      setCurrentUser({
        id: player.id,
        name: player.name,
        handicap: player.handicap,
        avatar: player.avatar,
        email: player.email,
        image: player.image,
        team: player.team,
        squad: player.squad || [],
      });

      toast({
        title: "Account Linked",
        description: `Welcome back, ${player.name}! Your account has been linked.`,
      });

      navigate('/');
    } catch (error: any) {
      console.error('Link failed:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to link account. Please try again.",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast({
        title: "Name Required",
        description: "Please enter your name to continue.",
        variant: "destructive"
      });
      return;
    }

    setSaving(true);
    
    try {
      // Create player profile via API
      const response = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          handicap: formData.handicap ? formData.handicap : null,
          avatar: formData.name.split(' ').map(n => n[0]).join('').toUpperCase(),
          email: user?.email,
          image: formData.image || null,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('Profile creation error:', response.status, errorData);
        throw new Error(errorData.error || `Failed to create profile (${response.status})`);
      }

      const player = await response.json();
      
      // Update user context with new player
      setCurrentUser({
        id: player.id,
        name: player.name,
        handicap: player.handicap,
        avatar: player.avatar,
        email: player.email,
        image: player.image,
        team: player.team,
        squad: player.squad || [],
      });

      toast({
        title: "Profile Created",
        description: "Welcome to the Fairway! Your profile has been set up.",
      });

      navigate('/');
    } catch (error: any) {
      console.error('Profile creation failed:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to create profile. Please try again.",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const getInitials = () => {
    return formData.name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase() || '?';
  };

  // Show loading while checking if user already has profile
  if (loading || currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Choose mode screen
  if (mode === 'choose') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-0 shadow-xl">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <User className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="font-serif text-2xl text-foreground">Welcome to Fairway</CardTitle>
            <CardDescription className="text-muted-foreground mt-2">
              How would you like to get started?
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            {!loadingPlayers && unclaimedPlayers.length > 0 && (
              <Button
                data-testid="button-link-existing"
                variant="outline"
                onClick={() => setMode('link')}
                className="w-full h-16 text-base font-medium flex items-center justify-start gap-4 px-6"
              >
                <Link2 className="h-6 w-6 text-primary" />
                <div className="text-left">
                  <div className="font-semibold">Link Existing Profile</div>
                  <div className="text-xs text-muted-foreground">I already have a player profile</div>
                </div>
              </Button>
            )}
            
            <Button
              data-testid="button-create-new"
              onClick={() => setMode('create')}
              className="w-full h-16 text-base font-medium flex items-center justify-start gap-4 px-6"
            >
              <UserPlus className="h-6 w-6" />
              <div className="text-left">
                <div className="font-semibold">Create New Profile</div>
                <div className="text-xs opacity-80">I'm new to this group</div>
              </div>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Link to existing player screen
  if (mode === 'link') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-0 shadow-xl">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Link2 className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="font-serif text-2xl text-foreground">Link Your Account</CardTitle>
            <CardDescription className="text-muted-foreground mt-2">
              Select your player profile to link it to your account
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {unclaimedPlayers.map(player => (
                <button
                  key={player.id}
                  data-testid={`button-select-player-${player.id}`}
                  onClick={() => setSelectedPlayer(player.id)}
                  className={`w-full p-3 rounded-lg border-2 transition-all flex items-center gap-3 text-left ${
                    selectedPlayer === player.id 
                      ? 'border-primary bg-primary/5' 
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={player.image || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary text-sm">
                      {player.avatar || player.name?.split(' ').map(n => n[0]).join('').toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium">{player.name}</div>
                    {player.handicap && (
                      <div className="text-xs text-muted-foreground">Handicap: {player.handicap}</div>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setMode('choose')}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                data-testid="button-confirm-link"
                onClick={handleLinkExisting}
                disabled={saving || !selectedPlayer}
                className="flex-1"
              >
                {saving ? 'Linking...' : 'Link Account'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Create new profile screen
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-0 shadow-xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <UserPlus className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="font-serif text-2xl text-foreground">Create Your Profile</CardTitle>
          <CardDescription className="text-muted-foreground mt-2">
            Set up your player profile to get started
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 pt-4">
          <div className="flex flex-col items-center">
            <div className="relative group">
              <Avatar className="h-24 w-24 border-4 border-primary/20">
                <AvatarImage src={formData.image} className="object-cover" />
                <AvatarFallback className="bg-primary/10 text-primary flex flex-col items-center justify-center">
                  <Camera className="h-8 w-8 mb-1" />
                </AvatarFallback>
              </Avatar>
              
              <button
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <Camera className="text-white h-6 w-6" />
              </button>
              
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
                data-testid="input-avatar"
              />
            </div>
            {!formData.image && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="text-xs text-primary font-medium mt-2 hover:underline cursor-pointer"
              >
                Upload Photo
              </button>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name" className="text-sm font-medium">
              Full Name *
            </Label>
            <Input
              id="name"
              name="name"
              data-testid="input-name"
              placeholder="Enter your name"
              value={formData.name}
              onChange={handleInputChange}
              className="h-12"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="handicap" className="text-sm font-medium">
              Handicap (optional)
            </Label>
            <Input
              id="handicap"
              name="handicap"
              data-testid="input-handicap"
              type="number"
              step="0.1"
              placeholder="e.g., 12.5"
              value={formData.handicap}
              onChange={handleInputChange}
              className="h-12"
            />
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setMode('choose')}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              data-testid="button-save-profile"
              onClick={handleSave}
              disabled={saving || !formData.name.trim()}
              className="flex-1"
            >
              {saving ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Creating...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Create Profile
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
