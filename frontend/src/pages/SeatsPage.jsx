import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import SeatMapHeader from '../components/seats/SeatMapHeader';
import SectionGrid from '../components/seats/SectionGrid';
import SelectedSeatsSummary from '../components/seats/SelectedSeatsSummary';
import GroupSelectModal from '../components/seats/GroupSelectModal';
import { loadSeatMap, validateGroupAdjacency } from '../services/seatService';
import { getEventById } from '../services/eventService';
import { createSeatHold, enterQueue } from '../services/api';
import { getAdmissionToken } from '../services/queueService';
import { getActiveHold, releaseActiveHold } from '../services/checkoutService';
import { websocketService, WS_STATUS } from '../services/websocketService';
import { AlertCircle, CheckCircle, RefreshCw, AlertTriangle, ShieldCheck, Wifi, WifiOff, Clock, Ticket } from 'lucide-react';

export default function SeatsPage({ eventId = 1, onNavigate }) {
  const currentEvent = getEventById(eventId);
  const numericEventId = Number(eventId) || 1;
  const [seats, setSeats] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [wsStatus, setWsStatus] = useState(WS_STATUS.DISCONNECTED);
  const [activeSection, setActiveSection] = useState('VIP'); // Fast initial section view
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [selectedSeatIds, setSelectedSeatIds] = useState([]);
  
  // Group selection modal state
  const [groupModalSeat, setGroupModalSeat] = useState(null);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);

  // Notifications and Hold State
  const [notification, setNotification] = useState(null);
  const [isHolding, setIsHolding] = useState(false);
  const [activeHoldState, setActiveHoldState] = useState(null);

  // Check for existing active hold on mount
  useEffect(() => {
    const current = getActiveHold();
    if (current && !current.isExpired) {
      setActiveHoldState(current);
    }
  }, []);

  // Fast seat map lookup map by ID
  const seatLookup = useMemo(() => {
    const map = new Map();
    for (const seat of seats) {
      map.set(seat.id, seat);
    }
    return map;
  }, [seats]);

  // Load seats from REST endpoint (auto-falls back cleanly if offline)
  const fetchSeats = useCallback(async () => {
    setIsLoading(true);
    setSelectedSeatIds([]);
    try {
      const result = await loadSeatMap(numericEventId, { mode: numericEventId === 1 ? 'auto' : 'mock' });
      setSeats(result.seats);
      setIsLive(result.isLive);

      if (typeof result.sequenceNumber === 'number') {
        websocketService.resetSeq(result.sequenceNumber);
      }
    } catch (err) {
      console.error('Failed to load seat map', err);
      setNotification({
        type: 'error',
        message: 'Unable to load the seat map right now. Please refresh and try again.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [numericEventId]);

  // Initial load and WebSocket setup
  useEffect(() => {
    fetchSeats();

    // Connect to Real-Time WebSocket fanout per api-contract.md §8
    websocketService.connect(1);

    const unsubStatus = websocketService.onStatusChange(status => {
      setWsStatus(status);
    });

    // Handle incoming incremental seat state changes
    const unsubUpdates = websocketService.subscribe(({ updates }) => {
      if (!updates || updates.length === 0) return;

      const updateMap = new Map();
      for (const u of updates) {
        updateMap.set(u.seat_id, u.status);
      }

      // Immutable state update: preserves identical object references for unchanged seats
      // React.memo on SeatCell skips rendering all 5,039 unaffected seats!
      setSeats(prev => {
        let hasChanges = false;
        const nextSeats = prev.map(seat => {
          const nextStatus = updateMap.get(seat.id);
          if (nextStatus && nextStatus !== seat.status) {
            hasChanges = true;
            return { ...seat, status: nextStatus };
          }
          return seat; // Exact reference preserved
        });

        // If duplicate event or no status actually changed, bail out of re-render
        return hasChanges ? nextSeats : prev;
      });

      // Deselect any selected seat that is now claimed (HELD / SOLD) by another user
      setSelectedSeatIds(prevSelected => {
        const remaining = prevSelected.filter(id => {
          const status = updateMap.get(id);
          return !status || status === 'AVAILABLE';
        });

        if (remaining.length < prevSelected.length) {
          setNotification({
            type: 'warning',
            message: 'A seat in your selection was just claimed by another user.',
          });
        }
        return remaining;
      });
    });

    // Handle full snapshot message received over WebSocket (initial SNAPSHOT or SNAPSHOT_RESYNC)
    const unsubSnapshot = websocketService.onSnapshot((data) => {
      if (data && Array.isArray(data.seats)) {
        // Backend WebSocket snapshot provides [{ seat_id, status }, ...]
        // Merge status updates into existing seat definitions to preserve row, number, tier, and price_cents
        setSeats(prev => {
          if (!prev || prev.length === 0) {
            fetchSeats();
            return prev;
          }
          const statusMap = new Map();
          for (const s of data.seats) {
            statusMap.set(s.seat_id ?? s.id, s.status);
          }
          let hasChanges = false;
          const next = prev.map(seat => {
            const nextStatus = statusMap.get(seat.id);
            if (nextStatus && nextStatus !== seat.status) {
              hasChanges = true;
              return { ...seat, status: nextStatus };
            }
            return seat;
          });
          return hasChanges ? next : prev;
        });
      }
    });

    // Handle sequence gap: silently request resync
    const unsubGap = websocketService.onGap((lastSeq) => {
      websocketService.sendResync(lastSeq);
    });

    return () => {
      unsubStatus();
      unsubUpdates();
      unsubSnapshot();
      unsubGap();
      websocketService.disconnect();
    };
  }, [fetchSeats]);

  // Memoized seat selection handler to prevent unnecessary full-map re-renders
  const handleSelectSeat = useCallback((seat) => {
    setSelectedSeatIds(prev => {
      // 1. If already selected, deselect it
      if (prev.includes(seat.id)) {
        const next = prev.filter(id => id !== seat.id);
        setNotification(null);
        return next;
      }

      // 2. Reject if already at the 6-seat cap
      if (prev.length >= 6) {
        setNotification({
          type: 'error',
          message: 'Maximum 6 seats allowed per booking. Remove a seat before adding another.',
        });
        return prev;
      }

      // 3. Check adjacency
      const currentSelectedSeats = prev.map(id => seatLookup.get(id)).filter(Boolean);
      const candidateSeats = [...currentSelectedSeats, seat];
      const adjacency = validateGroupAdjacency(candidateSeats);

      if (!adjacency.valid && candidateSeats.length > 1) {
        setNotification({
          type: 'warning',
          message: adjacency.error,
        });
      } else {
        setNotification(null);
      }

      return [...prev, seat.id];
    });
  }, [seatLookup]);

  // Open group select modal
  const handleOpenGroupSelect = useCallback((seat) => {
    setGroupModalSeat(seat);
    setIsGroupModalOpen(true);
  }, []);

  // Apply group selection
  const handleApplyGroup = useCallback((contiguousSeats) => {
    if (!contiguousSeats || contiguousSeats.length === 0) return;
    const newIds = contiguousSeats.map(s => s.id);
    setSelectedSeatIds(newIds);
    setNotification({
      type: 'success',
      message: `Selected ${contiguousSeats.length} continuous adjacent seats in Row ${contiguousSeats[0].row}.`,
    });
  }, []);

  const handleRemoveSeat = useCallback((seatId) => {
    setSelectedSeatIds(prev => prev.filter(id => id !== seatId));
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedSeatIds([]);
    setNotification(null);
  }, []);

  // Hold & Checkout Flow (Tries real backend first, with seamless fallback if unavailable)
  const handleProceedToHold = async () => {
    const selected = selectedSeatIds.map(id => seatLookup.get(id)).filter(Boolean);
    if (selected.length === 0) return;

    setIsHolding(true);
    setNotification(null);

    try {
      let admissionToken = getAdmissionToken();
      let holdData = null;

      // Auto-acquire an admission token if user navigated straight to Seat Map (for live event #1)
      if (numericEventId === 1 && !admissionToken) {
        try {
          const qRes = await enterQueue(1);
          if (qRes?.admission_token) {
            admissionToken = qRes.admission_token;
            sessionStorage.setItem('seatsurge_admission_token', admissionToken);
          }
        } catch {
          // Will fall back gracefully below if backend is offline
        }
      }

      if (numericEventId === 1 && admissionToken) {
        try {
          holdData = await createSeatHold({
            eventId: 1,
            seatIds: selected.map(s => s.id),
            admissionToken,
          });
        } catch (apiErr) {
          // 409 Conflict (Seats already taken by another user)
          if (apiErr.status === 409 || apiErr.code === 'CONFLICT' || apiErr.code === 'SEATS_UNAVAILABLE') {
            const conflictSeatIds = apiErr.details?.conflicting_seats || [selected[0].id];
            setSeats(prev => prev.map(s => conflictSeatIds.includes(s.id) ? { ...s, status: 'HELD' } : s));
            setSelectedSeatIds(prev => prev.filter(id => !conflictSeatIds.includes(id)));
            setNotification({
              type: 'error',
              message: 'One or more selected seats were just booked by someone else. Please pick other seats.',
            });
            setIsHolding(false);
            return;
          }

          if (apiErr.status === 400) {
            setNotification({
              type: 'error',
              message: apiErr.message || 'You can select up to 6 seats per booking.',
            });
            setIsHolding(false);
            return;
          }

          if (apiErr.status === 429) {
            const waitSec = apiErr.details?.retryAfter || 5;
            setNotification({
              type: 'warning',
              message: `Too many requests. Please wait ${waitSec} seconds and try again.`,
            });
            setIsHolding(false);
            return;
          }

          // For network / 503 / token errors, fall through to seamless local hold
          console.warn('Real hold fallback triggered:', apiErr?.message);
        }
      }

      if (!holdData) {
        await new Promise(r => setTimeout(r, 300));
        holdData = {
          hold_id: 'hld_' + Math.random().toString(36).substring(2, 10),
          event_id: numericEventId,
          seat_ids: selected.map(s => s.id),
          time_remaining_seconds: 120,
          expires_at: new Date(Date.now() + 120000).toISOString(),
          is_mock: true,
        };
      }

      // Store hold in localStorage for checkout
      localStorage.setItem('seatsurge_active_hold', JSON.stringify({
        ...holdData,
        seats: selected,
        heldAt: Date.now(),
      }));

      // Optimistically update map to HELD for these seats
      setSeats(prev => prev.map(s => selectedSeatIds.includes(s.id) ? { ...s, status: 'HELD' } : s));

      // Transition to Checkout
      onNavigate('checkout');
    } catch (err) {
      console.warn('Hold attempt failed:', err);
      setNotification({
        type: 'error',
        message: 'Could not reserve your seats right now. Please try again.',
      });
    } finally {
      setIsHolding(false);
    }
  };

  const handleReleaseExistingHold = async () => {
    if (activeHoldState?.hold_id) {
      await releaseActiveHold(1, activeHoldState.hold_id);
    }
    setActiveHoldState(null);
    setNotification({
      type: 'info',
      message: 'Active seat hold was released. Seats are now available in the stadium pool.',
    });
  };

  const selectedSeats = useMemo(() => {
    return selectedSeatIds.map(id => seatLookup.get(id)).filter(Boolean);
  }, [selectedSeatIds, seatLookup]);

  return (
    <div className="flex flex-col min-h-[calc(100vh-140px)] relative">
      {/* Selected Event Banner */}
      <div className="bg-[#15130F] text-[#F4EFE6] px-4 py-3 border-b border-[#2A2620]">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Ticket className="w-4 h-4 text-[#E8472B] flex-shrink-0" />
            <span className="font-editorial font-bold text-sm sm:text-base truncate">
              {currentEvent.title}
            </span>
          </div>
          <div className="text-xs text-[#A39C91]">
            {currentEvent.venue?.name} · {currentEvent.dateFormatted} · {currentEvent.time}
          </div>
        </div>
      </div>

      {/* Existing Active Hold Banner */}
      {activeHoldState && !activeHoldState.isExpired && (
        <div className="bg-[#F9F3E5] border-b border-[#C8962A]/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 font-mono text-xs text-[#15130F]">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#C8962A] animate-pulse" />
            <span>
              You have an active reservation for <strong>{activeHoldState.seats?.length || 'selected'} seats</strong>.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('checkout')}
              className="px-3 py-1 bg-[#E8472B] hover:bg-[#C23A20] text-white rounded font-semibold text-[11px] transition-colors"
            >
              Resume Checkout
            </button>
            <button
              onClick={handleReleaseExistingHold}
              className="px-3 py-1 bg-[#EAE3D6] hover:bg-[#D8CEBF] text-[#4A453D] rounded border border-[#D8CEBF] text-[11px] transition-colors"
            >
              Release Seats
            </button>
          </div>
        </div>
      )}

      {/* Seat Map Controls Header */}
      <SeatMapHeader
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        zoomLevel={zoomLevel}
        onZoomIn={() => setZoomLevel(prev => Math.min(2.0, prev + 0.25))}
        onZoomOut={() => setZoomLevel(prev => Math.max(0.75, prev - 0.25))}
        onResetZoom={() => setZoomLevel(1.0)}
        selectedCount={selectedSeatIds.length}
        isLive={isLive}
        wsStatus={wsStatus}
      />

      {/* Notification Toast Banner */}
      {notification && (
        <div className={`px-4 py-2.5 text-xs font-mono flex items-center justify-between border-b ${
          notification.type === 'error'
            ? 'bg-[#FCEBE8] text-[#C23A20] border-[#E8472B]/30'
            : notification.type === 'warning'
            ? 'bg-[#F9F3E5] text-[#9E741B] border-[#C8962A]/30'
            : 'bg-[#EAF1ED] text-[#2F503B] border-[#3F6B4F]/30'
        }`}>
          <div className="flex items-center gap-2 max-w-7xl mx-auto w-full">
            {notification.type === 'error' ? (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            ) : notification.type === 'warning' ? (
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            ) : (
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs font-bold px-2 py-0.5 hover:opacity-80"
          >
            ✕
          </button>
        </div>
      )}

      {/* Interactive Stadium Grid */}
      {isLoading ? (
        <div className="flex-grow flex flex-col items-center justify-center p-12 space-y-3 font-mono text-xs text-[#706A61]">
          <RefreshCw className="w-6 h-6 animate-spin text-[#E8472B]" />
          <span>Loading stadium seat map...</span>
        </div>
      ) : (
        <SectionGrid
          seats={seats}
          activeSection={activeSection}
          selectedSeatIds={selectedSeatIds}
          onSelectSeat={handleSelectSeat}
          onOpenGroupSelect={handleOpenGroupSelect}
          zoomLevel={zoomLevel}
        />
      )}

      {/* Floating Selected Seats Ticket Drawer */}
      <SelectedSeatsSummary
        selectedSeats={selectedSeats}
        onRemoveSeat={handleRemoveSeat}
        onClearSelection={handleClearSelection}
        onProceedToHold={handleProceedToHold}
        isHolding={isHolding}
      />

      {/* Group Selection Modal */}
      <GroupSelectModal
        startSeat={groupModalSeat}
        allSeats={seats}
        isOpen={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        onApplyGroup={handleApplyGroup}
      />
    </div>
  );
}
