# Troubleshooting Guide

## Common Issues & Solutions

### 1. "EMFILE: too many open files" Error

**Problem:** When running `npm run dev`, you get an error about too many open files.

**Solution:** This is already fixed in the updated `vite.config.ts`. The config now uses polling instead of file watchers.

**If you still get this error:**
```bash
# Increase file descriptor limit
ulimit -n 65536

# Then try again
npm run dev
```

### 2. Port Already in Use

**Problem:** Port 3000, 3001, 3002 are already in use.

**Solution:** Vite will automatically try the next available port. You can also specify a port:
```bash
npm run dev -- --port 5173
```

### 3. AWS Credentials Not Working

**Problem:** Getting "Access Denied" or "Invalid credentials" errors.

**Solution:**
1. Verify credentials in `.env.local`:
   ```
   VITE_AWS_ACCESS_KEY_ID=your_key
   VITE_AWS_SECRET_ACCESS_KEY=your_secret
   ```

2. Or use the app UI:
   - Click "KEY" button in top toolbar
   - Enter AWS credentials
   - Click "Save Configuration"

3. Verify IAM permissions:
   - Go to AWS Console → IAM → Users
   - Check that user has Bedrock permissions

### 4. Bedrock Models Not Available

**Problem:** "Model not available in region" error.

**Solution:**
1. Go to AWS Console → Bedrock → Model Access
2. Click "Manage model access"
3. Enable these models:
   - Amazon Nova Micro
   - Amazon Nova Lite
   - Amazon Nova Pro
   - Amazon Nova Sonic
   - Amazon Nova Canvas
   - Amazon Nova Reel

4. Ensure you're using `us-east-1` or `us-west-2` region

### 5. No Audio Playing

**Problem:** Scenes generate but no audio plays.

**Solution:**
1. Check browser console for errors
2. Verify Polly permissions in IAM
3. Check browser audio settings
4. Try a different browser

### 6. Image Generation Fails

**Problem:** "Image generation failed" error.

**Solution:**
1. Verify Nova Canvas model is enabled
2. Check AWS credentials
3. Try with shorter scene description
4. Check browser console for details

### 7. Build Fails

**Problem:** `npm run build` fails with errors.

**Solution:**
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install

# Try building again
npm run build
```

### 8. TypeScript Errors

**Problem:** TypeScript compilation errors.

**Solution:**
```bash
# Check TypeScript
npx tsc --noEmit

# Fix any errors shown
# Then try building again
npm run build
```

### 9. Vite Cache Issues

**Problem:** Changes not reflecting in browser.

**Solution:**
```bash
# Clear Vite cache
rm -rf .vite

# Restart dev server
npm run dev
```

### 10. Node Version Issues

**Problem:** "Node version not supported" or similar errors.

**Solution:**
```bash
# Check Node version
node --version

# Should be 18+ (current: v24.14.0)
# If older, update Node.js
```

## Performance Tips

### Slow Development Server

If `npm run dev` is slow:

1. **Disable polling** (if EMFILE is fixed):
   ```typescript
   // In vite.config.ts
   watch: {
     usePolling: false,
     ignored: ['**/node_modules/**', '**/.git/**', '**/dist/**'],
   }
   ```

2. **Increase polling interval**:
   ```typescript
   watch: {
     usePolling: true,
     interval: 2000,  // Check every 2 seconds instead of 1
   }
   ```

3. **Exclude more directories**:
   ```typescript
   ignored: [
     '**/node_modules/**',
     '**/.git/**',
     '**/dist/**',
     '**/.idx/**',
     '**/coverage/**',
   ]
   ```

### Slow Image Generation

1. Use "Standard" quality instead of "High"
2. Use shorter scene descriptions
3. Disable autoplay while generating multiple scenes

### Slow Video Generation

1. Videos take longer - this is normal
2. Check AWS CloudWatch for rate limits
3. Generate videos one at a time

## Debugging

### Enable Debug Logging

```bash
# Run with debug output
DEBUG=* npm run dev
```

### Check Browser Console

1. Open DevTools (F12)
2. Go to Console tab
3. Look for error messages
4. Check Network tab for API calls

### Check AWS CloudWatch

1. Go to AWS Console → CloudWatch
2. Check Logs for Bedrock API calls
3. Look for errors or throttling

## Getting Help

1. Check this troubleshooting guide
2. Review SETUP_GUIDE.md
3. Check browser console for errors
4. Verify AWS credentials and permissions
5. Try with a fresh `npm install`

## System Requirements

- Node.js 18+
- npm 9+
- 4GB RAM minimum
- 2GB free disk space
- Modern browser (Chrome, Firefox, Safari, Edge)

## Environment Variables

Create `.env.local` with:
```
VITE_AWS_REGION=us-east-1
VITE_AWS_ACCESS_KEY_ID=your_key
VITE_AWS_SECRET_ACCESS_KEY=your_secret
VITE_S3_BUCKET=your_bucket (optional)
VITE_DID_API_KEY=your_key (optional)
```

## Quick Fixes

```bash
# Clear everything and start fresh
rm -rf node_modules package-lock.json .vite dist
npm install
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Deploy to AWS
bash deploy.sh
```

---

**Still having issues?** Check the main documentation files or review the source code comments.
