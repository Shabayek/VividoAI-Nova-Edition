# Quick Setup Guide - Vivido AI Nova Hackathon

## 5-Minute Setup

### Step 1: Clone & Install
```bash
git clone <repository-url>
cd VividoAI_Nova_Hackathon
npm install
```

### Step 2: AWS Configuration
1. Go to AWS Console → IAM → Users → Your User
2. Create Access Key (if not exists)
3. Copy Access Key ID and Secret Access Key
4. In the app, click the "KEY" button in the top toolbar
5. Fill in:
   - **AWS Region**: `us-east-1` (or `us-west-2`)
   - **Access Key ID**: Your IAM access key
   - **Secret Access Key**: Your IAM secret key
   - **S3 Bucket**: (optional, for video generation)

### Step 3: Enable Bedrock Models
1. Go to AWS Console → Bedrock → Model Access
2. Click "Manage model access"
3. Enable these models:
   - Amazon Nova Micro
   - Amazon Nova Lite
   - Amazon Nova Pro
   - Amazon Nova Sonic
   - Amazon Nova Canvas
   - Amazon Nova Reel

### Step 4: Start Development
```bash
npm run dev
```
Open http://localhost:3000 in your browser

## First Steps in the App

### 1. Create Your First Scene
- Click "New Story" button
- Type a scene description in the input field at the bottom
- Press Enter or click the send button
- Wait for the AI to generate text, image, and audio

### 2. Try Sonic Brainstorm
- Click the chat bubble icon (bottom-right)
- Have a conversation about your story idea
- Each response is auto-narrated
- Click "Generate Scenes" to create 4 complete scenes from the conversation

### 3. Customize Your Story
- Click on any scene to edit the text
- Use "Regenerate Image" to create new visuals
- Change the art style using the style selector
- Add actors to maintain character consistency

### 4. Export Your Story
- Click the download icon
- Choose export format:
  - **Project Bundle**: ZIP with all assets
  - **Visual Script**: High-res PDF
  - **YouTube Kit**: SEO metadata

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| New Story | Click "New Story" button |
| Play/Pause Audio | Click speaker icon on scene |
| Delete Scene | Click trash icon on scene |
| Undo | Click "UNDO" button |
| Stop All | Click "STOP ALL" button |

## Troubleshooting

### "Failed to generate scene data"
- Check AWS credentials are correct
- Verify Bedrock models are enabled
- Check browser console for error details

### "Model not available"
- Ensure region is us-east-1 or us-west-2
- Verify model access in Bedrock console

### No audio playing
- Check Polly permissions in IAM
- Verify browser allows audio playback
- Check browser console for errors

## Architecture Overview

```
User Input
    ↓
Nova Lite (Text Analysis)
    ↓
Rekognition (Image Analysis)
    ↓
Nova Canvas (Image Generation)
    ↓
Polly (Audio Synthesis)
    ↓
Scene Card (Display)
```

## Key Features to Explore

1. **Sonic Brainstorm** - AI conversation with auto-narration
2. **Scene Generation** - Create multiple scenes from brainstorm
3. **Image Analysis** - Rekognition-powered visual understanding and face detection
4. **Multi-language** - Translate stories to 20+ languages
5. **Video Generation** - Create animated videos with Nova Reel
6. **Actor Management** - Maintain character consistency with automatic face detection
7. **Voice Commands** - Control app with voice

## Performance Tips

- Use "Standard" image quality for faster generation
- Disable autoplay if generating multiple scenes
- Use shorter scene descriptions for faster processing
- Generate videos in batches to avoid rate limits

## AWS Cost Estimation

Typical usage costs (approximate):
- Scene generation: $0.01-0.05 per scene
- Image generation: $0.01-0.10 per image
- Audio generation: $0.001-0.01 per scene
- Video generation: $0.10-0.50 per video

Enable CloudWatch monitoring to track costs.

## Support

- Check HACKATHON_README.md for detailed documentation
- Review code comments in services/ folder
- Check browser console for error messages
- Verify AWS IAM permissions

## Next Steps

1. Create a test story with 3-5 scenes
2. Try different art styles
3. Generate a video from your story
4. Export as PDF and ZIP
5. Experiment with multi-language support

Happy creating! 🎬✨
