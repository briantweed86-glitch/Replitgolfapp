import React from 'react';
import Layout from '@/components/layout';

export default function PlayGolf() {
  return (
    <Layout>
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-4">Play Golf</h1>
        <p className="text-muted-foreground">Select a mode to start playing.</p>
        
        {/* Placeholder content */}
        <div className="grid grid-cols-1 gap-4 mt-6">
            <div className="p-6 bg-card rounded-xl border shadow-sm">
                <h2 className="text-xl font-bold mb-2">Start Round</h2>
                <p className="text-sm text-muted-foreground">Begin a new round of golf.</p>
            </div>
            <div className="p-6 bg-card rounded-xl border shadow-sm">
                <h2 className="text-xl font-bold mb-2">Practice</h2>
                <p className="text-sm text-muted-foreground">Hit the range or practice green.</p>
            </div>
        </div>
      </div>
    </Layout>
  );
}
