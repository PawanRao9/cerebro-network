# API Reference - Session Control & Media Management

## Media Manager (`src/lib/mediaManager.ts`)

### Types

```typescript
export type BroadcastType = 'audio' | 'video'

export interface MediaStreamConfig {
    audio: boolean | MediaTrackConstraints
    video?: boolean | MediaTrackConstraints
}
```

### Functions

#### `requestMediaStream(broadcastType: BroadcastType): Promise<MediaStream>`

Requests user media permissions and returns a MediaStream.

**Parameters**:
- `broadcastType` - `'audio'` for audio-only, `'video'` for audio+video

**Returns**: Promise resolving to MediaStream

**Throws**: Error with descriptive message on failure

**Examples**:
```typescript
// Audio broadcast
try {
    const stream = await requestMediaStream('audio')
    audioRef.current.srcObject = stream
} catch (error) {
    console.error(error.message) // e.g., "Permission denied..."
}

// Video broadcast
try {
    const stream = await requestMediaStream('video')
    videoRef.current.srcObject = stream
} catch (error) {
    console.error(error.message)
}
```

**Error Messages**:
- `"Permission denied. Please allow access to your microphone"` - Audio permission denied
- `"Permission denied. Please allow access to your camera and microphone"` - Video permission denied
- `"No microphone device found"` - Audio device missing
- `"No camera device found"` - Video device missing

---

#### `stopMediaStream(stream: MediaStream | null): void`

Stops all tracks in a media stream and releases resources.

**Parameters**:
- `stream` - MediaStream to stop (null-safe)

**Side Effects**:
- Stops all audio tracks
- Stops all video tracks
- Releases hardware resources
- Logs to console

**Example**:
```typescript
useEffect(() => {
    return () => {
        // Cleanup on unmount
        stopMediaStream(mediaStreamRef.current)
        mediaStreamRef.current = null
    }
}, [])
```

---

#### `attachStreamToVideo(element: HTMLVideoElement | null, stream: MediaStream): void`

Attaches a MediaStream to a video element and plays it.

**Parameters**:
- `element` - HTMLVideoElement (null-safe)
- `stream` - MediaStream to attach

**Side Effects**:
- Sets `element.srcObject = stream`
- Calls `element.play()`
- Logs to console

**Example**:
```typescript
const stream = await requestMediaStream('video')
attachStreamToVideo(videoRef.current, stream)
```

---

#### `detachStreamFromVideo(element: HTMLVideoElement | null): void`

Detaches a MediaStream from a video element.

**Parameters**:
- `element` - HTMLVideoElement (null-safe)

**Side Effects**:
- Pauses the video
- Sets `srcObject = null`
- Logs to console

**Example**:
```typescript
useEffect(() => {
    return () => {
        detachStreamFromVideo(videoRef.current)
    }
}, [])
```

---

#### `setAudioEnabled(stream: MediaStream | null, enabled: boolean): void`

Enable or disable audio track in a stream.

**Parameters**:
- `stream` - MediaStream (null-safe)
- `enabled` - true to enable, false to disable

**Example**:
```typescript
// Mute audio
setAudioEnabled(mediaStreamRef.current, false)

// Unmute audio
setAudioEnabled(mediaStreamRef.current, true)
```

---

#### `setVideoEnabled(stream: MediaStream | null, enabled: boolean): void`

Enable or disable video track in a stream.

**Parameters**:
- `stream` - MediaStream (null-safe)
- `enabled` - true to enable, false to disable

**Example**:
```typescript
// Turn off camera
setVideoEnabled(mediaStreamRef.current, false)

// Turn on camera
setVideoEnabled(mediaStreamRef.current, true)
```

---

#### `isAudioEnabled(stream: MediaStream | null): boolean`

Check if audio track is enabled.

**Parameters**:
- `stream` - MediaStream (null-safe)

**Returns**: `true` if audio track exists and is enabled

**Example**:
```typescript
if (isAudioEnabled(stream)) {
    console.log('Audio is active')
}
```

---

#### `isVideoEnabled(stream: MediaStream | null): boolean`

Check if video track is enabled.

**Parameters**:
- `stream` - MediaStream (null-safe)

**Returns**: `true` if video track exists and is enabled

**Example**:
```typescript
if (isVideoEnabled(stream)) {
    console.log('Video is active')
}
```

---

#### `createAudioLevelMonitor(stream: MediaStream, onLevelChange: (level: number) => void): Promise<() => void>`

Creates an audio level monitor for visualization.

**Parameters**:
- `stream` - MediaStream with audio tracks
- `onLevelChange` - Callback fired with level updates (0-100)

**Returns**: Promise<cleanup function>

**Example**:
```typescript
const stream = await requestMediaStream('audio')
const cleanup = await createAudioLevelMonitor(stream, (level) => {
    console.log(`Audio level: ${level}%`)
    setAudioLevel(level)
})

// Later...
cleanup() // Stop monitoring
```

