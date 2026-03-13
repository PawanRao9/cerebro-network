# Join Broadcast - Architecture & Data Flow

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT SIDE (React)                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  HomePage                                                       │
│     ↓ [Click "Join Broadcast"]                                │
│  ┌─────────────────────────────────────────────────────┐       │
│  │             JoinPage.tsx                            │       │
│  ├─────────────────────────────────────────────────────┤       │
│  │  Local State:                                       │       │
│  │  - code: ""                                         │       │
│  │  - selectedBroadcastType: 'audio'|'video'|null     │       │
│  │  - error: ""                                        │       │
│  │  - submitting: boolean                              │       │
│  │                                                     │       │
│  │  UI Flow:                                           │       │
│  │  1. Code Input      ← handleInput()                │       │
│  │  2. Type Selection  ← handleBroadcastTypeSelect()  │       │
│  │  3. Join Submission ← handleJoin()                 │       │
│  │     ↓ joinRoom(code, selectedBroadcastType)        │       │
│  └──────────────────────┬──────────────────────────────┘       │
│                         │                                       │
│                         ↓                                       │
│  ┌─────────────────────────────────────────────────────┐       │
│  │  useSocket Hook                                     │       │
│  ├─────────────────────────────────────────────────────┤       │
│  │  Event Emitters:                                    │       │
│  │  - joinRoom(code, type) → JOIN_ROOM event          │       │
│  │                                                     │       │
│  │  Event Listeners:                                   │       │
│  │  - ROOM_JOINED → Update store                      │       │
│  │  - ROOM_JOIN_ERROR → setSessionTypeError()         │       │
│  │  - SYNC_STATE → Update broadcastType/videoSource   │       │
│  │  - VIDEO_PLAY/PAUSE → Sync playback                │       │
│  │                                                     │       │
│  └──────────────────────┬──────────────────────────────┘       │
│                         │                                       │
│                         ↓                                       │
│  ┌─────────────────────────────────────────────────────┐       │
│  │  UIStore (Zustand)                                  │       │
│  ├─────────────────────────────────────────────────────┤       │
│  │  State (For Listeners):                             │       │
│  │  - roomCode: string | null                          │       │
│  │  - broadcastType: 'audio'|'video'|null             │       │
│  │  - videoSource: 'camera'|'file'|null (from sync)   │       │
│  │  - connectionStatus: 'CONNECTING'|'SYNCED'|'OFFLINE'│      │
│  │  - sessionTypeError: {sessionType, selectedType}    │       │
│  │                                                     │       │
│  │  Setters:                                           │       │
│  │  - setConnectionStatus()                            │       │
│  │  - setSessionTypeError()                            │       │
│  │  - setBroadcastType()                               │       │
│  │  - setVideoSource()                                 │       │
│  │                                                     │       │
│  └──────────────────────┬──────────────────────────────┘       │
│                         │                                       │
│                         ↓                                       │
│  ┌─────────────────────────────────────────────────────┐       │
│  │  Component Renders (Based on State)                 │       │
│  ├─────────────────────────────────────────────────────┤       │
│  │  - connectionStatus === 'SYNCED'                    │       │
│  │    → Navigate to ListenerConsole                    │       │
│  │                                                     │       │
│  │  - sessionTypeError set                             │       │
│  │    → Show InvalidSessionTypeAlert                   │       │
│  │                                                     │       │
│  │  - broadcastType set                                │       │
│  │    → VideoPlayer/AudioPlayer render                │       │
│  │       Uses videoSource to initialize media          │       │
│  │                                                     │       │
│  └─────────────────────────────────────────────────────┘       │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
                              ↑ ↓
                         [Socket.io]
                              ↑ ↓
