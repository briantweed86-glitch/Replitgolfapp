import React, { useState } from 'react';
import Layout from '@/components/layout';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import { MOCK_COURSES } from '@/lib/mockData';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useData } from '@/lib/dataContext';

export default function RoundSetup() {
  const [, setLocation] = useLocation();
  const { setActiveCourseId, updateRoundGameType, activeRoundId } = useData();
  const [selectedCourseId, setSelectedCourseId] = useState<string | undefined>(undefined);
  const [selectedGameType, setSelectedGameType] = useState<string | undefined>(undefined);

  const handleCourseChange = (value: string) => {
      setSelectedCourseId(value);
      setActiveCourseId(value);
  };

  const handleGameTypeChange = (value: string) => {
      setSelectedGameType(value);
      updateRoundGameType(activeRoundId, value);
  };

  return (
    <Layout>
      <div className="p-6">
        <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" onClick={() => setLocation('/play')}>
                <ArrowLeft size={24} />
            </Button>
            <h1 className="text-2xl font-bold">Round Setup</h1>
        </div>
        
        <div className="space-y-4">
            {/* Select Course Card */}
            <div className="p-6 bg-card rounded-xl border shadow-sm flex items-center justify-between">
                <div className="flex flex-col">
                    <h2 className="text-lg font-bold">Select Course</h2>
                    <p className="text-sm text-muted-foreground">Choose one of the 4 courses</p>
                </div>
                <div className="w-[200px]">
                    <Select value={selectedCourseId} onValueChange={handleCourseChange}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select Course" />
                        </SelectTrigger>
                        <SelectContent>
                            {MOCK_COURSES.map(course => (
                                <SelectItem key={course.id} value={course.id}>
                                    {course.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* Select Game Type Card */}
            <div className="p-6 bg-card rounded-xl border shadow-sm flex items-center justify-between">
                <div className="flex flex-col">
                    <h2 className="text-lg font-bold">Game Type</h2>
                    <p className="text-sm text-muted-foreground">Choose game format</p>
                </div>
                <div className="w-[200px]">
                    <Select value={selectedGameType} onValueChange={handleGameTypeChange}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select Game" />
                        </SelectTrigger>
                        <SelectContent>
                            {['Stroke Play', 'Two Ball', '2v2', 'Captains Choice'].map(game => (
                                <SelectItem key={game} value={game}>
                                    {game}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="p-6 bg-card rounded-xl border shadow-sm">
                <p className="text-muted-foreground">More round setup options will go here.</p>
            </div>
        </div>
      </div>
    </Layout>
  );
}
