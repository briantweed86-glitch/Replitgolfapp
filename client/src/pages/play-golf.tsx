import React from 'react';
import Layout from '@/components/layout';
import { useLocation } from 'wouter';
import { Flag, Trophy } from 'lucide-react';

export default function PlayGolf() {
  const [, setLocation] = useLocation();

  return (
    <Layout>
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-6">Play Golf</h1>
        
        <div className="grid grid-cols-1 gap-6 mt-6">
            <button 
                onClick={() => setLocation('/play/round-setup')}
                className="flex flex-col items-center justify-center p-8 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all gap-4 text-center group"
            >
                <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center text-green-600 group-hover:scale-110 transition-transform">
                    <Flag size={32} fill="currentColor" />
                </div>
                <div>
                    <h2 className="text-xl font-bold mb-1">Round Setup</h2>
                    <p className="text-sm text-muted-foreground">Start a casual round with friends</p>
                </div>
            </button>

            <button 
                onClick={() => setLocation('/play/tournament-setup')}
                className="flex flex-col items-center justify-center p-8 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all gap-4 text-center group"
            >
                <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 group-hover:scale-110 transition-transform">
                    <Trophy size={32} fill="currentColor" />
                </div>
                <div>
                    <h2 className="text-xl font-bold mb-1">Tournament Setup</h2>
                    <p className="text-sm text-muted-foreground">Organize a multi-group competition</p>
                </div>
            </button>
        </div>
      </div>
    </Layout>
  );
}