┌─────────────────────────────────────────────────────────────────┐
│                      SERVER SIDE (Node.js)                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Socket Events Handler (socketHandler.js)                      │
│                                                                 │
│  ┌──────────────────────────────────────────────────────┐      │
│  │  Receives: JOIN_ROOM { roomCode, selectedBroadcast  │      │
│  │                                                      │      │
│  │  ┌────────────────────────────────────────────┐     │      │
│  │  │  Validation                                │     │      │
│  │  ├────────────────────────────────────────────┤     │      │
│  │  │  1. Is room valid?                         │     │      │
│  │  │  2. Does selectedBroadcastType match       │     │      │
│  │  │     room.broadcastType?                    │     │      │
│  │  └────────────────────────────────────────────┘     │      │
│  │             │          │                            │      │
│  │          Match       Mismatch                       │      │
│  │             │          │                            │      │
│  │             ↓          ↓                            │      │
│  │   Send SYNC_STATE  Send ROOM_JOIN_ERROR            │      │
│  │   {               {                                │      │
│  │    roomCode,      error,                           │      │
│  │    currentTime,   errorType: 'INVALID_SESSION_TYPE' │     │
│  │    isPlaying,     sessionType,                      │      │
│  │    broadcastType, selectedType                      │      │
│  │    videoSource    }                                 │      │
│  │   }                                                  │      │
│  │                                                      │      │
│  └──────────────────────────────────────────────────────┘      │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Data Flow: Successful Join

```
┌─────────────────────────────────────────────────────────┐
│ LISTENER ACTION                                         │
├─────────────────────────────────────────────────────────┤
│ 1. Enter code: "ABC123"                                │
│ 2. Code.length === 6 → Modal shows type selection      │
│ 3. Select: "VIDEO"                                     │
│ 4. Click: "JOIN SIGNAL"                                │
│ 5. Validation: code=✓ type=✓                           │
│ 6. Emit: socket.emit('JOIN_ROOM', {                   │
│           roomCode: 'ABC123',                          │
│           selectedBroadcastType: 'video'               │
│          })                                             │
└─────────────────────┬──────────────────────────────────┘
                      │
                      │ [Socket.io transmission]
                      │
┌─────────────────────↓──────────────────────────────────┐
│ SERVER PROCESSING                                       │
├─────────────────────────────────────────────────────────┤
│ 1. Find room "ABC123"                                 │
│ 2. Check room.broadcastType === 'video'               │
│ 3. Result: ✓ MATCH                                    │
│ 4. Get room.videoSource (e.g., 'camera')              │
│ 5. Send response:                                      │
│    {                                                   │
│      roomCode: 'ABC123',                              │
│      currentTime: 45.2,                               │
│      isPlaying: true,                                 │
│      broadcastType: 'video',                          │
│      videoSource: 'camera',                           │
│      serverTimestamp: 1710408930000                   │
│    }                                                   │
└─────────────────────┬──────────────────────────────────┘
                      │
                      │ [Socket.io transmission]
                      │
┌─────────────────────↓──────────────────────────────────┐
│ CLIENT PROCESSING                                       │
├─────────────────────────────────────────────────────────┤
│ 1. Receive SYNC_STATE event                           │
│ 2. Update store:                                       │
│    - setBroadcastType('video')                        │
│    - setVideoSource('camera')                         │
│    - connectionStatus → 'SYNCED'                      │
│ 3. Trigger navigation: → ListenerConsole              │
│ 4. VideoPlayer mounts:                                │
│    - broadcastType === 'video' ✓                      │
│    - videoSource === 'camera' ✓                       │
│    → requestMediaStream('video')                      │
│    → attachStreamToVideo()                            │
│ 5. Show broadcaster's camera                          │
│ 6. Sync playback:                                      │
│    - Set video.currentTime = 45.2                     │
│    - Play video                                       │
└─────────────────────────────────────────────────────────┘
                      │
                      │ Perfect sync maintained!
                      │
┌─────────────────────↓──────────────────────────────────┐
│ RESULT                                                  │
├─────────────────────────────────────────────────────────┤
│ ✅ Listener sees broadcaster's camera                 │
│ ✅ Audio/Video synchronized                           │
│ ✅ User count updated                                 │
│ ✅ Multiple listeners can join                        │
└─────────────────────────────────────────────────────────┘
```

---

## Data Flow: Type Mismatch (Error)

```
┌─────────────────────────────────────────────────────────┐
│ LISTENER ACTION                                         │
├─────────────────────────────────────────────────────────┤
│ 1. Enter code: "ABC123"                                │
│ 2. Select: "AUDIO"    [But room is VIDEO!]             │
│ 3. Click: "JOIN SIGNAL"                                │
│ 4. Emit: socket.emit('JOIN_ROOM', {                   │
│           roomCode: 'ABC123',                          │
│           selectedBroadcastType: 'audio'               │
│          })                                             │
└─────────────────────┬──────────────────────────────────┘
                      │
                      │ [Socket.io transmission]
                      │
┌─────────────────────↓──────────────────────────────────┐
│ SERVER PROCESSING                                       │
├─────────────────────────────────────────────────────────┤
│ 1. Find room "ABC123"                                 │
│ 2. Check room.broadcastType === 'audio'               │
│ 3. Result: ✗ MISMATCH                                 │
│    - Room type: 'video'                               │
│    - Listener type: 'audio'                           │
│ 4. Send error response:                                │
│    {                                                   │
│      error: "Session type mismatch...",               │
│      errorType: 'INVALID_SESSION_TYPE',               │
│      sessionType: 'video',                            │
│      selectedType: 'audio'                            │
│    }                                                   │
└─────────────────────┬──────────────────────────────────┘
                      │
                      │ [Socket.io transmission]
                      │
┌─────────────────────↓──────────────────────────────────┐
│ CLIENT PROCESSING                                       │
├─────────────────────────────────────────────────────────┤
│ 1. Receive ROOM_JOIN_ERROR event                       │
│ 2. Detect errorType === 'INVALID_SESSION_TYPE'        │
│ 3. Extract types:                                      │
│    - sessionType: 'video' (actual room type)           │
│    - selectedType: 'audio' (what listener tried)       │
│ 4. Update store:                                       │
│    - setSessionTypeError({                             │
│        sessionType: 'video',                           │
│        selectedType: 'audio'                           │
│      })                                                │
│    - connectionStatus → 'OFFLINE'                      │
│ 5. Trigger error display                               │
└─────────────────────┬──────────────────────────────────┘
                      │
                      │ [Component Render]
                      │
┌─────────────────────↓──────────────────────────────────┐
│ RESULT - InvalidSessionTypeAlert Shown                  │
├─────────────────────────────────────────────────────────┤
│ ┌───────────────────────────────────────────────────┐  │
│ │                  ⚠️  ERROR                         │  │
│ ├───────────────────────────────────────────────────┤  │
│ │                                                   │  │
│ │  This session is a VIDEO broadcast.              │  │
│ │  You cannot join with AUDIO mode.                │  │
│ │                                                   │  │
│ │  [Return Home]                                    │  │
│ │                                                   │  │
│ └───────────────────────────────────────────────────┘  │
│                                                         │
│ User clicks "Return Home":                             │
│ 1. Clear error: setSessionTypeError(null)             │
│ 2. Clear type: setSelectedBroadcastType(null)         │
│ 3. Navigate back: Back to JoinPage                    │
│ 4. User can retry with correct type                  │
└─────────────────────────────────────────────────────────┘
```

---

## State Machine: JoinPage

```
                    ┌──────────────────┐
                    │   INITIAL        │
                    │ (code="")        │
                    │ (type=null)      │
                    └────────┬─────────┘
                             │
                    Enter code (1-5 chars)
                             │
                             ↓
                    ┌──────────────────┐
                    │  CODE_ENTRY      │
                    │  (inputting...)  │
                    └────────┬─────────┘
                             │
                    Complete code (6 chars)
                             │
                             ↓
                    ┌──────────────────┐
                    │  TYPE_SELECTION  │
                    │  (modal shown)   │
                    └──┬──────────────┬─┘
                       │              │
                  Click AUDIO    Click VIDEO
                       │              │
                       ↓              ↓
         ┌─────────────────┐  ┌──────────────────┐
         │ READY_AUDIO     │  │ READY_VIDEO      │
         │ (form shown)    │  │ (form shown)     │
         └────────┬────────┘  └────────┬─────────┘
                  │                     │
              Click Join            Click Join
                  │                     │
                  ↓                     ↓
         ┌─────────────────────────────────────┐
         │  CONNECTING                         │
         │  (submitting=true, loading...)      │
         └────────┬────────────────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
   ✓ Match             ✗ Mismatch
        │                   │
        ↓                   ↓
  ┌──────────┐      ┌────────────────┐
  │ SYNCED   │      │ ERROR_SHOWN    │
  │Navigate  │      │ Alert displays │
  │listener  │      └───────┬────────┘
  └──────────┘              │
                       Click "Return Home"
                            │
                            ↓
                      Back to INITIAL
```

---

## Component Interaction Diagram

```
┌──────────────┐
│  JoinPage    │
└──────┬───────┘
       │ uses
       ↓
   ┌─────────────────────────────────────┐
   │ Local State:                        │
   │ - code                              │
   │ - selectedBroadcastType             │
   │ - error                             │
   │ - submitting                        │
   └──────────┬──────────────────────────┘
              │
              │ updates (setters)
              ↓
   ┌──────────────────────────────────┐
   │ useUIStore (Zustand)             │
   │ - connectionStatus               │
   │ - sessionTypeError               │
   │ - broadcastType                  │
   │ - videoSource                    │
   └──────┬───────────────────────────┘
          │
          │ triggers
          ↓
   ┌──────────────────────────────────┐
   │ useEffect Triggers:              │
   │ 1. Navigation on SYNCED          │
   │ 2. Error on OFFLINE              │
   │ 3. Alert on sessionTypeError     │
   └──────┬───────────────────────────┘
          │
          │ causes renders
          ↓
   ┌──────────────────────────────────┐
   │ Conditional Components:          │
   │ - InvalidSessionTypeAlert        │
   │ - Type Selection Modal           │
   │ - Code Entry Form                │
   │ - Error Messages                 │
   └──────────────────────────────────┘
```

---

## Socket Event Timeline

```
Time    Client                      Server
────────────────────────────────────────────────────────

T0      User enters code
        User selects type
        User clicks join
        │
T1      socket.emit('JOIN_ROOM')  →  
                                      Receives event
                                      Validates room
T2                                    Validates type
                                      │
T3                                 ✓ Match OR ✗ Mismatch
                                      │
T4                              ← socket.emit('SYNC_STATE') OR
                              ← socket.emit('ROOM_JOIN_ERROR')
        
T5      Receives response
        Updates store
        Triggers render
        │
T6      Shows result
        (Either: navigate to listener
         Or: show error alert)
```

---

## Summary

✅ **Flow is linear and simple**
- Code → Type → Join
- No extra steps
- Clear error handling

✅ **Validation happens server-side**
- Prevents invalid joins
- Clear error messages
- Type mismatch detection

✅ **Data flows correctly**
- Listener selections sent to server
- Server's videoSource sent back
- Client uses it to initialize media

✅ **User experience is smooth**
- Progressive disclosure (type selection after code)
- Clear error messaging
- Easy recovery/retry

✅ **System is scalable**
- Multiple listeners supported
- All stay synchronized
- Works with any video source
