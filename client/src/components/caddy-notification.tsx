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
    caddyEnabled,
  } = useData();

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
    if (diff < 0) {
      setSwipeY(diff);
    }
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
    if (swipeY < -60) {
      dismiss();
    } else {
      setSwipeY(0);
    }
  };

  const betTypeLabel = suggestion.betType === 'hole_score' ? 'Hole Score' :
    suggestion.betType === 'closest_pin' ? 'Closest to Pin' :
    suggestion.betType === 'drive' ? 'Longest Drive' :
    suggestion.betType === 'birdie' ? 'Birdie' :
    suggestion.betType === 'par' ? 'Par' :
    suggestion.betType === 'green' ? 'GIR' : '';

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[9999] flex justify-center px-4 pt-3 pointer-events-none"
      style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}
    >
      <div
        ref={cardRef}
        className={`pointer-events-auto w-full max-w-md transition-all ${isDragging ? '' : 'transition-transform duration-300'} ${isExiting ? 'opacity-0 -translate-y-full' : isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full'}`}
        style={{ transform: isDragging ? `translateY(${swipeY}px)` : undefined }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        data-testid="caddy-notification"
      >
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 px-4 py-2 flex items-center gap-2">
            <div className="bg-white/20 rounded-full p-1">
              <Bot size={14} className="text-white" />
            </div>
            <span className="text-white font-bold text-xs uppercase tracking-wider">Caddy Suggestion</span>
            <div className="ml-auto">
              <div className="w-8 h-1 bg-white/30 rounded-full mx-auto" />
            </div>
          </div>

          <div className="p-4">
            <p className="text-sm text-slate-700 leading-snug" data-testid="caddy-reasoning">
              {suggestion.reasoning}
            </p>

            {suggestion.type === 'bet' && (
              <div className="mt-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="bg-slate-100 text-slate-700 text-xs font-bold px-2 py-1 rounded-lg">
                    {betTypeLabel}
                  </span>
                  <span className="bg-slate-100 text-slate-700 text-xs font-bold px-2 py-1 rounded-lg">
                    Hole {suggestion.holeNumber}
                  </span>
                  <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-2 py-1 rounded-lg">
                    ${suggestion.amount}
                  </span>
                </div>
              </div>
            )}

            <div className="mt-3 flex gap-2">
              {suggestion.type === 'bet' && onAccept && (
                <button
                  onClick={onAccept}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors active:scale-95"
                  data-testid="caddy-accept-bet"
                >
                  <Check size={16} />
                  <span className="text-sm">Send Bet</span>
                </button>
              )}
              <button
                onClick={dismiss}
                className={`${suggestion.type === 'bet' ? 'flex-1' : 'w-full'} bg-red-50 hover:bg-red-100 text-red-600 font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors active:scale-95`}
                data-testid="caddy-dismiss"
              >
                <X size={16} />
                <span className="text-sm">{suggestion.type === 'funds' ? 'Dismiss' : 'Reject'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
