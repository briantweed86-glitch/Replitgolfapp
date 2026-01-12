import { useEffect } from 'react';
import { useLocation } from 'wouter';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';

export default function Login() {
  const { isAuthenticated, isLoading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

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
              Sign in with Google, GitHub, or email to access your account
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6 pt-4">
            <Button 
              data-testid="button-login"
              onClick={() => window.location.href = '/api/login'}
              className="w-full h-12 text-base font-medium bg-primary hover:bg-primary/90 transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              Sign In
            </Button>

            <p className="text-center text-xs text-muted-foreground pt-2">
              You can sign in with Google, GitHub, Apple, or email
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
