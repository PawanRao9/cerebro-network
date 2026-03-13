import { create } from 'zustand'

export type ConnectionStatus = 'OFFLINE' | 'CONNECTING' | 'SYNCED' | 'BUFFERING' | 'RECONNECTING' | 'BROADCASTING'

export type SignalStrength = 'STRONG' | 'MEDIUM' | 'WEAK' | 'NONE'

interface UIState {
    // Room / Session
    roomCode: string | null
    isBroadcasting: boolean
    connectionStatus: ConnectionStatus
    latencyMs: number
    connectedUsers: number
    signalStrength: SignalStrength

    // Video State
    isPlaying: boolean
    currentTime: number
    duration: number
    volume: number

    // Setters (called by useSocket hook)
    setConnectionStatus: (status: ConnectionStatus) => void
    setRoomCode: (code: string | null) => void
    setConnectedUsers: (count: number) => void
    setLatency: (ms: number) => void
    setSignalStrength: (strength: SignalStrength) => void
    setBroadcasting: (value: boolean) => void
    updateVideoState: (state: Partial<{ isPlaying: boolean; currentTime: number; duration: number; volume: number }>) => void

    // High-level actions (used by UI components — these now just update local state;
    // actual socket emits are done via the useSocket hook emitters)
    startBroadcast: () => void
    stopBroadcast: () => void
    joinBroadcast: (code: string) => void
    leaveSession: () => void
}

export const useUIStore = create<UIState>((set) => ({
    roomCode: null,
    isBroadcasting: false,
    connectionStatus: 'OFFLINE',
    latencyMs: 0,
    connectedUsers: 0,
    signalStrength: 'NONE',

    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,

    // ── Setters (for useSocket hook) ──────────────────────────────
    setConnectionStatus: (status) => set({
        connectionStatus: status,
        isBroadcasting: status === 'BROADCASTING',
    }),

    setRoomCode: (code) => set({ roomCode: code }),

    setConnectedUsers: (count) => set({ connectedUsers: count }),

    setLatency: (ms) => set({ latencyMs: ms }),

    setSignalStrength: (strength) => set({ signalStrength: strength }),

    setBroadcasting: (value) => set({ isBroadcasting: value }),

    updateVideoState: (newState) => set((state) => ({ ...state, ...newState })),

    // ── High-level actions (local state only) ─────────────────────
    // The actual socket.emit calls are made by useSocket hook emitters.
    // These actions just set the optimistic local UI state.

    startBroadcast: () => set({
        isBroadcasting: true,
        connectionStatus: 'BROADCASTING',
        connectedUsers: 1,
    }),

    stopBroadcast: () => set({
        isBroadcasting: false,
        connectionStatus: 'OFFLINE',
        connectedUsers: 0,
        isPlaying: false,
        roomCode: null,
        latencyMs: 0,
        signalStrength: 'NONE',
    }),

    joinBroadcast: (code: string) => set({
        connectionStatus: 'CONNECTING',
        roomCode: code.toUpperCase(),
    }),

    leaveSession: () => set({
        connectionStatus: 'OFFLINE',
        roomCode: null,
        connectedUsers: 0,
        isPlaying: false,
        latencyMs: 0,
        signalStrength: 'NONE',
    }),
}))
