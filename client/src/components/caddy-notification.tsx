import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useData, BetType } from '@/lib/dataContext';
import { useUser } from '@/lib/userContext';
import { generateCaddySuggestions, CaddySuggestion } from '@/lib/caddyEngine';
import { MOCK_COURSES } from '@/lib/mockData';
import { Check, X, Wallet, Bot } from 'lucide-react';
import { toast } from 'sonner';

export function CaddyNotificationManager() {
  const { currentUser } = useUser();
  const {
    scores,
    rounds,
    activeRoundId,
    roundStatus,
    players,
    funds,
    bettingState,
    playerHoles,
    placeBet,
    caddyEnabledMap,
  } = useData();

  const caddyEnabled = caddyEnabledMap[currentUser?.id] || false;

  const [queue, setQueue] = useState<CaddySuggestion[]>([]);
  const [activeSuggestion, setActiveSuggestion] = useState<CaddySuggestion | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const lastCheckRef = useRef<string>('');
  const checkIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const fundsTimerRef = useRef<NodeJS.Timeout | null>(null);

  const currentRound = rounds.find(r => r.id === activeRoundId);
  const course = currentRound ? MOCK_COURSES.find(c => c.id === currentRound.courseId) : null;

  const checkForSuggestions = useCallback(() => {
    if (!caddyEnabled || !currentUser || !activeRoundId || !course) return;
    if (roundStatus[activeRoundId] !== 'active') return;

    const roundBets = bettingState[activeRoundId]?.bets || [];

    const ctx = {
      currentUserId: currentUser.id,
      activeRoundId,
      scores,
      courseHoles: course.holes,
      players,
      funds,
      existingBets: roundBets.map(b => ({
        initiatorId: b.initiatorId,
        targetId: b.targetId,
        holeNumber: b.holeNumber,
        type: b.type,
        amount: b.amount,
        status: b.status,
      })),
      playerHoles,
      roundStatus: roundStatus[activeRoundId] || 'pending',
    };

    const fingerprint = JSON.stringify({
      scores: Object.keys(scores).filter(k => k.startsWith(activeRoundId)).sort().map(k => `${k}:${scores[k]}`),
      funds: funds[currentUser.id],
      bets: roundBets.length,
    });

    if (fingerprint === lastCheckRef.current) return;
    lastCheckRef.current = fingerprint;

    const suggestions = generateCaddySuggestions(ctx);

    const newSuggestions = suggestions.filter(s => {
      if (dismissed.has(s.id)) return false;
      const baseKey = s.type === 'funds' ? 'funds' : `${s.targetPlayerId}-${s.holeNumber}-${s.betType}`;
      return !dismissed.has(baseKey);
    });

    if (newSuggestions.length > 0) {
      setQueue(prev => {
        const existingIds = new Set(prev.map(p => p.type === 'funds' ? 'funds' : `${p.targetPlayerId}-${p.holeNumber}-${p.betType}`));
        const filtered = newSuggestions.filter(s => {
          const key = s.type === 'funds' ? 'funds' : `${s.targetPlayerId}-${s.holeNumber}-${s.betType}`;
          return !existingIds.has(key);
        });
        return [...prev, ...filtered];
      });
    }
  }, [caddyEnabled, currentUser, activeRoundId, course, roundStatus, scores, players, funds, bettingState, playerHoles, dismissed]);

  useEffect(() => {
    if (!caddyEnabled) {
      setQueue([]);
      setActiveSuggestion(null);
      return;
    }

    const timer = setTimeout(checkForSuggestions, 2000);
    checkIntervalRef.current = setInterval(checkForSuggestions, 15000);

    return () => {
      clearTimeout(timer);
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    };
  }, [caddyEnabled, checkForSuggestions]);

  const isHolePlayed = useCallback((suggestion: CaddySuggestion) => {
    if (suggestion.type !== 'bet' || !suggestion.holeNumber) return false;
    const userKey = `${activeRoundId}-${currentUser?.id}-${suggestion.holeNumber}`;
    if (scores[userKey] !== undefined) return true;
    if (suggestion.targetPlayerId) {
      const targetKey = `${activeRoundId}-${suggestion.targetPlayerId}-${suggestion.holeNumber}`;
      if (scores[targetKey] !== undefined) return true;
    }
    return false;
  }, [activeRoundId, currentUser, scores]);

  useEffect(() => {
    if (activeSuggestion) {
      if (isHolePlayed(activeSuggestion)) {
        setActiveSuggestion(null);
      }
    }
  }, [scores, activeSuggestion, isHolePlayed]);

  useEffect(() => {
    if (!activeSuggestion && queue.length > 0) {
      const next = queue[0];
      setQueue(prev => prev.slice(1));

      if (isHolePlayed(next)) {
        return;
      }

      setActiveSuggestion(next);

      if (next.type === 'funds') {
        fundsTimerRef.current = setTimeout(() => {
          setActiveSuggestion(prev => prev?.id === next.id ? null : prev);
        }, 10000);
      }
    }
  }, [activeSuggestion, queue, scores, activeRoundId, currentUser]);

  useEffect(() => {
    return () => {
      if (fundsTimerRef.current) clearTimeout(fundsTimerRef.current);
    };
  }, []);

  const handleAcceptBet = useCallback(async () => {
    if (!activeSuggestion || activeSuggestion.type !== 'bet' || !currentUser) return;

    const { targetPlayerId, holeNumber, betType, amount } = activeSuggestion;
    if (!targetPlayerId || !holeNumber || !betType || !amount) return;

    const result = await placeBet(activeRoundId, holeNumber, currentUser.id, targetPlayerId, amount, betType);
    if (result?.error === 'duplicate') {
      toast.error('You already have this bet');
    } else {
      toast.success(`Bet placed! $${amount} on Hole ${holeNumber}`);
    }

    const baseKey = `${targetPlayerId}-${holeNumber}-${betType}`;
    setDismissed(prev => new Set([...prev, activeSuggestion.id, baseKey]));
    setActiveSuggestion(null);
    if (fundsTimerRef.current) clearTimeout(fundsTimerRef.current);
  }, [activeSuggestion, currentUser, activeRoundId, placeBet]);

  const handleDismiss = useCallback(() => {
    if (!activeSuggestion) return;
    const baseKey = activeSuggestion.type === 'funds' ? 'funds' : `${activeSuggestion.targetPlayerId}-${activeSuggestion.holeNumber}-${activeSuggestion.betType}`;
    setDismissed(prev => new Set([...prev, activeSuggestion.id, baseKey]));
    setActiveSuggestion(null);
    if (fundsTimerRef.current) clearTimeout(fundsTimerRef.current);
  }, [activeSuggestion]);

  if (!activeSuggestion || !caddyEnabled) return null;

  return (
    <CaddyNotificationCard
      suggestion={activeSuggestion}
      onAccept={activeSuggestion.type === 'bet' ? handleAcceptBet : undefined}
      onDismiss={handleDismiss}
    />
  );
}

