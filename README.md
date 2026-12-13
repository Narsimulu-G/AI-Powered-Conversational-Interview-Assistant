# AI-Powered Conversational Interview Assistant

An AI-powered web application for practicing interviews. Choose a topic, answer questions by voice or text, ask the interviewer to clarify a question, and receive a transcript and feedback when the interview ends.

## Problem Statement

Interview preparation often depends on finding another person to conduct a mock interview. That person may not be available, and candidates may have limited opportunities to practice answering questions and receive feedback.

A rigid interview flow can also be frustrating when a candidate does not understand a question. Advancing to the next question after a clarification request skips practice and disrupts the interview.

## Proposed Solution

This project provides an AI interviewer that conducts topic-based practice conversations. It generates questions using Google Gemini, accepts voice or typed answers, and provides feedback at the end.

When a candidate asks for clarification, the interviewer rephrases the current question without advancing its number. Candidates can also end early and review the questions and answers collected so far.

## Features

- Practice **Self Introduction, Generative AI, Python, English, HTML,** and **CSS**
- Generate interview questions with Google Gemini
- Hear questions with Murf text-to-speech, with browser speech as a fallback
- Submit answers by voice or text
- Transcribe spoken answers with AssemblyAI
- Ask the AI to repeat or rephrase a question without advancing the question number
- End an interview early
- Review the questions asked and answers submitted
- Receive an AI-generated score, feedback, and areas for improvement

## Project Workflow

1. The candidate selects an interview topic.
2. The frontend sends the selected topic to the Flask backend.
3. The backend asks Google Gemini to generate the first question.
4. The question is displayed and spoken using Murf or the browser’s speech synthesis.
5. The candidate submits a typed answer or records a voice answer.
6. AssemblyAI transcribes recorded answers.
7. If the candidate asks for clarification, the AI rephrases the same question and keeps its number. Otherwise, the interview proceeds to the next question.
8. The candidate completes the interview or ends it early.
9. The app displays the interview transcript, score, feedback, and areas for improvement.

## Project Architecture

```mermaid
flowchart TD
    Candidate[Candidate] --> Frontend[Frontend<br/>HTML, CSS, JavaScript]

    Frontend -->|Start interview| Backend[Flask Backend API]
    Frontend -->|Submit typed or recorded answer| Backend
    Frontend -->|Request interview review| Backend

    Backend -->|Generate questions and feedback| Gemini[Google Gemini]
    Backend -->|Generate interviewer audio| Murf[Murf]
    Backend -->|Transcribe recorded answers| AssemblyAI[AssemblyAI]

    Gemini -->|Questions and feedback| Backend
    Murf -->|Audio stream| Backend
    AssemblyAI -->|Transcribed answer| Backend

    Backend -->|Question, audio, transcript, feedback| Frontend
    Frontend -->|Play interviewer voice| Candidate
    Frontend -->|Display interview review| Candidate
```

### Main Components

- **Frontend:** Topic selection, interview controls, answer input, transcript, and feedback display.
- **Flask backend:** Interview API, conversation flow, answer handling, and connections to external AI and speech services.
- **Google Gemini:** Generates interview questions and feedback.
- **Murf:** Generates spoken interviewer audio.
- **AssemblyAI:** Converts recorded answers into text.
- **Browser Speech Synthesis:** Provides a speech fallback when Murf audio is unavailable.

## Tools and Technologies

| Category | Technologies |
|---|---|
| Backend language | Python |
| Backend framework | Flask |
| API support | Flask-CORS |
| AI model | Google Gemini |
| AI integration and conversation flow | LangChain and LangGraph |
| Text-to-speech | Murf |
| Speech transcription | AssemblyAI |
| Frontend | HTML, CSS, JavaScript |
| Styling | Tailwind CSS |
| Icons | Font Awesome |
| Browser speech fallback | Web Speech API |
| Development environment | VS Code |

## Project Structure

```text
AI-Powered-Conversational-Interview-Assistant/
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   └── .env                 # Local API keys; do not commit
├── frontend/
│   ├── index.html
│   └── index.js
├── venv/                    # Local Python environment; do not commit
├── render.yaml              # Render deployment blueprint
├── .python-version          # Python version used for deployment
├── .gitignore
└── README.md
```

## Requirements

- Python 3.10 or later
- A modern web browser
- A Google Gemini API key
- A Murf API key for generated interviewer audio
- An AssemblyAI API key for voice answer transcription
- Microphone access to submit spoken answers

Typed answers can be used without microphone access.

## Setup

### 1. Open the project

Open the project folder in VS Code and select **Terminal → New Terminal**.

### 2. Create and activate a virtual environment

Run these commands from the project root in PowerShell:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, allow it for the current terminal session, then activate the environment:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1
```

### 3. Install backend dependencies

With the virtual environment activated, run:

```powershell
pip install Flask flask-cors python-dotenv langchain langgraph langchain-google-genai assemblyai requests
```

### 4. Add API keys

Create `backend/.env` and add your own keys:

```env
GOOGLE_API_KEY=your_google_api_key
MURF_API_KEY=your_murf_api_key
ASSEMBLYAI_API_KEY=your_assemblyai_api_key
```

Keep this file private. Do not commit API keys to GitHub.

## Run the Project

Run the backend and frontend in two separate VS Code terminals. Keep both terminals open while using the application.

### Terminal 1: Backend

From the project root:

```powershell
.\venv\Scripts\Activate.ps1
cd backend
python app.py
```

The backend runs at `http://127.0.0.1:5000`.

### Terminal 2: Frontend

Open a second terminal at the project root and run:

```powershell
python -m http.server 8000 --directory frontend
```

Open the application at [http://127.0.0.1:8000](http://127.0.0.1:8000).

Press `Ctrl+C` in each terminal to stop its server.

## Deploy to Render

The repository includes a Render Blueprint (`render.yaml`) that deploys the frontend and Flask API together as one Python web service.

1. Push the deployment files to the `main` branch on GitHub.
2. Sign in to [Render](https://render.com/) and choose **New → Blueprint**.
3. Connect the `Narsimulu-G/AI-Powered-Conversational-Interview-Assistant` repository and select the `main` branch.
4. Review the Blueprint and provide `GOOGLE_API_KEY`, `MURF_API_KEY`, and `ASSEMBLYAI_API_KEY` when Render prompts for them. The Blueprint generates `FLASK_SECRET_KEY` for the app.
5. Create the Blueprint and wait for the deploy to finish. Open the `onrender.com` URL shown on the service page.

The included Blueprint selects Render's free web service plan. Free services spin down after 15 minutes without traffic, so the first visit after inactivity can take about a minute to load. AI and speech providers may have their own usage limits or charges. See [Render's free service limitations](https://render.com/docs/free).

Interview state is kept in memory for the active service process. It is isolated between browser sessions, but active interviews are cleared if the service restarts or spins down; this deployment does not save interview history permanently.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/start-interview` | Starts an interview for the selected topic |
| `POST` | `/submit-answer` | Submits an answer and returns a clarification, the next question, or the completion response |
| `POST` | `/get-feedback` | Returns the interview transcript and generated feedback |

## Troubleshooting

- **Backend connection error:** Make sure Flask is running on port `5000`.
- **Frontend does not load:** Make sure the frontend server is running on port `8000`.
- **Voice answer cannot be transcribed:** Check the AssemblyAI API key and microphone permission, or submit a typed answer.
- **AI question or feedback fails:** Check the Google Gemini API key and the backend terminal for errors.
- **Interviewer audio is unavailable:** Check the Murf API key and device volume. Browser speech may be used as a fallback.


