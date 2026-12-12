import { useState, useEffect, useCallback, useRef } from 'react';

export type SyncWindowRole = 'single' | 'presenter' | 'audience' | 'split';

export interface SyncedPresentationState {
  currentSlide: number;
  isBlank: boolean;
  blankColor: 'black' | 'white';
  isPlaying: boolean;
  updatedAt: number;
}

export type SyncMessageType =
  | 'GOTO_SLIDE'
  | 'NEXT'
  | 'PREV'
  | 'BLANK_ON'
  | 'BLANK_OFF'
  | 'PLAY_STATE'
  | 'END'
  | 'REQUEST_STATE'
  | 'STATE_SYNC'
  | 'HEARTBEAT'
  | 'HEARTBEAT_ACK'
  | 'PEER_CLOSED';

export interface PresentationSyncMessage {
  type: SyncMessageType;
  senderId: string;
  senderRole: SyncWindowRole;
  projectId: string;
  slideIndex?: number;
  blankColor?: 'black' | 'white';
  isPlaying?: boolean;
  state?: SyncedPresentationState;
  ts: number;
}

const STATE_KEY_PREFIX = 'ppjm_present_state_';
const EVENT_KEY_PREFIX = 'ppjm_present_sync_';

function clampIndex(idx: number, totalSlides: number): number {
  if (totalSlides <= 0) return 0;
  return Math.max(0, Math.min(totalSlides - 1, idx));
}

