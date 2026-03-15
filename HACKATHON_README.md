# Vivido AI - Amazon Nova Hackathon Submission

## Project Overview

Vivido AI is a multi-modal AI visual narrative platform that leverages Amazon Nova models to generate complete cinematic stories with text, images, and audio. The application enables users to create professional-quality visual narratives through an intuitive interface powered entirely by AWS services.

## Key Features

### 🎬 Scene Generation
- **Text Analysis**: Uses Nova Lite for scene description analysis
- **Image Generation**: Creates cinematic visuals with Nova Canvas
- **Image Understanding**: Analyzes images with Amazon Rekognition for visual elements
- **Audio Narration**: Generates natural speech with Amazon Polly
- **Video Creation**: Produces animated videos with Nova Reel

### 🧠 AI-Powered Tools
- **Sonic Brainstorm**: Real-time conversation-based scene ideation with audio responses
- **Nova Act Agent**: Intelligent scene editing and refinement
- **Scene Analysis**: Automatic visual signature extraction for consistency
- **Image Analysis**: Rekognition-powered face detection, object recognition, and scene understanding
- **Multi-language Support**: Translate stories to 20+ languages with localized audio

### 🎨 Creative Controls
- **Style Customization**: Multiple art styles (Pixar 3D, Cinematic Realism, Studio Ghibli, etc.)
- **Actor Management**: Maintain character consistency across scenes
- **Image Quality Options**: Standard or High-resolution generation
- **Voice Commands**: Natural language control for scene management

### 📊 Project Management
- **Drag-and-Drop Interface**: Reorder scenes intuitively
- **Undo/Redo System**: Restore deleted scenes
- **Export Options**: PDF, ZIP bundles, YouTube metadata
- **Screen Recording**: Capture presentations with audio
- **Video Vault**: Manage generated videos and animations

## Technology Stack

### Languages & Frameworks
- **TypeScript** - Type-safe development
- **React 19** - Modern UI framework
- **Vite** - Fast build tool
- **Tailwind CSS** - Utility-first styling

### AWS Services
- **Amazon Bedrock** - Access to Nova models
- **Amazon Nova** - Multimodal AI models
  - Nova Micro/Lite/Pro - Text generation and analysis
  - Nova Sonic - Text-to-speech
  - Nova Canvas - Image generation
  - Nova Reel - Video generation
- **Amazon Polly** - High-quality speech synthesis
- **Amazon Rekognition** - Image analysis, face detection, object recognition, scene understanding
- **Amazon S3** - Asset storage and video hosting
- **Amazon CloudFront** - CDN for fast delivery
- **AWS IAM** - Secure credential management

### Additional Technologies
- **D-ID API** - Video animation and character animation
- **Web Audio API** - Audio playback and recording
- **Web Speech API** - Voice command recognition
- **jsPDF** - PDF document generation
- **JSZip** - Archive creation for exports
- **html2canvas** - Screenshot capture

## Getting Started

### Prerequisites
- Node.js 18+
- AWS Account with Bedrock access
- AWS IAM credentials with appropriate permissions

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd VividoAI_Nova_Hackathon
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure AWS Credentials**
   - Copy `.env.template` to `.env.local`
   - Add your AWS credentials and region
   - Ensure your IAM user has Bedrock permissions

4. **Start development server**
   ```bash
   npm run dev
   ```

5. **Build for production**
   ```bash
   npm run build
   ```

### AWS Setup

