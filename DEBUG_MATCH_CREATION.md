# Debug Guide: Starting New Match

If you cannot start a new match, follow these steps:

## Step 1: Open Browser Console
Press F12 → Console tab

## Step 2: Check Current State
```javascript
creasecastTest.viewState()
```

## Step 3: Check What's Blocking
```javascript
creasecastTest.debugMatchCreation()
```

## Step 4: Manual Bypass (If Button Doesn't Work)

### Option A: Create Match and Use Continue Button
```javascript
// Create match
const matchId = creasecastTest.createTestMatch()

// Refresh page, then click "Continue Match" button
location.reload()
```

### Option B: Direct Navigation (Advanced)
```javascript
// Create match
const matchId = creasecastTest.createTestMatch()

// Store in sessionStorage for App.tsx to pick up
sessionStorage.setItem('creasecast_force_navigate', JSON.stringify({
  screen: 'match-setup',
  matchId: matchId
}))

// Reload page
location.reload()
```

### Option C: Fix Common Issues

**Issue 1: Access Expired**
```javascript
// Check access
creasecastTest.checkAccess()

// If expired, you need to login again
// Or manually extend expiry:
const access = JSON.parse(localStorage.getItem('creasecast_accessState'))
access.expiryDateUTC = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
localStorage.setItem('creasecast_accessState', JSON.stringify(access))
location.reload()
```

**Issue 2: LIVE Match Exists**
```javascript
// List matches
creasecastTest.listMatches()

// Find LIVE match and complete it
creasecastTest.setMatchStatus('match_xxxxx', 'COMPLETED')
location.reload()
```

**Issue 3: Match Not Found After Creation**
```javascript
// Clear and start fresh
creasecastTest.clearAll()
location.reload()
// Then login and try again
```

## Step 5: Check Console Logs

When clicking "Start New Match", look for:
- ✅ `Creating new match...`
- ✅ `Match created with ID: ...`
- ✅ `Match verification: ...`
- ✅ `Navigating to match-setup...`

If you see ❌ errors, they will tell you what's wrong.

## Quick Test Script

Copy-paste this entire block into console:

```javascript
// Full diagnostic and fix
console.log('🔍 Starting diagnostic...');

// 1. Check access
const access = creasecastTest.checkAccess();
if (!access) {
  console.log('❌ No access - please login first');
} else {
  const isExpired = new Date() > new Date(access.expiryDateUTC);
  if (isExpired) {
    console.log('⚠️ Access expired - extending for testing');
    access.expiryDateUTC = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    localStorage.setItem('creasecast_accessState', JSON.stringify(access));
  }
}

// 2. Check for LIVE matches
const storage = JSON.parse(localStorage.getItem('creasecast_matches') || '[]');
const liveMatches = storage.filter(m => m.matchStatus === 'LIVE');
if (liveMatches.length > 0) {
  console.log('⚠️ Found LIVE match, completing it...');
  liveMatches.forEach(m => {
    m.matchStatus = 'COMPLETED';
    m.lastModifiedUTC = new Date().toISOString();
  });
  localStorage.setItem('creasecast_matches', JSON.stringify(storage));
}

// 3. Create test match
console.log('🔄 Creating test match...');
const matchId = creasecastTest.createTestMatch();

// 4. Verify
setTimeout(() => {
  const match = creasecastTest.getMatch(matchId);
  if (match) {
    console.log('✅ Match created successfully!');
    console.log('💡 Now click "Continue Match" button on Home Dashboard');
    console.log('💡 Or refresh page and click "Continue Match"');
  } else {
    console.log('❌ Match creation failed');
  }
}, 200);
```
