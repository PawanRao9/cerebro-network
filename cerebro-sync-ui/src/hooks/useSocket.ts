/**
 * useSocket — React hook for Socket.io connection management.
 * 
 * Handles connecting/disconnecting, listening for all server events,
 * latency measurement (ping/pong), and updating the Zustand store.
 */
import { useEffect, useRef, useCallback } from 'react';
import socket from '@/lib/socket';
import { useUIStore } from '@/store/uiStore';

/** Drift threshold in seconds — triggers resync if exceeded */
const DRIFT_THRESHOLD = 0.3;

/** How often to send PING for latency measurement (ms) */
const PING_INTERVAL_MS = 3000;

/**
 * Hook that manages the socket lifecycle.
 * Accepts a videoRef so it can directly adjust the <video> element on sync events.
 */
export function useSocket(videoRef?: React.RefObject<HTMLVideoElement | null>) {
    const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const store = useUIStore;

    // ── Connect & Disconnect ─────────────────────────────────────────
    useEffect(() => {
        if (!socket.connected) {
            socket.connect();
        }

        // Socket.io connection lifecycle
        socket.on('connect', () => {
            console.log('[SOCKET] Connected:', socket.id);
        });

        socket.on('disconnect', (reason) => {
            console.log('[SOCKET] Disconnected:', reason);
            store.getState().setConnectionStatus('OFFLINE');
        });

        socket.on('reconnect_attempt', () => {
            store.getState().setConnectionStatus('RECONNECTING');
        });

        socket.on('reconnect', () => {
            console.log('[SOCKET] Reconnected');
            // Re-request sync if we were in a room
            const roomCode = store.getState().roomCode;
            if (roomCode) {
                socket.emit('REQUEST_SYNC');
            }
        });

        // ── Server → Client Events ───────────────────────────────────

        socket.on('ROOM_CREATED', (data: { roomCode: string; connectedUsers: number; broadcastType?: 'audio' | 'video' }) => {
            store.getState().setRoomCode(data.roomCode);
            store.getState().setConnectionStatus('BROADCASTING');
            store.getState().setConnectedUsers(data.connectedUsers);
            if (data.broadcastType) {
                store.getState().setBroadcastType(data.broadcastType);
            }
        });

        socket.on('ROOM_JOINED', (data: { roomCode: string }) => {
            store.getState().setRoomCode(data.roomCode);
            store.getState().setConnectionStatus('SYNCED');
        });

        socket.on('ROOM_JOIN_ERROR', (data: { error: string; errorType?: 'INVALID_SESSION_TYPE'; sessionType?: 'audio' | 'video'; selectedType?: 'audio' | 'video' }) => {
            console.error('[SOCKET] Join error:', data.error);
            store.getState().setConnectionStatus('OFFLINE');
            // Signal that we have an invalid session type error (for UI to show alert)
            if (data.errorType === 'INVALID_SESSION_TYPE' && data.sessionType && data.selectedType) {
                store.getState().setSessionTypeError({ sessionType: data.sessionType, selectedType: data.selectedType });
            }
        });

        socket.on('SYNC_STATE', (data: { currentTime: number; isPlaying: boolean; broadcastType?: 'audio' | 'video'; videoSource?: 'camera' | 'file' }) => {
            store.getState().updateVideoState({
                currentTime: data.currentTime,
                isPlaying: data.isPlaying,
            });
            if (data.broadcastType) {
                store.getState().setBroadcastType(data.broadcastType);
            }
            if (data.videoSource) {
                store.getState().setVideoSource(data.videoSource);
            }
            // Directly set the video element time
            if (videoRef?.current) {
                videoRef.current.currentTime = data.currentTime;
                if (data.isPlaying) {
                    videoRef.current.play().catch(() => { });
                } else {
                    videoRef.current.pause();
                }
            }
        });

        socket.on('VIDEO_PLAY', (data: { currentTime: number }) => {
            store.getState().updateVideoState({ currentTime: data.currentTime, isPlaying: true });
            if (videoRef?.current) {
                videoRef.current.currentTime = data.currentTime;
                videoRef.current.play().catch(() => { });
            }
        });

        socket.on('VIDEO_PAUSE', (data: { currentTime: number }) => {
            store.getState().updateVideoState({ currentTime: data.currentTime, isPlaying: false });
            if (videoRef?.current) {
                videoRef.current.currentTime = data.currentTime;
                videoRef.current.pause();
            }
        });

        socket.on('VIDEO_SEEK', (data: { currentTime: number; resumePlaying: boolean }) => {
            store.getState().updateVideoState({ currentTime: data.currentTime });
            if (videoRef?.current) {
                videoRef.current.currentTime = data.currentTime;
                if (data.resumePlaying) {
                    // Small delay to let the seek settle before resuming
                    setTimeout(() => {
                        videoRef.current?.play().catch(() => { });
                        store.getState().updateVideoState({ isPlaying: true });
                    }, 150);
                } else {
                    videoRef.current.pause();
                    store.getState().updateVideoState({ isPlaying: false });
                }
            }
        });

        socket.on('SYNC_TICK', (data: { currentTime: number; isPlaying: boolean }) => {
            // Auto-resync if drift exceeds threshold
            if (videoRef?.current) {
                const localTime = videoRef.current.currentTime;
                const drift = Math.abs(localTime - data.currentTime);

                if (drift > DRIFT_THRESHOLD) {
                    console.log(`[SYNC] Drift detected: ${drift.toFixed(3)}s — correcting`);
                    videoRef.current.currentTime = data.currentTime;
                }
            }
            // Update store play state to match server authority
            store.getState().updateVideoState({ isPlaying: data.isPlaying });
        });

        socket.on('USER_COUNT_UPDATE', (data: { connectedUsers: number }) => {
            store.getState().setConnectedUsers(data.connectedUsers);
        });

        socket.on('BROADCAST_ENDED', () => {
            console.log('[SOCKET] Broadcast ended');
            store.getState().setConnectionStatus('OFFLINE');
            store.getState().updateVideoState({ isPlaying: false });
            if (videoRef?.current) {
                videoRef.current.pause();
            }
        });

        socket.on('SESSION_TERMINATED', (data: { message: string }) => {
            console.log('[SOCKET] Session terminated:', data.message);
            store.getState().setSessionTerminated(true, data.message);
            store.getState().updateVideoState({ isPlaying: false });
            if (videoRef?.current) {
                videoRef.current.pause();
            }
        });

        socket.on('PONG', (data: { clientTimestamp: number }) => {
            const latency = Math.round((Date.now() - data.clientTimestamp) / 2);
            store.getState().setLatency(latency);

            // Calculate signal strength
            let strength: 'STRONG' | 'MEDIUM' | 'WEAK' = 'STRONG';
            if (latency > 150) strength = 'WEAK';
            else if (latency > 50) strength = 'MEDIUM';
            store.getState().setSignalStrength(strength);
        });

        // ── Latency Ping Interval ──────────────────────────────────────
        pingIntervalRef.current = setInterval(() => {
            if (socket.connected) {
                socket.emit('PING', { clientTimestamp: Date.now() });
            }
        }, PING_INTERVAL_MS);

        // ── Cleanup ────────────────────────────────────────────────────
        return () => {
            if (pingIntervalRef.current) {
                clearInterval(pingIntervalRef.current);
            }
            socket.off('connect');
            socket.off('disconnect');
            socket.off('reconnect_attempt');
            socket.off('reconnect');
            socket.off('ROOM_CREATED');
            socket.off('ROOM_JOINED');
            socket.off('ROOM_JOIN_ERROR');
            socket.off('SYNC_STATE');
            socket.off('VIDEO_PLAY');
            socket.off('VIDEO_PAUSE');
            socket.off('VIDEO_SEEK');
            socket.off('SYNC_TICK');
            socket.off('USER_COUNT_UPDATE');
            socket.off('BROADCAST_ENDED');
            socket.off('SESSION_TERMINATED');
            socket.off('PONG');
        };
    }, [videoRef]);

    // ── Emitters for components to call ──────────────────────────────
    const createRoom = useCallback(() => {
        const broadcastType = store.getState().broadcastType;
        const videoSource = store.getState().videoSource;
        socket.emit('CREATE_ROOM', { broadcastType, videoSource });
    }, []);

    const joinRoom = useCallback((roomCode: string, selectedBroadcastType?: 'audio' | 'video') => {
        store.getState().setConnectionStatus('CONNECTING');
        socket.emit('JOIN_ROOM', { roomCode: roomCode.toUpperCase(), selectedBroadcastType });
    }, []);

    const emitPlay = useCallback((roomCode: string, currentTime: number) => {
        socket.emit('PLAY_VIDEO', { roomCode, currentTime });
    }, []);

    const emitPause = useCallback((roomCode: string, currentTime: number) => {
        socket.emit('PAUSE_VIDEO', { roomCode, currentTime });
    }, []);

    const emitSeek = useCallback((roomCode: string, currentTime: number) => {
        socket.emit('SEEK_VIDEO', { roomCode, currentTime });
    }, []);

    const leaveRoom = useCallback(() => {
        socket.emit('LEAVE_ROOM');
        store.getState().setConnectionStatus('OFFLINE');
        store.getState().setRoomCode(null);
        store.getState().setConnectedUsers(0);
        store.getState().setLatency(0);
        store.getState().updateVideoState({ isPlaying: false });
    }, []);

    const terminateSession = useCallback(() => {
        socket.emit('TERMINATE_SESSION');
        store.getState().setSessionTerminated(true, 'Session ended by host.');
    }, []);

    return {
        socket,
        createRoom,
        joinRoom,
        emitPlay,
        emitPause,
        emitSeek,
        leaveRoom,
        terminateSession,
    };
}