function readPersistedState(
  projectId: string,
  totalSlides: number
): SyncedPresentationState | null {
  try {
    const raw = window.localStorage.getItem(`${STATE_KEY_PREFIX}${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SyncedPresentationState>;
    // Ignore stale snapshots older than 12 hours
    if (parsed.updatedAt && Date.now() - parsed.updatedAt > 12 * 60 * 60 * 1000) {
      return null;
    }
    return {
      currentSlide: clampIndex(typeof parsed.currentSlide === 'number' ? parsed.currentSlide : 0, totalSlides),
      isBlank: Boolean(parsed.isBlank),
      blankColor: parsed.blankColor === 'white' ? 'white' : 'black',
      isPlaying: Boolean(parsed.isPlaying),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function writePersistedState(projectId: string, state: SyncedPresentationState): void {
  try {
    window.localStorage.setItem(`${STATE_KEY_PREFIX}${projectId}`, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

interface UsePresentationSyncOptions {
  projectId: string;
  role: SyncWindowRole;
  totalSlides: number;
  onRemoteEnd?: () => void;
  onPresenterClosed?: () => void;
}

export function usePresentationSync({
  projectId,
  role,
  totalSlides,
  onRemoteEnd,
  onPresenterClosed,
}: UsePresentationSyncOptions) {
  const senderIdRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `win-${Math.random().toString(36).slice(2)}-${Date.now()}`
  );

  const [state, setState] = useState<SyncedPresentationState>(() => {
    const persisted = projectId ? readPersistedState(projectId, Math.max(1, totalSlides)) : null;
    return (
      persisted || {
        currentSlide: 0,
        isBlank: false,
        blankColor: 'black',
        isPlaying: false,
        updatedAt: Date.now(),
      }
    );
  });

  const [direction, setDirection] = useState<number>(1);
  const [replayKey, setReplayKey] = useState<number>(0);
  const [peerConnected, setPeerConnected] = useState<boolean>(false);

  const stateRef = useRef<SyncedPresentationState>(state);
  stateRef.current = state;

  const totalSlidesRef = useRef<number>(totalSlides);
  totalSlidesRef.current = totalSlides;

  const channelRef = useRef<BroadcastChannel | null>(null);
  const lastPeerSeenRef = useRef<number>(0);
  const onRemoteEndRef = useRef(onRemoteEnd);
  onRemoteEndRef.current = onRemoteEnd;
  const onPresenterClosedRef = useRef(onPresenterClosed);
  onPresenterClosedRef.current = onPresenterClosed;

  // Re-hydrate when projectId or totalSlides finishes loading
  useEffect(() => {
    if (!projectId || totalSlides <= 0) return;
    const persisted = readPersistedState(projectId, totalSlides);
    if (persisted) {
      setState((prev) => ({
        ...persisted,
        currentSlide: clampIndex(persisted.currentSlide, totalSlides),
        updatedAt: Math.max(prev.updatedAt, persisted.updatedAt),
      }));
    } else {
      setState((prev) => ({
        ...prev,
        currentSlide: clampIndex(prev.currentSlide, totalSlides),
      }));
    }
  }, [projectId, totalSlides]);

  const broadcast = useCallback(
    (payload: Omit<PresentationSyncMessage, 'senderId' | 'senderRole' | 'projectId' | 'ts'>) => {
      if (!projectId) return;
      const msg: PresentationSyncMessage = {
        ...payload,
        senderId: senderIdRef.current,
        senderRole: role,
        projectId,
        ts: Date.now(),
      };

      if (channelRef.current) {
        try {
          channelRef.current.postMessage(msg);
        } catch {
          // fallback below
        }
      }

      // Always write fallback storage ping when BroadcastChannel isn't supported
      if (typeof BroadcastChannel === 'undefined' || !channelRef.current) {
        try {
          window.localStorage.setItem(`${EVENT_KEY_PREFIX}${projectId}`, JSON.stringify(msg));
        } catch {
          // ignore
        }
      }
    },
    [projectId, role]
  );

  const applyLocalState = useCallback(
    (
      updater: (prev: SyncedPresentationState) => SyncedPresentationState,
      shouldBumpReplay = false
    ) => {
      setState((prev) => {
        const next = updater(prev);
        if (next.currentSlide !== prev.currentSlide) {
          setDirection(next.currentSlide >= prev.currentSlide ? 1 : -1);
        }
        if (projectId) {
          writePersistedState(projectId, next);
        }
        return next;
      });
      if (shouldBumpReplay) {
        setReplayKey((k) => k + 1);
      }
    },
    [projectId]
  );

  const handleIncomingMessage = useCallback(
    (msg: PresentationSyncMessage) => {
      if (!msg || msg.projectId !== projectId || msg.senderId === senderIdRef.current) return;

      const maxSlides = Math.max(1, totalSlidesRef.current);

      if (msg.type === 'HEARTBEAT') {
        lastPeerSeenRef.current = Date.now();
        setPeerConnected(true);
        broadcast({ type: 'HEARTBEAT_ACK' });
        return;
      }

      if (msg.type === 'HEARTBEAT_ACK') {
        lastPeerSeenRef.current = Date.now();
        setPeerConnected(true);
        return;
      }

      if (msg.type === 'REQUEST_STATE') {
        lastPeerSeenRef.current = Date.now();
        setPeerConnected(true);
        broadcast({
          type: 'STATE_SYNC',
          state: stateRef.current,
        });
        return;
      }

      if (msg.type === 'STATE_SYNC' && msg.state) {
        lastPeerSeenRef.current = Date.now();
        setPeerConnected(true);
        const incoming = msg.state;
        applyLocalState(
          () => ({
            currentSlide: clampIndex(incoming.currentSlide, maxSlides),
            isBlank: Boolean(incoming.isBlank),
            blankColor: incoming.blankColor === 'white' ? 'white' : 'black',
            isPlaying: Boolean(incoming.isPlaying),
            updatedAt: incoming.updatedAt || Date.now(),
          }),
          true
        );
        return;
      }

      if (msg.type === 'GOTO_SLIDE' || msg.type === 'NEXT' || msg.type === 'PREV') {
        lastPeerSeenRef.current = Date.now();
        setPeerConnected(true);
        applyLocalState((prev) => {
          const target =
            typeof msg.slideIndex === 'number'
              ? clampIndex(msg.slideIndex, maxSlides)
              : msg.type === 'NEXT'
              ? clampIndex(prev.currentSlide + 1, maxSlides)
              : clampIndex(prev.currentSlide - 1, maxSlides);
          return {
            ...prev,
            currentSlide: target,
            isPlaying: false,
            updatedAt: msg.ts,
          };
        }, true);
        return;
      }

      if (msg.type === 'BLANK_ON') {
        lastPeerSeenRef.current = Date.now();
        setPeerConnected(true);
        applyLocalState((prev) => ({
          ...prev,
          isBlank: true,
          blankColor: msg.blankColor === 'white' ? 'white' : 'black',
          updatedAt: msg.ts,
        }));
        return;
      }

      if (msg.type === 'BLANK_OFF') {
        lastPeerSeenRef.current = Date.now();
        setPeerConnected(true);
        applyLocalState((prev) => ({
          ...prev,
          isBlank: false,
          updatedAt: msg.ts,
        }));
        return;
      }

      if (msg.type === 'PLAY_STATE') {
        lastPeerSeenRef.current = Date.now();
        setPeerConnected(true);
        applyLocalState((prev) => ({
          ...prev,
          isPlaying: Boolean(msg.isPlaying),
          updatedAt: msg.ts,
        }));
        return;
      }

      if (msg.type === 'END') {
        setPeerConnected(false);
        onRemoteEndRef.current?.();
        return;
      }

      if (msg.type === 'PEER_CLOSED') {
        setPeerConnected(false);
        if (msg.senderRole === 'presenter') {
          onPresenterClosedRef.current?.();
        }
      }
    },
    [projectId, broadcast, applyLocalState]
  );

  // Subscribe to BroadcastChannel + localStorage event fallback
  useEffect(() => {
    if (!projectId) return;

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(`presentasi-${projectId}`);
        channelRef.current = bc;
        bc.onmessage = (event: MessageEvent<PresentationSyncMessage>) => {
          handleIncomingMessage(event.data);
        };
      } catch {
        channelRef.current = null;
      }
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== `${EVENT_KEY_PREFIX}${projectId}` || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as PresentationSyncMessage;
        handleIncomingMessage(parsed);
      } catch {
        // ignore malformed storage message
      }
    };
    window.addEventListener('storage', onStorage);

    // Handshake on mount
    if (role === 'audience') {
      broadcast({ type: 'REQUEST_STATE' });
      broadcast({ type: 'HEARTBEAT' });
    } else if (role === 'presenter') {
      broadcast({ type: 'HEARTBEAT' });
      broadcast({ type: 'STATE_SYNC', state: stateRef.current });
    }

    // Periodic heartbeat when in 2-screen mode
    let hbInterval: number | null = null;
    let checkInterval: number | null = null;
    if (role === 'presenter' || role === 'audience') {
      hbInterval = window.setInterval(() => {
        broadcast({ type: 'HEARTBEAT' });
      }, 2000);

      checkInterval = window.setInterval(() => {
        if (lastPeerSeenRef.current > 0 && Date.now() - lastPeerSeenRef.current > 5500) {
          setPeerConnected(false);
        }
      }, 2500);
    }

    const onBeforeUnload = () => {
      if (role === 'presenter' || role === 'audience') {
        broadcast({ type: 'PEER_CLOSED' });
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (hbInterval !== null) window.clearInterval(hbInterval);
      if (checkInterval !== null) window.clearInterval(checkInterval);
      if (bc) {
        bc.close();
      }
      channelRef.current = null;
    };
  }, [projectId, role, handleIncomingMessage, broadcast]);

  // Action dispatchers (update locally + persist + broadcast immediately)
  const gotoSlide = useCallback(
    (targetIdx: number, manual = true) => {
      const clamped = clampIndex(targetIdx, totalSlidesRef.current);
      applyLocalState(
        (prev) => ({
          ...prev,
          currentSlide: clamped,
          isPlaying: manual ? false : prev.isPlaying,
          updatedAt: Date.now(),
        }),
        true
      );
      broadcast({ type: 'GOTO_SLIDE', slideIndex: clamped });
    },
    [applyLocalState, broadcast]
  );

  const nextSlide = useCallback(
    (manual = true) => {
      const max = totalSlidesRef.current;
      if (max <= 1) return;
      const cur = stateRef.current.currentSlide;
      if (cur < max - 1) {
        const nextIdx = cur + 1;
        applyLocalState(
          (prev) => ({
            ...prev,
            currentSlide: nextIdx,
            isPlaying: manual ? false : prev.isPlaying,
            updatedAt: Date.now(),
          }),
          true
        );
        broadcast({ type: 'NEXT', slideIndex: nextIdx });
      } else if (!manual) {
        applyLocalState((prev) => ({ ...prev, isPlaying: false, updatedAt: Date.now() }));
        broadcast({ type: 'PLAY_STATE', isPlaying: false });
      }
    },
    [applyLocalState, broadcast]
  );

  const prevSlide = useCallback(
    (manual = true) => {
      const cur = stateRef.current.currentSlide;
      if (cur > 0) {
        const prevIdx = cur - 1;
        applyLocalState(
          (prev) => ({
            ...prev,
            currentSlide: prevIdx,
            isPlaying: manual ? false : prev.isPlaying,
            updatedAt: Date.now(),
          }),
          true
        );
        broadcast({ type: 'PREV', slideIndex: prevIdx });
      }
    },
    [applyLocalState, broadcast]
  );

  const toggleBlank = useCallback(
    (color: 'black' | 'white' = 'black') => {
      const currentlySame = stateRef.current.isBlank && stateRef.current.blankColor === color;
      if (currentlySame) {
        applyLocalState((prev) => ({ ...prev, isBlank: false, updatedAt: Date.now() }));
        broadcast({ type: 'BLANK_OFF' });
      } else {
        applyLocalState((prev) => ({
          ...prev,
          isBlank: true,
          blankColor: color,
          updatedAt: Date.now(),
        }));
        broadcast({ type: 'BLANK_ON', blankColor: color });
      }
    },
    [applyLocalState, broadcast]
  );

  const clearBlank = useCallback(() => {
    if (!stateRef.current.isBlank) return;
    applyLocalState((prev) => ({ ...prev, isBlank: false, updatedAt: Date.now() }));
    broadcast({ type: 'BLANK_OFF' });
  }, [applyLocalState, broadcast]);

  const setPlaying = useCallback(
    (playing: boolean) => {
      applyLocalState((prev) => ({ ...prev, isPlaying: playing, updatedAt: Date.now() }));
      broadcast({ type: 'PLAY_STATE', isPlaying: playing });
    },
    [applyLocalState, broadcast]
  );

  const endPresentation = useCallback(() => {
    broadcast({ type: 'END' });
  }, [broadcast]);

  const notifyClosing = useCallback(() => {
    broadcast({ type: 'PEER_CLOSED' });
  }, [broadcast]);

  const requestSync = useCallback(() => {
    broadcast({ type: 'HEARTBEAT' });
    broadcast({ type: 'STATE_SYNC', state: stateRef.current });
  }, [broadcast]);

  return {
    currentSlide: clampIndex(state.currentSlide, Math.max(1, totalSlides)),
    isBlank: state.isBlank,
    blankColor: state.blankColor,
    isPlaying: state.isPlaying,
    direction,
    replayKey,
    peerConnected,
    gotoSlide,
    nextSlide,
    prevSlide,
    toggleBlank,
    clearBlank,
    setPlaying,
    endPresentation,
    notifyClosing,
    requestSync,
  };
}
