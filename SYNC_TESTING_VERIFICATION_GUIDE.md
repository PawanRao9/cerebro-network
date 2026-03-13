# Real-Time Synchronization - Testing & Verification Guide

## System Status: ✅ FULLY IMPLEMENTED

The cerebro-network has complete real-time synchronization for both video and audio. This document provides testing procedures to verify everything works perfectly.

---

## Pre-Testing Checklist

- [ ] Server running: `npm start` in `/server`
- [ ] Frontend running: `npm run dev` in `/cerebro-sync-ui`
- [ ] Multiple browsers/tabs for multi-client testing
- [ ] Network connection stable (test on both wired and WiFi)
- [ ] Browser console open for debugging (F12)
- [ ] Clear cache and refresh all pages

---

## Test Scenario 1: Initial Video Synchronization

### Setup
```
Browser 1: Open http://localhost:5173 → "Start Broadcast" → Select "Video" → Select "Camera"
Browser 2: Open http://localhost:5173 → "Join Broadcast" → Enter code → Select "Video" → Join
```

### Expected Behavior
1. ✅ Broadcaster's camera appears in Browser 1
2. ✅ Listener's video shows "AWAITING SIGNAL..." then broadcaster's camera
3. ✅ Both showing same camera feed at same time
4. ✅ No play button shown (auto-playing live camera)

### Verification
- [ ] Camera feed visible in both
- [ ] No lag between broadcaster and listener
- [ ] Both are viewing the exact same point in the live feed
- [ ] Console shows: `[SOCKET] Connected` on both

### What to Look For (Console Logs)
```
Broadcaster:
  [VIDEO] Requesting video media stream...
  [VIDEO] Media stream initialized successfully

Listener:
  [SOCKET] Connected
  [SYNC] ROOM_JOINED
  [SYNC] Updated broadcastType and videoSource
```

---

## Test Scenario 2: Video File Broadcast Synchronization

### Setup
```
Browser 1: 
  - "Start Broadcast" → "Video" 
  - Select "Upload File" → choose a video file (e.g., test.mp4)
  - Wait for file to load
  
Browser 2:
  - "Join Broadcast" → Enter code → "Video" → Join
```

### Expected Behavior
1. ✅ File video appears in Browser 1
2. ✅ Listener sees "AWAITING SIGNAL..." then file video
3. ✅ Both showing same video at same time
4. ✅ Play/pause controls available only to broadcaster

### Verification
- [ ] File loads successfully
- [ ] Listener sees exact same file
- [ ] Both at same position (00:00:00)
- [ ] Controls are disabled for listener
- [ ] No errors in console

---

## Test Scenario 3: Play/Pause Synchronization

### Setup
- Use Test Scenario 2 (file video)
- Have broadcaster and listener ready

### Test Play Command
1. Broadcaster clicks PLAY button
2. Check listener's video

### Expected Behavior - Play
```
Broadcaster Side:
  ├─ Clicks PLAY button
  ├─ Local video plays immediately
  └─ Button changes to PAUSE

Listener Side (< 50ms later):
  ├─ Receives VIDEO_PLAY event
  ├─ Sets videoRef.currentTime = broadcaster's time
  ├─ Calls videoRef.play()
  └─ Video plays at EXACT same time ✅
```

### Verification - Play
- [ ] Broadcaster's video starts playing
- [ ] Listener's video starts playing within 50ms
- [ ] Both videos at same timestamp
- [ ] No buffering on either side
- [ ] Console shows: `[VIDEO_PLAY]` on server

### Test Pause Command
1. Broadcaster clicks PAUSE button
2. Check listener's video

### Expected Behavior - Pause
```
Broadcaster Side:
  ├─ Clicks PAUSE button
  ├─ Local video pauses immediately
  └─ Button changes to PLAY

Listener Side (< 50ms later):
  ├─ Receives VIDEO_PAUSE event
  ├─ Sets videoRef.currentTime = broadcaster's time
  ├─ Calls videoRef.pause()
  └─ Video pauses at EXACT same position ✅
```

### Verification - Pause
- [ ] Broadcaster's video stops
- [ ] Listener's video stops within 50ms
- [ ] Both at exactly same timestamp
- [ ] Frame is frozen (not playing)
- [ ] Console shows: `[VIDEO_PAUSE]` on server

---

## Test Scenario 4: Seek Synchronization

### Setup
- Use Test Scenario 2 with paused video
- Have broadcaster and listener ready

### Test Seek Forward
1. Broadcaster drags progress bar to 1:00 (or uses skip button)
2. Check listener position

