import React, { useState, useEffect } from 'react';
import Layout from '@/components/layout';
import { MOCK_PLAYERS, MOCK_SCORES, Player, MOCK_COURSES } from '@/lib/mockData';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Camera, Save, Award, TrendingDown, Calendar, ChevronDown, ShieldCheck, DollarSign, CheckCircle, Plus, Wallet, X, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useUser } from '@/lib/userContext';
import { useData } from '@/lib/dataContext';

export default function Profile() {
  const { currentUser, setCurrentUser, isAdmin } = useUser();
  const { teams, rounds, bettingState, settlements, payDebt, scores, funds, requestDeposit, deposits, confirmDeposit, manualDebts, addManualDebt, payManualDebt, lifetimeDeposits, tabTransactions, addTabTransaction, pendingDebtPayments, confirmDebtPayment, paymentHistory, pendingBetPayments, payBetDebt, confirmBetPayment } = useData();
  const [isEditing, setIsEditing] = useState(false);
  const { toast } = useToast();
  
  // Fund Adding State
  const [addFundsOpen, setAddFundsOpen] = useState(false);
  const [amountToAdd, setAmountToAdd] = useState('10');
  
  // Get pending deposits for current user
  const myPendingDeposits = deposits
    .filter(d => d.playerId === currentUser.id && d.status === 'pending')
    .reduce((sum, d) => sum + d.amount, 0);

  // Get all pending deposits for Admin
  const allPendingDeposits = deposits
    .filter(d => d.status === 'pending')
    .sort((a, b) => b.timestamp - a.timestamp);

  // Tab State
  const [selectedTabPlayers, setSelectedTabPlayers] = useState<string[]>([]);
  const [tabAmount, setTabAmount] = useState('');
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [tabHistoryView, setTabHistoryView] = useState<'all' | 'mine'>('all');

  const CATEGORIES = ["Drinks", "Food", "Cigars", "Greens Fee", "Pro Shop"];

  const [bankerView, setBankerView] = useState<'all' | 'mine'>('all');
  const [isBankerExpanded, setIsBankerExpanded] = useState(false);

  // Local state for form editing
  const [formData, setFormData] = useState({
    name: currentUser.name,
    handicap: currentUser.handicap,
    email: currentUser.email || '',
    image: currentUser.image
  });
  
  const currentFunds = funds[currentUser.id] || 0;
  const currentLifetimeDeposits = lifetimeDeposits[currentUser.id] || 0;
  const winningsAvailable = Math.max(0, currentFunds - currentLifetimeDeposits);

  const handleAddFunds = () => {
      const amount = parseFloat(amountToAdd);
      if (isNaN(amount) || amount <= 0) {
          toast({
              title: "Invalid Amount",
              description: "Please enter a valid positive amount.",
              variant: "destructive"
          });
          return;
      }
      
      requestDeposit(currentUser.id, amount);
      setAddFundsOpen(false);
      setAmountToAdd('10');
      toast({
          title: "Deposit Requested",
          description: `$${amount} sent to Banker for confirmation.`,
      });
  };

  const handleConfirmDeposit = (depositId: string, playerName: string, amount: number) => {
      confirmDeposit(depositId);
      toast({
          title: "Deposit Confirmed",
          description: `Confirmed $${amount} for ${playerName}.`,
      });
  };

  const allTransactions = [
      ...deposits.map(d => ({
          id: d.id,
          timestamp: d.timestamp,
          type: 'deposit' as const,
          amount: d.amount,
          player: MOCK_PLAYERS.find(p => p.id === d.playerId),
          status: d.status,
          raw: d
      })),
      ...tabTransactions.map(t => ({
          id: t.id,
          timestamp: t.timestamp,
          type: 'tab' as const,
          amount: t.totalAmount,
          player: MOCK_PLAYERS.find(p => p.id === t.initiatorId),
          description: `Tab (${t.categories.join(', ')})`,
          raw: t
      })),
      ...paymentHistory.map(p => ({
          id: p.id,
          timestamp: p.timestamp,
          type: 'payment' as const,
          amount: p.amount,
          player: MOCK_PLAYERS.find(pl => pl.id === p.fromId),
          target: MOCK_PLAYERS.find(pl => pl.id === p.toId),
          raw: p
      }))
  ].sort((a, b) => b.timestamp - a.timestamp);

  const filteredTransactions = allTransactions.filter(t => {
      if (bankerView === 'all') return true;
      if (t.type === 'deposit') return (t.raw as any).playerId === currentUser.id;
      if (t.type === 'tab') return (t.raw as any).initiatorId === currentUser.id || (t.raw as any).involvedPlayerIds.includes(currentUser.id);
      if (t.type === 'payment') return (t.raw as any).fromId === currentUser.id || (t.raw as any).toId === currentUser.id;
      return false;
  });

  const displayedTransactions = isBankerExpanded ? filteredTransactions : filteredTransactions.slice(0, 5);

  const handleInitiateTab = () => {
      const amount = parseFloat(tabAmount);
      
      if (selectedTabPlayers.length === 0) {
          toast({ title: "Select Players", description: "Please select at least one player.", variant: "destructive" });
          return;
      }
      if (isNaN(amount) || amount <= 0) {
          toast({ title: "Invalid Amount", description: "Please enter a valid positive amount.", variant: "destructive" });
          return;
      }
      
      // Check for > 2 decimal places
      if (tabAmount.includes('.') && tabAmount.split('.')[1].length > 2) {
          toast({ title: "Invalid Format", description: "Please limit amount to 2 decimal places.", variant: "destructive" });
          return;
      }
      
      setCategoryDialogOpen(true);
  };

  const handleConfirmTab = () => {
      const amount = parseFloat(tabAmount);
      addTabTransaction(currentUser.id, selectedTabPlayers, amount, selectedCategories);
      
      const names = selectedTabPlayers.map(id => MOCK_PLAYERS.find(p => p.id === id)?.name).join(', ');
      
      toast({
          title: "Tab Added",
          description: `Split $${amount} between ${names}.`,
      });

      // Reset
      setCategoryDialogOpen(false);
      setTabAmount('');
      setSelectedTabPlayers([]);
      setSelectedCategories([]);
  };

  const toggleTabPlayer = (playerId: string) => {
      setSelectedTabPlayers(prev => 
          prev.includes(playerId) 
              ? prev.filter(id => id !== playerId)
              : [...prev, playerId]
      );
  };

  const toggleCategory = (category: string) => {
      setSelectedCategories(prev => 
          prev.includes(category)
              ? prev.filter(c => c !== category)
              : [...prev, category]
      );
  };

  const handlePayTab = (targetId: string, amount: number) => {
      const myFunds = funds[currentUser.id] || 0;
      if (myFunds < amount) {
          toast({ title: "Insufficient Funds", description: "Not enough wallet funds to pay this tab.", variant: "destructive" });
          return;
      }
      
      payManualDebt(currentUser.id, targetId, amount);
      toast({ title: "Payment Initiated", description: `Sent payment request of $${amount} for confirmation.` });
  };
  
  const handleConfirmPayment = (debtorId: string, amount: number) => {
      confirmDebtPayment(debtorId, currentUser.id);
      toast({ title: "Payment Confirmed", description: `Confirmed receipt of $${amount}. Debt cleared.` });
  };
  
  // --- Bank / Betting Logic ---
  const calculateBank = () => {
    // 1. Calculate TOTAL net winnings/losses vs every other player
    const bettingPoints: Record<string, number> = {};
    MOCK_PLAYERS.forEach(p => bettingPoints[p.id] = 0);

    // Iterate through all rounds and bets
    Object.keys(bettingState).forEach(roundId => {
        const roundData = bettingState[roundId];
        if (!roundData) return;
        
        const round = rounds.find(r => r.id === roundId);
        if (!round) return;
        const course = MOCK_COURSES.find(c => c.id === round.courseId);
        if (!course) return;

        roundData.bets.forEach(bet => {
            if (bet.status === 'accepted') {
                // Determine winner
                // Need score for hole
                const initiatorScore = scores[`${roundId}-${bet.initiatorId}-${bet.holeNumber}`];
                const targetScore = scores[`${roundId}-${bet.targetId}-${bet.holeNumber}`];
                
                if (initiatorScore !== undefined && targetScore !== undefined) {
                    const amount = bet.amount || 1;
                    if (initiatorScore < targetScore) {
                        // Initiator Wins
                        if (bet.initiatorId === currentUser.id) bettingPoints[bet.targetId] += amount; // I won from target
                        if (bet.targetId === currentUser.id) bettingPoints[bet.initiatorId] -= amount; // I lost to initiator
                    } else if (initiatorScore > targetScore) {
                        // Target Wins
                        if (bet.targetId === currentUser.id) bettingPoints[bet.initiatorId] += amount; // I won from initiator
                        if (bet.initiatorId === currentUser.id) bettingPoints[bet.targetId] -= amount; // I lost to target
                    } else {
                        // Push (Initiator pays/loses usually in skins, but for simple bets?)
                        // "Tie - Initiator pays" per games.tsx rule
                        if (bet.targetId === currentUser.id) bettingPoints[bet.initiatorId] += amount; // I won
                        if (bet.initiatorId === currentUser.id) bettingPoints[bet.targetId] -= amount; // I lost
                    }
                }
            }
        });
    });

    return bettingPoints;
  };


  const netWinnings = calculateBank();
  
  // Filter only players involved (non-zero interaction)
  const activeBankPlayers = Object.entries(netWinnings)
    .filter(([pid, amount]) => amount !== 0 && pid !== currentUser.id)
    .map(([pid, amount]) => {
        const player = MOCK_PLAYERS.find(p => p.id === pid);
        
        // Settlements where THEY paid ME (reduces positive balance)
        const paidToMe = settlements[`${pid}-${currentUser.id}`] || 0;
        
        // Settlements where I paid THEM (reduces negative debt)
        const paidByMe = settlements[`${currentUser.id}-${pid}`] || 0;
        
        // Calculate current outstanding balance
        // If amount > 0 (They owe me): Balance = Amount - PaidToMe
        // If amount < 0 (I owe them): Balance = Amount + PaidByMe
        const currentBalance = amount - paidToMe + paidByMe;
        
        return {
            player,
            totalWon: amount,
            currentBalance
        };
    })
    .filter(item => item.player); // safety
    
  // Calculate Grand Total (Outstanding)
  const totalOutstanding = activeBankPlayers.reduce((sum, item) => sum + item.currentBalance, 0);

  // Calculate TOTAL Net Winnings (Ledger based)
  const totalNetWinningsLedger = Object.values(netWinnings).reduce((sum, val) => sum + val, 0);

  const handlePayDebt = (targetPlayerId: string, amount: number) => {
    // I am paying them.
    // Check if I have enough funds
    const myFunds = funds[currentUser.id] || 0;
    if (myFunds < amount) {
        toast({
            title: "Insufficient Funds",
            description: "You don't have enough funds in your wallet to settle this debt.",
            variant: "destructive"
        });
        return;
    }
    
    payBetDebt(currentUser.id, targetPlayerId, amount);
    toast({
        title: "Payment Initiated",
        description: `Sent payment request of $${amount.toFixed(2)} to settle betting debt.`,
    });
  };

  const handleConfirmBetPayment = (debtorId: string, amount: number) => {
      confirmBetPayment(debtorId, currentUser.id);
      toast({ title: "Payment Confirmed", description: `Confirmed receipt of $${amount.toFixed(2)}. Betting debt settled.` });
  };

  const handleMarkAsPaid = (payerId: string, amount: number) => {
      // They paid me. 
      // This function previously used settleDebt. Now we need to call payDebt but with them as payer?
      // "If a debt is settled, subtract that money from the funds of the player who clicked the debt paid option"
      // Wait. If *I* click "Paid" (meaning they paid me), the user said "subtract that money from the funds of the player who clicked".
      // This implies *I* am paying if I click.
      // But the button I'm clicking is for when THEY owe ME.
      // This contradiction suggests I should re-read carefully.
      
      // "For each player, allow me to click a 'Paid' button only if the player owes me money." (From previous prompt)
      // "If a debt is settled, subtract that money from the funds of the player who clicked the debt paid option" (From current prompt)
      
      // If I click "Paid" on a player who owes me money, and it subtracts from MY funds, that makes no sense.
      // Unless "Debt Paid Option" refers to a NEW button "Pay Debt" for when I OWE money.
      // Yes, that must be it.
      
      // So:
      // 1. Button "Pay" (when I owe): Calls handlePayDebt -> deducts my funds.
      // 2. Button "Mark Paid" (when they owe): Calls handleMarkAsPaid -> What does this do to funds?
      //    If they paid me cash, it shouldn't touch digital funds? Or should it add to my funds?
      //    User didn't specify adding to funds for "Mark Paid".
      //    The prompt specifically said "subtract... from player who clicked". This strongly aligns with "Paying a debt".
      
      // So for "Mark Paid" (They paid me), I will just record the settlement but NOT touch funds (assuming cash transaction outside app?), 
      // OR I should assume I can't touch their wallet.
      // But I can update the settlement record.
      // However, `payDebt` deducts funds. I shouldn't call `payDebt` for "Mark Paid" because I can't deduct their funds if I am logged in as me.
      // So I need a `recordSettlement` function that doesn't touch funds? Or just use `payDebt` if I am admin?
      // Since `payDebt` deducts funds, and I can't deduct *their* funds (security/logic), "Mark Paid" might just be visual clearing?
      // But let's assume "Mark Paid" is for manual cash settlement.
      
      // I'll add `recordManualSettlement` to DataContext? 
      // Or just cheat and use `payDebt` but realize `funds` deduction happens to `fromId`.
      // If I call `payDebt(payerId, currentUser.id, amount)`, it deducts `payerId` funds.
      // Since this is a mockup and we switch users freely, maybe it's fine?
      // But `funds` is state.
      
      // Let's stick to:
      // "Pay" button (I owe): Deducts my funds.
      // "Mark Paid" button (They owe): Just clears debt visually?
      // User didn't explicitly ask to change "Mark Paid" behavior, only "If a debt is settled [implicitly via the new Pay option?], subtract..."
      // I'll implement "Mark Paid" as just updating `settlements` without fund deduction for now, 
      // unless I can deduce they want funds transfer.
      // Actually, if they owe me, and I say they paid, maybe I want to add to my wallet?
      // "Players can add funds anytime".
      // I'll leave "Mark Paid" as visual settlement for now (updating `settlements` without `funds` change would require a new function or `payDebt` with 0 fund change?).
      // `payDebt` enforces fund deduction.
      // I'll use `payDebt` for the "I Pay" case.
      // For "Mark Paid" (They Pay), I'll manually update settlements via a new helper or just leave it for now (user focused on "subtract money").
      
      // Wait, I replaced `settleDebt` with `payDebt` in `DataContext`. `settleDebt` is gone.
      // I need a way to settle without funds if "Mark Paid" is cash.
      // Or maybe "Mark Paid" implies they paid via the app? But they need to click it.
      // So I should REMOVE "Mark Paid" button and only allow "Pay" button on the debtor's side?
      // "For each player, allow me to click a 'Paid' button only if the player owes me money." -> This was a previous requirement.
      // If I keep it, I need a backend function to handle it.
      
      // I will re-add `settleDebt` (no funds) or `recordSettlement` to DataContext if needed.
      // But for now, let's just implement `handlePayDebt` for the "I Owe" case which matches the new requirement.
      // And I'll comment out "Mark Paid" or implement it using a direct `setSettlements` if I can access it? No, need context function.
      
      // I'll add `recordSettlement` to DataContext to support the old "Mark Paid" (Cash) flow if needed, 
      // OR assume the user wants strictly wallet based now.
      // "If a debt is settled, subract that money from the funds of the player who clicked the debt paid option"
      // This implies the "Paid" button is now for PAYING.
      // So I will swap the UI: Show "Pay" button when *I* owe.
      // And maybe hide "Mark Paid" when *they* owe, assuming they must log in to pay.
      // This makes the system secure and consistent.
      
      // I will update the UI to show "Pay" button when balance < 0.
      
      // But I still need to handle the case where I want to clear a debt someone paid me in cash?
      // I'll leave it out unless requested, or leave the old button but make it clear it's "Cash Settle".
      // Actually, since I removed `settleDebt`, I should probably fix `DataContext` to support "Cash Settle" or just use `payDebt` for everything.
      // I'll add `manualSettle` to DataContext for the admin/cash case.
      
      // Let's modify DataContext again to add `manualSettle`?
      // Or just let `payDebt` handle it? 
      // If I really want to support "Mark Paid", I should let User A click "Mark Paid", which triggers `payDebt(UserB, UserA, amount)`. 
      // This would deduct User B's funds. That's fine in a trusted mockup/friends app.
      
      payDebt(payerId, currentUser.id, amount);
      toast({
          title: "Debt Settled",
          description: `Marked ${amount} as paid from ${MOCK_PLAYERS.find(p => p.id === payerId)?.name}.`,
      });
  };

  // ... (render)

  useEffect(() => {
     setFormData({
      name: currentUser.name,
      handicap: currentUser.handicap,
      email: currentUser.email || '',
      image: currentUser.image
     });
  }, [currentUser]);

  // Update form data when user switches (via context)
  const handleUserSwitch = (newUser: Player) => {
    setCurrentUser(newUser);
    setIsEditing(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'handicap' ? parseFloat(value) : value
    }));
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

  const handleSave = () => {
    // In a real app, we'd call an API update here.
    // For now, we just update the local context state.
    // Note: This won't persist across refreshes since MOCK_PLAYERS is static,
    // but it works for the session.
    setCurrentUser({
      ...currentUser,
      name: formData.name,
      handicap: formData.handicap,
      email: formData.email,
      image: formData.image
    });
    setIsEditing(false);
    toast({
      title: "Profile Updated",
      description: "Your profile details have been saved successfully.",
    });
  };

  // --- Team Score Calculation ---
  const myTeam = teams.find(t => t.playerIds.includes(currentUser.id));
  
  const calculateTeamRoundScore = (team: typeof teams[0], round: typeof rounds[0]) => {
    let totalScore = 0;
    const course = MOCK_COURSES.find(c => c.id === round.courseId);
    
    for (let i = 1; i <= 18; i++) {
        // Get scores for all players in the team
        const playerScores = team.playerIds.map(pid => {
             const key = `${round.id}-${pid}-${i}`;
             return scores[key];
        });

        // Determine hole par for defaults if needed (though we usually just skip or sum what we have)
        // If we want a "Live" score that assumes Par for unplayed holes to keep leaderboard realistic:
        const holePar = course?.holes.find(h => h.number === i)?.par || 4;

        // Logic: If NO ONE has played the hole, should we count it?
        // If we count 0, early rounds look like they are winning.
        // Let's count PAR for unplayed holes to give a "Projected" score for the leaderboard.
        
        const validScores = playerScores.filter(s => s !== undefined) as number[];
        
        // If no one on the team has a score for this hole yet, add Par * TeamSize (for aggregate) or Par (for best ball)
        // actually, let's just use what we have or project. 
        // Simple approach: Use Par if undefined.
        
        const effectiveScores = playerScores.map(s => s !== undefined ? s : holePar);
        
        if (round.gameType === '2v2' || round.gameType === 'Captains Choice') {
            // Best Ball / Scramble (Min score of team)
            totalScore += Math.min(...effectiveScores);
        } else if (round.gameType === 'Two Ball' || round.gameType === 'Stroke Play') {
            // Aggregate (Sum of all players)
             totalScore += effectiveScores.reduce((sum, s) => sum + s, 0);
        } else {
             // Default to Aggregate
             totalScore += effectiveScores.reduce((sum, s) => sum + s, 0);
        }
    }
    return totalScore;
  };

  // Calculate points for all teams to determine rank
  const teamPoints = teams.map(team => ({ ...team, points: 0 }));

  rounds.forEach(round => {
      const roundResults = teams.map(team => ({
          id: team.id,
          score: calculateTeamRoundScore(team, round)
      })).sort((a, b) => a.score - b.score);

      if (roundResults[0]) teamPoints.find(t => t.id === roundResults[0].id)!.points += 7;
      if (roundResults[1]) teamPoints.find(t => t.id === roundResults[1].id)!.points += 5;
      if (roundResults[2]) teamPoints.find(t => t.id === roundResults[2].id)!.points += 3;
      if (roundResults[3]) teamPoints.find(t => t.id === roundResults[3].id)!.points += 1;
  });

  const myTeamPoints = myTeam ? teamPoints.find(t => t.id === myTeam.id)?.points || 0 : 0;

  // --- Individual Score Calculation ---
  const captainsChoiceCourseIds = rounds
    .filter(r => r.gameType === 'Captains Choice')
    .map(r => r.courseId);

  const individualTotalStrokes = MOCK_SCORES
    .filter(s => s.playerId === currentUser.id && !captainsChoiceCourseIds.includes(s.courseId || ''))
    .reduce((sum, s) => sum + s.strokes, 0);

  return (
    <Layout>
      <div className="p-6 pt-8">
        <div className="mb-8 flex justify-between items-center">
           <div>
             <h1 className="text-3xl font-serif font-bold text-primary mb-1">My Profile</h1>
             
             {/* User Switcher for Demo Purposes */}
             <DropdownMenu>
                <DropdownMenuTrigger asChild>
                   <button className="text-xs text-muted-foreground flex items-center hover:text-primary transition-colors">
                      Viewing: {currentUser.name} <ChevronDown size={12} className="ml-1" />
                   </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                   {MOCK_PLAYERS.map(p => (
                      <DropdownMenuItem key={p.id} onClick={() => handleUserSwitch(p)}>
                         {p.name} {p.id === '1' && <ShieldCheck size={12} className="ml-1 text-primary" />}
                      </DropdownMenuItem>
                   ))}
                </DropdownMenuContent>
             </DropdownMenu>
           </div>

           <Button variant="outline" onClick={() => setIsEditing(!isEditing)}>
             {isEditing ? 'Cancel' : 'Edit Profile'}
           </Button>
        </div>

        {/* Profile Header / Card */}
        <Card className="overflow-hidden border-none shadow-lg bg-gradient-to-br from-primary to-primary/80 text-primary-foreground mb-8">
          <CardContent className="p-6 flex flex-col items-center text-center pt-10 relative">
            
            {/* Admin Badge */}
            {isAdmin && (
               <div className="absolute top-4 right-4 bg-white/20 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                 <ShieldCheck size={10} /> Admin
               </div>
            )}

            {/* Avatar Upload */}
            <div className="relative group mb-4">
              <Avatar className="h-28 w-28 border-4 border-white/20 shadow-xl">
                <AvatarImage src={isEditing ? formData.image : currentUser.image} className="object-cover" />
                <AvatarFallback className="bg-secondary text-primary text-3xl font-bold">
                  {currentUser.avatar}
                </AvatarFallback>
              </Avatar>
              
              {isEditing && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity">
                   <label htmlFor="avatar-upload" className="cursor-pointer p-2">
                     <Camera className="text-white h-8 w-8" />
                     <input 
                       id="avatar-upload" 
                       type="file" 
                       accept="image/*" 
                       className="hidden" 
                       onChange={handleImageUpload}
                     />
                   </label>
                </div>
              )}
              
              {/* Quick Edit Button for Image (Visible if editing) */}
              {isEditing && !formData.image && (
                 <label htmlFor="avatar-upload" className="absolute bottom-0 right-0 bg-white text-primary rounded-full p-2 shadow-md cursor-pointer hover:bg-gray-100 transition-colors">
                    <Camera size={16} />
                 </label>
              )}
            </div>

            {isEditing ? (
              <div className="w-full max-w-xs space-y-4 mt-2">
                <div className="space-y-1">
                  <Label htmlFor="name" className="text-primary-foreground/80 text-xs uppercase tracking-wider">Name</Label>
                  <Input 
                    id="name" 
                    name="name" 
                    value={formData.name} 
                    onChange={handleInputChange} 
                    className="bg-white/10 border-white/20 text-white placeholder:text-white/50 text-center font-bold"
                  />
                </div>
                <Button onClick={handleSave} className="w-full bg-white text-primary hover:bg-white/90 font-bold mt-4">
                  <Save className="mr-2 h-4 w-4" /> Save Changes
                </Button>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-bold mb-1">{currentUser.name}</h2>
                <p className="text-sm opacity-70 flex items-center gap-1">
                   {myTeam ? myTeam.name : 'No Team Assigned'}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 mb-8">
           <Card className="bg-card border-border shadow-sm">
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <Award size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{myTeamPoints}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Team Pts</p>
             </CardContent>
           </Card>
           <Card className="bg-card border-border shadow-sm">
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <TrendingDown size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{individualTotalStrokes}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Ind. Score</p>
             </CardContent>
           </Card>
           <Card className="col-span-2 bg-card border-border shadow-sm">
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <Calendar size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{rounds.length}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Rounds</p>
             </CardContent>
           </Card>
        </div>
        
        {/* Banker Section (Visible to Everyone) */}
        <Card className="border-border shadow-sm mb-8 bg-slate-900 text-slate-100">
            <CardHeader className="bg-slate-800 pb-4 border-b border-slate-700">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <ShieldCheck size={20} className="text-yellow-500" />
                        <CardTitle className="text-slate-100">The Banker</CardTitle>
                    </div>
                    <div className="flex bg-slate-700 rounded p-0.5">
                        <button 
                            className={`px-3 py-1 text-xs rounded-sm transition-colors ${bankerView === 'all' ? 'bg-slate-600 text-white font-bold shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                            onClick={() => setBankerView('all')}
                        >
                            All Transactions
                        </button>
                        <button 
                            className={`px-3 py-1 text-xs rounded-sm transition-colors ${bankerView === 'mine' ? 'bg-slate-600 text-white font-bold shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                            onClick={() => setBankerView('mine')}
                        >
                            My Transactions
                        </button>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-0">
                <div className={`overflow-y-auto ${isBankerExpanded ? 'max-h-96' : 'max-h-80'}`}>
                    {displayedTransactions.length > 0 ? (
                        <div className="divide-y divide-slate-700">
                            {displayedTransactions.map(t => {
                                // Render logic based on type
                                if (t.type === 'deposit') {
                                    const deposit = t.raw as any;
                                    return (
                                        <div key={t.id} className="p-4 flex items-center justify-between hover:bg-slate-800/50 transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className="h-8 w-8 rounded-full bg-slate-700 flex items-center justify-center text-green-500">
                                                    <DollarSign size={16} />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-sm text-slate-200 flex items-center gap-2">
                                                        {t.player?.name}
                                                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 border-slate-600 text-slate-400">Deposit</Badge>
                                                        {deposit.status === 'pending' && <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 border-yellow-500/50 text-yellow-500">Pending</Badge>}
                                                        {deposit.status === 'confirmed' && <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 border-green-500/50 text-green-500">Confirmed</Badge>}
                                                    </div>
                                                    <div className="text-xs text-slate-400">
                                                        {new Date(t.timestamp).toLocaleString()}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <div className={`font-bold text-lg ${deposit.status === 'pending' ? 'text-yellow-500' : 'text-green-500'}`}>
                                                    +${t.amount.toFixed(2)}
                                                </div>
                                                {isAdmin && deposit.status === 'pending' && (
                                                    <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white border-none h-7 px-3" onClick={() => handleConfirmDeposit(deposit.id, t.player?.name || 'Player', t.amount)}>
                                                        Confirm
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                } else if (t.type === 'tab') {
                                    const tab = t.raw as any;
                                    return (
                                        <div key={t.id} className="p-4 flex items-center justify-between hover:bg-slate-800/50 transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className="h-8 w-8 rounded-full bg-slate-700 flex items-center justify-center text-blue-400">
                                                    <Wallet size={16} />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-sm text-slate-200 flex items-center gap-2">
                                                        {t.player?.name}
                                                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 border-blue-500/50 text-blue-400">Tab</Badge>
                                                    </div>
                                                    <div className="text-xs text-slate-400">
                                                        {t.description} • {new Date(t.timestamp).toLocaleString()}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="font-bold text-lg text-slate-300">
                                                ${t.amount.toFixed(2)}
                                            </div>
                                        </div>
                                    );
                                } else if (t.type === 'payment') {
                                    const payment = t.raw as any;
                                    return (
                                        <div key={t.id} className="p-4 flex items-center justify-between hover:bg-slate-800/50 transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className="h-8 w-8 rounded-full bg-slate-700 flex items-center justify-center text-purple-400">
                                                    <CheckCircle size={16} />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-sm text-slate-200 flex items-center gap-2">
                                                        {t.player?.name} → {t.target?.name}
                                                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 border-purple-500/50 text-purple-400">Payment</Badge>
                                                    </div>
                                                    <div className="text-xs text-slate-400">
                                                        Settled Debt • {new Date(t.timestamp).toLocaleString()}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="font-bold text-lg text-purple-400">
                                                ${t.amount.toFixed(2)}
                                            </div>
                                        </div>
                                    );
                                }
                                return null;
                            })}
                        </div>
                    ) : (
                        <div className="p-8 text-center text-slate-500 italic text-sm">
                            No transactions found.
                        </div>
                    )}
                </div>
                
                {filteredTransactions.length > 5 && (
                    <div className="p-2 border-t border-slate-700 bg-slate-800/50 flex justify-center">
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-slate-400 hover:text-slate-200 hover:bg-slate-700 h-8 text-xs w-full"
                            onClick={() => setIsBankerExpanded(!isBankerExpanded)}
                        >
                            {isBankerExpanded ? (
                                <span className="flex items-center gap-1">Show Less <ChevronDown className="rotate-180" size={14} /></span>
                            ) : (
                                <span className="flex items-center gap-1">Show All ({filteredTransactions.length}) <ChevronDown size={14} /></span>
                            )}
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>

        {/* Bank / Betting Ledger */}
        <Card className="border-border shadow-sm mb-8">
            <CardHeader className="bg-muted/30 pb-4">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                        <Wallet size={20} className="text-primary" />
                        <CardTitle>Wallet, Bets & Tab</CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                        {myPendingDeposits > 0 && (
                            <div className="flex flex-col items-end mr-2">
                                <span className="text-[10px] uppercase text-yellow-600 font-bold animate-pulse">Pending</span>
                                <Badge variant="outline" className="text-sm px-2 py-0 bg-yellow-50 text-yellow-700 border-yellow-200">
                                    ${myPendingDeposits.toFixed(2)}
                                </Badge>
                            </div>
                        )}
                        <div className="flex flex-col items-end mr-2">
                            <span className="text-[10px] uppercase text-muted-foreground font-bold">Balance</span>
                            <Badge variant="outline" className="text-lg px-3 py-1 bg-background">
                                ${currentFunds.toFixed(2)}
                            </Badge>
                        </div>
                        <div className="flex flex-col items-end mr-2">
                            <span className="text-[10px] uppercase text-muted-foreground font-bold">Winnings</span>
                            <span className={`text-sm font-bold ${winningsAvailable > 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                                ${winningsAvailable.toFixed(2)}
                            </span>
                        </div>
                        <Dialog open={addFundsOpen} onOpenChange={setAddFundsOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="gap-1">
                                    <Plus size={16} /> Add Funds
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Add Funds to Wallet</DialogTitle>
                                    <DialogDescription>
                                        Add money to your betting wallet. This will be available for placing bets.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="py-4">
                                    <div className="flex items-center gap-4">
                                        <Label htmlFor="amount" className="text-right">
                                            Amount ($)
                                        </Label>
                                        <Input
                                            id="amount"
                                            type="number"
                                            value={amountToAdd}
                                            onChange={(e) => setAmountToAdd(e.target.value)}
                                            className="col-span-3"
                                        />
                                    </div>
                                    <div className="flex gap-2 mt-4 justify-center">
                                        {[10, 20, 50, 100].map(val => (
                                            <Button 
                                                key={val} 
                                                variant="outline" 
                                                size="sm" 
                                                onClick={() => setAmountToAdd(val.toString())}
                                                className={amountToAdd === val.toString() ? 'border-primary bg-primary/5' : ''}
                                            >
                                                ${val}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button onClick={handleAddFunds}>Add Funds</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-0">
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
                    {/* Column 1: Betting History */}
                    <div>
                        <div className="p-4 bg-muted/10 border-b border-border flex justify-between items-center">
                            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                                <TrendingDown size={14} /> Betting History
                            </h3>
                            <span className={`text-sm font-bold ${totalNetWinningsLedger >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                                {totalNetWinningsLedger >= 0 ? '+' : ''}${totalNetWinningsLedger.toFixed(2)}
                            </span>
                        </div>
                        {activeBankPlayers.length > 0 ? (
                            <div className="divide-y divide-border">
                                {activeBankPlayers.map(item => (
                                    <div key={item.player!.id} className="p-4 flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <Avatar className="h-8 w-8 border border-border">
                                                <AvatarFallback className="bg-secondary text-primary font-bold text-xs">
                                                    {item.player!.avatar}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <div className="font-bold text-sm">{item.player!.name}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    Lifetime: <span className={item.totalWon >= 0 ? 'text-green-600' : 'text-red-500'}>
                                                        {item.totalWon >= 0 ? '+' : ''}${item.totalWon.toFixed(2)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-right flex flex-col items-end gap-1">
                                            <div className={`font-bold text-sm ${item.currentBalance >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                                                {item.currentBalance >= 0 ? '+' : ''}${item.currentBalance.toFixed(2)}
                                            </div>
                                            
                                            {/* Action Buttons */}
                                            {item.currentBalance < 0 && (
                                                /* I Owe Them */
                                                pendingBetPayments[`${currentUser.id}-${item.player!.id}`] > 0 ? (
                                                     <Badge variant="outline" className="text-[9px] px-1 h-5 bg-yellow-100 text-yellow-700 border-yellow-200">
                                                         Pending
                                                     </Badge>
                                                ) : (
                                                    <Button 
                                                        size="sm" 
                                                        variant="outline" 
                                                        className="h-6 px-2 text-[10px] border-red-500/30 hover:bg-red-500/20 text-red-500"
                                                        onClick={() => handlePayDebt(item.player!.id, Math.abs(item.currentBalance))}
                                                    >
                                                        Pay
                                                    </Button>
                                                )
                                            )}
                                            
                                            {item.currentBalance > 0 && (
                                                /* They Owe Me */
                                                pendingBetPayments[`${item.player!.id}-${currentUser.id}`] > 0 ? (
                                                    <Button 
                                                        size="sm" 
                                                        className="h-6 px-2 text-[10px] bg-green-600 hover:bg-green-700 text-white border-none animate-pulse"
                                                        onClick={() => handleConfirmBetPayment(item.player!.id, Math.abs(item.currentBalance))}
                                                    >
                                                        Confirm
                                                    </Button>
                                                ) : (
                                                    <div className="text-[10px] text-muted-foreground uppercase">Owes You</div>
                                                )
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="p-8 text-center text-muted-foreground italic text-sm">
                                No active betting history.
                            </div>
                        )}
                    </div>

                    {/* Column 2: The Tab (Manual Debts) */}
                    <div>
                        <div className="p-4 bg-muted/10 border-b border-border flex justify-between items-center">
                            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                                <DollarSign size={14} /> The Tab
                            </h3>
                            <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Select Expense Type</DialogTitle>
                                        <DialogDescription>
                                            What is this charge for? Select all that apply.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <div className="py-4 grid grid-cols-2 gap-4">
                                        {CATEGORIES.map(category => (
                                            <div key={category} className="flex items-center space-x-2">
                                                <Checkbox 
                                                    id={category} 
                                                    checked={selectedCategories.includes(category)}
                                                    onCheckedChange={() => toggleCategory(category)}
                                                />
                                                <Label htmlFor={category} className="cursor-pointer">{category}</Label>
                                            </div>
                                        ))}
                                    </div>
                                    <DialogFooter>
                                        <Button onClick={handleConfirmTab}>Confirm</Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                        
                        <div className="p-4 space-y-4">
                            {/* Add Tab Form */}
                            <div className="p-3 bg-secondary/20 rounded-lg border border-border space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="text-xs font-medium uppercase text-muted-foreground">Add to Tab</div>
                                </div>
                                
                                <div className="space-y-3">
                                    {/* Multi-Select Players */}
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="outline" className="w-full justify-between text-xs h-9">
                                                {selectedTabPlayers.length === 0 
                                                    ? "Select Players" 
                                                    : `${selectedTabPlayers.length} Player${selectedTabPlayers.length > 1 ? 's' : ''} Selected`}
                                                <ChevronDown size={14} className="opacity-50" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent className="w-56" align="start">
                                            {MOCK_PLAYERS.map(player => (
                                                <DropdownMenuItem 
                                                    key={player.id} 
                                                    onSelect={(e) => { e.preventDefault(); toggleTabPlayer(player.id); }}
                                                    className="flex items-center gap-2 cursor-pointer"
                                                >
                                                    <div className={`h-4 w-4 border rounded-sm flex items-center justify-center ${selectedTabPlayers.includes(player.id) ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground'}`}>
                                                        {selectedTabPlayers.includes(player.id) && <CheckCircle size={12} />}
                                                    </div>
                                                    <Avatar className="h-5 w-5">
                                                        <AvatarFallback className="text-[10px]">{player.avatar}</AvatarFallback>
                                                    </Avatar>
                                                    <span className="text-sm">{player.name}</span>
                                                </DropdownMenuItem>
                                            ))}
                                        </DropdownMenuContent>
                                    </DropdownMenu>

                                    {/* Amount Input */}
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <DollarSign size={14} className="absolute left-2.5 top-2.5 text-muted-foreground" />
                                            <Input
                                                type="number"
                                                placeholder="Total Amount"
                                                className="pl-8 h-9 text-sm"
                                                value={tabAmount}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    // Allow only numbers and up to 2 decimal places
                                                    if (val === '' || /^\d*\.?\d{0,2}$/.test(val)) {
                                                        setTabAmount(val);
                                                    }
                                                }}
                                                step="0.01"
                                            />
                                        </div>
                                        <Button size="sm" className="h-9 px-4" onClick={handleInitiateTab}>
                                            Add
                                        </Button>
                                    </div>
                                    
                                    {/* Summary Preview */}
                                    {selectedTabPlayers.length > 0 && tabAmount && !isNaN(parseFloat(tabAmount)) && (
                                        <div className="text-[10px] text-muted-foreground text-center bg-background/50 p-2 rounded">
                                            Splitting ${tabAmount} between {selectedTabPlayers.length} people 
                                            <br/>
                                            <span className="font-bold text-foreground">
                                                (${(parseFloat(tabAmount) / selectedTabPlayers.length).toFixed(2)} / person)
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Tab History List */}
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <h4 className="text-xs font-bold uppercase text-muted-foreground">Recent History</h4>
                                    <div className="flex bg-muted rounded p-0.5">
                                        <button 
                                            className={`px-2 py-0.5 text-[10px] rounded-sm transition-colors ${tabHistoryView === 'all' ? 'bg-background shadow-sm text-foreground font-bold' : 'text-muted-foreground hover:text-foreground'}`}
                                            onClick={() => setTabHistoryView('all')}
                                        >
                                            All
                                        </button>
                                        <button 
                                            className={`px-2 py-0.5 text-[10px] rounded-sm transition-colors ${tabHistoryView === 'mine' ? 'bg-background shadow-sm text-foreground font-bold' : 'text-muted-foreground hover:text-foreground'}`}
                                            onClick={() => setTabHistoryView('mine')}
                                        >
                                            My Tabs
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                    {tabTransactions
                                        .filter(t => tabHistoryView === 'all' ? true : (t.initiatorId === currentUser.id || t.involvedPlayerIds.includes(currentUser.id)))
                                        .map(t => {
                                            const isInitiator = t.initiatorId === currentUser.id;
                                            const initiator = MOCK_PLAYERS.find(p => p.id === t.initiatorId);
                                            
                                            return (
                                                <div key={t.id} className="p-2 rounded bg-muted/30 border border-border text-xs">
                                                    <div className="flex justify-between items-start mb-1">
                                                        <div className="font-bold flex items-center gap-1">
                                                            <Avatar className="h-4 w-4">
                                                                <AvatarFallback className="text-[8px] bg-primary text-primary-foreground">
                                                                    {initiator?.avatar}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            {isInitiator ? 'You' : initiator?.name} paid ${t.totalAmount}
                                                        </div>
                                                        <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                                                            <Clock size={8} />
                                                            {new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                        </div>
                                                    </div>
                                                    <div className="text-muted-foreground mb-1.5 line-clamp-1">
                                                        {t.categories.join(', ')}
                                                    </div>
                                                    <div className="flex flex-wrap gap-1">
                                                        {t.involvedPlayerIds.map(pid => {
                                                            const p = MOCK_PLAYERS.find(pl => pl.id === pid);
                                                            const isMe = pid === currentUser.id;
                                                            return (
                                                                <Badge key={pid} variant="outline" className={`text-[9px] px-1 py-0 h-4 ${isMe ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-background text-muted-foreground'}`}>
                                                                    {p?.name} (${t.amountPerPerson.toFixed(2)})
                                                                </Badge>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    {tabTransactions.length === 0 && (
                                        <div className="text-center py-4 text-muted-foreground italic text-xs">
                                            No tab history yet.
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Manual Debt Balances */}
                            <div className="space-y-4 pt-2 border-t border-border">
                                {/* I Owe */}
                                <div>
                                    <h4 className="text-xs font-bold uppercase text-red-500 mb-2">I Owe</h4>
                                    {Object.entries(manualDebts)
                                        .filter(([key, amount]) => key.startsWith(`${currentUser.id}-`) && amount > 0)
                                        .length > 0 ? (
                                        <div className="space-y-2">
                                            {Object.entries(manualDebts)
                                                .filter(([key, amount]) => key.startsWith(`${currentUser.id}-`) && amount > 0)
                                                .map(([key, amount]) => {
                                                    const targetId = key.split('-')[1];
                                                    const player = MOCK_PLAYERS.find(p => p.id === targetId);
                                                    const pendingAmount = pendingDebtPayments[key] || 0;
                                                    
                                                    return (
                                                        <div key={key} className="p-2 rounded bg-red-500/10 border border-red-500/20 flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <Avatar className="h-6 w-6">
                                                                    <AvatarFallback className="text-[10px]">{player?.avatar}</AvatarFallback>
                                                                </Avatar>
                                                                <div className="text-xs font-medium">{player?.name}</div>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-bold text-xs text-red-500">-${amount.toFixed(2)}</span>
                                                                {pendingAmount > 0 ? (
                                                                     <Badge variant="outline" className="text-[9px] px-1 h-5 bg-yellow-100 text-yellow-700 border-yellow-200">
                                                                         Pending Confirmation
                                                                     </Badge>
                                                                ) : (
                                                                    <Button 
                                                                        size="sm" 
                                                                        variant="outline" 
                                                                        className="h-6 px-2 text-[10px] border-red-500/30 hover:bg-red-500/20 text-red-500"
                                                                        onClick={() => handlePayTab(targetId, amount)}
                                                                    >
                                                                        Pay
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                    ) : (
                                        <div className="text-[10px] text-muted-foreground italic">No active debts.</div>
                                    )}
                                </div>

                                {/* Owes Me */}
                                <div>
                                    <h4 className="text-xs font-bold uppercase text-green-600 mb-2">Owes Me</h4>
                                    {Object.entries(manualDebts)
                                        .filter(([key, amount]) => key.endsWith(`-${currentUser.id}`) && amount > 0)
                                        .length > 0 ? (
                                        <div className="space-y-2">
                                            {Object.entries(manualDebts)
                                                .filter(([key, amount]) => key.endsWith(`-${currentUser.id}`) && amount > 0)
                                                .map(([key, amount]) => {
                                                    const debtorId = key.split('-')[0];
                                                    const player = MOCK_PLAYERS.find(p => p.id === debtorId);
                                                    const pendingAmount = pendingDebtPayments[key] || 0;
                                                    
                                                    return (
                                                        <div key={key} className="p-2 rounded bg-green-500/10 border border-green-500/20 flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <Avatar className="h-6 w-6">
                                                                    <AvatarFallback className="text-[10px]">{player?.avatar}</AvatarFallback>
                                                                </Avatar>
                                                                <div className="flex flex-col">
                                                                    <div className="text-xs font-medium">{player?.name}</div>
                                                                    {pendingAmount > 0 && (
                                                                        <span className="text-[10px] text-yellow-600 font-bold animate-pulse">
                                                                            Waiting for confirmation
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-bold text-xs text-green-600">+${amount.toFixed(2)}</span>
                                                                {pendingAmount > 0 && (
                                                                    <Button 
                                                                        size="sm" 
                                                                        className="h-6 px-2 text-[10px] bg-green-600 hover:bg-green-700 text-white"
                                                                        onClick={() => handleConfirmPayment(debtorId, pendingAmount)}
                                                                    >
                                                                        Confirm Pay (${pendingAmount})
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                    ) : (
                                        <div className="text-[10px] text-muted-foreground italic">No one owes you.</div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
        
      </div>
    </Layout>
  );
}
