# Quick Fix: Start New Match Not Working

If the "Start New Match" button doesn't work, try this:

## Option 1: Use Browser Console (On Phone)

1. Open browser on phone
2. Try to access console (varies by browser)
3. Run this command:

```javascript
// Quick fix - create match and navigate
const matchId = creasecastTest.createTestMatch();
console.log('Match created:', matchId);
// Then click "Continue Match" button
```

## Option 2: Check Button State

The button might be disabled if:
- Access is expired
- A LIVE match already exists

Check the button - if it's grayed out, it's disabled.

## Option 3: Manual Navigation

Run this in console:

```javascript
// Create match
const matchId = creasecastTest.createTestMatch();

// Force navigation
sessionStorage.setItem('creasecast_force_navigate', JSON.stringify({
  screen: 'match-setup',
  matchId: matchId
}));

location.reload();
```

## Option 4: Check Console Logs

When you click the button, you should see:
- 🖱️ Start New Match button clicked!
- 🔍 handleStartNewMatch called
- 🔄 Creating new match...

If you don't see these, the click isn't registering.