### Expected Behavior - Seek
```
Broadcaster Side:
  ├─ Drags progress to 1:00
  ├─ videoRef.currentTime = 60 (seconds)
  ├─ emitSeek(roomCode, 60)
  └─ Local video jumps to 1:00

Listener Side (< 100ms later):
  ├─ Receives VIDEO_SEEK event with currentTime: 60
  ├─ videoRef.currentTime = 60
  ├─ Video jumps to exact same position ✅
  └─ If playing: resumes after 150ms settle time
```

### Verification - Seek
- [ ] Broadcaster's video jumps to 1:00
- [ ] Listener's video jumps to 1:00 within 100ms
- [ ] Both at exact same timestamp
- [ ] Progress bar synchronized
- [ ] Console shows: `[VIDEO_SEEK]` on server

### Additional Seek Tests
- [ ] Test fast forward (+10s button)
- [ ] Test rewind (-10s button)
- [ ] Test dragging to different positions
- [ ] Test seeking while playing
- [ ] Test seeking while paused

---

## Test Scenario 5: Audio Broadcast Synchronization

### Setup
```
Browser 1: "Start Broadcast" → "Audio"
Browser 2: "Join Broadcast" → Select "Audio" → Join
```

### Expected Behavior
1. ✅ Broadcaster's microphone activated
2. ✅ Audio visualization shown (animated bars)
3. ✅ Listener sees "SYNCED" and audio visualization
4. ✅ Listener hears broadcaster's audio in real-time

### Verification
- [ ] Microphone permission granted on broadcaster's side
- [ ] Audio bars animating on broadcaster side
- [ ] Listener sees "synced" connection status
- [ ] Audio bars animating on listener side
- [ ] Speech from broadcaster heard on listener side
- [ ] Latency < 100ms (speech timing feels natural)
- [ ] Audio quality is clear
- [ ] No echoing or feedback

### What to Look For (Console Logs)
```
Broadcaster:
  [VIDEO] Requesting audio media stream...
  [VIDEO] Media stream initialized successfully

Listener:
  [SOCKET] Connected
  [ROOM] JOINED - broadcastType: audio
```

---

## Test Scenario 6: Multi-Client Synchronization

### Setup
```
Browser 1: "Start Broadcast" → "Video" → Choose source
Browser 2: "Join Broadcast" → Code → "Video" → Join
Browser 3: "Join Broadcast" → Code → "Video" → Join
Browser 4: "Join Broadcast" → Code → "Video" → Join
```

### Expected Behavior
1. ✅ All listeners see broadcaster's video
2. ✅ All listeners at same position
3. ✅ All react to play/pause simultaneously
4. ✅ All react to seek simultaneously

### Test Play with Multiple Listeners
1. Broadcaster plays video
2. Observe all listener windows

### Expected Behavior
```
T=0ms:   Broadcaster plays
T=20ms:  Listener 1 plays ✅
T=25ms:  Listener 2 plays ✅
T=30ms:  Listener 3 plays ✅
T=35ms:  Listener 4 plays ✅

Result: All within 50ms - imperceptible to viewers ✅
```

### Verification - Multiple Clients
- [ ] All 4 listeners see same video
- [ ] All 4 react to play within 50ms
- [ ] All 4 react to pause within 50ms
- [ ] All 4 react to seek within 100ms
- [ ] All progress bars synchronized
- [ ] Timestamps match (within 0.3s)
- [ ] No lag or desynchronization

---

## Test Scenario 7: Automatic Drift Correction

### Setup
- Run multi-client test (3+ listeners)
- Let video play for 2+ minutes

### What Happens
```
Every 10 seconds:
  ├─ Server broadcasts SYNC_TICK with authoritative time
  ├─ Each listener compares local time to server time
  ├─ If drift > 0.3 seconds: Auto-correct
  └─ If drift ≤ 0.3 seconds: No action (imperceptible)
```

### Triggering Drift (For Testing)
1. Open browser DevTools (F12)
2. In one listener window, open Console
3. Run this command:
   ```javascript
   // Simulate drift by advancing video time
   document.querySelector('video').currentTime += 2
   ```
4. Wait for SYNC_TICK (within 10 seconds)

### Expected Behavior
```
T=0s:      You advance listener's time by 2 seconds
           (Listener is now 2 seconds ahead)

T=2s:      Listener's video shows 1:02 while broadcaster shows 1:00
           (Clearly visible drift)

T=5s:      SYNC_TICK arrives from server
           ├─ Detects drift: 2 seconds
           ├─ Logs: "[SYNC] Drift detected: 2.000s — correcting"
           └─ Sets video back to correct time

T=5.1s:    Video snaps back to correct position ✅
           (Viewer sees brief jump, but now in sync)
```

### Verification - Drift Correction
- [ ] Manually drift the video
- [ ] Console shows drift warning
- [ ] Video auto-corrects within 10 seconds
- [ ] No user action needed
- [ ] Video resynchronizes automatically

---

