import React, { useState, useRef } from 'react';
import Layout from '@/components/layout';
import { useLocation } from 'wouter';
import { ArrowLeft, Camera, Plus, RefreshCw, CheckCircle, X, Loader2, AlertCircle, MapPin, ChevronRight, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type Course, type Hole, type TeeColor } from '@/lib/mockData';
import { useData } from '@/lib/dataContext';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ScannedHole {
  number: number;
  par: number;
  yardage: number;
  handicap: number;
}

interface ScanResult {
  courseName: string | null;
  holes: ScannedHole[];
  tees: Record<string, ScannedHole[]> | null;
}

type FlowMode = 'select' | 'pick-update-course' | 'camera' | 'scanning' | 'confirm-new' | 'confirm-update' | 'name-prompt';

const generateTees = (baseHoles: Hole[]): Record<TeeColor, Hole[]> => {
  const modify = (holes: Hole[], yardageMod: number, handicapShift: number = 0): Hole[] => {
    return holes.map(h => ({
      ...h,
      yardage: Math.max(50, h.yardage + yardageMod),
      handicap: ((h.handicap + handicapShift - 1) % 18) + 1
    }));
  };
  return {
    'Platinum': modify(baseHoles, 30, 0),
    'Black': baseHoles,
    'Blue': modify(baseHoles, 15, 0),
    'White': modify(baseHoles, -25, 2),
    'Red': modify(baseHoles, -60, 3),
    'Green': modify(baseHoles, -50, 4),
    'Gold': modify(baseHoles, -80, 6)
  };
};

const BUILTIN_IDS = new Set(['norman', 'fazio', 'love', 'dye', 'bryce']);