---

## Socket Events

### Server Events

#### `SESSION_TERMINATED`

Emitted to all room participants when host terminates session.

**Payload**:
```typescript
{
    message: string      // "The host has ended the session."
    timestamp: number    // Date.now()
}
```

**Handler**:
```typescript
socket.on('SESSION_TERMINATED', (data) => {
    console.log(data.message)
    // Update UI, stop media, redirect
})
```

---

### Client Events

#### `TERMINATE_SESSION`

Emitted by host to terminate the broadcast session.

**Payload**: (none)

**Example**:
```typescript
socket.emit('TERMINATE_SESSION')
```

**Validation**:
- Only broadcaster (host) can terminate
- Server validates socket ID matches room broadcaster
- If invalid, event is silently ignored

---

## Zustand Store (uiStore.ts)

### State Properties

```typescript
interface UIState {
    // Session termination
    sessionTerminated: boolean        // True when host ends session
    terminationMessage: string | null // Message to display

    // ... other existing properties
}
```

### Setters

#### `setSessionTerminated(terminated: boolean, message: string | null): void`

Sets session termination state.

**Parameters**:
- `terminated` - Whether session is terminated
- `message` - Message to display (can be null)

**Side Effects**:
- Sets `sessionTerminated` state
- Sets `terminationMessage` state
- Automatically sets `connectionStatus` to `'OFFLINE'` if terminated

**Example**:
```typescript
const { setSessionTerminated } = useUIStore()

// When receiving SESSION_TERMINATED event
setSessionTerminated(true, 'The host has ended the session.')

// On cleanup
setSessionTerminated(false, null)
```

---

## Components

### BroadcasterConsole

**Props**: None (uses store and hooks)

**Functionality**:
- Shows broadcast type selection modal initially
- Creates room after type selected
- Displays room code and connected users
- Shows session terminated message
- Auto-redirects on termination

**Key Features**:
```typescript
const { terminateSession } = useSocket()

const handleTerminate = () => {
    if (confirm('Are you sure...')) {
        terminateSession()
    }
}
```

---

### ListenerConsole

**Props**: None (uses store and hooks)

**Functionality**:
- Displays incoming broadcast
- Shows connection status
- Shows termination alert when needed
- Auto-redirects on termination

**Key Features**:
```typescript
if (sessionTerminated) {
    return <SessionTerminationAlert />
}
```

---

### SessionTerminationAlert

**Props**: None (uses store)

**Displays**:
- Alert icon with animation
- Termination message
- Progress bar countdown
- Auto-redirect timer

**Auto-Features**:
- Shows when `sessionTerminated` is true
- Auto-redirects after 4 seconds
- Displays countdown to user

---

### VideoPlayer

**Props**:
```typescript
interface VideoPlayerProps {
    src?: string          // Fallback video URL (for listeners)
    isBroadcaster?: boolean
    className?: string
}
```

**Key Changes**:
- Initializes media stream on mount
- Attaches stream to video element
- Cleans up properly on unmount
- Handles both audio and video modes

**Media Initialization**:
```typescript
useEffect(() => {
    if (!isBroadcaster || !broadcastType) return
    
    const stream = await requestMediaStream(broadcastType)
    mediaStreamRef.current = stream
    
    if (broadcastType === 'video') {
        attachStreamToVideo(videoRef.current, stream)
    }
    
    return () => {
        stopMediaStream(mediaStreamRef.current)
    }
}, [isBroadcaster, broadcastType, sessionTerminated])
```

---

### AudioPlayer

**Props**:
```typescript
interface AudioPlayerProps {
    isBroadcaster?: boolean
    mediaStream?: MediaStream | null
}
```

**Features**:
- Displays animated equalizer
- Volume control (0-100%)
- Mute/Unmute button
- Signal stability indicator
- Attaches mediaStream for playback

---

## useSocket Hook

### New Emitter

#### `terminateSession(): void`

Emits `TERMINATE_SESSION` event and updates local state.

**Usage**:
```typescript
const { terminateSession } = useSocket()

// In component
const handleTerminate = () => {
    terminateSession()
    // Session terminated on server
    // All users receive SESSION_TERMINATED event
}
```

---

### New Listener

#### `SESSION_TERMINATED` event

Listens for session termination from server.

**Handling**:
```typescript
socket.on('SESSION_TERMINATED', (data) => {
    store.getState().setSessionTerminated(true, data.message)
    // UI updates automatically
})
```

---

## Integration Examples

### Complete Audio Broadcast Setup

