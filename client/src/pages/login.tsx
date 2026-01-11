import { useState } from 'react';
import { useLocation } from 'wouter';
import { useUser } from '@/lib/userContext';
import { MOCK_PLAYERS } from '@/lib/mockData';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, User, AlertCircle } from 'lucide-react';

const PLAYER_CODES: Record<string, string> = {
  '1': '0913', // Brian Tweed
  '2': '1222', // Tyler Guenther
  '3': '1224', // Matt Weissenborn
  '4': '0110', // Hunter Tweed
  '5': '0319', // Chris Belson
  '6': '0203', // Stuart Tweed
  '7': '0717', // Jay Macklin
  '8': '0313', // Kenny Millard
};

export default function Login() {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [, navigate] = useLocation();
  const { login } = useUser();

  const handleLogin = () => {
    setError('');
    
    if (!selectedPlayerId) {
      setError('Please select your name');
      return;
    }
    
    if (!code) {
      setError('Please enter your access code');
      return;
    }

    const correctCode = PLAYER_CODES[selectedPlayerId];
    if (code !== correctCode) {
      setError('Invalid access code. Please try again.');
      return;
    }

    const player = MOCK_PLAYERS.find(p => p.id === selectedPlayerId);
    if (player) {
      login(player);
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(to right, transparent 60%, hsl(var(--background)) 100%), 
                             linear-gradient(to bottom, transparent 80%, hsl(var(--background)) 100%),
                             url('https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa?w=1200&q=80')`
          }}
        />
        <div className="absolute bottom-12 left-12 right-12">
          <h2 className="font-serif text-4xl text-white drop-shadow-lg mb-3">
            Welcome to the Fairway
          </h2>
          <p className="text-white/90 text-lg drop-shadow-md">
            Track scores, compete with friends, and make every round count.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <Card className="w-full max-w-md border-0 shadow-xl bg-card/80 backdrop-blur-sm">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                <span className="text-primary-foreground font-serif text-lg">⛳</span>
              </div>
            </div>
            <CardTitle className="font-serif text-3xl text-foreground">Sign In</CardTitle>
            <CardDescription className="text-muted-foreground mt-2">
              Select your name and enter your access code
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6 pt-4">
            <div className="space-y-2">
              <Label htmlFor="player-select" className="text-sm font-medium flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" />
                Player Name
              </Label>
              <Select value={selectedPlayerId} onValueChange={setSelectedPlayerId}>
                <SelectTrigger 
                  id="player-select" 
                  data-testid="select-player"
                  className="h-12 text-base bg-background border-input hover:border-primary/50 transition-colors"
                >
                  <SelectValue placeholder="Select your name..." />
                </SelectTrigger>
                <SelectContent>
                  {MOCK_PLAYERS.map((player) => (
                    <SelectItem 
                      key={player.id} 
                      value={player.id}
                      data-testid={`player-option-${player.id}`}
                      className="py-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-sm font-medium text-primary">{player.avatar}</span>
                        </div>
                        <span>{player.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="code-input" className="text-sm font-medium flex items-center gap-2">
                <Lock className="h-4 w-4 text-muted-foreground" />
                Access Code
              </Label>
              <Input
                id="code-input"
                data-testid="input-code"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                placeholder="Enter your 4-digit code"
                value={code}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '');
                  setCode(value);
                  setError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleLogin();
                  }
                }}
                className="h-12 text-base text-center tracking-[0.5em] bg-background border-input hover:border-primary/50 focus:border-primary transition-colors"
              />
            </div>

            {error && (
              <div 
                data-testid="text-error"
                className="flex items-center gap-2 text-destructive text-sm bg-destructive/10 p-3 rounded-lg"
              >
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                {error}
              </div>
            )}

            <Button 
              data-testid="button-login"
              onClick={handleLogin}
              className="w-full h-12 text-base font-medium bg-primary hover:bg-primary/90 transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              Sign In
            </Button>

            <p className="text-center text-xs text-muted-foreground pt-2">
              Contact the admin if you need your access code
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
