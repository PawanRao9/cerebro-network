# 🎯 Getting Started Checklist

## ✅ Before You Start

- [ ] Node.js v18+ installed (`node --version`)
- [ ] npm installed (`npm --version`)
- [ ] Two terminal windows open
- [ ] Two browser tabs/windows ready for testing
- [ ] Read `FINAL_SUMMARY.md` (5 min)

---

## ✅ Step 1: Start Backend Server

### Terminal 1 (Backend)
```bash
cd server
npm install
npm run dev
```

**Expected Output:**
```
╔══════════════════════════════════════════╗
║   CEREBRO CODE RED SYNCHRONIZER — SERVER ║
╠══════════════════════════════════════════╣
║   Status:  ONLINE                       ║
║   Port:    5000                         ║
║   Time:    2026-03-14T...               ║
╚══════════════════════════════════════════╝
```

**Verification:**
- [ ] Server starts on port 5000
- [ ] No errors in output
- [ ] Ready to accept connections

---

## ✅ Step 2: Start Frontend

### Terminal 2 (Frontend)
```bash
cd cerebro-sync-ui
npm install
npm run dev
```

**Expected Output:**
```
  ➜  Local:   http://localhost:5173/
  ➜  press h to show help
```

**Verification:**
- [ ] Frontend starts on port 5173
- [ ] No errors in output
- [ ] Ready to open in browser

---

## ✅ Step 3: Open Browser

### Browser Tab 1 (Broadcaster)
1. [ ] Open `http://localhost:5173`
2. [ ] Click "Start Broadcast"
3. [ ] Wait for room code to appear
4. [ ] Copy the room code (e.g., "X7A9K2")

**Expected:**
- Room code appears (6 characters)
- Connected users: 1
- Connection status: BROADCASTING

### Browser Tab 2 (Listener)
1. [ ] Open `http://localhost:5173` in new tab
2. [ ] Click "Join Broadcast"
3. [ ] Paste the room code
4. [ ] Click "Join"

**Expected:**
- Broadcast appears
- Connected users: 2
- Latency displayed
- Signal strength shown

---

## ✅ Step 4: Test Core Functionality

### Test 1: Video Playback Synchronization
1. [ ] Broadcaster clicks PLAY button
2. [ ] Both tabs' videos start playing
3. [ ] Times are nearly identical (within 1 second)

### Test 2: Pause Synchronization
1. [ ] Broadcaster clicks PAUSE button
2. [ ] Both tabs' videos pause
3. [ ] Times match

### Test 3: Seek Synchronization
1. [ ] Broadcaster drags timeline to 1:30
2. [ ] Both tabs' videos jump to 1:30
3. [ ] Videos resume playing (if was playing)

### Test 4: User Count
1. [ ] Check that both tabs show "2 connected"
2. [ ] Open a 3rd listener tab
3. [ ] All three tabs show "3 connected"

### Test 5: Listener Disconnect
1. [ ] Close one listener tab
2. [ ] Remaining tabs show "2 connected"
3. [ ] Broadcaster can still control playback

### Test 6: Broadcaster Disconnect
1. [ ] Close broadcaster tab
2. [ ] Listener tab shows "Broadcast ended"
3. [ ] Cannot rejoin the same room

---

## ✅ Step 5: Advanced Testing

### Test 7: Reconnection
1. [ ] Open broadcaster tab, create room, note code
2. [ ] Open listener tab, join room
3. [ ] Broadcaster plays (listeners sync)
4. [ ] Listener closes tab
5. [ ] Listener opens new tab, joins same room code
6. [ ] Listener receives current video state

### Test 8: Multiple Listeners
1. [ ] Broadcaster creates room
2. [ ] 3+ listeners join same room
3. [ ] All receive same playback events
4. [ ] All show same user count

### Test 9: Latency Measurement
1. [ ] Join as listener
2. [ ] Check "Latency" display (updates every 3s)
3. [ ] Check "Signal Strength" indicator
   - Green (STRONG) = 0-50ms
   - Yellow (MEDIUM) = 50-150ms
   - Red (WEAK) = 150ms+

### Test 10: Browser Console Logs
1. [ ] Open DevTools (F12)
2. [ ] Check Console tab
3. [ ] Should see messages like:
   ```
   [SOCKET] Connected: socket-abc123
   [SYNC] Drift detected: 0.523s — correcting
   ```

---

## ✅ Step 6: Verify Server Logs

### Check Backend Terminal
Look for logs like:
```
[CONNECT] socket-abc123
[ROOM CREATED] X7A9K2 by socket-abc123
[JOINED] socket-def456 → room X7A9K2 (2 users)
[PLAY] room X7A9K2 at 0.00s
[PAUSE] room X7A9K2 at 45.30s
[SEEK] room X7A9K2 → 90.00s
```

**Verification:**
- [ ] See [ROOM CREATED] when broadcaster starts
- [ ] See [JOINED] when listener joins
- [ ] See [PLAY/PAUSE/SEEK] when broadcaster controls
- [ ] See [LEFT] when listener disconnects
- [ ] See [BROADCAST ENDED] when broadcaster disconnects

---

## ✅ Step 7: Documentation Review

### Quick Reference (15 min read)
- [ ] Read `QUICK_REFERENCE.md`
- [ ] Understand core concepts
- [ ] Know how to debug issues

