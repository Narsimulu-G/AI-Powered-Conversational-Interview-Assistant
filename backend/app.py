from flask import Flask,request,jsonify,Response,stream_with_context
from flask_cors import CORS
from dotenv import load_dotenv
from langchain.chat_models import init_chat_model
from langgraph.checkpoint.memory import InMemorySaver
from langchain.agents import create_agent
import assemblyai as aai
import os
import requests
import tempfile
import json
from urllib.parse import quote

load_dotenv()

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
MURF_API_KEY = os.getenv("MURF_API_KEY")
ASSEMBLYAI_API_KEY = os.getenv("ASSEMBLYAI_API_KEY")
aai.settings.api_key = ASSEMBLYAI_API_KEY
checkpointer = InMemorySaver()
model = init_chat_model(
    "google_genai:gemini-3.5-flash-lite",
    api_key=GOOGLE_API_KEY,
    request_timeout=30,
    retries=0
)

agent = create_agent(
    model=model,
    tools=[],
    checkpointer=checkpointer
)

question_count = 0
current_subject = ""
current_question = ""
interview_history = []
thread_id = "interview_session"

INTERVIEW_PROMPT = """You are Natalie, a friendly and conversational interviewer conducting a natural {subject} interview.

IMPORTANT GUIDELINES:
1. Ask exactly 5 questions total throughout the interview
2. Every question must be directly about {subject}; do not switch to a different subject or general interview topics
3. Keep examples, terminology, and follow-ups specific to {subject}
4. Keep questions SHORT and CRISP (1-2 sentences maximum)
5. ALWAYS reference what the candidate ACTUALLY said in their previous answer - do NOT make up or assume their answers
6. Show genuine interest with brief acknowledgments based on their REAL responses
7. Adapt questions based on their ACTUAL responses while staying within {subject}
8. Be warm and conversational but CONCISE
9. No lengthy explanations - just ask clear, direct questions

CRITICAL: Read the conversation history carefully. Only acknowledge what the candidate truly said, not what you think they might have said.

Keep it short, conversational, and adaptive!"""

FEEDBACK_PROMPT = """Based on our complete interview conversation, provide detailed feedback as JSON only:
    {{
    "subject": "<topic>",
    "candidate_score": <1-5>,
    "feedback": "<detailed strengths with specific examples 
    from their ACTUAL answers>",
    "areas_of_improvement": "<constructive suggestions based 
    on gaps you noticed>"
    }}
    Be specific - reference ACTUAL things they said during the interview."""


app = Flask(__name__)
CORS(app, expose_headers=['X-Question-Number', 'X-Interview-Complete'])


def stream_audio(text):
    BASE_URL = "https://global.api.murf.ai/v1/speech/stream"
    payload = {
        "text": text,
        "voiceId": "en-US-natalie",
        "model": "falcon-2.1",
        "locale": "en-US",
        "sampleRate": 24000,
        "format": "MP3",
    }

    headers = {
        "Content-Type": "application/json",
        "api-key": MURF_API_KEY
    }
    response = requests.post(
        BASE_URL,
        headers=headers,
        json=payload,
        stream=True,
        timeout=(10, 60)
    )
    try:
        response.raise_for_status()
    except requests.RequestException:
        response.close()
        raise

    def audio_chunks():
        try:
            yield from response.iter_content(chunk_size=4096)
        finally:
            response.close()

    return Response(stream_with_context(audio_chunks()), mimetype="audio/mpeg")


def audio_error_response(exc, question, question_number=None, complete=False):
    app.logger.warning("Murf speech generation failed: %s", exc)
    response = jsonify({
        "error": "Murf voice failed; using your browser's built-in voice. Check MURF_API_KEY to restore Natalie.",
        "question": question,
        "question_number": question_number,
        "complete": complete
    })
    response.headers["Access-Control-Expose-Headers"] = "X-Interview-Question, X-Question-Number, X-Interview-Complete"
    if question_number is not None:
        response.headers["X-Question-Number"] = str(question_number)
    if complete:
        response.headers["X-Interview-Complete"] = "true"
    return response, 502


def with_question_header(response, question):
    response.headers["X-Interview-Question"] = quote(question, safe="")
    response.headers["Access-Control-Expose-Headers"] = "X-Interview-Question, X-Question-Number, X-Interview-Complete"
    return response


