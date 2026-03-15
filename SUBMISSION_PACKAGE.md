# VividoAI_Nova_Hackathon - Submission Package

## 📦 Package Contents

This folder contains the complete source code for the Vivido AI Nova Hackathon submission.

### Directory Structure

```
VividoAI_Nova_Hackathon/
├── components/              # React UI components (13 files)
│   ├── SceneCard.tsx       # Individual scene display
│   ├── SonicBrainstorm.tsx # AI brainstorming interface
│   ├── NovaActAgent.tsx    # Scene editing agent
│   ├── VideoGenerator.tsx  # Video creation tools
│   ├── ActorManager.tsx    # Character management
│   ├── ControlPanel.tsx    # Main input controls
│   ├── AgentOverlay.tsx    # AI agent overlay
│   ├── VideoVault.tsx      # Video management
│   ├── StoryNav.tsx        # Story navigation
│   ├── ProgressBar.tsx     # Progress indicator
│   ├── LiveControlPanel.tsx
│   └── ...
├── services/               # AWS service integrations (5 files)
│   ├── novaService.ts      # Amazon Nova API
│   ├── novaSonicService.ts # Text-to-speech
│   ├── novaActService.ts   # Scene editing
│   ├── didService.ts       # Optional D-ID Video animation
│   └── voiceCommandParser.ts
├── hooks/                  # React custom hooks (2 files)
│   └── useVoiceDirector.ts
├── utils/                  # Utility functions (2 files)
│   ├── audioUtils.ts       # Audio playback/recording
│   └── videoThumbnail.ts   # Video thumbnail extraction
├── .idx/                   # Development environment config
├── App.tsx                 # Main application component
├── index.tsx               # React entry point
├── index.html              # HTML template
├── types.ts                # TypeScript type definitions
├── tsconfig.json           # TypeScript configuration
├── vite.config.ts          # Vite build configuration
├── package.json            # Dependencies and scripts
├── package-lock.json       # Locked dependency versions
├── .gitignore              # Git ignore rules
├── .env.template           # Environment variables template
├── README.md               # Project overview
├── DEPLOYMENT.md           # Deployment guide
├── HACKATHON_README.md     # Hackathon-specific documentation
├── SETUP_GUIDE.md          # Quick setup instructions
├── FEATURES.md             # Complete features list
├── cloudformation-template.yaml # AWS infrastructure
├── deploy.sh               # Deployment script
├── setup-cloudfront.sh     # CloudFront setup script
└── quickstart.sh           # Quick start script
```

## 📊 File Statistics

- **Total Files**: 40+
- **TypeScript/TSX Files**: 20+
- **Configuration Files**: 5
- **Documentation Files**: 5
- **Shell Scripts**: 3

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd VividoAI_Nova_Hackathon
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure AWS
- Copy `.env.template` to `.env.local`
- Add your AWS credentials
- Enable Bedrock models in AWS console

### 4. Start Development
```bash
npm run dev
```

### 5. Build for Production
```bash
npm run build
```

## 📚 Documentation

### For Getting Started
- **SETUP_GUIDE.md** - 5-minute setup instructions
- **README.md** - Project overview and architecture

### For Understanding Features
- **FEATURES.md** - Complete list of 50+ features
- **HACKATHON_README.md** - Detailed technical documentation

### For Deployment
- **DEPLOYMENT.md** - Production deployment guide
- **deploy.sh** - Automated deployment script

## 🛠️ Technology Stack

### Frontend
- TypeScript
- React 19
- Vite
- Tailwind CSS

### AWS Services
- Amazon Bedrock (Nova models)
- Amazon Polly (Text-to-speech)
- Amazon Rekognition (Face detection)
- Amazon S3 (Storage)
- Amazon CloudFront (CDN)

### Additional Services
- D-ID API (Video animation)
- Web Audio API
- Web Speech API

## 🎯 Key Features

✅ Multi-modal AI scene generation (text, image, audio, video)
✅ Sonic Brainstorm with auto-narration
✅ 20+ language support with localized audio
✅ 10+ art styles
✅ Actor management for character consistency
✅ Screen recording and video generation
✅ PDF and ZIP export
✅ Voice commands
✅ Drag-and-drop scene management
✅ Undo/redo system

## 🔧 Configuration

### AWS Credentials
Set in the app UI via the "KEY" button:
- AWS Region
- Access Key ID
- Secret Access Key
- S3 Bucket (optional)

### Environment Variables
Create `.env.local` from `.env.template`:
```
VITE_AWS_REGION=us-east-1
VITE_AWS_ACCESS_KEY_ID=your_key
VITE_AWS_SECRET_ACCESS_KEY=your_secret
```

## 📋 Prerequisites

- Node.js 18+
- AWS Account
- Bedrock access enabled
- IAM credentials with appropriate permissions

## 🚢 Deployment

### Development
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

## 📖 Code Organization

### Services Layer
- `novaService.ts` - All Amazon Nova API calls
- `novaSonicService.ts` - Text-to-speech integration
- `novaActService.ts` - Scene editing logic
- `didService.ts` - Video animation

### Components Layer
- Scene display and editing
- User input controls
- Video generation interface
- Actor management UI

### Utilities Layer
- Audio playback and recording
- Video thumbnail extraction
- Voice command parsing

## 🔐 Security

- AWS credentials managed via IAM
- No sensitive data in source code
- Environment variables for configuration
- CORS-enabled S3 access
- CloudFront signed URLs for videos

## 📈 Performance

- Code splitting with Vite
- Lazy loading of components
- Image optimization
- Caching strategies
- Compression enabled

## 🎓 Learning Resources

### Understanding the Code
1. Start with `App.tsx` - Main application structure
2. Review `services/novaService.ts` - AWS integration
3. Explore `components/` - UI implementation
4. Check `types.ts` - Data structures

### AWS Integration
- Bedrock API documentation
- Nova model capabilities
- Polly voice options
- S3 bucket configuration

## 🤝 Contributing

This is a hackathon submission. For modifications:
1. Create a feature branch
2. Make changes
3. Test thoroughly
4. Submit pull request

## 📞 Support

For issues or questions:
1. Check SETUP_GUIDE.md for common problems
2. Review HACKATHON_README.md for detailed docs
3. Check browser console for error messages
4. Verify AWS credentials and permissions

## 📝 License

Submitted for Amazon Nova Hackathon

## 🎉 Highlights

- **100% AWS-Powered**: Uses only Amazon services
- **Production-Ready**: Deployed and live
- **User-Friendly**: Intuitive interface
- **Scalable**: Handles concurrent requests
- **Extensible**: Framework for future features

---

**Ready to create amazing stories with AI!** 🎬✨

For detailed setup instructions, see SETUP_GUIDE.md
For complete feature list, see FEATURES.md
For technical details, see HACKATHON_README.md
