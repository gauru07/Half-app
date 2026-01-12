# CreaseCast Testing Guide

## Quick Start

### 1. Start Development Server

```bash
npm run dev
```

The server will start at `http://localhost:5173`

### 2. Test on Android Phone

1. **Find your computer's IP address:**
   - Mac/Linux: `ifconfig | grep "inet "` or `ipconfig getifaddr en0`
   - Windows: `ipconfig`
   - Look for your local network IP (usually `192.168.x.x`)

2. **Connect phone to same WiFi network**

3. **Open browser on phone:**
   - Go to: `http://YOUR_IP:5173`
   - Example: `http://192.168.1.100:5173`

4. **For easier access, bookmark the URL**

## Testing Workflow

### Screen 1: Access / Login Screen

**Test Credentials:**
- Username: `demo` / Password: `demo123`
- Username: `test` / Password: `test123`
- Username: `admin` / Password: `admin123`
- Username: `user` / Password: `user123`

**Test Cases:**
- ✅ Valid login → Should navigate to Splash
- ✅ Invalid credentials → Should show error
- ✅ Empty fields → Button disabled
- ✅ Multi-device warning (if applicable)
- ✅ Access expiry (test with expired account)

### Screen 2: Splash Screen

**Test Cases:**
- ✅ Auto-cleanup of expired matches
- ✅ Integrity check (multiple LIVE matches)
- ✅ Restore last active match
- ✅ Navigate to Home Dashboard

### Screen 3: Home Dashboard

**Test Cases:**
- ✅ Start New Match (creates DRAFT match)
- ✅ Continue Match (if DRAFT/LIVE exists)
- ✅ Completed Matches (view and export)
- ✅ Lunch Break button
- ✅ Access expired banner (if expired)
- ✅ Integrity error handling

### Screen 4: Match Setup

**Test Cases:**
- ✅ All fields editable in DRAFT
- ✅ Auto-save on every change
- ✅ Validation errors shown
- ✅ Start Match button disabled until valid
- ✅ Long-press to start match
- ✅ Lock confirmation dialog
- ✅ Match status changes to LIVE after start

## Clearing Data for Fresh Testing

### Option 1: Browser DevTools (Recommended)

1. Open browser DevTools (F12)
2. Go to **Application** tab (Chrome) or **Storage** tab (Firefox)
3. Click **Local Storage** → `http://localhost:5173`
4. Click **Clear All** or delete specific keys:
   - `creasecast_accessState`
   - `creasecast_matches`
   - `creasecast_lastActiveMatchId`
   - `creasecast_matchSetup_*`

### Option 2: Console Commands

Open browser console (F12) and run:

```javascript
// Clear all CreaseCast data
localStorage.clear();

// Or clear specific items
localStorage.removeItem('creasecast_accessState');
localStorage.removeItem('creasecast_matches');
localStorage.removeItem('creasecast_lastActiveMatchId');

// Clear all match setups
Object.keys(localStorage).forEach(key => {
  if (key.startsWith('creasecast_matchSetup_')) {
    localStorage.removeItem(key);
  }
});
```

### Option 3: Incognito/Private Mode

- Open app in incognito/private window
- Fresh state every time
- Good for testing first-time user flow

## Testing Edge Cases

### Access Expiry

1. Login with valid credentials
2. Manually expire access in localStorage:
```javascript
const access = JSON.parse(localStorage.getItem('creasecast_accessState'));
access.expiryDateUTC = new Date(Date.now() - 1000).toISOString();
localStorage.setItem('creasecast_accessState', JSON.stringify(access));
```
3. Refresh page → Should show read-only mode

### Multiple LIVE Matches (Integrity Error)

1. Create multiple matches
2. Manually set them to LIVE:
```javascript
const matches = JSON.parse(localStorage.getItem('creasecast_matches'));
matches.forEach(m => m.matchStatus = 'LIVE');
localStorage.setItem('creasecast_matches', JSON.stringify(matches));
```
3. Refresh → Should show Admin Resolution screen

### Match Auto-Cleanup

1. Create a match
2. Set it to expire:
```javascript
const matches = JSON.parse(localStorage.getItem('creasecast_matches'));
matches[0].autoDeleteAfterUTC = new Date(Date.now() - 1000).toISOString();
localStorage.setItem('creasecast_matches', JSON.stringify(matches));
```
3. Restart app → Should auto-delete on Splash

## Debugging Tips

### View Current State

```javascript
// View access state
console.log(JSON.parse(localStorage.getItem('creasecast_accessState')));

// View all matches
console.log(JSON.parse(localStorage.getItem('creasecast_matches')));

// View match setup
const matchId = 'match_1234567890';
console.log(JSON.parse(localStorage.getItem(`creasecast_matchSetup_${matchId}`)));
```

### Check Network Issues

- Open DevTools → Network tab
- Check for failed requests
- Firebase calls are mocked, so should always succeed

### React DevTools

- Install React DevTools browser extension
- Inspect component state
- View Zustand store state

## Testing Checklist

### ✅ Login Flow
- [ ] Login with valid credentials
- [ ] Login with invalid credentials
- [ ] Multi-device warning
- [ ] Access expiry handling

### ✅ Splash Screen
- [ ] Auto-cleanup works
- [ ] Integrity check works
- [ ] Navigation works

### ✅ Home Dashboard
- [ ] Create new match
- [ ] Continue match
- [ ] View completed matches
- [ ] Export matches
- [ ] Access expiry banner

### ✅ Match Setup
- [ ] All fields editable
- [ ] Auto-save works
- [ ] Validation works
- [ ] Long-press start match
- [ ] Lock confirmation
- [ ] Match goes LIVE

## Common Issues

### "Cannot find module" errors
- Run `npm install` to install dependencies

### Port already in use
- Change port in `vite.config.ts` or kill process using port 5173

### Changes not reflecting
- Hard refresh: `Ctrl+Shift+R` (Windows) or `Cmd+Shift+R` (Mac)
- Clear browser cache

### TypeScript errors
- Run `npx tsc --noEmit` to check for errors
- Fix errors before testing

## Mobile Testing Tips

1. **Use Chrome DevTools Device Mode:**
   - F12 → Toggle device toolbar (Ctrl+Shift+M)
   - Test different screen sizes

2. **Test Touch Events:**
   - Long-press on buttons
   - Swipe gestures (if implemented)
   - Keyboard behavior

3. **Test Network Conditions:**
   - DevTools → Network → Throttling
   - Test offline mode

4. **Test on Real Device:**
   - Connect phone to same WiFi
   - Access via IP address
   - Test actual touch interactions

## Next Steps

After testing, you can:
1. Build for production: `npm run build`
2. Deploy to hosting service
3. Create Android app (using Capacitor/Cordova if needed)
