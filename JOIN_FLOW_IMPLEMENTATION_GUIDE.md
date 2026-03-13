# Join Broadcast Flow - Quick Implementation Guide

## Component Structure

```
HomePage
├── [Click "Join Broadcast"]
└── → JoinPage
    ├── [Enter 6-char code: "ABC123"]
    ├── Code length reaches 6
    │   └── Shows: "SELECT LISTEN MODE" modal
    │       ├── AUDIO button
    │       └── VIDEO button
    │
    ├── [Click AUDIO or VIDEO]
    │   └── setSelectedBroadcastType('audio'|'video')
    │       └── Shows code entry form again
    │
    ├── [Click "JOIN SIGNAL"]
    │   └── handleJoin()
    │       ├── Validates code length === 6
    │       ├── Validates selectedBroadcastType is set
    │       ├── Calls: joinRoom(code, selectedBroadcastType)
    │       └── Socket: JOIN_ROOM { roomCode, selectedBroadcastType }
    │
    └── Server Response
        ├── ✓ Match: SYNC_STATE event
        │   └── Listener page loads with video/audio
        │
        └── ✗ Mismatch: ROOM_JOIN_ERROR event
            └── Shows: InvalidSessionTypeAlert
                └── "Return Home" button to reset
```

---

## Code Entry Flow

### Step 1: Initial State
```
JoinPage renders with:
- code: ""
- selectedBroadcastType: null
- Shows: Input for room code
```

### Step 2: Code Entered
```
User types: "A", "B", "C", "1", "2", "3"
Each keystroke: handleInput()
- Validates: uppercase, alphanumeric only
- Limits: max 6 chars
- Sets: code = "ABC123"
```

### Step 3: Code Complete
```
When code.length === 6:
- Conditional render triggers
- Shows: "SELECT LISTEN MODE" modal
- Options: AUDIO or VIDEO buttons
- Buttons disabled: No, fully interactive
```

### Step 4: Type Selection
```
User clicks AUDIO or VIDEO:
- handleBroadcastTypeSelect('audio' or 'video')
- Sets: selectedBroadcastType = 'audio' or 'video'
- Modal disappears
- Form reappears with code entry + JOIN SIGNAL button
```

### Step 5: Final Join
```
User clicks JOIN SIGNAL:
- handleJoin() runs validation
  - Check: code.length === 6 ✓
  - Check: selectedBroadcastType is set ✓
- Calls: useUIStore.joinBroadcast(code)
- Emits: socket.emit('JOIN_ROOM', { code, selectedBroadcastType })
- Sets: submitting = true
- Shows: "CONNECTING..." on button
```

### Step 6: Server Validation
```
Server receives JOIN_ROOM:
1. Validates room exists
2. Validates type match:
   - If selectedBroadcastType === room.broadcastType → ✓
   - If selectedBroadcastType !== room.broadcastType → ✗

✓ Valid Response:
  - Sends: SYNC_STATE with videoSource
  - Sends: ROOM_JOINED
  - connectionStatus → 'SYNCED'
  
✗ Invalid Response:
  - Sends: ROOM_JOIN_ERROR
  - Includes: sessionType, selectedType
  - sessionTypeError state set
```

### Step 7: Connection Result
```
✓ SYNCED:
- VideoPlayer mounts
- Broadcasts/streams play
- Synced to broadcaster's currentTime
- Connected to ListenerConsole

✗ Error:
- InvalidSessionTypeAlert shows
- Displays type mismatch message
- "Return Home" button navigates
- Clears selectedBroadcastType
- User can retry
```

---

## State Variables Used

### JoinPage Local State
```typescript
code: string                          // "ABC123"
selectedBroadcastType: 'audio' | 'video' | null
error: string                         // Error messages
submitting: boolean                   // Connecting state
```

### UIStore State (For Listeners)
```typescript
sessionTypeError: { 
  sessionType: 'audio' | 'video'     // Room's actual type
  selectedType: 'audio' | 'video'    // What listener tried
} | null

connectionStatus: 'CONNECTING' | 'SYNCED' | 'OFFLINE'
roomCode: string | null
broadcastType: 'audio' | 'video' | null   // Set from SYNC_STATE
videoSource: 'camera' | 'file' | null     // Set from SYNC_STATE
```

---

## Actual Code Flow