#### Required IAM Permissions
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream"
      ],
      "Resource": "arn:aws:bedrock:*::foundation-model/*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "polly:SynthesizeSpeech"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "rekognition:DetectFaces"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject"
      ],
      "Resource": "arn:aws:s3:::your-bucket/*"
    }
  ]
}
```

#### Bedrock Model Access
Enable access to the following models in your AWS region:
- `us.amazon.nova-micro-v1:0`
- `us.amazon.nova-lite-v1:0`
- `us.amazon.nova-pro-v1:0`
- `amazon.nova-2-sonic-v1:0`
- `amazon.nova-canvas-v1:0`
- `amazon.nova-reel-v1:0`

## Project Structure

```
VividoAI_Nova_Hackathon/
├── components/           # React components
│   ├── SceneCard.tsx    # Individual scene display
│   ├── SonicBrainstorm.tsx # AI brainstorming interface
│   ├── NovaActAgent.tsx  # Scene editing agent
│   ├── VideoGenerator.tsx # Video creation tools
│   └── ...
├── services/            # AWS service integrations
│   ├── novaService.ts   # Amazon Nova API calls
│   ├── novaSonicService.ts # Text-to-speech
│   └── ...
├── hooks/               # React custom hooks
├── utils/               # Utility functions
├── App.tsx              # Main application
├── types.ts             # TypeScript definitions
└── package.json         # Dependencies
```

## Core Services

### novaService.ts
Handles all Amazon Nova model interactions:
- Scene analysis and description generation
- Image generation with Nova Canvas
- Story arc expansion
- Text translation
- Video generation with Nova Reel

### novaSonicService.ts
Manages text-to-speech synthesis using Amazon Polly with support for:
- 20+ languages
- Neural and standard voices
- Custom voice cloning (framework ready)

### audioUtils.ts
Audio playback and recording utilities:
- MP3 and PCM format support
- Real-time audio streaming
- Custom voice recording

## Key Workflows

### Scene Generation Pipeline
1. User inputs scene description
2. Nova Lite analyzes scene for visual elements
3. Nova Canvas generates image based on analysis
4. Polly creates audio narration
5. Scene added to storyboard with all assets

### Brainstorm to Scenes
1. User has conversation with Sonic Brainstorm
2. Each response is auto-narrated with Polly
3. "Generate Scenes" button creates 4 complete scenes
4. Each scene includes text, image, and audio
5. Scenes automatically added to main storyboard

### Multi-language Workflow
1. Select target language
2. Nova Lite translates all scene content
3. Polly generates localized audio
4. Maintains visual consistency across languages

## Deployment

### Local Development
```bash
npm run dev
```

### Production Build
```bash
npm run build
npm run preview
```

### AWS Deployment
```bash
bash deploy.sh
```

Deploys to:
- S3 bucket for static hosting
- CloudFront for global CDN distribution
- Automatic cache invalidation

## Performance Optimizations

- **Code Splitting**: Dynamic imports for large modules
- **Image Optimization**: Responsive image generation
- **Caching**: Long-term cache for assets, short-term for HTML
- **Lazy Loading**: Components load on demand
- **Compression**: Gzip compression for all assets

## Security Considerations

- AWS credentials stored in localStorage (user-managed)
- No sensitive data in client-side code
- CORS-enabled S3 bucket for asset delivery
- CloudFront signed URLs for video distribution
- IAM role-based access control

## Limitations & Future Enhancements

### Current Limitations
- Live Director feature disabled (requires Gemini API)
- Custom voice cloning framework ready but not implemented
- Video generation limited by Nova Reel availability

### Future Enhancements
- Real-time collaborative editing
- Advanced scene composition tools
- AI-powered storyboarding suggestions
- Integration with video editing platforms
- Mobile app version

## Troubleshooting

### Common Issues

**"Model not available in region"**
- Ensure you're using us-east-1 or us-west-2
- Verify model access in Bedrock console

**"Access Denied" errors**
- Check IAM permissions
- Verify AWS credentials are correct
- Ensure Bedrock service is enabled

**"No audio returned"**
- Verify Polly permissions
- Check language code support
- Ensure text is not empty

## Support & Documentation

- **README.md** - Project overview and setup
- **DEPLOYMENT.md** - Detailed deployment guide
- **Code Comments** - Inline documentation throughout codebase

## License

This project is submitted for the Amazon Nova Hackathon.

## Team

Built with Amazon Nova models for the Nova Hackathon submission.

---

**Built with**: TypeScript, React, Vite, Tailwind CSS, Amazon Nova, Amazon Polly, Amazon Rekognition, Amazon S3, Amazon CloudFront