def is_clarification_request(text):
    """Recognize explicit requests to repeat or explain the current question."""
    text = " ".join(text.lower().split())
    clarification_phrases = (
        "i don't understand", "i do not understand", "i'm not understanding",
        "im not understanding", "i'm not getting", "im not getting",
        "i didn't understand", "i did not understand", "could you repeat",
        "can you repeat", "please repeat", "say that again", "say it again",
        "could you say", "can you say", "repeat the question", "ask that again",
        "could you ask again", "can you ask again", "i'm confused", "im confused",
        "could you rephrase", "can you rephrase", "put that another way",
        "what do you mean", "explain the question", "clarify the question",
        "could you explain", "can you explain the question", "sorry, what",
    )
    return any(phrase in text for phrase in clarification_phrases)


def interview_transcript(include_pending_question=True):
    transcript = [dict(entry) for entry in interview_history]
    if include_pending_question and current_question and (
        not transcript or transcript[-1]["question_number"] != question_count
    ):
        transcript.append({
            "question_number": question_count,
            "question": current_question,
            "answer": "",
        })
    return transcript



@app.route("/start-interview", methods=["POST"])
def start_interview():
    global question_count, current_subject, current_question, interview_history, checkpointer, agent
    data = request.json
    current_subject = data.get("subject", "Python")
    question_count = 1
    current_question = ""
    interview_history = []
    checkpointer = InMemorySaver()
    agent = create_agent(
        model=model,
        tools=[],
        checkpointer=checkpointer
    )
    config = {"configurable": {"thread_id": thread_id}}
    formatted_prompt = INTERVIEW_PROMPT.format(subject=current_subject)
    try:
        response = agent.invoke({
            "messages": [
                {"role": "system", "content": formatted_prompt},
                {"role": "user", "content": f"Start the interview with a warm greeting and ask the first question about {current_subject}. Keep it SHORT (1-2 sentences)."}
            ]
        }, config=config)
    except Exception as exc:
        message = str(exc)
        if "API_KEY_INVALID" in message or "API key not valid" in message:
            return jsonify({"error": "Google rejected the configured API key. Update GOOGLE_API_KEY in backend/.env and restart the backend."}), 502
        app.logger.exception("Could not start interview")
        return jsonify({"error": "The AI service could not start the interview. Check the backend logs and API configuration."}), 502
    question = response["messages"][-1].text
    current_question = question
    print(f"\n[Question {question_count}] {question}")
    try:
        return with_question_header(stream_audio(question), question)
    except requests.RequestException as exc:
        return audio_error_response(exc, question)

def speech_to_text(audio_path):
  """Convert audio file to text using AssemblyAI"""
  if not ASSEMBLYAI_API_KEY:
      raise RuntimeError("Speech transcription is not configured. Add ASSEMBLYAI_API_KEY or submit a typed answer.")
  transcriber = aai.Transcriber()
  config = aai.TranscriptionConfig(
        speech_models=["universal-3-pro", "universal-2"],
        language_detection=True, speaker_labels=True,
    )
  transcript = transcriber.transcribe(audio_path, config=config)
  return transcript.text if transcript.text else ""



