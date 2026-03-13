/**
 * Socket Handler — Main event wiring for all client↔server interactions.
 * Handles room creation, joining, video controls, latency, and disconnections.
 */

const { CLIENT_EVENTS, SERVER_EVENTS } = require('./socketEvents');
const roomManager = require('../rooms/roomManager');
const videoState = require('../state/videoStateManager');
const syncEngine = require('../sync/syncEngine');
const { validateRoomCode, validateVideoAction } = require('../middleware/validation');
const { getSignalStrength } = require('../utils/latencyCalculator');

/**
 * Registers all socket event handlers.
 * @param {import('socket.io').Server} io
 */
function registerSocketHandlers(io) {
    io.on('connection', (socket) => {
        console.log(`[CONNECT] ${socket.id}`);

        // ── CREATE ROOM (Broadcaster) ──────────────────────────────────
        socket.on(CLIENT_EVENTS.CREATE_ROOM, (callback) => {
            const room = roomManager.createRoom(socket.id);
            videoState.initState(room.roomCode);
            socket.join(room.roomCode);

            // Start the sync tick engine for this room
            syncEngine.startSyncTick(io, room.roomCode);

            const response = {
                roomCode: room.roomCode,
                connectedUsers: roomManager.getUserCount(room.roomCode),
            };

            // Support both callback and event-based responses
            if (typeof callback === 'function') {
                callback(response);
            }
            socket.emit(SERVER_EVENTS.ROOM_CREATED, response);

            console.log(`[ROOM CREATED] ${room.roomCode} by ${socket.id}`);
        });

        // ── JOIN ROOM (Listener) ──────────────────────────────────────
        socket.on(CLIENT_EVENTS.JOIN_ROOM, (data, callback) => {
            const roomCode = typeof data === 'string' ? data : data?.roomCode;

            if (!validateRoomCode(roomCode)) {
                const err = { error: 'Invalid room code format.' };
                if (typeof callback === 'function') callback(err);
                socket.emit(SERVER_EVENTS.ROOM_JOIN_ERROR, err);
                return;
            }

            const room = roomManager.getRoom(roomCode);
            if (!room) {
                const err = { error: 'Room not found.' };
                if (typeof callback === 'function') callback(err);
                socket.emit(SERVER_EVENTS.ROOM_JOIN_ERROR, err);
                return;
            }

            // Add listener to room
            roomManager.addListener(roomCode, socket.id);
            socket.join(roomCode);

            // Send authoritative video state to the new listener
            const authTime = videoState.getAuthoritativeTime(roomCode);
            const state = videoState.getState(roomCode);

            const syncPayload = {
                roomCode,
                currentTime: authTime,
                isPlaying: state ? state.isPlaying : false,
                serverTimestamp: Date.now(),
            };

            socket.emit(SERVER_EVENTS.SYNC_STATE, syncPayload);
            socket.emit(SERVER_EVENTS.ROOM_JOINED, { roomCode });

            if (typeof callback === 'function') {
                callback({ success: true, ...syncPayload });
            }

            // Notify all room members of updated user count
            const userCount = roomManager.getUserCount(roomCode);
            io.to(roomCode).emit(SERVER_EVENTS.USER_COUNT_UPDATE, { connectedUsers: userCount });

            console.log(`[JOINED] ${socket.id} → room ${roomCode} (${userCount} users)`);
        });

        // ── PLAY VIDEO ─────────────────────────────────────────────────
        socket.on(CLIENT_EVENTS.PLAY_VIDEO, (data) => {
            if (!validateVideoAction(data)) return;

            const room = roomManager.getRoom(data.roomCode);
            if (!room || room.broadcaster !== socket.id) return; // Only broadcaster can control

            videoState.updateState(data.roomCode, {
                currentTime: data.currentTime,
                isPlaying: true,
            });

            // Broadcast to all listeners (not the broadcaster)
            socket.to(data.roomCode).emit(SERVER_EVENTS.VIDEO_PLAY, {
                currentTime: data.currentTime,
                serverTimestamp: Date.now(),
            });

            console.log(`[PLAY] room ${data.roomCode} at ${data.currentTime.toFixed(2)}s`);
        });

        // ── PAUSE VIDEO ────────────────────────────────────────────────
        socket.on(CLIENT_EVENTS.PAUSE_VIDEO, (data) => {
            if (!validateVideoAction(data)) return;

            const room = roomManager.getRoom(data.roomCode);
            if (!room || room.broadcaster !== socket.id) return;

            videoState.updateState(data.roomCode, {
                currentTime: data.currentTime,
                isPlaying: false,
            });

            socket.to(data.roomCode).emit(SERVER_EVENTS.VIDEO_PAUSE, {
                currentTime: data.currentTime,
                serverTimestamp: Date.now(),
            });

            console.log(`[PAUSE] room ${data.roomCode} at ${data.currentTime.toFixed(2)}s`);
        });

        // ── SEEK VIDEO (with seek lock) ────────────────────────────────
        socket.on(CLIENT_EVENTS.SEEK_VIDEO, (data) => {
            if (!validateVideoAction(data)) return;

            const room = roomManager.getRoom(data.roomCode);
            if (!room || room.broadcaster !== socket.id) return;

            const state = videoState.getState(data.roomCode);
            const wasPlaying = state ? state.isPlaying : false;

            // Step 1: Pause listeners temporarily (seek lock)
            videoState.updateState(data.roomCode, {
                currentTime: data.currentTime,
                isPlaying: false,
            });

            // Step 2: Send seek command to all listeners
            socket.to(data.roomCode).emit(SERVER_EVENTS.VIDEO_SEEK, {
                currentTime: data.currentTime,
                resumePlaying: wasPlaying,
                serverTimestamp: Date.now(),
            });

            // Step 3: If was playing, resume after a brief delay (seek lock release)
            if (wasPlaying) {
                setTimeout(() => {
                    videoState.updateState(data.roomCode, {
                        currentTime: data.currentTime,
                        isPlaying: true,
                    });
                }, 200);
            }

            console.log(`[SEEK] room ${data.roomCode} → ${data.currentTime.toFixed(2)}s`);
        });

        // ── PING / PONG (Latency measurement) ──────────────────────────
        socket.on(CLIENT_EVENTS.PING, (data) => {
            socket.emit(SERVER_EVENTS.PONG, {
                clientTimestamp: data?.clientTimestamp || Date.now(),
                serverTimestamp: Date.now(),
            });
        });

        // ── REQUEST_SYNC ───────────────────────────────────────────────
        socket.on(CLIENT_EVENTS.REQUEST_SYNC, () => {
            const roomCode = roomManager.getRoomBySocketId(socket.id);
            if (!roomCode) return;

            const authTime = videoState.getAuthoritativeTime(roomCode);
            const state = videoState.getState(roomCode);

            socket.emit(SERVER_EVENTS.SYNC_STATE, {
                roomCode,
                currentTime: authTime,
                isPlaying: state ? state.isPlaying : false,
                serverTimestamp: Date.now(),
            });
        });

        // ── LEAVE ROOM ─────────────────────────────────────────────────
        socket.on(CLIENT_EVENTS.LEAVE_ROOM, () => {
            handleDisconnect(io, socket);
        });

        // ── DISCONNECT ─────────────────────────────────────────────────
        socket.on('disconnect', (reason) => {
            console.log(`[DISCONNECT] ${socket.id} (${reason})`);
            handleDisconnect(io, socket);
        });
    });
}

/**
 * Handles cleanup when a socket disconnects or leaves.
 */
function handleDisconnect(io, socket) {
    const roomCode = roomManager.getRoomBySocketId(socket.id);
    if (!roomCode) return;

    const room = roomManager.getRoom(roomCode);
    if (!room) return;

    if (room.broadcaster === socket.id) {
        // Broadcaster left → end the entire broadcast
        console.log(`[BROADCAST ENDED] room ${roomCode}`);

        io.to(roomCode).emit(SERVER_EVENTS.BROADCAST_ENDED, { roomCode });

        // Clean up
        syncEngine.stopSyncTick(roomCode);
        videoState.deleteState(roomCode);
        roomManager.deleteRoom(roomCode);
    } else {
        // Listener left
        roomManager.removeListener(roomCode, socket.id);
        socket.leave(roomCode);

        const userCount = roomManager.getUserCount(roomCode);
        io.to(roomCode).emit(SERVER_EVENTS.USER_COUNT_UPDATE, { connectedUsers: userCount });

        console.log(`[LEFT] ${socket.id} from room ${roomCode} (${userCount} users remaining)`);
    }
}

module.exports = { registerSocketHandlers };
