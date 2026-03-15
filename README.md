# Vivido AI Nova - Amazon Nova-Powered Visual Narrative Director

Vivido AI Nova is a cutting-edge, multi-modal application designed to transform text and concepts into rich, cinematic visual narratives. **Powered entirely by Amazon Nova foundation models**, it orchestrates intelligent scene generation, visual analysis, expressive narration, and interactive storytelling—all within a unified, intuitive workspace.

## Key Features

-   **Amazon Nova Integration:** Leverages Nova Lite for intelligent reasoning and text generation, Nova Canvas for image generation, and Amazon Polly for text-to-speech.
-   **Multi-Modal Storytelling:** Generate complete storyboards including analyzed visuals, structured narratives, and dynamic scene descriptions.
-   **Image Understanding & Analysis:** Powered by Amazon Rekognition for face detection, object recognition, scene understanding, and visual element extraction.
-   **Sonic Brainstorm:** Real-time, voice-activated story creation with auto-narration powered by Amazon Polly.
-   **Cinema Mode & Screen Recording:** Create immersive cinematic viewing experiences with your stories.
-   **Global Actor Management:** Maintain visual consistency by defining and reusing character descriptions across scenes with automatic face detection.
-   **Multi-Language Support:** Instant translation and localized narration for a global audience (supports 20+ languages).
-   **YouTube SEO Kit:** Automatically generate optimized titles, descriptions, and tags for sharing your creations.
-   **Versatile Export Options:** Export your projects as PDFs, complete project bundles (ZIP), or formatted narratives.
-   **Agentic Scene Analysis:** Get intelligent scene breakdowns and visual state signatures powered by Nova reasoning and image analysis.

## Configuration

### AWS Credentials & Nova Models

The app requires AWS credentials for Bedrock access. Click the "KEY" button in the control panel to configure:

- **AWS Region**: Your Bedrock region (e.g., `us-east-1`)
- **AWS Access Key ID & Secret**: Your AWS credentials
- **Nova Model IDs**: Configure which Nova models to use for different tasks

> **Important:** Ensure these models are available in your AWS region and enabled in Bedrock.

## Tech Stack

-   **Frontend:** React 19, TypeScript, Vite
-   **Styling:** Tailwind CSS, Heroicons
-   **AI Models:** 
     - **Amazon Nova Lite** – Scene analysis, text generation, translations
     - **Amazon Nova Pro** – Multimodal text and image analysis
     - **Amazon Nova Canvas** – Image generation
     - **Amazon Nova Sonic** – Text-to-speech
     - **Amazon Polly** – High-quality speech synthesis (fallback)
-   **Cloud:** AWS Bedrock API for Nova model access
-   **Additional Services:** Amazon Rekognition (image analysis & face detection), Amazon S3 (storage), Amazon CloudFront (CDN)
-   **Utilities:** JSZip (Bundling), jsPDF & html2canvas (PDF Generation), @hello-pangea/dnd (Drag and Drop)

## Run Locally

**Prerequisites:** 
- Node.js (v18 or higher recommended)
- AWS Account with Bedrock access and Amazon Nova models enabled

### Setup Steps

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/Shabayek/VividoAI-Nova-Edition.git
    cd VividoAI-Nova-Edition
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Configure AWS Credentials:**
    - Get your AWS credentials from [AWS Console](https://console.aws.amazon.com/).
    - Ensure your AWS account has **Bedrock enabled** and **Amazon Nova models** are available in your region.
    - Create a `.env.local` file in the root directory (optional):
      ```
      AWS_REGION=us-east-1
      AWS_ACCESS_KEY_ID=your_access_key_here
      AWS_SECRET_ACCESS_KEY=your_secret_key_here
      ```
    - You can also configure credentials dynamically within the application UI (⚡ AWS Credentials button).

4.  **Run the development server:**
    ```bash
    npm run dev
    ```
    Open your browser to the local address provided (usually `http://localhost:5173`).

## Project Structure

-   `components/`: React components for various UI elements (ActorManager, SceneCard, ControlPanel, etc.).
-   `services/`: Core logic for interacting with AWS services and Nova models.
-   `hooks/`: Custom React hooks for voice control and other features.
-   `utils/`: Helper functions for audio processing and file conversions.
-   `types.ts`: TypeScript definitions for the project's data structures.

## Deploying to AWS

This project is configured for easy deployment to AWS using S3 + CloudFront.

1.  Build the project: `npm run build`
2.  Deploy: `bash deploy.sh`

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed instructions.

---

Built with ❤️ using Amazon Nova.
