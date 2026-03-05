import React, { useState, useEffect, useRef } from 'react';
import Layout from '@/components/layout';
import { useData, BetType } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import PlayerAvatar from '@/components/player-avatar';
import { toast } from "sonner";
import { Link } from 'wouter';
import QRCode from 'qrcode';
import { 
  DollarSign, 
  Trophy, 
  Target, 
  Flag, 
  Users, 
  History, 
  PlusCircle, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  Banknote,
  Wallet,
  Clock,
  Zap,
  Shield,
  MapPin,
  PlayCircle,
  ChevronDown,
  ChevronUp,
  Star,
  CircleDot,
  X,
  Bot
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MOCK_COURSES } from '@/lib/mockData';
import { cn } from '@/lib/utils';
import { format, parseISO } from 'date-fns';

export default function Bets() {
  const { currentUser } = useUser();
  const { 
    activeRoundId, 
    rounds,
    bettingState,
    placeBet,
    respondToBet,
    funds,
    requestDeposit,
    clearFunds,
    scores,
    greenInRegulation,
    roundStatus,
    tournamentSetup,
    players,
    getMergedPlayerData,
    driveDistances,
    closestPinDistances,
    playerHoles,
    getStrokesForHole,
    strokeAllocations,
    playerProfiles,
    caddyEnabledMap,
    setCaddyEnabledForUser
  } = useData();

  const caddyEnabled = caddyEnabledMap[currentUser?.id] || false;
  const isTournamentMode = tournamentSetup.status === 'active';
  const isRoundActive = activeRoundId && roundStatus[activeRoundId] === 'active';
  const isGameActive = isTournamentMode || isRoundActive;

  const [activeTab, setActiveTab] = useState('active');
  const [isPlaceBetOpen, setIsPlaceBetOpen] = useState(false);
  const [isAddFundsOpen, setIsAddFundsOpen] = useState(false);
  const [selectedDepositAmount, setSelectedDepositAmount] = useState<number | null>(null);
  const [expandedHistoryRounds, setExpandedHistoryRounds] = useState<Set<string>>(new Set());
  const [showVenmoQR, setShowVenmoQR] = useState(false);
  const [venmoQRDataUrl, setVenmoQRDataUrl] = useState<string | null>(null);
  const [showCaddyOnboarding, setShowCaddyOnboarding] = useState(false);

  const currentVenmoUsername = playerProfiles[currentUser?.id || '']?.venmoUsername;

  useEffect(() => {
    if (showVenmoQR && currentVenmoUsername) {
      const cleanUsername = currentVenmoUsername.replace(/^@/, '');
      const venmoUrl = `https://venmo.com/pay?recipients=${cleanUsername}`;
      QRCode.toDataURL(venmoUrl, {
        width: 280,
        margin: 2,
        color: { dark: '#008CFF', light: '#FFFFFF' }
      }).then(url => setVenmoQRDataUrl(url)).catch(() => setVenmoQRDataUrl(null));
    }
  }, [showVenmoQR, currentVenmoUsername]);
  
  // New Bet State
  const [betAmount, setBetAmount] = useState('5');
  const [selectedBetType, setSelectedBetType] = useState<BetType>('hole_score');
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [selectedHole, setSelectedHole] = useState<number>(1); // Default to hole 1, or current hole if possible
  const [selectedRoundTarget, setSelectedRoundTarget] = useState<string>(activeRoundId);

  const currentRound = rounds.find(r => r.id === activeRoundId) || rounds[0] || null;

  if (!currentUser) {
    return <Layout><div className="p-4 text-center text-muted-foreground">Please log in to view bets.</div></Layout>;
  }
  const roundBettingState = bettingState[activeRoundId] || { participants: {}, bets: [] };

  // Helper to get course data
  const getCourseData = () => {
      if (!currentRound) return MOCK_COURSES[0];
      return MOCK_COURSES.find(c => c.id === currentRound.courseId) || MOCK_COURSES[0];
  };

  const getMissingStatHoles = (bet: any) => {
      if (bet.type !== 'drive' && bet.type !== 'closest_pin') return [];
      const course = getCourseData();
      const roundId = bet.roundId || activeRoundId;
      const statsMap = bet.type === 'drive' ? driveDistances : closestPinDistances;
      const targetPar = bet.type === 'drive' ? 5 : 3;
      const missingHoles: number[] = [];

      const holesToCheck = bet.holeNumber > 0
          ? [bet.holeNumber]
          : course.holes.filter(h => h.par === targetPar).map(h => h.number);

      for (const holeNum of holesToCheck) {
          const iScore = scores[`${roundId}-${bet.initiatorId}-${holeNum}`];
          const tScore = scores[`${roundId}-${bet.targetId}-${holeNum}`];
          const iStat = statsMap[`${roundId}-${bet.initiatorId}-${holeNum}`];
          const tStat = statsMap[`${roundId}-${bet.targetId}-${holeNum}`];

          if (iScore !== undefined && tScore !== undefined && iStat === undefined && tStat === undefined) {
              missingHoles.push(holeNum);
          }
      }
      return missingHoles;
  };

  // Helper to calculate score relative to par
  const calculateScore = (playerId: string, holeScope: number) => {
      const course = getCourseData();
      let totalStrokes = 0;
      let totalPar = 0;
      
      const startHole = holeScope > 0 ? holeScope : 1;
      const endHole = holeScope > 0 ? holeScope : 18;

      for (let i = startHole; i <= endHole; i++) {
          const scoreKey = `${activeRoundId}-${playerId}-${i}`;
          const strokes = scores[scoreKey];
          if (strokes) {
              totalStrokes += strokes;
              const hole = course.holes.find(h => h.number === i);
              if (hole) totalPar += hole.par;
          }
      }

      if (totalStrokes === 0) return { display: 'E', value: 0 }; // No score yet

      const diff = totalStrokes - totalPar;
      if (diff === 0) return { display: 'E', value: 0 };
      if (diff > 0) return { display: `+${diff}`, value: diff };
      return { display: `${diff}`, value: diff };
  };

  // Helper to count birdies
  const countBirdies = (playerId: string, holeScope: number) => {
      const course = getCourseData();
      let birdies = 0;
      
      const startHole = holeScope > 0 ? holeScope : 1;
      const endHole = holeScope > 0 ? holeScope : 18;

      for (let i = startHole; i <= endHole; i++) {
          const scoreKey = `${activeRoundId}-${playerId}-${i}`;
          const strokes = scores[scoreKey];
          if (strokes) {
              const hole = course.holes.find(h => h.number === i);
              if (hole && strokes === (hole.par - 1)) {
                  birdies++;
              }
          }
      }
      return birdies;
  };

  // Helper to count pars or better
  const countParsOrBetter = (playerId: string, holeScope: number) => {
      const course = getCourseData();
      let parsOrBetter = 0;
      
      const startHole = holeScope > 0 ? holeScope : 1;
      const endHole = holeScope > 0 ? holeScope : 18;

      for (let i = startHole; i <= endHole; i++) {
          const scoreKey = `${activeRoundId}-${playerId}-${i}`;
          const strokes = scores[scoreKey];
          if (strokes) {
              const hole = course.holes.find(h => h.number === i);
              if (hole && strokes <= hole.par) {
                  parsOrBetter++;
              }
          }
      }
      return parsOrBetter;
  };

  // Helper to count greens in regulation
  const countGreens = (playerId: string, holeScope: number) => {
      let greens = 0;
      
      const startHole = holeScope > 0 ? holeScope : 1;
      const endHole = holeScope > 0 ? holeScope : 18;

      for (let i = startHole; i <= endHole; i++) {
          const key = `${activeRoundId}-${playerId}-${i}`;
          if (greenInRegulation[key]) {
              greens++;
          }
      }
      return greens;
  };

  const calculateWinProbability = (bet: any, opponent: any) => {
    if (bet.result) {
      const iAmInitiator = bet.initiatorId === currentUser.id;
      if (bet.result === 'push') return 50;
      if ((bet.result === 'initiator_won' && iAmInitiator) || (bet.result === 'target_won' && !iAmInitiator)) return 100;
      return 0;
    }

    const course = getCourseData();
    const holes = course.holes;
    const roundId = bet.roundId || activeRoundId;

    if (bet.type === 'drive' || bet.type === 'closest_pin') return 50;

    const hasStrokes = !!strokeAllocations[roundId];
    const getNetScore = (playerId: string, holeNum: number, rawScore: number) => {
      if (!hasStrokes) return rawScore;
      const strokes = getStrokesForHole(roundId, playerId, holeNum);
      return rawScore - strokes;
    };

    if (bet.holeNumber > 0) {
      const myKey = `${roundId}-${currentUser.id}-${bet.holeNumber}`;
      const oppKey = `${roundId}-${opponent.id}-${bet.holeNumber}`;
      const myRaw = scores[myKey];
      const oppRaw = scores[oppKey];

      if (bet.type === 'green') {
        const myGir = greenInRegulation[myKey];
        const oppGir = greenInRegulation[oppKey];
        if (myGir !== undefined || oppGir !== undefined) {
          if (myGir && oppGir) return 50;
          if (myGir) return 100;
          if (oppGir) return 0;
          return 50;
        }
        return 50;
      }

      if (myRaw !== undefined && oppRaw !== undefined) {
        const myS = getNetScore(currentUser.id, bet.holeNumber, myRaw);
        const oppS = getNetScore(opponent.id, bet.holeNumber, oppRaw);
        if (bet.type === 'hole_score') {
          if (myS < oppS) return 100;
          if (myS > oppS) return 0;
          return 50;
        }
        if (bet.type === 'birdie' || bet.type === 'par') {
          const hole = holes.find((h: any) => h.number === bet.holeNumber);
          const threshold = bet.type === 'birdie' ? (hole?.par || 4) - 1 : (hole?.par || 4);
          const iMade = myS <= threshold;
          const oppMade = oppS <= threshold;
          if (iMade && oppMade) return 50;
          if (iMade) return 100;
          if (oppMade) return 0;
          return 50;
        }
        if (myS < oppS) return 100;
        if (myS > oppS) return 0;
        return 50;
      }

      return 50;
    }

    let holesRemaining = 0;
    let currentLead = 0;

    for (let i = 1; i <= 18; i++) {
      const myKey = `${roundId}-${currentUser.id}-${i}`;
      const oppKey = `${roundId}-${opponent.id}-${i}`;
      const myRaw = scores[myKey];
      const oppRaw = scores[oppKey];

      if (myRaw !== undefined && oppRaw !== undefined) {
        const myNet = getNetScore(currentUser.id, i, myRaw);
        const oppNet = getNetScore(opponent.id, i, oppRaw);
        currentLead += (myNet - oppNet);
      } else {
        holesRemaining++;
      }
    }

    if (holesRemaining === 0) {
      if (currentLead < 0) return 100;
      if (currentLead > 0) return 0;
      return 50;
    }

    if (currentLead === 0) return 50;

    let prob = 50;
    prob -= (currentLead * 10);

    return Math.min(Math.max(Math.round(prob), 5), 95);
  };


  // Filter bets
  const myBets = roundBettingState.bets.filter(b => 
    b.initiatorId === currentUser.id || b.targetId === currentUser.id
  );

  const pendingBets = myBets.filter(b => b.status === 'pending' && b.targetId === currentUser.id);
  const activeBets = myBets.filter(b => b.status === 'accepted' && !b.result);
  const historyBets = myBets.filter(b => ['completed', 'rejected', 'void'].includes(b.status) || (b.status === 'accepted' && b.result));
  const pendingSentBets = myBets.filter(b => b.status === 'pending' && b.initiatorId === currentUser.id);

  const handlePlaceBet = async () => {
    if (selectedTargets.length === 0) {
      toast.error("Select at least one opponent");
      return;
    }
    const amount = parseFloat(betAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    const totalPotentialLoss = amount * selectedTargets.length;
    const currentBalance = funds[currentUser.id] || 0;
    
    if (currentBalance < totalPotentialLoss) {
        toast.error(`Insufficient funds. You need $${totalPotentialLoss.toFixed(2)} to place these bets.`);
        return;
    }

    const targetRoundId = selectedHole === 0 ? selectedRoundTarget : activeRoundId;

    let duplicateCount = 0;
    let successCount = 0;
    for (const targetId of selectedTargets) {
      const result = await placeBet(targetRoundId, selectedHole, currentUser.id, targetId, amount, selectedBetType);
      if (result && result.error === 'duplicate') {
        duplicateCount++;
      } else {
        successCount++;
      }
    }
    
    setIsPlaceBetOpen(false);
    setSelectedTargets([]);
    if (duplicateCount > 0 && successCount === 0) {
      toast.error("You already have this bet type with that player on this hole");
    } else if (duplicateCount > 0) {
      toast.warning(`${successCount} bet(s) placed. ${duplicateCount} skipped (already exists)`);
    } else {
      toast.success("Bets placed successfully!");
    }
  };

  const handleRespondToBet = (betId: string, response: 'accepted' | 'rejected', amount: number) => {
    if (response === 'accepted') {
        const currentBalance = funds[currentUser.id] || 0;
        if (currentBalance < amount) {
            toast.error(`Insufficient funds. You need $${amount.toFixed(2)} to accept this bet.`);
            return;
        }
    }
    respondToBet(betId, response);
    if (response === 'accepted') {
        toast.success("Bet accepted!");
    } else {
        toast.info("Bet declined.");
    }
  };

  const toggleTarget = (playerId: string) => {
    if (selectedTargets.includes(playerId)) {
      setSelectedTargets(selectedTargets.filter(id => id !== playerId));
    } else {
      setSelectedTargets([...selectedTargets, playerId]);
    }
  };

  // Calculate potential winnings/losses
  const calculateStandings = () => {
    let balance = 0;
    // Simple estimation based on accepted bets result (if we had live scoring integration here)
    // For now, just show wallet balance
    return funds[currentUser.id] || 0;
  };

  return (
    <Layout>
      <div className="flex flex-col h-full bg-slate-50 min-h-[calc(100vh-80px)]">
        
        {/* Header Section */}
        <div className="bg-white border-b border-border p-4 sticky top-0 z-10 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                <Banknote className="text-emerald-600" /> Bets
              </h1>
              <p className="text-sm text-muted-foreground font-medium">
                {currentRound?.name || 'No Round'} • Wallet
              </p>
            </div>
            <div className="flex items-center gap-2">
              {currentVenmoUsername && (
                <button 
                  onClick={() => setShowVenmoQR(true)}
                  className="bg-[#008CFF] text-white px-3 py-2 rounded-xl flex flex-col items-center justify-center hover:bg-[#0074D4] transition-colors"
                  data-testid="button-venmo-qr"
                >
                  <span className="text-[10px] uppercase tracking-wider font-bold">Venmo</span>
                  <span className="text-xs font-bold">QR</span>
                </button>
              )}
              <div className="bg-emerald-50 border border-emerald-100 px-4 py-2 rounded-xl flex flex-col items-end">
                <span className="text-[10px] uppercase tracking-wider text-emerald-600 font-bold">Balance</span>
                <span className="text-xl font-black text-emerald-700">${(funds[currentUser?.id || ''] || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className="flex gap-2">
             <Dialog open={isPlaceBetOpen} onOpenChange={setIsPlaceBetOpen}>
               <DialogTrigger asChild>
                 <Button className="flex-1 bg-slate-900 text-white font-bold shadow-lg shadow-slate-900/20">
                    <PlusCircle className="mr-2 h-4 w-4" /> Place Bet
                 </Button>
               </DialogTrigger>
               <DialogContent className="max-h-[90vh] overflow-y-auto">
                 {!isGameActive ? (
                   <div className="flex flex-col items-center justify-center py-8 text-center space-y-6">
                       <div className="bg-secondary/30 p-6 rounded-full">
                           <Trophy size={48} className="text-muted-foreground opacity-50" />
                       </div>
                       <div className="space-y-2 max-w-xs mx-auto">
                           <h3 className="text-xl font-serif font-bold text-foreground">No Active Event</h3>
                           <p className="text-muted-foreground text-sm">
                               You need to start a round or tournament to place bets.
                           </p>
                       </div>
                       
                       <Link href="/play">
                           <Button size="lg" className="gap-2 font-bold shadow-lg hover:shadow-xl transition-all" onClick={() => setIsPlaceBetOpen(false)}>
                               <PlayCircle size={20} />
                               Start a Round or Tournament
                           </Button>
                       </Link>
                   </div>
                 ) : (
                 <>
                 <DialogHeader>
                   <DialogTitle>Place New Bet</DialogTitle>
                   <DialogDescription>Challenge other players in the current round.</DialogDescription>
                 </DialogHeader>
                 
                 <div className="space-y-6 py-4">
                    {/* Bet Type Selection */}
                    <div className="space-y-3">
                        <Label className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Bet Type</Label>
                        <RadioGroup 
                            value={selectedBetType} 
                            onValueChange={(val) => setSelectedBetType(val as BetType)}
                            className="grid grid-cols-2 gap-2"
                        >
                            <div className={cn(
                                "flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-all",
                                selectedBetType === 'hole_score' ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50"
                            )} onClick={() => setSelectedBetType('hole_score')}>
                                <RadioGroupItem value="hole_score" id="type-score" className="sr-only" />
                                <Flag className="mb-2 h-6 w-6 text-primary" />
                                <span className="text-sm font-bold">Hole Score</span>
                                <span className="text-[10px] text-muted-foreground">Low score wins</span>
                            </div>

                            <div className={cn(
                                "flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-all",
                                selectedBetType === 'drive' ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50"
                            )} onClick={() => setSelectedBetType('drive')}>
                                <RadioGroupItem value="drive" id="type-drive" className="sr-only" />
                                <Trophy className="mb-2 h-6 w-6 text-amber-500" />
                                <span className="text-sm font-bold">Longest Drive</span>
                                <span className="text-[10px] text-muted-foreground">Par 5s only</span>
                            </div>

                            <div className={cn(
                                "flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-all",
                                selectedBetType === 'closest_pin' ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50"
                            )} onClick={() => setSelectedBetType('closest_pin')}>
                                <RadioGroupItem value="closest_pin" id="type-pin" className="sr-only" />
                                <Target className="mb-2 h-6 w-6 text-red-500" />
                                <span className="text-sm font-bold">Closest to Pin</span>
                                <span className="text-[10px] text-muted-foreground">Par 3s only</span>
                            </div>

                            <div className={cn(
                                "flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-all",
                                selectedBetType === 'birdie' ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50"
                            )} onClick={() => setSelectedBetType('birdie')}>
                                <RadioGroupItem value="birdie" id="type-birdie" className="sr-only" />
                                <Zap className="mb-2 h-6 w-6 text-yellow-500" />
                                <span className="text-sm font-bold">Birdie+</span>
                                <span className="text-[10px] text-muted-foreground">Birdie or better</span>
                            </div>

                            <div className={cn(
                                "flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-all",
                                selectedBetType === 'par' ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50"
                            )} onClick={() => setSelectedBetType('par')}>
                                <RadioGroupItem value="par" id="type-par" className="sr-only" />
                                <Shield className="mb-2 h-6 w-6 text-blue-500" />
                                <span className="text-sm font-bold">Par</span>
                                <span className="text-[10px] text-muted-foreground">Bet on Par</span>
                            </div>

                            <div className={cn(
                                "flex flex-col items-center justify-center p-3 rounded-lg border-2 cursor-pointer transition-all",
                                selectedBetType === 'green' ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50"
                            )} onClick={() => setSelectedBetType('green')}>
                                <RadioGroupItem value="green" id="type-green" className="sr-only" />
                                <MapPin className="mb-2 h-6 w-6 text-emerald-500" />
                                <span className="text-sm font-bold">Green</span>
                                <span className="text-[10px] text-muted-foreground">Hit Green in Reg</span>
                            </div>
                        </RadioGroup>
                    </div>

                    {/* Amount */}
                    <div className="space-y-3">
                        <Label className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Amount ($)</Label>
                        <div className="flex gap-2">
                             {[1, 5, 10, 20].map(amt => (
                                 <Button 
                                    key={amt} 
                                    type="button" 
                                    variant={betAmount === amt.toString() ? "default" : "outline"}
                                    onClick={() => setBetAmount(amt.toString())}
                                    className="flex-1 font-bold"
                                 >
                                     ${amt}
                                 </Button>
                             ))}
                        </div>
                        <div className="relative">
                            <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input 
                                type="number" 
                                value={betAmount} 
                                onChange={(e) => setBetAmount(e.target.value)}
                                className="pl-9 font-bold" 
                            />
                        </div>
                    </div>

                    {/* Hole Selection */}
                    <div className="space-y-3">
                        <div className="flex items-center gap-2">
                            <RadioGroup value={selectedHole === 0 ? "round" : (selectedHole === -1 ? "tournament" : "hole")} onValueChange={(val) => {
                                if (val === "round") setSelectedHole(0);
                                else if (val === "tournament") setSelectedHole(-1);
                                else setSelectedHole(1);
                            }} className="flex gap-4">
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="round" id="scope-round" />
                                    <Label htmlFor="scope-round" className="font-bold">Round</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="hole" id="scope-hole" />
                                    <Label htmlFor="scope-hole" className="font-bold">Hole</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="tournament" id="scope-tournament" />
                                    <Label htmlFor="scope-tournament" className="font-bold">Tournament</Label>
                                </div>
                            </RadioGroup>
                        </div>
                        {selectedHole > 0 && (() => {
                            const course = getCourseData();
                            const roundId = activeRoundId;
                            const allHoles = selectedBetType === 'closest_pin'
                                ? course.holes.filter(h => h.par === 3).map(h => h.number)
                                : selectedBetType === 'drive'
                                ? course.holes.filter(h => h.par === 5).map(h => h.number)
                                : Array.from({ length: 18 }, (_, i) => i + 1);
                            const availableHoles = allHoles.filter(h => {
                                const scoreKey = `${roundId}-${currentUser.id}-${h}`;
                                return !scores[scoreKey];
                            });
                            if (availableHoles.length > 0 && !availableHoles.includes(selectedHole)) {
                                setTimeout(() => setSelectedHole(availableHoles[0]), 0);
                            }
                            return (
                                <Select
                                    value={selectedHole.toString()}
                                    onValueChange={(val) => setSelectedHole(parseInt(val))}
                                >
                                    <SelectTrigger className="font-bold">
                                        <SelectValue placeholder="Select hole" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableHoles.map((hole) => (
                                            <SelectItem key={hole} value={hole.toString()} className="font-bold">
                                                Hole {hole} {selectedBetType === 'closest_pin' ? '(Par 3)' : selectedBetType === 'drive' ? '(Par 5)' : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            );
                        })()}
                        {selectedHole === 0 && (
                            <Select
                                value={selectedRoundTarget}
                                onValueChange={setSelectedRoundTarget}
                            >
                                <SelectTrigger className="font-bold">
                                    <SelectValue placeholder="Select round" />
                                </SelectTrigger>
                                <SelectContent>
                                    {rounds.map((round) => (
                                        <SelectItem key={round.id} value={round.id} className="font-bold">
                                            {round.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    </div>

                    {/* Opponents */}
                    <div className="space-y-3">
                        <Label className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Opponents</Label>
                        <div className="grid grid-cols-1 gap-2">
                            {players.filter(p => {
                                if (p.id === currentUser.id) return false;
                                const roundPlayerIds = currentRound?.playerIds || [];
                                return roundPlayerIds.includes(p.id);
                            }).map(player => (
                                <div 
                                    key={player.id}
                                    className={cn(
                                        "flex items-center p-2 rounded-lg border cursor-pointer transition-all",
                                        selectedTargets.includes(player.id) ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:bg-muted/50"
                                    )}
                                    onClick={() => toggleTarget(player.id)}
                                >
                                    <Checkbox 
                                        checked={selectedTargets.includes(player.id)}
                                        onCheckedChange={() => toggleTarget(player.id)}
                                        className="mr-3"
                                    />
                                    <PlayerAvatar playerId={player.id} name={player.name} avatar={player.avatar} size="md" className="bg-slate-200 mr-3" />
                                    <span className="font-bold text-sm">{player.name}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                 </div>

                 <DialogFooter>
                    <Button onClick={handlePlaceBet} className="w-full font-bold text-lg h-12">
                        Place Bet (${(parseFloat(betAmount) * selectedTargets.length).toFixed(2)})
                    </Button>
                 </DialogFooter>
                 </>
                 )}
               </DialogContent>
             </Dialog>
             
             <Dialog open={isAddFundsOpen} onOpenChange={(open) => {
               setIsAddFundsOpen(open);
               if (!open) setSelectedDepositAmount(null);
             }}>
               <DialogTrigger asChild>
                 <Button variant="outline" className="flex-1 font-bold border-slate-300 text-slate-700">
                     <Wallet className="mr-2 h-4 w-4" /> Add Funds
                 </Button>
               </DialogTrigger>
               <DialogContent className="max-w-sm">
                 <DialogHeader>
                   <DialogTitle>{selectedDepositAmount === -1 ? 'Clear Balance' : selectedDepositAmount ? 'Confirm Deposit' : 'Add Funds'}</DialogTitle>
                   <DialogDescription>
                     {selectedDepositAmount === -1
                       ? 'Are you sure you want to clear your balance to $0?'
                       : selectedDepositAmount 
                         ? 'Please confirm the amount you wish to add.' 
                         : 'Select an amount to deposit into your wallet.'}
                   </DialogDescription>
                 </DialogHeader>
                 
                 {!selectedDepositAmount ? (
                   <div className="space-y-3 py-4">
                     <div className="grid grid-cols-2 gap-3">
                        {[5, 10, 20, 50, 100].map(amount => (
                          <Button
                            key={amount}
                            variant="outline"
                            className="font-bold text-lg h-16 border-emerald-100 bg-emerald-50/50 hover:bg-emerald-100 hover:text-emerald-700 hover:border-emerald-200"
                            onClick={() => setSelectedDepositAmount(amount)}
                          >
                            ${amount}
                          </Button>
                        ))}
                     </div>
                     {(funds[currentUser?.id || ''] || 0) > 0 && (
                       <Button
                         variant="outline"
                         className="w-full font-bold border-red-200 text-red-400 hover:bg-red-50 hover:text-red-600 hover:border-red-300"
                         onClick={() => setSelectedDepositAmount(-1)}
                         data-testid="button-clear-funds"
                       >
                         Clear Balance
                       </Button>
                     )}
                   </div>
                 ) : selectedDepositAmount === -1 ? (
                   <div className="py-4 space-y-6">
                     <div className="flex flex-col items-center justify-center p-6 bg-red-50 rounded-xl border border-red-100">
                       <span className="text-sm text-red-400 font-medium mb-1">Current Balance</span>
                       <span className="text-4xl font-black text-red-500">${(funds[currentUser?.id || ''] || 0).toFixed(2)}</span>
                       <span className="text-xs text-red-400 mt-2">Will be reset to $0.00</span>
                     </div>
                     
                     <div className="flex gap-3">
                       <Button 
                         variant="outline" 
                         className="flex-1" 
                         onClick={() => setSelectedDepositAmount(null)}
                       >
                         Cancel
                       </Button>
                       <Button 
                         className="flex-1 bg-red-500 hover:bg-red-600 text-white font-bold"
                         onClick={() => {
                           if (currentUser) {
                             clearFunds(currentUser.id);
                             toast.success('Balance cleared to $0');
                             setIsAddFundsOpen(false);
                             setSelectedDepositAmount(null);
                           }
                         }}
                         data-testid="button-confirm-clear-funds"
                       >
                         Clear Balance
                       </Button>
                     </div>
                   </div>
                 ) : (
                   <div className="py-4 space-y-6">
                     <div className="flex flex-col items-center justify-center p-6 bg-slate-50 rounded-xl border border-slate-100">
                       <span className="text-sm text-slate-500 font-medium mb-1">Deposit Amount</span>
                       <span className="text-4xl font-black text-emerald-600">${selectedDepositAmount}</span>
                     </div>
                     
                     <div className="flex gap-3">
                       <Button 
                         variant="outline" 
                         className="flex-1" 
                         onClick={() => setSelectedDepositAmount(null)}
                       >
                         Back
                       </Button>
                       <Button 
                         className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                         onClick={() => {
                           if (selectedDepositAmount) {
                             requestDeposit(currentUser.id, selectedDepositAmount);
                             toast.success(`Successfully added $${selectedDepositAmount} to your wallet!`);
                             setIsAddFundsOpen(false);
                             setSelectedDepositAmount(null);
                           }
                         }}
                       >
                         Confirm
                       </Button>
                     </div>
                   </div>
                 )}
               </DialogContent>
             </Dialog>
          </div>

          <div className="flex items-center justify-between mt-3 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">
            <div className="flex items-center gap-2">
              <div className={cn("p-1.5 rounded-lg transition-colors", caddyEnabled ? "bg-emerald-100" : "bg-slate-200")}>
                <Bot size={16} className={cn(caddyEnabled ? "text-emerald-600" : "text-slate-400")} />
              </div>
              <div>
                <span className="text-sm font-bold text-slate-700">Caddy</span>
                <p className="text-[10px] text-muted-foreground leading-tight">AI bet suggestions</p>
              </div>
            </div>
            <button
              onClick={() => {
                if (!caddyEnabled) {
                  setShowCaddyOnboarding(true);
                } else {
                  setCaddyEnabledForUser(currentUser.id, false);
                  toast.info('Caddy disabled');
                }
              }}
              className={cn(
                "relative w-11 h-6 rounded-full transition-colors duration-200",
                caddyEnabled ? "bg-emerald-500" : "bg-slate-300"
              )}
              data-testid="caddy-toggle"
            >
              <div className={cn(
                "absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200",
                caddyEnabled ? "translate-x-5" : "translate-x-0"
              )} />
            </button>
          </div>
        </div>

        {showCaddyOnboarding && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-6" onClick={() => setShowCaddyOnboarding(false)}>
            <div className="bg-white rounded-2xl p-6 max-w-sm w-full relative shadow-2xl" onClick={e => e.stopPropagation()}>
              <button
                onClick={() => setShowCaddyOnboarding(false)}
                className="absolute top-3 right-3 text-slate-400 hover:text-slate-600"
                data-testid="button-close-caddy-onboarding"
              >
                <X size={20} />
              </button>
              <div className="text-center mb-5">
                <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Bot size={28} className="text-emerald-600" />
                </div>
                <h3 className="text-lg font-black text-slate-800">Meet Your Caddy</h3>
              </div>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-start gap-3">
                  <div className="bg-emerald-50 rounded-full p-1.5 mt-0.5 shrink-0">
                    <Target size={14} className="text-emerald-600" />
                  </div>
                  <p>Analyzes scoring trends to find favorable bets for you based on how everyone is playing.</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="bg-emerald-50 rounded-full p-1.5 mt-0.5 shrink-0">
                    <Banknote size={14} className="text-emerald-600" />
                  </div>
                  <p>Suggests bet amounts that match your betting style and reminds you when funds are low.</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="bg-emerald-50 rounded-full p-1.5 mt-0.5 shrink-0">
                    <Zap size={14} className="text-emerald-600" />
                  </div>
                  <p>Sends suggestions as pop-up notifications on any tab. Tap to send or reject.</p>
                </div>
              </div>
              <p className="text-xs text-slate-400 text-center mt-4">You can turn the Caddy off anytime from the Bets tab.</p>
              <Button
                className="w-full mt-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl"
                onClick={() => {
                  setCaddyEnabledForUser(currentUser.id, true);
                  setShowCaddyOnboarding(false);
                  toast.success('Caddy enabled! Suggestions will appear as notifications.');
                }}
                data-testid="caddy-enable-button"
              >
                Enable Caddy
              </Button>
            </div>
          </div>
        )}

        {/* Content Tabs */}
        <div className="flex-1 p-4">
            <Tabs defaultValue="pending" value={activeTab} onValueChange={setActiveTab} className="w-full">
                <p className="text-xs text-muted-foreground text-center mb-2">Holes with bets will be <span className="font-bold text-emerald-600">Green</span> on the scorecard</p>
                <TabsList className="grid w-full grid-cols-3 mb-4 bg-white p-1 border border-border rounded-xl">
                    <TabsTrigger value="pending" className="rounded-lg data-[state=active]:bg-slate-900 data-[state=active]:text-white font-bold text-xs">
                        Pending
                        {(pendingBets.length + pendingSentBets.length) > 0 && (
                            <span className="ml-1.5 bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{pendingBets.length + pendingSentBets.length}</span>
                        )}
                    </TabsTrigger>
                    <TabsTrigger value="active" className="rounded-lg data-[state=active]:bg-slate-900 data-[state=active]:text-white font-bold text-xs">
                        Active
                        {activeBets.length > 0 && (
                            <span className="ml-1.5 bg-emerald-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{activeBets.length}</span>
                        )}
                    </TabsTrigger>
                    <TabsTrigger value="history" className="rounded-lg data-[state=active]:bg-slate-900 data-[state=active]:text-white font-bold text-xs">History</TabsTrigger>
                </TabsList>

                {/* Pending Bets Tab */}
                <TabsContent value="pending" className="space-y-4">
                    {pendingBets.length === 0 && pendingSentBets.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                            <div className="bg-slate-100 p-4 rounded-full mb-4">
                                <AlertCircle className="h-8 w-8 text-slate-400" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-700">No Pending Bets</h3>
                            <p className="text-sm text-muted-foreground max-w-[200px]">Challenges sent to you will appear here.</p>
                        </div>
                    ) : (
                        <>
                            {/* Received Requests */}
                            {pendingBets.length > 0 && (
                                <div className="space-y-3">
                                    <h3 className="text-xs uppercase tracking-wider font-bold text-muted-foreground pl-1">Requests Received</h3>
                                    {pendingBets.map(bet => {
                                        const initiator = players.find(p => p.id === bet.initiatorId);
                                        return (
                                            <Card key={bet.id} className="overflow-hidden border-l-4 border-l-amber-400">
                                                <div className="p-3">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <div className="flex items-center gap-2">
                                                            <PlayerAvatar playerId={bet.initiatorId} name={initiator?.name} avatar={initiator?.avatar} size="md" className="bg-slate-100 border border-slate-200" />
                                                            <div>
                                                                <div className="font-bold text-sm">{initiator?.name}</div>
                                                                <div className="text-[10px] text-muted-foreground">Challenges you</div>
                                                            </div>
                                                        </div>
                                                        <Badge variant="outline" className="font-mono font-bold text-emerald-600 bg-emerald-50 border-emerald-100">
                                                            ${bet.amount}
                                                        </Badge>
                                                    </div>
                                                    
                                                    <div className="bg-slate-50 p-2 rounded-lg mb-3 flex items-center justify-between text-xs">
                                                        <div className="flex items-center gap-2">
                                                            {bet.type === 'hole_score' && <Flag size={14} className="text-primary" />}
                                                            {bet.type === 'drive' && <Trophy size={14} className="text-amber-500" />}
                                                            {bet.type === 'closest_pin' && <Target size={14} className="text-red-500" />}
                                                            <span className="font-semibold capitalize">{bet.type.replace('_', ' ')}</span>
                                                        </div>
                                                        <span className="font-bold text-slate-600">Hole {bet.holeNumber}</span>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-2">
                                                        <Button 
                                                            size="sm" 
                                                            variant="outline" 
                                                            className="text-red-600 border-red-100 hover:bg-red-50 hover:text-red-700"
                                                            onClick={() => handleRespondToBet(bet.id, 'rejected', bet.amount)}
                                                        >
                                                            Decline
                                                        </Button>
                                                        <Button 
                                                            size="sm" 
                                                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                                            onClick={() => handleRespondToBet(bet.id, 'accepted', bet.amount)}
                                                        >
                                                            Accept
                                                        </Button>
                                                    </div>
                                                </div>
                                            </Card>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Sent Requests */}
                            {pendingSentBets.length > 0 && (
                                <div className="space-y-3 pt-2">
                                    <h3 className="text-xs uppercase tracking-wider font-bold text-muted-foreground pl-1">Requests Sent</h3>
                                    {pendingSentBets.map(bet => {
                                        const target = players.find(p => p.id === bet.targetId);
                                        return (
                                            <Card key={bet.id} className="overflow-hidden bg-muted/30">
                                                <div className="p-3 flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <PlayerAvatar playerId={bet.targetId} name={target?.name} avatar={target?.avatar} size="md" className="bg-white border border-slate-200 opacity-70" />
                                                        <div>
                                                            <div className="font-bold text-sm text-muted-foreground">vs {target?.name}</div>
                                                            <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                                                                <span className="capitalize">{bet.type.replace('_', ' ')}</span>
                                                                <span>•</span>
                                                                <span>Hole {bet.holeNumber}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-col items-end">
                                                        <Badge variant="outline" className="mb-1 font-mono text-xs opacity-70">${bet.amount}</Badge>
                                                        <span className="text-[10px] text-amber-600 font-bold flex items-center">
                                                            <Clock size={10} className="mr-1" /> Waiting
                                                        </span>
                                                    </div>
                                                </div>
                                            </Card>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    )}
                </TabsContent>

                {/* Active Bets Tab */}
                <TabsContent value="active" className="space-y-3">
                    {activeBets.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                            <div className="bg-slate-100 p-4 rounded-full mb-4">
                                <Banknote className="h-8 w-8 text-slate-400" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-700">No Active Bets</h3>
                            <p className="text-sm text-muted-foreground max-w-[200px]">Accepted bets will appear here until the hole is completed.</p>
                        </div>
                    ) : (
                        activeBets.map(bet => {
                            const isInitiator = bet.initiatorId === currentUser.id;
                            const opponentId = isInitiator ? bet.targetId : bet.initiatorId;
                            const opponent = players.find(p => p.id === opponentId);
                            
                            const myScore = calculateScore(currentUser.id, bet.holeNumber);
                            const oppScore = opponent ? calculateScore(opponent.id, bet.holeNumber) : { display: '-', value: 0 };
                            
                            const myBirdies = bet.type === 'birdie' ? countBirdies(currentUser.id, bet.holeNumber) : 0;
                            const oppBirdies = bet.type === 'birdie' && opponent ? countBirdies(opponent.id, bet.holeNumber) : 0;
                            
                            const myPars = bet.type === 'par' ? countParsOrBetter(currentUser.id, bet.holeNumber) : 0;
                            const oppPars = bet.type === 'par' && opponent ? countParsOrBetter(opponent.id, bet.holeNumber) : 0;

                            const myGreens = bet.type === 'green' ? countGreens(currentUser.id, bet.holeNumber) : 0;
                            const oppGreens = bet.type === 'green' && opponent ? countGreens(opponent.id, bet.holeNumber) : 0;

                            const winProb = opponent ? calculateWinProbability(bet, opponent) : 50;
                            
                            return (
                                <Card key={bet.id} className="overflow-hidden border-l-4 border-l-emerald-500 shadow-sm">
                                    <div className="p-3">
                                        <div className="flex justify-between items-start mb-3">
                                            <div className="flex items-center gap-2">
                                                <PlayerAvatar playerId={opponent?.id || ''} name={opponent?.name} avatar={opponent?.avatar} size="md" className="bg-slate-100 border border-slate-200" />
                                                <div>
                                                    <div className="font-bold text-sm text-slate-800">vs {opponent?.name}</div>
                                                    <div className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                                                        {bet.type === 'hole_score' && <Flag size={10} />}
                                                        {bet.type === 'drive' && <Trophy size={10} />}
                                                        {bet.type === 'closest_pin' && <Target size={10} />}
                                                        {bet.type === 'birdie' && <Zap size={10} className="text-yellow-500" />}
                                                        {bet.type === 'par' && <Shield size={10} className="text-blue-500" />}
                                                        {bet.type === 'green' && <MapPin size={10} className="text-emerald-500" />}
                                                        <span className="capitalize">{bet.type.replace('_', ' ')}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-black text-emerald-700 text-lg leading-none">${bet.amount}</div>
                                                <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">At Stake</span>
                                            </div>
                                        </div>

                                        <div className="bg-slate-50 rounded-lg p-2 flex items-center justify-between border border-slate-100 mb-2">
                                            <span className="text-xs font-bold text-slate-600">
                                                {bet.holeNumber === -1 ? 'Tournament' : (bet.holeNumber === 0 ? 'Round' : `Hole ${bet.holeNumber}`)}
                                            </span>
                                            <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider flex items-center gap-1">
                                                <CheckCircle2 size={12} /> Live
                                            </span>
                                        </div>

                                        <div className="flex justify-between items-center text-xs px-1">
                                            <div className="flex flex-col">
                                                <span className="text-muted-foreground font-medium mb-1">
                                                    {bet.type === 'birdie' ? 'Birdies' : (bet.type === 'par' ? 'Pars or Better' : (bet.type === 'green' ? 'Greens' : (bet.type === 'drive' ? 'Longest Drive' : (bet.type === 'closest_pin' ? 'Closest to Pin' : 'Current Score'))))}
                                                </span>
                                                <div className="flex gap-4">
                                                    <div className="flex flex-col items-center">
                                                        <span className="font-bold text-slate-800">You</span>
                                                        <span className="font-mono text-slate-600">
                                                            {bet.type === 'birdie' ? myBirdies : (bet.type === 'par' ? myPars : (bet.type === 'green' ? myGreens : myScore.display))}
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-col items-center">
                                                        <span className="font-bold text-slate-800">{opponent?.name.split(' ')[0]}</span>
                                                        <span className="font-mono text-slate-600">
                                                            {bet.type === 'birdie' ? oppBirdies : (bet.type === 'par' ? oppPars : (bet.type === 'green' ? oppGreens : oppScore.display))}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end">
                                                <span className="text-muted-foreground font-medium mb-1">Win Probability</span>
                                                <div className="flex items-center gap-1">
                                                    <div className="h-1.5 w-16 bg-slate-200 rounded-full overflow-hidden">
                                                        <div 
                                                            className={cn("h-full transition-all duration-500", winProb > 50 ? "bg-emerald-500" : (winProb < 50 ? "bg-amber-500" : "bg-slate-400"))} 
                                                            style={{ width: `${winProb}%` }}
                                                        ></div>
                                                    </div>
                                                    <span className={cn("font-bold", winProb > 50 ? "text-emerald-600" : (winProb < 50 ? "text-amber-600" : "text-slate-600"))}>
                                                        {winProb}%
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {(() => {
                                            const missingHoles = getMissingStatHoles(bet);
                                            if (missingHoles.length === 0) return null;
                                            const label = bet.type === 'drive' ? 'long drive' : 'closest to pin';
                                            return (
                                                <div className="mt-2 bg-red-50 border border-red-200 rounded-lg p-2 flex items-start gap-2" data-testid={`missing-stat-warning-${bet.id}`}>
                                                    <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
                                                    <span className="text-[11px] text-red-700 font-medium">
                                                        No {label} data entered on {missingHoles.length === 1 ? `Hole ${missingHoles[0]}` : `Holes ${missingHoles.join(', ')}`}. Go back to the scorecard to enter {label} info before the round is finalized.
                                                    </span>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </Card>
                            );
                        })
                    )}
                </TabsContent>

                {/* History Tab */}
                <TabsContent value="history" className="space-y-3">
                    {(() => {
                        const allHistoryBets: Array<{ bet: typeof historyBets[0]; roundId: string }> = [];
                        for (const roundId in bettingState) {
                            const roundData = bettingState[roundId];
                            if (!roundData?.bets?.length) continue;
                            for (const bet of roundData.bets) {
                                if (!['completed', 'rejected', 'void'].includes(bet.status) && !(bet.status === 'accepted' && bet.result)) continue;
                                if (bet.initiatorId !== currentUser.id && bet.targetId !== currentUser.id) continue;
                                allHistoryBets.push({ bet, roundId });
                            }
                        }

                        if (allHistoryBets.length === 0) {
                            return (
                                <div className="flex flex-col items-center justify-center py-12 text-center">
                                    <div className="bg-slate-100 p-4 rounded-full mb-4">
                                        <History className="h-8 w-8 text-slate-400" />
                                    </div>
                                    <h3 className="text-lg font-bold text-slate-700">No History</h3>
                                    <p className="text-sm text-muted-foreground max-w-[200px]">Completed bets will appear here.</p>
                                </div>
                            );
                        }

                        const grouped: Record<string, typeof allHistoryBets> = {};
                        for (const entry of allHistoryBets) {
                            if (!grouped[entry.roundId]) grouped[entry.roundId] = [];
                            grouped[entry.roundId].push(entry);
                        }

                        return Object.entries(grouped).map(([roundId, entries]) => {
                            const round = rounds.find(r => r.id === roundId);
                            const course = round ? MOCK_COURSES.find(c => c.id === round.courseId) : null;
                            const courseName = course?.name || round?.name || roundId;

                            let totalBet = 0;
                            let totalWonLost = 0;
                            for (const { bet } of entries) {
                                if (bet.status === 'rejected') continue;
                                totalBet += bet.amount;
                                if (bet.winnerId === currentUser.id) totalWonLost += bet.amount;
                                else if (bet.winnerId && bet.winnerId !== currentUser.id) totalWonLost -= bet.amount;
                            }

                            const isExpanded = expandedHistoryRounds.has(roundId);

                            const opponentMap: Record<string, { name: string; won: number; lost: number; push: number; bets: typeof entries }> = {};
                            for (const entry of entries) {
                                if (entry.bet.status === 'rejected') continue;
                                const opponentId = entry.bet.initiatorId === currentUser.id ? entry.bet.targetId : entry.bet.initiatorId;
                                if (!opponentMap[opponentId]) {
                                    const opponentData = getMergedPlayerData(opponentId);
                                    opponentMap[opponentId] = { name: opponentData?.name || 'Unknown', won: 0, lost: 0, push: 0, bets: [] };
                                }
                                opponentMap[opponentId].bets.push(entry);
                                if (entry.bet.winnerId === currentUser.id) opponentMap[opponentId].won += entry.bet.amount;
                                else if (entry.bet.winnerId && entry.bet.winnerId !== currentUser.id) opponentMap[opponentId].lost += entry.bet.amount;
                                else opponentMap[opponentId].push += entry.bet.amount;
                            }

                            return (
                                <Card key={roundId} className="overflow-hidden" data-testid={`history-round-${roundId}`}>
                                    <div
                                        className="p-3 flex items-center justify-between cursor-pointer hover:bg-muted/50 transition-colors"
                                        onClick={() => {
                                            setExpandedHistoryRounds(prev => {
                                                const next = new Set(prev);
                                                if (next.has(roundId)) next.delete(roundId);
                                                else next.add(roundId);
                                                return next;
                                            });
                                        }}
                                        data-testid={`history-round-toggle-${roundId}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="bg-slate-100 p-2 rounded-lg">
                                                <Flag className="h-4 w-4 text-green-700" />
                                            </div>
                                            <div>
                                                <div className="font-bold text-sm">
                                                    {courseName}
                                                    {round?.date && (
                                                        <span className="text-xs font-normal text-muted-foreground ml-2">
                                                            {(() => { try { return format(parseISO(round.date), 'MMM d, yyyy'); } catch { return round.date; } })()}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[10px] text-muted-foreground">
                                                    ${totalBet} total wagered · {entries.filter(e => e.bet.status !== 'rejected').length} bet{entries.filter(e => e.bet.status !== 'rejected').length !== 1 ? 's' : ''}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline" className={cn("font-bold border-0 text-sm",
                                                totalWonLost > 0 ? 'bg-emerald-50 text-emerald-600' :
                                                totalWonLost < 0 ? 'bg-red-50 text-red-600' :
                                                'bg-slate-100 text-slate-500'
                                            )}>
                                                {totalWonLost > 0 ? `+$${totalWonLost}` : totalWonLost < 0 ? `-$${Math.abs(totalWonLost)}` : 'Even'}
                                            </Badge>
                                            {isExpanded ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
                                        </div>
                                    </div>

                                    {isExpanded && (
                                        <div className="border-t border-border">
                                            {Object.entries(opponentMap).map(([opponentId, data]) => {
                                                const opponentData = getMergedPlayerData(opponentId);
                                                const net = data.won - data.lost;
                                                return (
                                                    <div key={opponentId} className="p-3 border-b border-border last:border-b-0" data-testid={`history-opponent-${opponentId}`}>
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-3">
                                                                <PlayerAvatar playerId={opponentId} name={opponentData?.name} avatar={opponentData?.avatar} size="md" className="bg-slate-100 border border-slate-200" />
                                                                <div>
                                                                    <div className="font-bold text-sm">vs {data.name}</div>
                                                                    <div className="text-[10px] text-muted-foreground">
                                                                        {data.bets.length} bet{data.bets.length !== 1 ? 's' : ''}
                                                                        {data.won > 0 && <span className="text-emerald-600"> · Won ${data.won}</span>}
                                                                        {data.lost > 0 && <span className="text-red-500"> · Lost ${data.lost}</span>}
                                                                        {data.push > 0 && <span> · Push ${data.push}</span>}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <Badge variant="outline" className={cn("font-bold border-0",
                                                                net > 0 ? 'bg-emerald-50 text-emerald-600' :
                                                                net < 0 ? 'bg-red-50 text-red-600' :
                                                                'bg-slate-100 text-slate-500'
                                                            )}>
                                                                {net > 0 ? `+$${net}` : net < 0 ? `-$${Math.abs(net)}` : 'Even'}
                                                            </Badge>
                                                        </div>
                                                        <div className="mt-2 space-y-1 pl-11">
                                                            {data.bets.map((entry, idx) => {
                                                                const b = entry.bet;
                                                                const iWon = b.winnerId === currentUser.id;
                                                                const iLost = b.winnerId && b.winnerId !== currentUser.id;
                                                                const isPush = b.status === 'completed' && !b.winnerId;
                                                                const betTypeLabel = b.type === 'hole_score' ? 'Hole Score' 
                                                                    : b.type === 'closest_pin' ? 'Closest to Pin'
                                                                    : b.type === 'drive' ? 'Long Drive'
                                                                    : b.type === 'birdie' ? 'Birdie'
                                                                    : b.type === 'par' ? 'Par'
                                                                    : b.type === 'green' ? 'GIR'
                                                                    : b.type?.replace('_', ' ') || 'Bet';
                                                                return (
                                                                    <div key={idx} className={cn("flex items-center justify-between text-xs py-1 px-2 rounded",
                                                                        iWon ? 'bg-emerald-50' : iLost ? 'bg-red-50' : isPush ? 'bg-slate-50' : 'bg-slate-50'
                                                                    )} data-testid={`history-bet-${b.id}`}>
                                                                        <div className="flex items-center gap-2">
                                                                            {b.type === 'hole_score' && <Flag size={12} className="text-primary" />}
                                                                            {b.type === 'drive' && <Trophy size={12} className="text-amber-500" />}
                                                                            {b.type === 'closest_pin' && <Target size={12} className="text-red-500" />}
                                                                            {b.type === 'birdie' && <Star size={12} className="text-yellow-500" />}
                                                                            {b.type === 'par' && <Flag size={12} className="text-blue-500" />}
                                                                            {b.type === 'green' && <CircleDot size={12} className="text-green-500" />}
                                                                            <span className="font-medium">{betTypeLabel}</span>
                                                                            <span className="text-muted-foreground">· Hole {b.holeNumber}</span>
                                                                        </div>
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="font-bold">${b.amount}</span>
                                                                            <span className={cn("font-bold text-[10px]",
                                                                                iWon ? 'text-emerald-600' : iLost ? 'text-red-500' : 'text-slate-500'
                                                                            )}>
                                                                                {iWon ? 'WON' : iLost ? 'LOST' : isPush ? 'PUSH' : 'VOID'}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </Card>
                            );
                        });
                    })()}
                </TabsContent>
            </Tabs>
        </div>
      </div>

      {showVenmoQR && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-6" onClick={() => setShowVenmoQR(false)}>
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center relative shadow-2xl" onClick={e => e.stopPropagation()}>
            <button 
              onClick={() => setShowVenmoQR(false)} 
              className="absolute top-3 right-3 text-slate-400 hover:text-slate-600"
              data-testid="button-close-venmo-qr"
            >
              <X size={20} />
            </button>
            <div className="mb-4">
              <div className="w-12 h-12 bg-[#008CFF] rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-white font-black text-lg">V</span>
              </div>
              <h3 className="text-lg font-black text-slate-800">Pay via Venmo</h3>
              <p className="text-sm text-slate-500 mt-1">
                Scan to pay <span className="font-bold text-[#008CFF]">@{currentVenmoUsername?.replace(/^@/, '')}</span>
              </p>
            </div>
            {venmoQRDataUrl ? (
              <img 
                src={venmoQRDataUrl} 
                alt="Venmo QR Code" 
                className="mx-auto rounded-lg border-2 border-slate-100"
                data-testid="img-venmo-qr"
              />
            ) : (
              <div className="w-[280px] h-[280px] mx-auto bg-slate-100 rounded-lg flex items-center justify-center">
                <span className="text-slate-400 text-sm">Generating QR...</span>
              </div>
            )}
            <button
              onClick={() => {
                const cleanUsername = currentVenmoUsername?.replace(/^@/, '');
                const deepLink = `venmo://paycharge?recipients=${cleanUsername}`;
                const webFallback = `https://venmo.com/pay?recipients=${cleanUsername}`;
                const start = Date.now();
                window.location.href = deepLink;
                setTimeout(() => {
                  if (Date.now() - start < 2000) {
                    window.open(webFallback, '_blank');
                  }
                }, 1500);
              }}
              className="mt-4 w-full py-3 bg-[#008CFF] text-white font-bold rounded-xl hover:bg-[#0070CC] transition-colors"
              data-testid="button-open-venmo-app"
            >
              Open in Venmo App
            </button>
            <p className="text-xs text-slate-400 mt-3">
              Scan QR or tap the button above to pay
            </p>
          </div>
        </div>
      )}
    </Layout>
  );
}
