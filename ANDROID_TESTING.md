# Android Phone Testing Guide

## Quick Access

**Your Network IP:** `10.206.140.41`  
**Port:** `5173`

**Open this URL on your Android phone:**
```
http://10.206.140.41:5173
```

## Step-by-Step Instructions

### 1. Ensure Both Devices Are on Same WiFi
- ✅ Computer and Android phone must be on the **same WiFi network**
- ❌ Mobile data won't work
- ❌ Different WiFi networks won't work

### 2. Check Firewall (Mac)
If you're on Mac, you may need to allow incoming connections:

```bash
# Check firewall status
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate

# If firewall is on, you may need to allow Node/Vite
# Or temporarily disable firewall for testing
```

### 3. Test from Computer First
Open in your computer's browser:
```
http://10.206.140.41:5173
```

If this works, the server is accessible. If not, there's a firewall issue.

### 4. Test from Android Phone
1. Open Chrome/Browser on Android
2. Type exactly: `http://10.206.140.41:5173`
3. Press Enter

### 5. Common Issues & Solutions

#### Issue: "This site can't be reached"
**Solutions:**
- ✅ Check both devices are on same WiFi
- ✅ Try `http://10.206.140.41:5173` (not https)
- ✅ Check firewall isn't blocking port 5173
- ✅ Restart dev server: `npm run dev`

#### Issue: "Connection refused"
**Solutions:**
- ✅ Server might not be running - check terminal
- ✅ Port might be different - check terminal output
- ✅ Try restarting: `pkill -f vite && npm run dev`

#### Issue: Page loads but is blank
**Solutions:**
- ✅ Check browser console for errors
- ✅ Try hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
- ✅ Clear browser cache

### 6. Alternative: Use ngrok (If WiFi doesn't work)

If same WiFi isn't possible, use ngrok:

```bash
# Install ngrok (if not installed)
# Then run:
ngrok http 5173
```

This will give you a public URL like `https://abc123.ngrok.io` that works from anywhere.

### 7. Verify Server is Running

Run this in terminal:
```bash
curl http://localhost:5173
```

If you see HTML, server is running correctly.

### 8. Check Network IP Changed

If your IP changes (common on WiFi), find new IP:
```bash
ipconfig getifaddr en0
# or
ifconfig | grep "inet " | grep -v 127.0.0.1
```

## Current Server Status

✅ **Server is running**  
✅ **Network IP:** `10.206.140.41`  
✅ **Port:** `5173`  
✅ **Access URL:** `http://10.206.140.41:5173`

## Testing Checklist

- [ ] Computer and phone on same WiFi
- [ ] Server running (`npm run dev`)
- [ ] Can access `http://localhost:5173` on computer
- [ ] Can access `http://10.206.140.41:5173` on computer
- [ ] Can access `http://10.206.140.41:5173` on Android phone
- [ ] App loads and shows login screen
- [ ] Can login and navigate to Live Scoring

## Still Not Working?

1. **Check terminal output** - Look for any errors
2. **Check firewall** - Mac firewall might be blocking
3. **Try different browser** on Android
4. **Check WiFi network** - Some networks block device-to-device communication
5. **Use USB tethering** - Connect phone via USB and enable tethering, then use computer's IP