### Phase 1: Render Code Entry
```typescript
// JoinPage returns:
return (
  <div>
    {/* Back button */}
    {/* Header "JOIN BROADCAST" */}
    
    {/* Code input panel */}
    <input 
      value={code}
      onChange={handleInput}
      onKeyDown={handleKeyDown}
      placeholder="_ _ _ _ _ _"
    />
    
    {/* Progress dots - 6 required */}
    {Array.from({length: 6}, (_, i) => (
      <div className={i < code.length ? "filled" : "empty"} />
    ))}
    
    {/* Error message if any */}
    {error && <p>{error}</p>}
    
    {/* Submit button */}
    <Button onClick={handleJoin}>
      {submitting ? "CONNECTING..." : "JOIN SIGNAL"}
    </Button>
  </div>
)
```

### Phase 2: Type Selection Shows
```typescript
// When code.length === 6 && !selectedBroadcastType:
if (!selectedBroadcastType && code.length === 6) {
  return (
    <div>
      <h2>SELECT LISTEN MODE</h2>
      <p>Choose how you want to receive the broadcast</p>
      
      <button onClick={() => handleBroadcastTypeSelect('audio')}>
        AUDIO - Voice only
      </button>
      
      <button onClick={() => handleBroadcastTypeSelect('video')}>
        VIDEO - Video + audio
      </button>
    </div>
  )
}
```

### Phase 3: Join Validation
```typescript
const handleJoin = () => {
  // Validate code length
  if (code.length !== 6) {
    setError("Room code must be exactly 6 characters.")
    return
  }
  
  // Validate type selected
  if (!selectedBroadcastType) {
    setError("Please select a broadcast type first")
    return
  }
  
  // All good - proceed with join
  setSubmitting(true)
  setError("")
  useUIStore.getState().joinBroadcast(code)
  joinRoom(code, selectedBroadcastType)  // ← Emits to server
}
```

### Phase 4: Server Response
```javascript
// socketHandler.js

socket.on('JOIN_ROOM', (data) => {
  const selectedBroadcastType = data?.selectedBroadcastType
  const room = roomManager.getRoom(roomCode)
  
  // Validate type match
  if (selectedBroadcastType !== room.broadcastType) {
    // Type mismatch!
    socket.emit('ROOM_JOIN_ERROR', {
      error: `Session type mismatch...`,
      errorType: 'INVALID_SESSION_TYPE',
      sessionType: room.broadcastType,
      selectedType: selectedBroadcastType
    })
    return
  }
  
  // Types match - send sync data
  socket.emit('SYNC_STATE', {
    roomCode,
    currentTime: videoState.getAuthoritativeTime(),
    isPlaying: state.isPlaying,
    broadcastType: room.broadcastType,
    videoSource: room.videoSource,  // ← Listener receives this!
    serverTimestamp: Date.now()
  })
  
  socket.emit('ROOM_JOINED', { roomCode })
})
```

### Phase 5: Client Receives Response
```typescript
// useSocket.ts

socket.on('ROOM_JOIN_ERROR', (data) => {
  if (data.errorType === 'INVALID_SESSION_TYPE') {
    // Show error alert
    store.getState().setSessionTypeError({
      sessionType: data.sessionType,
      selectedType: data.selectedType
    })
  }
})

socket.on('SYNC_STATE', (data) => {
  // Update all state from server
  store.getState().setBroadcastType(data.broadcastType)
  store.getState().setVideoSource(data.videoSource)  // ← Listener learns the source!
  store.getState().updateVideoState({
    currentTime: data.currentTime,
    isPlaying: data.isPlaying
  })
  
  // navigationStatus → 'SYNCED'
  // Triggers navigation to ListenerConsole
})
```

### Phase 6: Video Playback Initializes
```typescript
// VideoPlayer.tsx

// Listener receives videoSource from SYNC_STATE
const { videoSource, broadcastType, videoSourceFile } = useUIStore()

// For video broadcast:
if (broadcastType === 'video') {
  // Listener doesn't know or care about source
  // Server sends videoSource info
  // VideoPlayer handles both cases:
  // - If broadcaster used camera: requestMediaStream('video')
  // - If broadcaster used file: handles file stream
  
  // The key: Listener just plays what server sends!
}
```

---

## Error Scenarios

### Scenario 1: Wrong Type for Room
```
Setup:
- Broadcaster created AUDIO room "ABC123"
- Listener enters "ABC123" and selects VIDEO

Flow:
1. socket.emit('JOIN_ROOM', { roomCode: 'ABC123', selectedBroadcastType: 'video' })
2. Server checks: 'video' !== room.broadcastType ('audio')
3. Server sends ROOM_JOIN_ERROR:
   {
     error: "Session type mismatch...",
     errorType: "INVALID_SESSION_TYPE",
     sessionType: "audio",
     selectedType: "video"
   }
4. Client receives ROOM_JOIN_ERROR
5. setSessionTypeError({ sessionType: 'audio', selectedType: 'video' })
6. InvalidSessionTypeAlert renders:
   - Shows: "This session is an AUDIO broadcast. 
     You cannot join with VIDEO mode."
   - Button: "Return Home"
7. User clicks "Return Home"
8. Returns to JoinPage
9. Can try again with selectedBroadcastType: 'audio'
```

