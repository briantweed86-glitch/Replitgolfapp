import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useUser } from '@/lib/userContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Camera, User, Save } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function ProfileSetup() {
  const { user, currentUser, setCurrentUser, loading } = useUser();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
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

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-0 shadow-xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <User className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="font-serif text-2xl text-foreground">Complete Your Profile</CardTitle>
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

          <Button
            data-testid="button-save-profile"
            onClick={handleSave}
            disabled={saving || !formData.name.trim()}
            className="w-full h-12 text-base font-medium"
          >
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Creating Profile...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Complete Setup
              </>
            )}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            You can update your profile anytime from settings
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