export default function CourseSelect() {
  const [, setLocation] = useLocation();
  const { allCourses: contextCourses } = useData();
  const [flowMode, setFlowMode] = useState<FlowMode>('select');
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [updateCourseId, setUpdateCourseId] = useState<string>('');
  const [isUpdateMode, setIsUpdateMode] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [courseName, setCourseName] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteCourseId, setDeleteCourseId] = useState<string>('');
  const [updateCourseName, setUpdateCourseName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allCourses = contextCourses.map(c => ({
    id: c.id,
    name: c.name,
    source: (BUILTIN_IDS.has(c.id) ? 'builtin' : 'db') as 'db' | 'builtin',
  }));

  const scannedCourses = allCourses.filter(c => c.source === 'db');

  const handleSelectCourse = () => {
    if (!selectedCourseId) {
      toast.error("Please select a course first");
      return;
    }
    setLocation(`/play/round-setup?courseId=${selectedCourseId}`);
  };

  const handleCameraCapture = (isUpdate: boolean) => {
    setIsUpdateMode(isUpdate);
    if (isUpdate && !updateCourseId) {
      toast.error("Please select a course to update first");
      return;
    }
    setScanError(null);
    setScanResult(null);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFlowMode('scanning');
    setIsScanning(true);
    setScanError(null);

    try {
      const base64 = await fileToBase64(file);

      const res = await fetch('/api/courses/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64 }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to scan scorecard');
      }

      const result: ScanResult = await res.json();
      setScanResult(result);

      if (isUpdateMode) {
        const existingName = allCourses.find(c => c.id === updateCourseId)?.name || '';
        setUpdateCourseName(result.courseName || existingName);
        setFlowMode('confirm-update');
      } else if (!result.courseName) {
        setCourseName('');
        setFlowMode('name-prompt');
      } else {
        setCourseName(result.courseName);
        setFlowMode('confirm-new');
      }
    } catch (err: any) {
      setScanError(err.message || 'Something went wrong');
      setFlowMode('select');
      toast.error(err.message || 'Failed to scan scorecard');
    } finally {
      setIsScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleDeleteCourse = async (courseId: string) => {
    try {
      const res = await fetch(`/api/courses/${courseId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete course');
      toast.success("Course removed successfully");
      if (selectedCourseId === courseId) setSelectedCourseId('');
      if (updateCourseId === courseId) setUpdateCourseId('');
      setShowDeleteConfirm(false);
      setDeleteCourseId('');
      setTimeout(() => window.location.reload(), 500);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete course');
    }
  };

  const isDuplicateCourseName = (name: string, excludeId?: string) => {
    return allCourses.some(c => c.name.toLowerCase().trim() === name.toLowerCase().trim() && c.id !== excludeId);
  };

  const handleSaveNewCourse = async () => {
    if (!scanResult) return;
    if (!courseName.trim()) {
      toast.error("Please enter a course name");
      return;
    }
    if (isDuplicateCourseName(courseName.trim())) {
      toast.error("A course with this name already exists");
      return;
    }

    try {
      let tees = scanResult.tees;
      if (!tees) {
        tees = Object.fromEntries(
          Object.entries(generateTees(scanResult.holes as Hole[])).map(([k, v]) => [k, v])
        );
      }

      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: courseName.trim(),
          holes: scanResult.holes,
          tees: tees,
          source: 'scan',
        }),
      });

      if (!res.ok) throw new Error('Failed to save course');

      const saved = await res.json();
      toast.success("Course added successfully!", {
        icon: <CheckCircle className="h-5 w-5 text-green-500" />
      });

      setSelectedCourseId(saved.id);
      setFlowMode('select');
      setTimeout(() => window.location.reload(), 500);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save course');
    }
  };

  const handleUpdateCourse = async () => {
    if (!scanResult || !updateCourseId) return;

    const finalName = updateCourseName.trim();
    if (!finalName) {
      toast.error("Please enter a course name");
      return;
    }
    if (isDuplicateCourseName(finalName, updateCourseId)) {
      toast.error("A course with this name already exists");
      return;
    }

    try {
      let tees = scanResult.tees;
      if (!tees) {
        tees = Object.fromEntries(
          Object.entries(generateTees(scanResult.holes as Hole[])).map(([k, v]) => [k, v])
        );
      }

      const courseInfo = allCourses.find(c => c.id === updateCourseId);
      const isBuiltin = courseInfo?.source === 'builtin';

      if (isBuiltin) {
        const createData = {
          name: finalName,
          holes: scanResult.holes,
          tees: tees,
          source: 'scan',
        };
        const res = await fetch('/api/courses', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(createData),
        });
        if (!res.ok) throw new Error('Failed to save updated course');
        const saved = await res.json();
        setSelectedCourseId(saved.id);
      } else {
        const updateData: any = {
          holes: scanResult.holes,
          tees: tees,
          source: 'scan',
          name: finalName,
        };

        const res = await fetch(`/api/courses/${updateCourseId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updateData),
        });
        if (!res.ok) throw new Error('Failed to update course');
        setSelectedCourseId(updateCourseId);
      }

      toast.success("Course updated successfully!", {
        icon: <CheckCircle className="h-5 w-5 text-green-500" />
      });

      setFlowMode('select');
      setTimeout(() => window.location.reload(), 500);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update course');
    }
  };

  const totalPar = scanResult ? scanResult.holes.reduce((sum, h) => sum + h.par, 0) : 0;
  const totalYardage = scanResult ? scanResult.holes.reduce((sum, h) => sum + h.yardage, 0) : 0;
  const frontNine = scanResult ? scanResult.holes.filter(h => h.number <= 9) : [];
  const backNine = scanResult ? scanResult.holes.filter(h => h.number > 9) : [];

  return (
    <Layout>
      <div className="p-6 pb-24">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileSelected}
          data-testid="input-camera-capture"
        />

        <div className="flex items-center gap-3 mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (flowMode === 'select') {
                setLocation('/play');
              } else {
                setFlowMode('select');
              }
            }}
            data-testid="button-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold">Select Course</h1>
        </div>

        {/* Scanning Animation */}
        {flowMode === 'scanning' && (
          <div className="flex flex-col items-center justify-center py-20 gap-6">
            <div className="relative">
              <div className="h-24 w-24 rounded-full bg-green-100 flex items-center justify-center animate-pulse">
                <Camera className="h-12 w-12 text-green-600" />
              </div>
              <div className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full bg-white shadow flex items-center justify-center">
                <Loader2 className="h-5 w-5 text-green-600 animate-spin" />
              </div>
            </div>
            <div className="text-center">
              <h2 className="text-lg font-bold mb-1">Analyzing Scorecard</h2>
              <p className="text-sm text-muted-foreground">Reading course details from your photo...</p>
            </div>
          </div>
        )}

        {/* Main Select Mode */}
        {flowMode === 'select' && (
          <div className="space-y-6">
            {/* Course Dropdown */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Choose a Course</label>
              <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
                <SelectTrigger className="h-14 text-base" data-testid="select-course-dropdown">
                  <SelectValue placeholder="Select a course..." />
                </SelectTrigger>
                <SelectContent>
                  {allCourses.length === 0 && (
                    <SelectItem value="none" disabled>No courses available</SelectItem>
                  )}
                  {allCourses.map(c => (
                    <SelectItem key={c.id} value={c.id} data-testid={`select-course-${c.id}`}>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-green-600" />
                        {c.name}
                        {c.source === 'db' && (
                          <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full ml-1">Scanned</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Continue Button */}
            <Button
              className="w-full h-14 text-lg bg-green-700 hover:bg-green-800"
              disabled={!selectedCourseId}
              onClick={handleSelectCourse}
              data-testid="button-continue-course"
            >
              <CheckCircle className="h-5 w-5 mr-2" />
              Continue to Round Setup
            </Button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">or scan a scorecard</span>
              </div>
            </div>

            {/* Add New Course */}
            <button
              onClick={() => handleCameraCapture(false)}
              className="w-full flex items-center gap-4 p-5 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all group"
              data-testid="button-add-new-course"
            >
              <div className="h-14 w-14 rounded-full bg-green-100 flex items-center justify-center text-green-600 group-hover:scale-110 transition-transform">
                <Plus className="h-7 w-7" />
              </div>
              <div className="text-left">
                <h3 className="font-bold text-base">Add New Course</h3>
                <p className="text-sm text-muted-foreground">Take a photo of the scorecard</p>
              </div>
              <Camera className="h-5 w-5 text-muted-foreground ml-auto" />
            </button>

            {/* Update Existing Course */}
            <button
              onClick={() => {
                setUpdateCourseId('');
                setFlowMode('pick-update-course');
              }}
              className="w-full flex items-center gap-4 p-5 bg-card rounded-2xl border shadow-sm hover:shadow-md hover:bg-accent/50 transition-all group"
              data-testid="button-update-course"
            >
              <div className="h-14 w-14 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 group-hover:scale-110 transition-transform">
                <RefreshCw className="h-7 w-7" />
              </div>
              <div className="text-left">
                <h3 className="font-bold text-base">Update Existing Course</h3>
                <p className="text-sm text-muted-foreground">Re-scan to update course data</p>
              </div>
              <ChevronRight className="h-5 w-5 text-muted-foreground ml-auto" />
            </button>
          </div>
        )}

        {/* Pick Course to Update */}
        {flowMode === 'pick-update-course' && (
          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <button
                onClick={() => { setFlowMode('select'); setUpdateCourseId(''); }}
                className="h-10 w-10 rounded-full bg-muted flex items-center justify-center"
                data-testid="button-back-from-update-pick"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h2 className="text-lg font-bold">Update a Course</h2>
                <p className="text-sm text-muted-foreground">Select a course, then scan the new scorecard</p>
              </div>
            </div>

            <div className="space-y-3">
              {allCourses.map(c => (
                <button
                  key={c.id}
                  onClick={() => setUpdateCourseId(c.id)}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border transition-all ${
                    updateCourseId === c.id
                      ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                      : 'bg-card hover:bg-accent/50'
                  }`}
                  data-testid={`button-pick-update-${c.id}`}
                >
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                    updateCourseId === c.id ? 'bg-blue-500 text-white' : 'bg-muted text-muted-foreground'
                  }`}>
                    <MapPin className="h-5 w-5" />
                  </div>
                  <span className="font-medium text-left flex-1">{c.name}</span>
                  {updateCourseId === c.id && (
                    <CheckCircle className="h-5 w-5 text-blue-500" />
                  )}
                </button>
              ))}
            </div>

            <Button
              onClick={() => {
                if (!updateCourseId) {
                  toast.error("Please select a course to update");
                  return;
                }
                handleCameraCapture(true);
              }}
              disabled={!updateCourseId}
              className="w-full h-14 text-lg gap-3 bg-blue-600 hover:bg-blue-700"
              data-testid="button-scan-for-update"
            >
              <Camera className="h-6 w-6" />
              Scan Scorecard
            </Button>

            {updateCourseId && allCourses.find(c => c.id === updateCourseId)?.source === 'db' && (
              <Button
                variant="outline"
                onClick={() => {
                  setDeleteCourseId(updateCourseId);
                  setShowDeleteConfirm(true);
                }}
                className="w-full h-12 text-destructive border-destructive/30 hover:bg-destructive/10"
                data-testid="button-remove-course"
              >
                <Trash2 className="h-5 w-5 mr-2" />
                Remove Course
              </Button>
            )}
          </div>
        )}

        {/* Name Prompt (when AI couldn't find course name) */}
        {flowMode === 'name-prompt' && (
          <div className="space-y-6">
            <div className="text-center py-4">
              <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 mx-auto mb-4">
                <AlertCircle className="h-8 w-8" />
              </div>
              <h2 className="text-lg font-bold mb-2">Course Name Needed</h2>
              <p className="text-sm text-muted-foreground">
                We couldn't find the course name on the scorecard. Please enter it below.
              </p>
            </div>

            <Input
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="Enter course name..."
              className="h-14 text-lg"
              autoFocus
              data-testid="input-course-name"
            />

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setFlowMode('select')}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-green-700 hover:bg-green-800"
                disabled={!courseName.trim()}
                onClick={() => setFlowMode('confirm-new')}
                data-testid="button-confirm-name"
              >
                Continue
              </Button>
            </div>
          </div>
        )}

        {/* Confirm New Course */}
        {flowMode === 'confirm-new' && scanResult && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                <CheckCircle className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold">Scorecard Scanned</h2>
                <p className="text-sm text-muted-foreground">Review the extracted data below</p>
              </div>
            </div>

            {/* Course Info */}
            <div className="bg-card border rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <label className="text-xs text-muted-foreground">Course Name</label>
                  <Input
                    value={courseName}
                    onChange={(e) => setCourseName(e.target.value)}
                    className="mt-1 h-10 font-bold text-lg border-none p-0 shadow-none focus-visible:ring-0"
                    data-testid="input-edit-course-name"
                  />
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Par</p>
                  <p className="text-2xl font-bold text-green-700">{totalPar}</p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>{totalYardage.toLocaleString()} yards</span>
                <span>•</span>
                <span>18 holes</span>
                {scanResult.tees && (
                  <>
                    <span>•</span>
                    <span>{Object.keys(scanResult.tees).length} tee{Object.keys(scanResult.tees).length !== 1 ? 's' : ''}</span>
                  </>
                )}
              </div>
            </div>

            {/* Hole Data Table */}
            <HoleDataTable frontNine={frontNine} backNine={backNine} />

            {/* Save Button */}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setFlowMode('select')}
                data-testid="button-cancel-save"
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-green-700 hover:bg-green-800"
                onClick={handleSaveNewCourse}
                data-testid="button-save-course"
              >
                <Plus className="h-4 w-4 mr-2" />
                Save Course
              </Button>
            </div>
          </div>
        )}

        {/* Confirm Update Course */}
        {flowMode === 'confirm-update' && scanResult && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                <RefreshCw className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold">Update Course Data</h2>
                <p className="text-sm text-muted-foreground">Review and confirm changes</p>
              </div>
            </div>

            <div className="bg-card border rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground">Course Name</label>
                  <Input
                    value={updateCourseName}
                    onChange={(e) => setUpdateCourseName(e.target.value)}
                    className="mt-1 h-10 font-bold text-lg border-none p-0 shadow-none focus-visible:ring-0"
                    data-testid="input-update-course-name"
                  />
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Par</p>
                  <p className="text-2xl font-bold text-blue-700">{totalPar}</p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>{totalYardage.toLocaleString()} yards</span>
                <span>•</span>
                <span>18 holes</span>
              </div>
            </div>

            {/* Hole Data Table */}
            <HoleDataTable frontNine={frontNine} backNine={backNine} />

            {/* Update Button */}
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setFlowMode('select')}
                data-testid="button-cancel-update"
              >
                Cancel
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700"
                onClick={handleUpdateCourse}
                data-testid="button-confirm-update"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Update Course
              </Button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Course?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to remove "{allCourses.find(c => c.id === deleteCourseId)?.name}"? This cannot be undone.
          </p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} data-testid="button-cancel-delete">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => handleDeleteCourse(deleteCourseId)}
              data-testid="button-confirm-delete"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function HoleDataTable({ frontNine, backNine }: { frontNine: ScannedHole[]; backNine: ScannedHole[] }) {
  const frontPar = frontNine.reduce((s, h) => s + h.par, 0);
  const backPar = backNine.reduce((s, h) => s + h.par, 0);
  const frontYards = frontNine.reduce((s, h) => s + h.yardage, 0);
  const backYards = backNine.reduce((s, h) => s + h.yardage, 0);

  return (
    <ScrollArea className="w-full">
      <div className="min-w-[600px]">
        {/* Front Nine */}
        <div className="mb-3">
          <h4 className="text-xs font-bold text-muted-foreground uppercase mb-1">Front Nine</h4>
          <div className="bg-card border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-green-50">
                  <th className="px-2 py-1.5 text-left text-xs font-bold">Hole</th>
                  {frontNine.map(h => (
                    <th key={h.number} className="px-2 py-1.5 text-center text-xs font-bold">{h.number}</th>
                  ))}
                  <th className="px-2 py-1.5 text-center text-xs font-bold bg-green-100">Out</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Par</td>
                  {frontNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.par}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">{frontPar}</td>
                </tr>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Yards</td>
                  {frontNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.yardage}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">{frontYards}</td>
                </tr>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Hcp</td>
                  {frontNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.handicap}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">-</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Back Nine */}
        <div>
          <h4 className="text-xs font-bold text-muted-foreground uppercase mb-1">Back Nine</h4>
          <div className="bg-card border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-green-50">
                  <th className="px-2 py-1.5 text-left text-xs font-bold">Hole</th>
                  {backNine.map(h => (
                    <th key={h.number} className="px-2 py-1.5 text-center text-xs font-bold">{h.number}</th>
                  ))}
                  <th className="px-2 py-1.5 text-center text-xs font-bold bg-green-100">In</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Par</td>
                  {backNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.par}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">{backPar}</td>
                </tr>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Yards</td>
                  {backNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.yardage}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">{backYards}</td>
                </tr>
                <tr className="border-t">
                  <td className="px-2 py-1 text-xs font-medium text-muted-foreground">Hcp</td>
                  {backNine.map(h => (
                    <td key={h.number} className="px-2 py-1 text-center text-xs">{h.handicap}</td>
                  ))}
                  <td className="px-2 py-1 text-center text-xs font-bold bg-green-50">-</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Total */}
        <div className="flex justify-end mt-2 gap-4 text-sm">
          <span className="text-muted-foreground">Total Par: <span className="font-bold text-foreground">{frontPar + backPar}</span></span>
          <span className="text-muted-foreground">Total Yards: <span className="font-bold text-foreground">{(frontYards + backYards).toLocaleString()}</span></span>
        </div>
      </div>
    </ScrollArea>
  );
}