### Complete Reference (30 min read)
- [ ] Read `IMPLEMENTATION_SUMMARY.md`
- [ ] Understand architecture
- [ ] Know all socket events

### File Details (20 min read)
- [ ] Read `IMPLEMENTATION_DETAILS.md`
- [ ] Understand file structure
- [ ] Know code organization

---

## ✅ Troubleshooting Checklist

### Issue: Listeners don't receive playback events
- [ ] Check backend terminal for [JOINED] messages
- [ ] Check browser console for socket connection errors
- [ ] Verify both broadcaster and listener have same roomCode
- [ ] Restart both services

### Issue: Videos not synchronized
- [ ] Allow 0.3 second drift (auto-corrected)
- [ ] Check network latency in UI (look for red signal)
- [ ] Every 10 seconds should sync (SYNC_TICK)
- [ ] Close tab and rejoin to resync

### Issue: Error joining room
- [ ] Check room code format (must be 6 characters)
- [ ] Check that broadcaster hasn't disconnected
- [ ] Check room code spelling (case-insensitive)
- [ ] Try with capital letters

### Issue: Server won't start
- [ ] Check Node.js version: `node --version` (need v18+)
- [ ] Check port 5000 is available: `netstat -ano | grep 5000`
- [ ] Try different port: `PORT=5001 npm run dev`
- [ ] Check dependencies: `rm -rf node_modules && npm install`

### Issue: Frontend won't start
- [ ] Check Node.js version
- [ ] Check port 5173 is available
- [ ] Try different port: `npm run dev -- --port 5174`
- [ ] Clear cache: `rm -rf node_modules && npm install`

### Issue: Socket won't connect
- [ ] Check backend is running (`http://localhost:5000/health`)
- [ ] Check browser console for CORS errors
- [ ] Check firewall allows port 5000
- [ ] Refresh browser tab (Ctrl+R)

---

## ✅ Performance Expectations

### Latency
- **Good:** 0-50ms (STRONG signal)
- **OK:** 50-150ms (MEDIUM signal)
- **Poor:** 150ms+ (WEAK signal)

### Synchronization
- **Perfect:** Within 100ms
- **Good:** Within 300ms (auto-corrects)
- **Acceptable:** Within 1 second

### Drift Correction
- Automatic every 10 seconds
- Manual with SYNC_TICK events
- Threshold: 0.3 seconds (300ms)

---

## ✅ Next Steps

### If Everything Works:
1. [ ] Review documentation for details
2. [ ] Test with more users/browsers
3. [ ] Monitor server/browser logs
4. [ ] Plan production deployment

### If You Find Issues:
1. [ ] Check `QUICK_REFERENCE.md` → Debugging
2. [ ] Check `IMPLEMENTATION_SUMMARY.md` → Debugging
3. [ ] Review server logs for errors
4. [ ] Check browser console for errors
5. [ ] Restart services and try again

### For Production Deployment:
1. [ ] Read `IMPLEMENTATION_SUMMARY.md` → Deployment
2. [ ] Configure environment variables
3. [ ] Set up HTTPS
4. [ ] Monitor system resources
5. [ ] Set up logging/alerting

---

## ✅ Quick Commands Reference

### Start Services
```bash
# Terminal 1: Backend
cd server && npm install && npm run dev

# Terminal 2: Frontend
cd cerebro-sync-ui && npm install && npm run dev
```

### Check Health
```bash
# Check backend health
curl http://localhost:5000/health
# Returns: { "status": "ok", "uptime": 123.456 }

# Open frontend
# Visit: http://localhost:5173
```

### Stop Services
```bash
# Press Ctrl+C in each terminal
```

### Clean Install
```bash
# Remove node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
npm run dev
```

---

## ✅ Documentation Files Quick Reference

| Document | When to Use | Time |
|----------|------------|------|
| FINAL_SUMMARY.md | Overview of what was implemented | 5 min |
| README_IMPLEMENTATION.md | Getting started & quick overview | 10 min |
| QUICK_REFERENCE.md | During development/debugging | 20 min |
| IMPLEMENTATION_SUMMARY.md | Understanding architecture | 40 min |
| IMPLEMENTATION_DETAILS.md | Code/file organization | 20 min |
| VERIFICATION_CHECKLIST.md | Verifying all features | 30 min |
| DOCUMENTATION_INDEX.md | Finding information | 10 min |

---

## ✅ Success Criteria

You'll know everything is working when:

1. ✅ Backend starts without errors
2. ✅ Frontend starts without errors
3. ✅ Broadcaster can create room (see 6-char code)
4. ✅ Listener can join with code
5. ✅ Play/pause/seek are synchronized
6. ✅ User count updates correctly
7. ✅ Disconnects handled gracefully
8. ✅ Server logs show connection events
9. ✅ Browser console shows socket events
10. ✅ No errors in either terminal

---

## 🎉 You're Ready!

Everything is set up and ready to use. Start by running the quick test steps above, then dive into the documentation as needed.

**Have fun synchronized video broadcasting! 🎬✨**

---

## 📞 Need Help?

1. Check `QUICK_REFERENCE.md` → "Debugging Tips"
2. Check `IMPLEMENTATION_SUMMARY.md` → "Debugging"
3. Review server logs for error messages
4. Check browser console for socket errors
5. Verify ports 5000 and 5173 are available
6. Try restarting both services