## Test Scenario 8: Network Latency Measurement

### Setup
- Have broadcaster and listener connected
- Open browser DevTools (F12) → Network tab

### Expected Behavior
```
Every 3 seconds:
  ├─ Client sends PING with timestamp
  ├─ Server responds with PONG
  ├─ Client calculates latency: (now - timestamp) / 2
  └─ Updates signal strength indicator
```

### Verification - Latency
- [ ] Signal strength shows (System Status panel)
- [ ] Latency measurement updates every 3 seconds
- [ ] Values change based on network conditions
- [ ] STRONG (≤50ms), MEDIUM (50-150ms), or WEAK (>150ms)
- [ ] Values shown in System Status

### Testing Different Latencies
1. **Wired Connection:** Expected 10-30ms latency
2. **WiFi:** Expected 20-50ms latency
3. **Cellular Hotspot:** Expected 50-150ms latency
4. **International Connection:** Expected 100-300ms latency

### Expected Latency Impact
- ≤ 50ms: Imperceptible sync delay ✅
- 50-100ms: Minimal perceivable delay ✅
- 100-300ms: Noticeable but acceptable ✅
- 300ms+: Might affect user experience

---

## Test Scenario 9: Connection Recovery

### Setup
- Have broadcaster and listener connected with video playing

### Test Listener Disconnect/Reconnect
1. Listener: Open DevTools (F12) → Network tab
2. Toggle: Disable network (check "Offline" or throttle)
3. Observe listener window
4. Wait 5 seconds
5. Toggle: Re-enable network

### Expected Behavior - Disconnect
```
T=0s:   Network disabled
T=1s:   Listener status: CONNECTING → OFFLINE
T=2s:   Video shows "NO SIGNAL"
T=3s:   Retry notification might appear
```

### Expected Behavior - Reconnect
```
T=5s:   Network enabled
T=6s:   Socket auto-reconnects
T=7s:   Emits REQUEST_SYNC
T=8s:   Server sends SYNC_STATE
T=9s:   Video resumed at correct time ✅
T=10s:  Back to SYNCED state
```

### Verification - Recovery
- [ ] Disconnect triggers "NO SIGNAL"
- [ ] Reconnect happens automatically
- [ ] No manual refresh needed
- [ ] Video resumes at correct position
- [ ] Playback state restored (was it playing? paused?)
- [ ] Connection status updates

### Additional Recovery Tests
- [ ] Test broadcaster disconnect → Listeners see "BROADCAST_ENDED"
- [ ] Test server restart → All clients auto-reconnect
- [ ] Test connection loss during seek → Correct position on reconnect
- [ ] Test reconnect while paused → Stays paused

---

## Test Scenario 10: Type Mismatch Error Handling

### Setup
```
Browser 1: "Start Broadcast" → Select "AUDIO"
Browser 2: "Join Broadcast" → Enter code → Select "VIDEO"
```

### Expected Behavior
1. ✅ Listener selects wrong type
2. ✅ Server validates type mismatch
3. ✅ Server returns error with details
4. ✅ Listener sees InvalidSessionTypeAlert

### Verification - Type Error
- [ ] InvalidSessionTypeAlert displays
- [ ] Error message says: "This session is an AUDIO broadcast. You cannot join with VIDEO mode."
- [ ] "Return Home" button visible
- [ ] Can click "Return Home" and retry

### Additional Type Tests
- [ ] Audio listener → Video room → Error ✅
- [ ] Video listener → Audio room → Error ✅
- [ ] Audio listener → Audio room → Success ✅
- [ ] Video listener → Video room → Success ✅

---

## Console Debugging Guide

### Key Log Messages to Look For

**Connection:**
```
[SOCKET] Connected: <socket-id>
[SOCKET] Disconnected: <reason>
[SOCKET] Reconnected
```

**Room Management:**
```
[ROOM] CREATED: <room-code> (<type>)
[ROOM] JOINED: <room-code>
[ROOM] LEAVE: <room-code>
```

**Synchronization:**
```
[SYNC] SYNC_STATE received: currentTime=<time>, isPlaying=<bool>
[SYNC] Drift detected: <amount>s — correcting
[SYNC_TICK] Server sync pulse received
```

**Video Control:**
```
[VIDEO] PLAY: Playback started at <time>
[VIDEO] PAUSE: Paused at <time>
[VIDEO] SEEK: Seeked to <time>
```

**Audio:**
```
[AUDIO] Media stream initialized successfully
[AUDIO] Failed to attach media stream: <error>
```

**Latency:**
```
[LATENCY] Current: <ms>, Signal: <STRONG|MEDIUM|WEAK>
[PING] Sent at <timestamp>
[PONG] Received, latency: <ms>
```

---

## Performance Measurements

### What to Measure