### Scenario 2: Room Not Found
```
Setup:
- Listener enters code "XYZ999" (doesn't exist)
- Selects AUDIO
- Clicks JOIN SIGNAL

Flow:
1. socket.emit('JOIN_ROOM', { roomCode: 'XYZ999', selectedBroadcastType: 'audio' })
2. Server checks: Room not found
3. Server sends ROOM_JOIN_ERROR:
   {
     error: "Room not found."
   }
4. Client receives ROOM_JOIN_ERROR
5. connectionStatus → 'OFFLINE'
6. setError("Room not found or connection failed.")
7. JoinPage displays error message
8. User can re-enter code
```

### Scenario 3: Successful Connection
```
Setup:
- Broadcaster created VIDEO room "ABC123" with camera
- Listener enters "ABC123" and selects VIDEO
- Clicks JOIN SIGNAL

Flow:
1. socket.emit('JOIN_ROOM', { roomCode: 'ABC123', selectedBroadcastType: 'video' })
2. Server checks: 'video' === room.broadcastType ✓
3. Server sends SYNC_STATE:
   {
     roomCode: 'ABC123',
     currentTime: 45.2,
     isPlaying: true,
     broadcastType: 'video',
     videoSource: 'camera',  // ← Broadcaster's source!
     serverTimestamp: 1710408930000
   }
4. Client receives SYNC_STATE
5. setBroadcastType('video')
6. setVideoSource('camera')
7. connectionStatus → 'SYNCED'
8. Navigate to ListenerConsole
9. VideoPlayer component mounts
10. Sees: broadcastType='video', videoSource='camera'
11. Plays broadcaster's camera feed
12. Audio/video stay synchronized
```

---

## Key Implementation Points

✅ **No File Upload for Listeners**
- Removed JoinVideoSourceSelection component usage
- Listeners don't select 'camera' or 'file'
- Server sends what broadcaster chose
- Listeners just receive and play

✅ **Direct Join After Type**
- No intermediate steps after type selection
- User selects type → returns to form → clicks join
- Simple, linear flow

✅ **Server-Side Validation**
- Type checking happens server-side
- Prevents invalid joins
- Clear error messages

✅ **Stream Synchronization**
- SYNC_STATE includes currentTime
- VideoPlayer uses this to sync
- Works for both camera and file sources

✅ **Error Recovery**
- Invalid session alert guides user
- "Return Home" to retry
- Can select correct type and join again

---

## Testing Instructions

### Test 1: Audio Room Join
1. Start broadcaster, select Audio → creates room "ABC123"
2. Start listener
3. Enter code "ABC123"
4. Select "AUDIO"
5. Click "JOIN SIGNAL"
6. Verify: Audio stream plays, stays in sync

### Test 2: Video Room (Camera) Join
1. Start broadcaster, select Video, then Camera → creates room "DEF456"
2. Start listener
3. Enter code "DEF456"
4. Select "VIDEO"
5. Click "JOIN SIGNAL"
6. Verify: Camera video plays, stays in sync

### Test 3: Video Room (File) Join
1. Start broadcaster, select Video, then File (upload test.mp4) → creates room "GHI789"
2. Start listener
3. Enter code "GHI789"
4. Select "VIDEO"
5. Click "JOIN SIGNAL"
6. Verify: File video plays, stays in sync

### Test 4: Type Mismatch (Audio → Video)
1. Broadcaster creates Audio room "JKL012"
2. Listener enters "JKL012", selects "VIDEO"
3. Verify: Shows "Invalid Session Type" alert
4. Click "Return Home"
5. Verify: Clears selection, can retry with AUDIO

### Test 5: Type Mismatch (Video → Audio)
1. Broadcaster creates Video room "MNO345"
2. Listener enters "MNO345", selects "AUDIO"
3. Verify: Shows "Invalid Session Type" alert
4. Click "Return Home"
5. Verify: Clears selection, can retry with VIDEO

### Test 6: Invalid Room Code
1. Listener enters "XYZ999" (doesn't exist)
2. Select any type
3. Verify: Shows "Room not found" error
4. Can re-enter different code

### Test 7: Multiple Listeners
1. Broadcaster creates room "ABC123" with Video/Camera
2. Listener 1 joins with Video
3. Listener 2 joins with Video
4. Verify: Both see broadcaster's camera
5. Verify: Both stay synchronized
