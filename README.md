<div align="center">
<img width="1200" height="475" alt="Vivido AI Banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Vivido AI Nova - Amazon Nova-Powered Visual Narrative Director

Vivido AI Nova is a cutting-edge, multi-modal application designed to transform text and concepts into rich, cinematic visual narratives. **Now powered by Amazon Nova foundation models**, it orchestrates intelligent scene generation, visual analysis, expressive narration, and interactive storytelling—all within a unified, intuitive workspace.

## Key Features

-   **Amazon Nova Integration:** Leverages Nova Lite for intelligent reasoning and text generation, with roadmap support for multimodal understanding.
-   **Multi-Modal Storytelling:** Generate complete storyboards including analyzed visuals, structured narratives, and dynamic scene descriptions.
-   **Live Director (Gemini):** Real-time, voice-activated story creation and manipulation—currently powered by Gemini with planned Nova Sonic migration.

> **NOTE:** the app now uses Nova Pro for text+image and Nova 2 Sonic for text-to-speech, falling back to placeholders when those models are unavailable.

## Configuration

### AWS Credentials & Nova Models

The app requires AWS credentials for Bedrock access. Click the "KEY" button in the control panel to configure:

- **AWS Region**: Your Bedrock region (e.g., `us-east-1`)
- **AWS Access Key ID & Secret**: Your AWS credentials
- **Nova Omni Model ID**: Model for text+image tasks (default: `amazon.nova-pro-v1:0`)
- **Nova Sonic Model ID**: Model for text-to-speech (default: `amazon.nova-2-sonic-v1:0`)

> **Important:** The default model IDs are based on current AWS Bedrock availability. Check your AWS Bedrock console to confirm these models are available in your region.
-   **Cinema Mode & Screen Recording:** Create immersive cinematic viewing experiences with your stories.
-   **Global Actor Management:** Maintain visual consistency by defining and reusing character descriptions across scenes.
-   **Multi-Language Support:** Instant translation and localized narration for a global audience (supports 19+ languages).
-   **YouTube SEO Kit:** Automatically generate optimized titles, descriptions, and tags for sharing your creations.
-   **Versatile Export Options:** Export your projects as PDFs, complete project bundles (ZIP), or formatted narratives.
-   **Agentic Scene Analysis:** Get intelligent scene breakdowns and visual state signatures powered by Nova reasoning.

## Tech Stack

-   **Frontend:** React 19, TypeScript, Vite
-   **Styling:** Tailwind CSS, Heroicons
-   **AI Models:** 
     - **Amazon Nova Lite** – Scene analysis, text generation, translations
     - **Amazon Nova Embeddings** – Semantic understanding and analysis
     - **Gemini 2.5 Flash** – Live Director (planned Nova Sonic migration)
-   **Cloud:** AWS Bedrock API for Nova model access
-   **Utilities:** JSZip (Bundling), jsPDF & html2canvas (PDF Generation), @hello-pangea/dnd (Drag and Drop)

## Run Locally

**Prerequisites:** 
- Node.js (v18 or higher recommended)
- AWS Account with Bedrock access and Amazon Nova models enabled

### Setup Steps

1.  **Clone the repository:**
    ```bash
    git clone <repository-url>
    cd vivido-ai-v3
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
      GEMINI_API_KEY=optional_for_live_director
      ```
    - You can also configure credentials dynamically within the application UI (⚡ AWS Credentials button).

4.  **Configure Gemini API Key (Optional - for Live Director):**
   - Get your Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey).
   - Add to `.env.local`: `VITE_GEMINI_API_KEY=YOUR_GEMINI_KEY`
   - Live Director will use this for real-time audio interactions until Nova Sonic is fully integrated.

5.  **Run the development server:**
    ```bash
    npm run dev
    ```
    Open your browser to the local address provided (usually `http://localhost:5173`).

## Project Structure

-   `components/`: React components for various UI elements (ActorManager, SceneCard, ControlPanel, etc.).
-   `services/`: Core logic for interacting with Gemini APIs and other external services.
-   `hooks/`: Custom React hooks, including `useLiveDirector` for real-time interactions.
-   `utils/`: Helper functions for audio processing and file conversions.
-   `types.ts`: TypeScript definitions for the project's data structures.

## Deploying to Firebase

This project is configured for easy deployment. If you have the Firebase CLI installed:

1.  Build the project: `npm run build`
2.  Deploy: `firebase deploy`

---

Built with ❤️ using Google Gemini.
