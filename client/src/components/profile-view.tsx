import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MOCK_SCORES, Player, MOCK_COURSES } from '@/lib/mockData';
import { ScoreSymbol } from '@/components/score-symbol';
import { TouchScroll } from '@/components/touch-scroll';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import PlayerAvatar from '@/components/player-avatar';
import { Camera, Save, Award, TrendingDown, Calendar, ChevronDown, ChevronRight, ShieldCheck, DollarSign, CheckCircle, Plus, Wallet, X, Clock, Users, UserPlus, Search, LogOut, Loader2, Check, History } from 'lucide-react';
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

function ProfileAvatar({ imgSrc, name, avatar }: { imgSrc?: string; name: string; avatar: string }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgLoaded(false);
    setImgError(false);
  }, [imgSrc]);

  return (
    <div className="h-28 w-28 rounded-full border-4 border-white/20 shadow-xl overflow-hidden bg-secondary flex items-center justify-center">
      {imgSrc && (
        <img
          src={imgSrc}
          alt={name}
          className="h-full w-full object-cover"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgError(true)}
          style={{ display: imgError ? 'none' : 'block' }}
        />
      )}
      {(!imgLoaded || imgError || !imgSrc) && (
        <span className="absolute text-primary text-3xl font-bold pointer-events-none">{avatar}</span>
      )}
    </div>
  );
}

