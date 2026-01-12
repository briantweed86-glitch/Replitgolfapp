import { useState } from 'react';
import { useLocation } from 'wouter';
import { useUser } from '@/lib/userContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, Mail, AlertCircle } from 'lucide-react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [, navigate] = useLocation();
  const { login } = useUser();

  const handleLogin = async () => {
    setError('');
    
    if (!email) {
      setError('Please enter your email');
      return;
    }
    
    if (!password) {
      setError('Please enter your password');
      return;
    }

    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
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
              Enter your credentials to access your account
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6 pt-4">
            <div className="space-y-2">
              <Label htmlFor="email-input" className="text-sm font-medium flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                Email
              </Label>
              <Input
                id="email-input"
                data-testid="input-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                disabled={loading}
                className="h-12 text-base bg-background border-input hover:border-primary/50 focus:border-primary transition-colors"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password-input" className="text-sm font-medium flex items-center gap-2">
                <Lock className="h-4 w-4 text-muted-foreground" />
                Password
              </Label>
              <Input
                id="password-input"
                data-testid="input-password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleLogin();
                  }
                }}
                disabled={loading}
                className="h-12 text-base bg-background border-input hover:border-primary/50 focus:border-primary transition-colors"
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
              disabled={loading}
              className="w-full h-12 text-base font-medium bg-primary hover:bg-primary/90 transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50"
            >
              {loading ? 'Signing In...' : 'Sign In'}
            </Button>

            <p className="text-center text-xs text-muted-foreground pt-2">
              Contact the admin if you need account access
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