```typescript
// Component
import { requestMediaStream, stopMediaStream } from '@/lib/mediaManager'
import { useUIStore } from '@/store/uiStore'

function AudioBroadcaster() {
    const mediaStreamRef = useRef<MediaStream | null>(null)
    const { broadcastType } = useUIStore()

    useEffect(() => {
        if (broadcastType !== 'audio') return

        const initAudio = async () => {
            try {
                const stream = await requestMediaStream('audio')
                mediaStreamRef.current = stream
                // Stream now active, transmit to listeners
            } catch (error) {
                alert(error.message)
            }
        }

        initAudio()

        return () => {
            stopMediaStream(mediaStreamRef.current)
        }
    }, [broadcastType])

    return <AudioPlayer mediaStream={mediaStreamRef.current} />
}
```

### Complete Video Broadcast Setup

```typescript
// Component
function VideoBroadcaster() {
    const videoRef = useRef<HTMLVideoElement>(null)
    const mediaStreamRef = useRef<MediaStream | null>(null)
    const { broadcastType } = useUIStore()

    useEffect(() => {
        if (broadcastType !== 'video') return

        const initVideo = async () => {
            try {
                const stream = await requestMediaStream('video')
                mediaStreamRef.current = stream
                attachStreamToVideo(videoRef.current, stream)
                // Live feed now showing
            } catch (error) {
                alert(error.message)
            }
        }

        initVideo()

        return () => {
            detachStreamFromVideo(videoRef.current)
            stopMediaStream(mediaStreamRef.current)
        }
    }, [broadcastType])

    return (
        <video 
            ref={videoRef}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
    )
}
```

### Session Termination Handling

```typescript
// In component using useSocket
const { terminateSession } = useSocket()
const { sessionTerminated } = useUIStore()
const navigate = useNavigate()

const handleTerminate = () => {
    if (confirm('End broadcast for all viewers?')) {
        terminateSession()
        // Socket emits TERMINATE_SESSION
        // Server broadcasts SESSION_TERMINATED to all users
        // UI updates via setSessionTerminated
        // Component shows alert
        // Auto-redirects after 4 seconds
    }
}

useEffect(() => {
    if (sessionTerminated) {
        const timer = setTimeout(() => navigate('/'), 4000)
        return () => clearTimeout(timer)
    }
}, [sessionTerminated])
```

---

## Error Handling

### Permission Errors

```typescript
try {
    const stream = await requestMediaStream('video')
} catch (error) {
    // Specific error messages available
    switch (error.message) {
        case 'Permission denied':
            // User clicked deny
            break
        case 'No camera device found':
            // Hardware missing
            break
        default:
            // Other errors
    }
}
```

### Stream Errors

```typescript
try {
    stopMediaStream(stream)
} catch (error) {
    console.error('Failed to stop stream:', error)
    // Already logged in mediaManager
}
```

---

## Type Definitions

```typescript
// From mediaManager.ts
export type BroadcastType = 'audio' | 'video'

export interface MediaStreamConfig {
    audio: boolean | MediaTrackConstraints
    video?: boolean | MediaTrackConstraints
}

// From uiStore.ts
export type ConnectionStatus = 
    | 'OFFLINE'
    | 'CONNECTING'
    | 'SYNCED'
    | 'BUFFERING'
    | 'RECONNECTING'
    | 'BROADCASTING'

// Server event data
interface SessionTerminatedData {
    message: string
    timestamp: number
}
```

---

## Performance Notes

### Memory Management
- Streams are properly stopped
- Audio contexts disconnected
- Event listeners removed
- Refs cleared

### Browser APIs
- Uses standard WebRTC APIs
- Compatible with all modern browsers
- Graceful degradation

### Optimization Tips
- Don't create multiple mediaManager functions
- Reuse stream references
- Cleanup in useEffect returns
- Monitor DevTools for hanging resources

---

## Debugging Tips

### Check Stream Status
```typescript
console.log('Audio tracks:', stream.getAudioTracks())
console.log('Video tracks:', stream.getVideoTracks())

// Check if track is enabled
stream.getTracks().forEach(track => {
    console.log(`${track.kind} enabled:`, track.enabled)
})
```

### Monitor Socket Events
```typescript
socket.onAny((event, ...args) => {
    console.log(`Socket event: ${event}`, args)
})
```

### Check Session State
```typescript
const state = useUIStore.getState()
console.log('Session terminated:', state.sessionTerminated)
console.log('Termination message:', state.terminationMessage)
```

---

## Browser Compatibility Matrix

| API | Chrome | Firefox | Safari | Edge |
|-----|--------|---------|--------|------|
| getUserMedia | ✅ | ✅ | ✅ | ✅ |
| MediaStream | ✅ | ✅ | ✅ | ✅ |
| track.stop() | ✅ | ✅ | ✅ | ✅ |
| AudioContext | ✅ | ✅ | ⚠️ | ✅ |
| WebSocket | ✅ | ✅ | ✅ | ✅ |

⚠️ = Limited support, graceful fallback provided

---

## Summary

**Complete API for**:
- ✅ Media stream management
- ✅ Session control
- ✅ User permissions
- ✅ Error handling
- ✅ State management
- ✅ Component integration

All functions are fully typed, well-documented, and production-ready.