export function ProfileView() {
  const { currentUser, authenticatedUser, setCurrentUser, isAdmin, logout } = useUser();
  const { teams, rounds, bettingState, settlements, payDebt, scores, funds, requestDeposit, deposits, confirmDeposit, manualDebts, addManualDebt, payManualDebt, lifetimeDeposits, tabTransactions, addTabTransaction, pendingDebtPayments, confirmDebtPayment, paymentHistory, pendingBetPayments, payBetDebt, confirmBetPayment, roundHistory, players, roundStatus } = useData();
  const [isEditing, setIsEditing] = useState(false);
  const [selectedProfileRound, setSelectedProfileRound] = useState<typeof rounds[0] | null>(null);
  const [showProfileRoundsModal, setShowProfileRoundsModal] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const saveStatusTimerRef = useRef<NodeJS.Timeout | null>(null);
  const saveVersionRef = useRef(0);
  const { toast } = useToast();
  
  const showEnlargedPhoto = useCallback((src: string | null, initials: string) => {
    const existing = document.getElementById('enlarged-photo-overlay');
    if (existing) existing.remove();
    const existingStyle = document.getElementById('enlarged-photo-style');
    if (existingStyle) existingStyle.remove();

    const style = document.createElement('style');
    style.id = 'enlarged-photo-style';
    style.textContent = `
      body > *:not(#enlarged-photo-overlay) { pointer-events: none !important; }
      #enlarged-photo-overlay, #enlarged-photo-overlay * { pointer-events: auto !important; }
    `;
    document.head.appendChild(style);

    let closing = false;
    const cleanup = () => {
      if (closing) return;
      closing = true;

      const blockEvent = (e: Event) => {
        e.stopPropagation();
        e.stopImmediatePropagation();
        e.preventDefault();
      };
      document.addEventListener('click', blockEvent, true);
      document.addEventListener('pointerdown', blockEvent, true);
      document.addEventListener('pointerup', blockEvent, true);
      document.addEventListener('mousedown', blockEvent, true);
      document.addEventListener('mouseup', blockEvent, true);

      overlay.style.display = 'none';

      setTimeout(() => {
        overlay.remove();
        style.remove();
        document.removeEventListener('click', blockEvent, true);
        document.removeEventListener('pointerdown', blockEvent, true);
        document.removeEventListener('pointerup', blockEvent, true);
        document.removeEventListener('mousedown', blockEvent, true);
        document.removeEventListener('mouseup', blockEvent, true);
      }, 500);
    };

    const overlay = document.createElement('div');
    overlay.id = 'enlarged-photo-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.85);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;';

    const closeBtn = document.createElement('button');
    closeBtn.style.cssText = 'position:fixed;top:24px;right:24px;z-index:1000000;color:white;background:rgba(255,255,255,0.2);border:none;border-radius:50%;width:48px;height:48px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:24px;-webkit-tap-highlight-color:transparent;';
    closeBtn.innerHTML = '✕';

    closeBtn.addEventListener('touchend', (e) => {
      e.stopPropagation();
      e.preventDefault();
      cleanup();
    }, { passive: false });
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      cleanup();
    });

    const showInitials = () => {
      const initialsDiv = document.createElement('div');
      initialsDiv.style.cssText = 'width:256px;height:256px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:hsl(142.1 76.2% 36.3%);box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);';
      const text = document.createElement('span');
      text.style.cssText = 'font-size:72px;font-weight:bold;color:white;';
      text.textContent = initials;
      initialsDiv.appendChild(text);
      overlay.appendChild(initialsDiv);
    };

    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = 'Profile photo';
      img.style.cssText = 'width:256px;height:256px;border-radius:50%;object-fit:cover;box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);';
      img.onerror = () => { img.remove(); showInitials(); };
      overlay.appendChild(img);
    } else {
      showInitials();
    }

    overlay.addEventListener('touchend', (e) => {
      if (e.target === overlay) { e.stopPropagation(); e.preventDefault(); cleanup(); }
    }, { passive: false });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) { e.stopPropagation(); e.preventDefault(); cleanup(); }
    });

    overlay.appendChild(closeBtn);
    document.body.appendChild(overlay);
  }, []);

  // Fund Adding State
  const [addFundsOpen, setAddFundsOpen] = useState(false);
  const [amountToAdd, setAmountToAdd] = useState('10');
  
  // Get pending deposits for current user
  const myPendingDeposits = deposits
    .filter(d => d.playerId === currentUser?.id && d.status === 'pending')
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
    name: currentUser?.name || '',
    handicap: currentUser?.handicap,
    email: currentUser?.email || '',
    image: currentUser?.image,
    username: currentUser?.username || `@${(currentUser?.name || '').replace(/\s+/g, '').toLowerCase()}`,
    venmoUsername: ''
  });

  // Load saved profile from database on mount
  useEffect(() => {
    if (!currentUser?.id) return;
    
    fetch(`/api/player-profiles/${currentUser.id}`)
      .then(res => {
        if (res.ok) return res.json();
        return null;
      })
      .then(savedProfile => {
        if (savedProfile) {
          const updatedData = {
            name: savedProfile.name || currentUser.name || '',
            handicap: savedProfile.handicap ?? currentUser.handicap,
            email: savedProfile.email || currentUser.email || '',
            image: savedProfile.image || currentUser.image,
            username: savedProfile.username || currentUser.username || `@${(currentUser.name || '').replace(/\s+/g, '').toLowerCase()}`,
            venmoUsername: savedProfile.venmoUsername || ''
          };
          setFormData(updatedData);
          setCurrentUser({
            ...currentUser,
            name: updatedData.name,
            handicap: updatedData.handicap,
            email: updatedData.email,
            image: updatedData.image,
            username: updatedData.username
          });
        }
      })
      .catch(err => console.error('Failed to load profile:', err));
  }, [currentUser?.id]);
  
  const currentFunds = funds[currentUser?.id || ''] || 0;
  const currentLifetimeDeposits = lifetimeDeposits[currentUser?.id || ''] || 0;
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
          player: players.find(p => p.id === d.playerId),
          status: d.status,
          raw: d
      })),
      ...tabTransactions.map(t => ({
          id: t.id,
          timestamp: t.timestamp,
          type: 'tab' as const,
          amount: t.totalAmount,
          player: players.find(p => p.id === t.initiatorId),
          description: `Tab (${t.categories.join(', ')})`,
          raw: t
      })),
      ...paymentHistory.map(p => ({
          id: p.id,
          timestamp: p.timestamp,
          type: 'payment' as const,
          amount: p.amount,
          player: players.find(pl => pl.id === p.fromId),
          target: players.find(pl => pl.id === p.toId),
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
      
      const names = selectedTabPlayers.map(id => players.find(p => p.id === id)?.name).join(', ');
      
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
    players.forEach(p => bettingPoints[p.id] = 0);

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
        const player = players.find(p => p.id === pid);
        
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
      payDebt(payerId, currentUser.id, amount);
      toast({
          title: "Debt Settled",
          description: `Marked ${amount} as paid from ${players.find(p => p.id === payerId)?.name}.`,
      });
  };

  useEffect(() => {
     setFormData({
      name: currentUser.name,
      handicap: currentUser.handicap,
      email: currentUser.email || '',
      image: currentUser.image,
      username: currentUser.username || `@${currentUser.name.replace(/\s+/g, '').toLowerCase()}`
     });
     // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  // Update form data when user switches (via context)
  const cancelPendingSaves = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (saveStatusTimerRef.current) {
      clearTimeout(saveStatusTimerRef.current);
      saveStatusTimerRef.current = null;
    }
    saveVersionRef.current++;
  }, []);

  const handleUserSwitch = (newUser: Player) => {
    cancelPendingSaves();
    setSaveStatus('idle');
    setCurrentUser(newUser);
    setIsEditing(false);
  };

  const saveProfile = useCallback(async (dataToSave: typeof formData, playerId: string, showToast = false) => {
    if (!playerId) return;
    const requestedUsername = dataToSave.username.startsWith('@') ? dataToSave.username : `@${dataToSave.username}`;
    
    const isDuplicate = players.some(p => 
        p.id !== playerId && 
        (p.username?.toLowerCase() === requestedUsername.toLowerCase())
    );

    if (isDuplicate) {
        if (showToast) {
          toast({
              title: "Username Taken",
              description: "This username is already in use by another player.",
              variant: "destructive"
          });
        }
        setSaveStatus('error');
        return;
    }

    const thisVersion = ++saveVersionRef.current;
    setSaveStatus('saving');
    try {
      const profileData = {
        playerId,
        name: dataToSave.name,
        handicap: dataToSave.handicap,
        email: dataToSave.email,
        image: dataToSave.image,
        username: requestedUsername,
        venmoUsername: dataToSave.venmoUsername || null
      };
      
      const response = await fetch('/api/player-profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileData)
      });

      const responseData = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(responseData?.message || responseData?.error || 'Failed to save profile');
      }

      if (saveVersionRef.current !== thisVersion) return;

      const player = players.find(p => p.id === playerId);
      if (player) {
        setCurrentUser({
          ...player,
          name: dataToSave.name,
          handicap: dataToSave.handicap,
          email: dataToSave.email,
          image: dataToSave.image,
          username: requestedUsername
        });
      }
      setSaveStatus('saved');
      saveStatusTimerRef.current = setTimeout(() => setSaveStatus('idle'), 3000);
      if (showToast) {
        toast({
          title: "Profile Updated",
          description: "Your profile details have been saved successfully.",
          duration: 3000,
        });
      }
    } catch (error: any) {
      if (saveVersionRef.current !== thisVersion) return;
      console.error('Error saving profile:', error);
      setSaveStatus('error');
      toast({
        title: "Save Failed",
        description: error?.message || "Could not save your profile. Please try again.",
        variant: "destructive"
      });
    }
  }, [setCurrentUser, toast]);

  const triggerAutoSave = useCallback((updatedFormData: typeof formData) => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    const playerId = currentUser?.id;
    if (!playerId) return;
    autoSaveTimerRef.current = setTimeout(() => {
      saveProfile(updatedFormData, playerId);
    }, 1500);
  }, [saveProfile, currentUser?.id]);

  useEffect(() => {
    return () => {
      cancelPendingSaves();
    };
  }, [currentUser?.id, cancelPendingSaves]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const updated = {
      ...formData,
      [name]: name === 'handicap' ? (value === '' ? undefined : parseFloat(value)) : value
    };
    setFormData(updated);
    triggerAutoSave(updated);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 400;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_SIZE) { height = height * MAX_SIZE / width; width = MAX_SIZE; }
        } else {
          if (height > MAX_SIZE) { width = width * MAX_SIZE / height; height = MAX_SIZE; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.8);
          const updated = { ...formData, image: compressed };
          setFormData(updated);
          if (currentUser?.id) saveProfile(updated, currentUser.id);
        }
      };
      const reader = new FileReader();
      reader.onloadend = () => { img.src = reader.result as string; };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    if (currentUser?.id) {
      await saveProfile(formData, currentUser.id, true);
    }
    setIsEditing(false);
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

  // --- New Stats Calculation (Round History Based) ---
  const myHistory = roundHistory[currentUser.id] || [];
  
  const getRoundDetails = (roundId: string) => {
    const round = rounds.find(r => r.id === roundId);
    if (!round) return null;
    const course = MOCK_COURSES.find(c => c.id === round.courseId);
    return { round, course };
  };

  const strokePlayHistory = myHistory.filter(h => {
    const details = getRoundDetails(h.roundId);
    return details?.round.gameType === 'Stroke Play';
  });

  const averageScore = strokePlayHistory.length > 0
    ? Math.round(strokePlayHistory.reduce((acc, curr) => acc + curr.totalScore, 0) / strokePlayHistory.length)
    : '-';

  const averageScoreToPar = strokePlayHistory.length > 0
    ? (() => {
        const totalDiff = strokePlayHistory.reduce((acc, h) => {
             const details = getRoundDetails(h.roundId);
             if (!details || !details.course) return acc;
             const coursePar = details.course.holes.reduce((sum, hole) => sum + hole.par, 0);
             return acc + (h.totalScore - coursePar);
        }, 0);
        const avg = Math.round(totalDiff / strokePlayHistory.length);
        return avg > 0 ? `+${avg}` : avg === 0 ? 'E' : `${avg}`;
    })()
    : '-';

  const roundsPlayed = myHistory.length;

  const playerRoundsList = rounds.filter(r => {
    if (r.playerIds?.includes(currentUser.id)) return true;
    const hasScores = MOCK_COURSES.find(c => c.id === r.courseId)?.holes.some(h => 
      scores[`${r.id}-${currentUser.id}-${h.number}`] !== undefined
    );
    return hasScores;
  }).sort((a, b) => {
    const statusOrder = { completed: 0, active: 1, pending: 2 } as Record<string, number>;
    const sa = statusOrder[roundStatus[a.id]] ?? 2;
    const sb = statusOrder[roundStatus[b.id]] ?? 2;
    return sa - sb;
  });

  // --- Individual Score Calculation ---
  const captainsChoiceCourseIds = rounds
    .filter(r => r.gameType === 'Captains Choice')
    .map(r => r.courseId);

  const individualTotalStrokes = MOCK_SCORES
    .filter(s => s.playerId === currentUser.id && !captainsChoiceCourseIds.includes(s.courseId || ''))
    .reduce((sum, s) => sum + s.strokes, 0);

  // --- Squad Logic ---
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingFriend, setViewingFriend] = useState<Player | null>(null);

  // Helper function to calculate stats for any player
  const getPlayerStats = (playerId: string) => {
    const playerHistory = roundHistory[playerId] || [];
    
    const strokePlayHistoryForPlayer = playerHistory.filter(h => {
      const details = getRoundDetails(h.roundId);
      return details?.round.gameType === 'Stroke Play';
    });

    const avgScore = strokePlayHistoryForPlayer.length > 0
      ? Math.round(strokePlayHistoryForPlayer.reduce((acc, curr) => acc + curr.totalScore, 0) / strokePlayHistoryForPlayer.length)
      : '-';

    const avgScoreToPar = strokePlayHistoryForPlayer.length > 0
      ? (() => {
          const totalDiff = strokePlayHistoryForPlayer.reduce((acc, h) => {
               const details = getRoundDetails(h.roundId);
               if (!details || !details.course) return acc;
               const coursePar = details.course.holes.reduce((sum, hole) => sum + hole.par, 0);
               return acc + (h.totalScore - coursePar);
          }, 0);
          const avg = Math.round(totalDiff / strokePlayHistoryForPlayer.length);
          return avg > 0 ? `+${avg}` : avg === 0 ? 'E' : `${avg}`;
      })()
      : '-';

    const numRoundsPlayed = playerHistory.length;

    return { avgScore, avgScoreToPar, numRoundsPlayed };
  };
  
  const squadMembers = (currentUser.squad || []).map(id => players.find(p => p.id === id)).filter(Boolean) as Player[];
  
  const availablePlayers = players.filter(p => 
      p.id !== currentUser.id && 
      !(currentUser.squad || []).includes(p.id) &&
      p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddToSquad = (playerId: string) => {
      const currentSquad = currentUser.squad || [];
      const newSquad = [...currentSquad, playerId];
      
      setCurrentUser({
          ...currentUser,
          squad: newSquad
      });
      
      toast({
          title: "Friends Updated",
          description: `${players.find(p => p.id === playerId)?.name} added to your friends.`,
      });
      setInviteDialogOpen(false);
      setSearchQuery('');
  };

  const handleRemoveFromSquad = (playerId: string) => {
      const currentSquad = currentUser.squad || [];
      const newSquad = currentSquad.filter(id => id !== playerId);
      
      setCurrentUser({
          ...currentUser,
          squad: newSquad
      });
      
      toast({
          title: "Friends Updated",
          description: "Player removed from your friends.",
      });
  };

  // Guard: If no user is logged in, show loading state
  if (!currentUser) {
    return (
      <div className="p-4 text-center text-muted-foreground">
        Loading profile...
      </div>
    );
  }

  return (
    // <Layout>
      <div className="p-1 max-h-[80vh] overflow-y-auto">
        <div className="mb-4 flex justify-between items-center">
           <div>
             <h1 className="text-3xl font-serif font-bold text-primary mb-1">My Profile</h1>
             
             {/* User Switcher - Admin Only */}
             {isAdmin && (
               <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                     <button className="text-xs text-muted-foreground flex items-center hover:text-primary transition-colors">
                        Viewing as: {currentUser.name} {currentUser.id !== authenticatedUser?.id && <span className="ml-1 text-primary">(switched)</span>} <ChevronDown size={12} className="ml-1" />
                     </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                     {players.map(p => (
                        <DropdownMenuItem key={p.id} onClick={() => handleUserSwitch(p)}>
                           {p.name} {p.id === '1' && <ShieldCheck size={12} className="ml-1 text-primary" />}
                           {p.id === currentUser.id && <span className="ml-2 text-xs text-muted-foreground">(current)</span>}
                        </DropdownMenuItem>
                     ))}
                  </DropdownMenuContent>
               </DropdownMenu>
             )}
           </div>

           <Button variant="outline" onClick={() => setIsEditing(!isEditing)} className="mr-8">
             {isEditing ? 'Cancel' : 'Edit Profile'}
           </Button>
        </div>

        {/* Profile Header / Card */}
        <Card className="overflow-hidden border-none shadow-lg bg-gradient-to-br from-primary to-primary/80 text-primary-foreground mb-8">
          <CardContent className="p-6 flex flex-col items-center text-center pt-10 relative">
            
            {/* Admin Badge & Logout */}
            <div className="absolute top-4 right-4 flex items-center gap-2">
              {isAdmin && (
                <div className="bg-white/20 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                  <ShieldCheck size={10} /> Admin
                </div>
              )}
              <button
                onClick={logout}
                data-testid="button-logout"
                className="bg-white/20 hover:bg-white/30 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest flex items-center gap-1 transition-colors"
              >
                <LogOut size={10} /> Logout
              </button>
            </div>

            {/* Avatar Upload */}
            <div className="relative group mb-4">
              <div 
                className={!isEditing ? 'cursor-pointer' : ''}
                onClick={() => {
                  if (!isEditing) {
                    showEnlargedPhoto(
                      formData.image ? `/api/player-image/${currentUser.id}` : null,
                      currentUser.avatar || currentUser.name.substring(0, 2).toUpperCase()
                    );
                  }
                }}
              >
                <ProfileAvatar 
                  imgSrc={isEditing ? formData.image : `/api/player-image/${currentUser.id}`}
                  name={currentUser.name}
                  avatar={currentUser.avatar}
                />
              </div>
              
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
              <div className="w-full max-w-xs space-y-4 mt-2 z-10 relative">
                <div className="space-y-1">
                  <Label htmlFor="name" className="text-primary-foreground/80 text-xs uppercase tracking-wider">Name</Label>
                  <Input 
                    id="name" 
                    name="name" 
                    value={formData.name} 
                    onChange={handleInputChange} 
                    className="bg-black/20 border-white/20 text-white placeholder:text-white/50 text-center font-bold focus:bg-black/30 transition-colors"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="handicap" className="text-primary-foreground/80 text-xs uppercase tracking-wider">Handicap</Label>
                  <Input 
                    id="handicap" 
                    name="handicap" 
                    type="number"
                    step="0.1"
                    value={formData.handicap ?? ''} 
                    onChange={handleInputChange}
                    placeholder="Enter handicap"
                    className="bg-black/20 border-white/20 text-white placeholder:text-white/50 text-center font-bold focus:bg-black/30 transition-colors"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="venmoUsername" className="text-primary-foreground/80 text-xs uppercase tracking-wider">Venmo Username</Label>
                  <Input 
                    id="venmoUsername" 
                    name="venmoUsername" 
                    value={formData.venmoUsername || ''} 
                    onChange={handleInputChange}
                    placeholder="@your-venmo"
                    className="bg-black/20 border-white/20 text-white placeholder:text-white/50 text-center font-bold focus:bg-black/30 transition-colors"
                    autoComplete="off"
                    autoCapitalize="none"
                    data-testid="input-venmo-username"
                  />
                </div>
                {saveStatus === 'saving' && (
                  <div className="flex items-center justify-center gap-2 text-white/80 text-sm mt-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                  </div>
                )}
                {saveStatus === 'saved' && (
                  <div className="flex items-center justify-center gap-2 text-green-300 text-sm mt-2">
                    <Check className="h-4 w-4" /> Saved
                  </div>
                )}
                {saveStatus === 'error' && (
                  <div className="flex items-center justify-center gap-2 text-red-300 text-sm mt-2">
                    <X className="h-4 w-4" /> Save failed - tap below to retry
                  </div>
                )}
                <Button onClick={handleSave} className="w-full bg-white text-primary hover:bg-white/90 font-bold mt-4 shadow-md" data-testid="button-save-profile">
                  <Save className="mr-2 h-4 w-4" /> Save & Close
                </Button>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-bold mb-1">{currentUser.name}</h2>
                <div className="bg-white/20 px-3 py-1 rounded-full inline-block">
                  <p className="text-sm font-bold text-white tracking-wide">HCP {currentUser.handicap !== undefined ? currentUser.handicap : 'N/A'}</p>
                </div>
                {formData.venmoUsername && (
                  <div className="bg-[#008CFF]/30 px-3 py-1 rounded-full inline-block mt-1">
                    <p className="text-sm font-bold text-white tracking-wide" data-testid="text-venmo-display">Venmo: @{formData.venmoUsername.replace(/^@/, '')}</p>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Round History Section */}
        {(() => {
          const completedRoundsForProfile = rounds.filter(r => roundStatus[r.id] === 'completed');
          const getPlayerTotal = (roundId: string, playerId: string) => {
            let total = 0;
            let hasAny = false;
            for (let h = 1; h <= 18; h++) {
              const s = scores[`${roundId}-${playerId}-${h}`];
              if (s !== undefined) { total += s; hasAny = true; }
            }
            return hasAny ? total : 0;
          };
          const getCoursePar = (courseId: string) => {
            const course = MOCK_COURSES.find(c => c.id === courseId);
            if (!course) return 72;
            return course.holes.reduce((sum, h) => sum + h.par, 0);
          };
          return completedRoundsForProfile.length > 0 ? (
            <Card className="overflow-hidden border-border shadow-sm mb-8">
              <CardContent className="p-0">
                <div className="bg-primary p-3 flex justify-between items-center text-primary-foreground">
                  <div className="font-bold text-sm">Round History</div>
                  <button
                    onClick={() => setShowProfileRoundsModal(true)}
                    className="text-sm font-medium text-primary-foreground/90 hover:text-primary-foreground transition-colors"
                    data-testid="button-profile-show-all-rounds"
                  >
                    Show all
                  </button>
                </div>
                <div className="divide-y divide-border bg-card">
                  {completedRoundsForProfile.map(round => {
                    const courseName = MOCK_COURSES.find(c => c.id === round.courseId)?.name || round.courseId;
                    const myTotal = currentUser ? getPlayerTotal(round.id, currentUser.id) : 0;
                    const par = getCoursePar(round.courseId);
                    const diff = myTotal - par;
                    const diffStr = diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
                    return (
                      <div key={round.id} className="p-3 flex justify-between items-center hover:bg-muted/20 transition-colors cursor-pointer" onClick={() => setSelectedProfileRound(round)} data-testid={`profile-history-${round.id}`}>
                        <div>
                          <div className="font-bold text-sm">{courseName}</div>
                          <div className="text-xs text-muted-foreground">{round.gameType}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          {myTotal > 0 && (
                            <div className="text-right">
                              <div className="font-bold text-sm">{myTotal}</div>
                              <div className={`text-xs font-medium ${diff < 0 ? "text-red-500" : diff > 0 ? "text-blue-600" : "text-muted-foreground"}`}>{diffStr}</div>
                            </div>
                          )}
                          <ChevronDown size={14} className="text-muted-foreground rotate-[-90deg]" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ) : null;
        })()}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4 mb-8">
           <Card className="bg-card border-border shadow-sm">
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <Award size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{averageScore}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Avg Score</p>
             </CardContent>
           </Card>
           <Card className="bg-card border-border shadow-sm">
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <TrendingDown size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{averageScoreToPar}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Avg to Par</p>
             </CardContent>
           </Card>
           <Card 
             className="col-span-2 bg-card border-border shadow-sm cursor-pointer hover:shadow-md transition-all active:scale-[0.98]"
             onClick={() => setShowProfileRoundsModal(true)}
             data-testid="card-rounds-played"
           >
             <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="h-10 w-10 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                   <Calendar size={20} />
                </div>
                <p className="text-2xl font-bold text-foreground">{roundsPlayed}</p>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Rounds Played</p>
             </CardContent>
           </Card>
        </div>

        {/* Squad Section */}
        <div className="mb-24">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                    <Users className="text-primary" size={24} />
                    Friends
                </h2>
                <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
                    <DialogTrigger asChild>
                        <Button size="sm" className="h-8 rounded-full bg-primary text-primary-foreground text-xs font-bold shadow-md hover:bg-primary/90">
                            <UserPlus size={14} className="mr-1" /> Add Friend
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md bg-card border-border">
                        <DialogHeader>
                            <DialogTitle>Add to Friends</DialogTitle>
                            <DialogDescription>
                                Search for players to invite to your friends list.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="py-4">
                            <div className="relative mb-4">
                                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search by name..."
                                    className="pl-9"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                                {availablePlayers.length === 0 ? (
                                    <p className="text-center text-muted-foreground text-sm py-8">No players found.</p>
                                ) : (
                                    availablePlayers.map(player => (
                                        <div key={player.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors border border-transparent hover:border-border/50">
                                            <div className="flex items-center gap-3">
                                                <PlayerAvatar playerId={player.id} name={player.name} avatar={player.avatar} image={player.image} size="lg" className="border border-border" />
                                                <div>
                                                    <p className="font-bold text-sm text-foreground">{player.name}</p>
                                                </div>
                                            </div>
                                            <Button size="sm" variant="secondary" onClick={() => handleAddToSquad(player.id)} className="h-8 text-xs font-bold">
                                                Add
                                            </Button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid grid-cols-1 gap-3">
                {squadMembers.length === 0 ? (
                    <div className="text-center py-8 bg-muted/20 rounded-xl border border-dashed border-border">
                        <Users className="h-10 w-10 text-muted-foreground/30 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground font-medium">Your squad is empty.</p>
                        <p className="text-xs text-muted-foreground/70 mb-4">Invite friends to track stats together.</p>
                        <Button variant="outline" size="sm" onClick={() => setInviteDialogOpen(true)}>Find Players</Button>
                    </div>
                ) : (
                    squadMembers.map(member => (
                        <div 
                            key={member.id} 
                            className="bg-card p-3 rounded-xl border border-border shadow-sm flex items-center justify-between group cursor-pointer hover:border-primary/50 transition-colors"
                            onClick={() => setViewingFriend(member)}
                        >
                            <div className="flex items-center gap-3">
                                <PlayerAvatar playerId={member.id} name={member.name} avatar={member.avatar} image={member.image} size="lg" className="h-12 w-12 border-2 border-white shadow-sm bg-primary/10 text-primary" />
                                <div>
                                    <p className="font-bold text-foreground leading-tight">{member.name}</p>
                                    <div className="flex items-center gap-2 mt-1">
                                         <Badge variant="outline" className="text-[10px] h-4 px-1 py-0 border-primary/20 text-primary bg-primary/5">
                                            HCP {member.handicap ?? 'N/A'}
                                         </Badge>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>

        {/* Friend Profile Dialog */}
        <Dialog open={viewingFriend !== null} onOpenChange={(open) => !open && setViewingFriend(null)}>
          <DialogContent className="sm:max-w-md bg-card border-border">
            <DialogHeader>
              <DialogTitle className="sr-only">Player Profile</DialogTitle>
            </DialogHeader>
            {viewingFriend && (() => {
              const friendStats = getPlayerStats(viewingFriend.id);
              return (
                <div className="space-y-4">
                  <Card className="overflow-hidden border-none shadow-lg bg-gradient-to-br from-primary to-primary/80 text-primary-foreground">
                    <CardContent className="p-6 flex flex-col items-center text-center">
                      <div 
                        className="cursor-pointer"
                        onClick={() => {
                          showEnlargedPhoto(
                            viewingFriend.image ? `/api/player-image/${viewingFriend.id}` : null,
                            viewingFriend.avatar || viewingFriend.name.substring(0, 2).toUpperCase()
                          );
                        }}
                      >
                        <PlayerAvatar playerId={viewingFriend.id} name={viewingFriend.name} avatar={viewingFriend.avatar} image={viewingFriend.image} size="xl" className="h-24 w-24 border-4 border-white/20 shadow-xl mb-4 text-2xl" />
                      </div>
                      <h2 className="text-2xl font-bold mb-1">{viewingFriend.name}</h2>
                      <div className="bg-white/20 px-3 py-1 rounded-full inline-block">
                        <p className="text-sm font-bold text-white tracking-wide">HCP {viewingFriend.handicap ?? 'N/A'}</p>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="grid grid-cols-2 gap-3">
                    <Card className="bg-card border-border shadow-sm">
                      <CardContent className="p-3 flex flex-col items-center text-center">
                        <div className="h-8 w-8 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                          <Award size={16} />
                        </div>
                        <p className="text-xl font-bold text-foreground">{friendStats.avgScore}</p>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Avg Score</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-card border-border shadow-sm">
                      <CardContent className="p-3 flex flex-col items-center text-center">
                        <div className="h-8 w-8 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                          <TrendingDown size={16} />
                        </div>
                        <p className="text-xl font-bold text-foreground">{friendStats.avgScoreToPar}</p>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Avg to Par</p>
                      </CardContent>
                    </Card>
                    <Card className="col-span-2 bg-card border-border shadow-sm">
                      <CardContent className="p-3 flex flex-col items-center text-center">
                        <div className="h-8 w-8 rounded-full bg-secondary/30 flex items-center justify-center text-primary mb-2">
                          <Calendar size={16} />
                        </div>
                        <p className="text-xl font-bold text-foreground">{friendStats.numRoundsPlayed}</p>
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Rounds Played</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>

        {/* All Rounds Modal */}
        {showProfileRoundsModal && (
          <div className="fixed inset-0 z-50" style={{ touchAction: 'auto' }}>
            <div className="absolute inset-0 bg-black/80 animate-in fade-in-0" onClick={() => setShowProfileRoundsModal(false)} />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-lg bg-background rounded-lg shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95">
              <div className="flex flex-col max-h-[85vh]">
                <div className="bg-primary p-4 text-primary-foreground shrink-0 relative flex items-center justify-between">
                  <div>
                    <h2 className="font-serif font-bold text-lg">All Rounds</h2>
                    <div className="text-xs opacity-80">{playerRoundsList.length} round{playerRoundsList.length !== 1 ? 's' : ''}</div>
                  </div>
                  <button onClick={() => setShowProfileRoundsModal(false)} className="text-primary-foreground/70 hover:text-primary-foreground p-1">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-border bg-card">
                  {playerRoundsList.length > 0 ? (
                    playerRoundsList.map(round => {
                      const course = MOCK_COURSES.find(c => c.id === round.courseId);
                      const courseName = course?.name || round.courseId;
                      const par = course ? course.holes.reduce((s, h) => s + h.par, 0) : 72;
                      let myTotal = 0;
                      let hasScore = false;
                      if (course) {
                        course.holes.forEach(h => {
                          const s = scores[`${round.id}-${currentUser.id}-${h.number}`];
                          if (s !== undefined) { myTotal += s; hasScore = true; }
                        });
                      }
                      const diff = myTotal - par;
                      const diffStr = diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
                      const status = roundStatus[round.id];
                      return (
                        <div
                          key={round.id}
                          className="p-4 flex justify-between items-center hover:bg-muted/30 transition-colors cursor-pointer"
                          onClick={() => {
                            setShowProfileRoundsModal(false);
                            setSelectedProfileRound(round);
                          }}
                          data-testid={`profile-rounds-${round.id}`}
                        >
                          <div>
                            <div className="font-bold text-sm">{courseName}</div>
                            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                              <Calendar size={10} />
                              <span>{round.gameType}</span>
                              {status && status !== 'completed' && (
                                <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  status === 'active' ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"
                                }`}>
                                  {status === 'active' ? 'In Progress' : 'Pending'}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="text-right flex items-center gap-2">
                            {hasScore && myTotal > 0 && (
                              <div>
                                <div className="font-bold text-sm">{myTotal}</div>
                                <div className={`text-xs font-medium ${diff < 0 ? "text-red-500" : diff > 0 ? "text-blue-600" : "text-muted-foreground"}`}>{diffStr}</div>
                              </div>
                            )}
                            <ChevronRight size={16} className="text-muted-foreground" />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-8 flex flex-col items-center justify-center text-center space-y-2">
                      <div className="bg-secondary/50 p-3 rounded-full">
                        <History className="w-6 h-6 text-muted-foreground opacity-50" />
                      </div>
                      <p className="text-sm font-medium text-muted-foreground">No rounds yet</p>
                      <p className="text-xs text-muted-foreground/70">Play a round to see it here.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Round History Scorecard - Custom Modal (no Radix Dialog to block scrolling) */}
        {selectedProfileRound && (() => {
          const course = MOCK_COURSES.find(c => c.id === selectedProfileRound.courseId);
          if (!course) return null;
          const roundPlayers = selectedProfileRound.playerIds?.length
            ? players.filter(p => selectedProfileRound.playerIds!.includes(p.id))
            : players;
          const totalPar = course.holes.reduce((s, h) => s + h.par, 0);

          return (
            <div className="fixed inset-0 z-50" style={{ touchAction: 'auto' }}>
              <div className="absolute inset-0 bg-black/80 animate-in fade-in-0" onClick={() => setSelectedProfileRound(null)} />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-lg bg-background rounded-lg shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95">
                <div className="flex flex-col max-h-[85vh]">
                  <div className="bg-emerald-700 p-4 text-white shrink-0 relative">
                    <h2 className="font-serif font-bold text-lg text-white">{course.name}</h2>
                    <p className="text-xs text-white/80 flex items-center gap-2">
                      <span>{selectedProfileRound.gameType}</span>
                      <span>•</span>
                      <span>Par {totalPar}</span>
                    </p>
                    <button onClick={() => setSelectedProfileRound(null)} className="absolute right-3 top-3 text-white/70 hover:text-white p-1">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-3">
                    {roundPlayers.map(player => {
                      let roundTotal = 0;
                      let roundScoreToPar = 0;
                      let holesPlayedInRound = 0;

                      course.holes.forEach(h => {
                        const score = scores[`${selectedProfileRound.id}-${player.id}-${h.number}`];
                        if (score !== undefined) {
                          roundTotal += score;
                          roundScoreToPar += (score - h.par);
                          holesPlayedInRound++;
                        }
                      });

                      const scoreToParDisplay = holesPlayedInRound === 0 ? '-' : (roundScoreToPar === 0 ? 'E' : (roundScoreToPar > 0 ? `+${roundScoreToPar}` : roundScoreToPar));

                      return (
                        <div key={player.id} className="space-y-1.5">
                          <div className="flex items-center justify-between px-1">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                                {player.name.split(' ').map(w => w[0]).join('')}
                              </div>
                              <span className="text-xs font-bold">{player.name}</span>
                            </div>
                            <span className={`text-xs font-bold ${roundScoreToPar < 0 ? "text-red-500" : roundScoreToPar > 0 ? "text-foreground" : "text-muted-foreground"}`}>
                              {scoreToParDisplay}
                            </span>
                          </div>
                          <div className="bg-green-50 border border-green-200 p-2 rounded-lg">
                            <div className="flex items-center">
                              <div className="flex flex-col justify-center items-center px-3 border-r border-green-200 shrink-0 min-w-[60px]">
                                <span className="text-[10px] text-green-800 font-semibold uppercase tracking-wider">Score</span>
                                <span className="text-lg font-bold text-foreground">
                                  {roundTotal > 0 ? roundTotal : '-'}
                                </span>
                              </div>
                              <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden no-scrollbar pl-3 py-1" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x' }}>
                                <div className="flex gap-1.5 pr-2 py-1 w-max">
                                  {course.holes.map((h) => {
                                    const score = scores[`${selectedProfileRound.id}-${player.id}-${h.number}`];
                                    let bgClass = "bg-white/60 border-transparent";
                                    let textClass = "text-muted-foreground";
                                    let borderClass = "";

                                    if (score !== undefined) {
                                      const diff = score - h.par;
                                      if (diff < 0) { bgClass = "bg-red-100"; borderClass = "border-red-200"; textClass = "text-red-700 font-bold"; }
                                      else if (diff > 0) { bgClass = "bg-slate-100"; borderClass = "border-slate-200"; textClass = "text-slate-700 font-bold"; }
                                      else { bgClass = "bg-white"; borderClass = "border-border"; textClass = "text-foreground font-bold"; }
                                    }

                                    return (
                                      <div
                                        key={h.number}
                                        className={`flex flex-col items-center justify-center w-8 h-10 rounded border text-xs transition-all ${bgClass} ${borderClass || "border-transparent"}`}
                                      >
                                        <span className="text-[8px] text-muted-foreground uppercase opacity-70">{h.number}</span>
                                        {score !== undefined ? (
                                          <ScoreSymbol score={score} par={h.par} textClassName={textClass} />
                                        ) : (
                                          <span className={textClass}>-</span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      </div>
  );
}