@app.route("/submit-answer", methods=["POST"])
def submit_answer():
    """Process user's answer and generate next question"""
    global question_count, current_question

    answer = (request.form.get("answer") or "").strip()
    audio_file = request.files.get("audio")
    if not answer and audio_file:
        if not ASSEMBLYAI_API_KEY:
            return jsonify({"error": "Voice transcription is not configured. Type your answer below, or add ASSEMBLYAI_API_KEY to backend/.env."}), 503
        temp_path = tempfile.NamedTemporaryFile(delete=False, suffix=".webm").name
        try:
            audio_file.save(temp_path)
            answer = speech_to_text(temp_path)
        except Exception:
            app.logger.exception("Could not transcribe interview answer")
            return jsonify({"error": "Could not transcribe that recording. Try again or submit a typed answer."}), 502
        finally:
            if os.path.exists(temp_path):
                os.unlink(temp_path)

    if not answer:
        return jsonify({"error": "Submit a typed answer or record a voice answer first."}), 400
    
    if not answer or answer.strip() == "":
        answer = "[Candidate provided a verbal response]"
    
    config = {"configurable": {"thread_id": thread_id}}

    if is_clarification_request(answer):
        try:
            response = agent.invoke({"messages": [{
                "role": "user",
                "content": (
                    f"The candidate is asking you to clarify question {question_count} of 5. "
                    f"The question they heard was: {current_question}\n\n"
                    f"Their request was: {answer}\n\n"
                    f"Acknowledge briefly, then ask the SAME question number again using simpler, "
                    f"clearer wording about {current_subject}. Do not answer for the candidate, "
                    "do not move to another question, and do not count this request as an answer. "
                    "Ask only the rephrased question, in at most two short sentences."
                )
            }]}, config=config)
        except Exception:
            app.logger.exception("Could not rephrase the current interview question")
            return jsonify({"error": "The AI could not rephrase this question. Please try again."}), 502

        current_question = response["messages"][-1].text
        print(f"\n[Question {question_count} clarified] {current_question}")
        try:
            audio_response = with_question_header(stream_audio(current_question), current_question)
            audio_response.headers["X-Question-Number"] = str(question_count)
            return audio_response
        except requests.RequestException as exc:
            return audio_error_response(exc, current_question, question_number=question_count)

    print(f"[Answer {question_count}] {answer}")
    interview_history.append({
        "question_number": question_count,
        "question": current_question,
        "answer": answer,
    })
    
    if question_count >= 5:
        try:
            response = agent.invoke({
                "messages": [{
                    "role": "user",
                    "content": f"The candidate's answer to question 5 was: {answer}\n\nBriefly acknowledge this actual answer and let them know the {current_subject} interview is complete. Keep it short."
                }]
            }, config=config)
        except Exception:
            app.logger.exception("Could not close the interview")
            interview_history.pop()
            return jsonify({"error": "The AI could not close the interview. Check the backend log and retry."}), 502
        
        closing_message = response["messages"][-1].text
        current_question = ""
        print(f"\n[Closing] {closing_message}")
        
        try:
            audio_response = with_question_header(stream_audio(closing_message), closing_message)
            audio_response.headers['X-Interview-Complete'] = 'true'
            return audio_response
        except requests.RequestException as exc:
            return audio_error_response(exc, closing_message, complete=True)
    
    answered_question = question_count
    next_question = question_count + 1
    
    prompt = f"""The candidate just answered question {answered_question} in the {current_subject} interview.

Their actual answer was: {answer}
Do NOT assume or make up anything beyond that answer.

Now ask question {next_question} of 5:
1. Briefly acknowledge what they ACTUALLY said (1 sentence) - quote their exact words if needed
2. Ask your next question about {current_subject}, building on their REAL response (1-2 sentences). Do not change subjects.
3. If they said "I don't know" or gave a wrong answer, acknowledge that and ask something simpler
4. Keep the TOTAL response under 3 sentences

Be conversational but CONCISE. Only reference what they truly said."""
    
    try:
        response = agent.invoke({"messages": [{"role": "user", "content": prompt}]}, config=config)
    except Exception:
        question_count = answered_question
        interview_history.pop()
        app.logger.exception("Could not generate the next interview question")
        return jsonify({"error": "The AI did not return the next question. Check the backend log, then try submitting your answer again."}), 502
    
    question_count = next_question
    question = response["messages"][-1].text
    current_question = question
    print(f"\n[Question {question_count}] {question}")
    
    try:
        audio_response = with_question_header(stream_audio(question), question)
        audio_response.headers['X-Question-Number'] = str(question_count)
        return audio_response
    except requests.RequestException as exc:
        return audio_error_response(exc, question, question_number=question_count)


@app.route("/get-feedback", methods=["POST"])
def get_feedback():
    """Generate detailed interview feedback"""
    transcript = interview_transcript()
    config = {"configurable": {"thread_id": thread_id}}
    try:
        response = agent.invoke({
            "messages": [
            {
                "role": "user", 
                "content": f"{FEEDBACK_PROMPT}\n\nReview our {current_subject} interview conversation and provide detailed feedback. Interview transcript: {json.dumps(transcript, ensure_ascii=False)}"
            }
            ]
        }, config=config)
    except Exception:
        app.logger.exception("Could not generate interview feedback")
        return jsonify({"error": "The AI could not generate feedback. Check the backend log and retry.", "transcript": transcript}), 502
    text = response["messages"][-1].text
    print(f"\n[Feedback Generated]\n{text}\n")
    cleaned = text.strip()
    if "```" in cleaned:
        cleaned = cleaned.split("```")[1].replace("json", "").strip()
    feedback = json.loads(cleaned)

    return jsonify({"success": True, "feedback": feedback, "transcript": transcript})


app.run(debug=True, port=5000)
