# Broadcast Type Selection - Quick Reference

## What Was Implemented

A complete **Broadcast Type Selection** feature allowing broadcasters to choose between Audio or Video broadcasts when starting a session.

## Key Files Changed

| File | Changes | Lines |
|------|---------|-------|
| `uiStore.ts` | Added `broadcastType` state + setter | Type + Property + Setter |
| `BroadcasterConsole.tsx` | Added selection modal, gate room creation | +10 lines |
| `VideoPlayer.tsx` | Conditional render AudioPlayer vs Video | +15 lines |
| `useSocket.ts` | Handle broadcastType in socket events | +5 lines |
| `roomManager.js` | Store broadcastType in room object | +2 lines |
| `socketHandler.js` | Pass broadcastType in events | +3 lines |

## New Files Created

| File | Purpose | Size |
|------|---------|------|
| `BroadcastTypeSelection.tsx` | Selection modal component | 238 lines |
| `AudioPlayer.tsx` | Audio mode UI with visualizer | 151 lines |

## Flow Diagram

```
User Flow:
┌─────────────┐
│  HomePage   │ - Click "Start Broadcast"
└──────┬──────┘
       │
┌──────▼──────────────────┐
│ BroadcasterConsole      │ - Shows modal if no broadcastType
└──────┬──────────────────┘
       │
┌──────▼──────────────────────────┐
│ BroadcastTypeSelection           │ - User selects Audio/Video
│ (Modal with 2 cards)            │ - Calls setBroadcastType()
└──────┬──────────────────────────┘
       │
       ├─► setBroadcastType('audio'|'video')
       │
┌──────▼──────────────────────┐
│ useEffect triggers          │ - createRoom() emitted to server
└──────┬──────────────────────┘
       │
┌──────▼──────────────────────┐
│ Backend processes           │ - Stores type in room object
│ CREATE_ROOM event           │ - Responds with broadcastType
└──────┬──────────────────────┘
       │
┌──────▼──────────────────────┐
│ Socket receives ROOM_CREATED│ - Stores broadcastType in store
└──────┬──────────────────────┘
       │
┌──────▼──────────────────────┐
│ VideoPlayer renders         │ - AudioPlayer if type=audio
│ based on broadcastType      │ - Video element if type=video
└─────────────────────────────┘
```

## Socket Event Changes

### CREATE_ROOM
```javascript
// Before
socket.emit('CREATE_ROOM')

// After
socket.emit('CREATE_ROOM', { broadcastType: 'audio'|'video' })
```

### ROOM_CREATED Response
```javascript
// Before
{ roomCode: "ABC123", connectedUsers: 1 }

// After
{ roomCode: "ABC123", connectedUsers: 1, broadcastType: "audio"|"video" }
```

### SYNC_STATE (for listeners)
```javascript
// Before
{ currentTime: 0, isPlaying: false }

// After
{ currentTime: 0, isPlaying: false, broadcastType: "audio"|"video" }
```

## UI Components

### BroadcastTypeSelection Modal
- Fullscreen overlay
- Two cards: Audio (red) and Video (cyan)
- Animated icons with glow effects
- Hover interactions
- Click to select and close

### AudioPlayer
- Animated equalizer visualization
- Volume slider (0-100%)
- Mute/Unmute button
- Signal stability indicator
- Retro styling with cyan accents

## State Structure

```typescript
// Zustand store addition
broadcastType: 'audio' | 'video' | null

// Methods
setBroadcastType(type: BroadcastType | null): void

// Lifecycle
- null → 'audio'|'video' (on selection)
- 'audio'|'video' → null (on stopBroadcast)
```

## Testing Checklist

- [ ] Click "Start Broadcast" → shows selection modal
- [ ] Click "Audio Broadcast" → shows AudioPlayer with equalizer
- [ ] Click "Video Broadcast" → shows Video element
- [ ] Verify room code displays after selection
- [ ] Verify broadcastType persists in store
- [ ] Verify listeners receive broadcastType
- [ ] Test both audio and video paths
- [ ] Test room termination → resets broadcastType
- [ ] Test rejoin flows

## Common Issues & Solutions

### Issue: Modal doesn't show
**Solution**: Check `broadcastType` is null in store initially

### Issue: Wrong UI renders
**Solution**: Verify `broadcastType` value in VideoPlayer condition

### Issue: Listeners don't see audio mode
**Solution**: Ensure SYNC_STATE includes `broadcastType` from server

### Issue: Room creation fails
**Solution**: Check socket is emitting with broadcastType payload

## Performance Notes

- No new network requests (uses existing socket system)
- Minimal state overhead (1 property + 1 setter)
- Conditional rendering reduces DOM complexity
- Animations use GPU acceleration (transform/opacity only)
- Audio visualization uses requestAnimationFrame (can be optimized)

## Browser Compatibility

- Modern browsers with ES6+ support
- WebSocket support required (already in use)
- CSS Grid and Flexbox required
- requestAnimationFrame support for smooth animations

## Migration Notes

For existing rooms/sessions:
- Default to 'video' if broadcastType not specified
- No breaking changes to existing socket events
- Listeners check broadcastType before rendering
- Backward compatible with pre-update broadcasters