interface CaddyNotificationCardProps {
  suggestion: CaddySuggestion;
  onAccept?: () => void;
  onDismiss: () => void;
}

function CaddyNotificationCard({ suggestion, onAccept, onDismiss }: CaddyNotificationCardProps) {
  const [swipeY, setSwipeY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const startYRef = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => setIsVisible(true));
  }, []);

  const dismiss = useCallback(() => {
    setIsExiting(true);
    setTimeout(onDismiss, 300);
  }, [onDismiss]);

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const diff = e.touches[0].clientY - startYRef.current;
    if (diff > 0) {
      setSwipeY(diff);
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    if (swipeY > 60) {
      dismiss();
    } else {
      setSwipeY(0);
    }
  };

  const betTypeLabel = suggestion.betType === 'hole_score' ? 'Score' :
    suggestion.betType === 'closest_pin' ? 'CTP' :
    suggestion.betType === 'drive' ? 'Drive' :
    suggestion.betType === 'birdie' ? 'Birdie' :
    suggestion.betType === 'par' ? 'Par' :
    suggestion.betType === 'green' ? 'GIR' : '';

  return (
    <div
      className="fixed bottom-[72px] right-3 z-[9999] pointer-events-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div
        ref={cardRef}
        className={`pointer-events-auto w-[260px] transition-all ${isDragging ? '' : 'duration-300'} ${isExiting ? 'opacity-0 translate-y-full' : isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full'}`}
        style={{ transform: isDragging ? `translateY(${swipeY}px)` : undefined }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        data-testid="caddy-notification"
      >
        <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 px-3 py-1.5 flex items-center gap-1.5">
            <Bot size={12} className="text-white" />
            <span className="text-white font-semibold text-[10px] uppercase tracking-wider">Caddy</span>
            {suggestion.type === 'bet' && (
              <div className="ml-auto flex items-center gap-1">
                <span className="text-white/80 text-[10px] font-medium">
                  H{suggestion.holeNumber} · {betTypeLabel} · ${suggestion.amount}
                </span>
              </div>
            )}
          </div>

          <div className="px-3 py-2">
            <p className="text-xs text-slate-600 leading-snug line-clamp-2" data-testid="caddy-reasoning">
              {suggestion.reasoning}
            </p>

            <div className="mt-2 flex gap-1.5">
              {suggestion.type === 'bet' && onAccept && (
                <button
                  onClick={onAccept}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors active:scale-95"
                  data-testid="caddy-accept-bet"
                >
                  <Check size={13} />
                  <span className="text-xs">Send</span>
                </button>
              )}
              <button
                onClick={dismiss}
                className={`${suggestion.type === 'bet' ? 'flex-1' : 'w-full'} bg-red-50 hover:bg-red-100 text-red-500 font-bold py-1.5 rounded-lg flex items-center justify-center gap-1 transition-colors active:scale-95`}
                data-testid="caddy-dismiss"
              >
                <X size={13} />
                <span className="text-xs">{suggestion.type === 'funds' ? 'OK' : 'Reject'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