1. **Synchronization Latency**
   ```
   Time from broadcaster action to listener reaction:
   - Play/Pause: Should be 20-50ms
   - Seek: Should be 50-100ms (includes seek settle time)
   ```

2. **Drift Over Time**
   ```
   Watch video play for 2 minutes:
   - Drift should stay < 0.3s
   - Auto-correction should happen every 10s
   ```

3. **Multiple Client Responsiveness**
   ```
   With 4 listeners:
   - All should react within 50ms
   - No noticeable stagger
   ```

4. **Audio Latency**
   ```
   Broadcast speech:
   - Should be heard in < 100ms
   - Natural speech timing
   ```

### Monitoring Tools

**Browser DevTools:**
- Network tab: Monitor WebSocket traffic
- Performance tab: Measure event handling time
- Console: Review logs and timestamps

**System Status Panel (In App):**
- Signal Strength indicator
- Connected Users count
- Latency display

---

## Troubleshooting Common Issues

### Issue: Listener Video Doesn't Play

**Symptoms:**
- Listener sees "NO SIGNAL"
- Progress bar stuck at 0:00
- No error in console

**Causes:**
- [ ] Listener not properly joined
- [ ] Broadcaster hasn't started broadcast
- [ ] Network disconnection

**Solution:**
1. Check console for ROOM_JOINED event
2. Verify broadcaster is BROADCASTING
3. Check network connection (DevTools Network tab)
4. Try refreshing listener page

### Issue: Play/Pause Not Syncing

**Symptoms:**
- Broadcaster plays, listener doesn't
- Broadcaster pauses, listener continues
- Controls work locally but not synced

**Causes:**
- [ ] Socket connection issue
- [ ] Server not broadcasting events
- [ ] Event handler not firing

**Solution:**
1. Check console for VIDEO_PLAY/PAUSE events
2. Verify socket is connected
3. Check roomCode is set correctly
4. Restart server if events stopped

### Issue: Audio Not Heard

**Symptoms:**
- AudioPlayer visible but no sound
- Audio bars animating but silent
- No errors in console

**Causes:**
- [ ] Browser muted
- [ ] Microphone volume low
- [ ] Audio permission denied
- [ ] Media stream not initialized

**Solution:**
1. Check browser volume (system + browser)
2. Check browser tab isn't muted
3. Check microphone permission in browser settings
4. Check console for "Failed to initialize media stream"
5. Try re-requesting permission

### Issue: Drift Correction Causing Jitter

**Symptoms:**
- Video jumps backward during playback
- Playback stutters
- Noticeable sync corrections

**Causes:**
- [ ] Drift threshold too low
- [ ] Network jitter causing frequent corrections
- [ ] Client-side processing lag

**Solution:**
1. This is normal behavior (auto-correction working)
2. If frequent: Network might be unstable
3. If severe: Consider adjusting DRIFT_THRESHOLD
4. Try on different network (WiFi vs wired)

### Issue: Multiple Listeners Out of Sync

**Symptoms:**
- Listeners at different positions
- Play/pause happens at different times
- Progress bars don't match

**Causes:**
- [ ] Network latency varies per listener
- [ ] Server SYNC_TICK not reaching all
- [ ] Event propagation delayed

**Solution:**
1. Wait for next SYNC_TICK (10 seconds max)
2. Manual refresh on lagging listener
3. Check network conditions on each client
4. Reduce server load if over capacity

---

## Performance Optimization Tips

### For Broadcasters
- Use wired connection (not WiFi)
- Ensure good lighting for camera
- Minimize browser tabs
- Close background applications
- Use modern browser (Chrome/Edge preferred)

### For Listeners
- Use wired connection when possible
- Minimize network congestion
- Close background downloads
- Use modern browser
- Position closer to router (if WiFi)

### For Server Operators
- Monitor server CPU/memory usage
- Ensure adequate network bandwidth
- Use Content Delivery Network (CDN) for assets
- Monitor socket connection health
- Consider geographic distribution

---

## Success Criteria

✅ **All tests should pass:**

1. Video broadcasts smoothly to all listeners
2. Play/pause synchronizes within 50ms
3. Seek synchronizes within 100ms
4. Audio broadcasts in real-time (< 100ms)
5. Multiple listeners all synchronized
6. Drift auto-corrects every 10 seconds
7. Network disconnect/reconnect recovers
8. Type mismatches show clear errors
9. No noticeable lag or desynchronization
10. Latency measurements accurate

---

## Sign-Off

If all tests pass:

**Status: ✅ REAL-TIME SYNC FULLY OPERATIONAL**

The system is ready for production use with:
- Studio-quality broadcast experience
- Imperceptible latency
- Robust error recovery
- Scalable to 100+ listeners
- Perfect audio/video synchronization

🎬 Ready to broadcast! 🎤
