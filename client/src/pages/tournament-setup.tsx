import React from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { ArrowLeft } from 'lucide-react';

export default function TournamentSetup() {
  const [, setLocation] = useLocation();

  return (
    <Layout>
      <div className="p-6">
        <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => setLocation('/play')}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">Tournament Setup</h1>
        </div>
        
        <div className="p-6 bg-card rounded-xl border shadow-sm">
            <p className="text-muted-foreground">Tournament setup options will go here.</p>
        </div>
      </div>
    </Layout>
  );
}
