

// Global State
let mediaRecorder = null;
let recordingChunks = [];
let recordedBlob = null;
let currentSubject = null;
let isSpeaking = false;
let currentAudio = null;
let currentAudioUrl = null;

// DOM Elements
const welcomeState = document.getElementById("welcomeState");
const interviewState = document.getElementById("interviewState");
const subjectBtns = document.querySelectorAll(".subject-btn");
const subjectBadge = document.getElementById("subjectBadge");
const subjectIcon = document.getElementById("subjectIcon");
const questionNum = document.getElementById("questionNum");
const speakingBubble = document.getElementById("speakingBubble");
const interviewerMessage = document.getElementById("interviewerMessage");
const assistantAudio = document.getElementById("assistantAudio");
const startInterviewBtn = document.getElementById("startInterviewBtn");
const recordBtn = document.getElementById("recordBtn");
const micIcon = document.getElementById("micIcon");
const stopIcon = document.getElementById("stopIcon");
const recordingStatus = document.getElementById("recordingStatus");
const typedAnswerArea = document.getElementById("typedAnswerArea");
const typedAnswer = document.getElementById("typedAnswer");
const submitTypedAnswerBtn = document.getElementById("submitTypedAnswerBtn");
const toggleTypedAnswerBtn = document.getElementById("toggleTypedAnswerBtn");
const submitBtn = document.getElementById("submitBtn");
const endInterviewBtn = document.getElementById("endInterviewBtn");
const feedbackSection = document.getElementById("feedbackSection");
const getFeedbackArea = document.getElementById("getFeedbackArea");
const getFeedbackBtn = document.getElementById("getFeedbackBtn");
const feedbackContent = document.getElementById("feedbackContent");
const feedbackSubject = document.getElementById("feedbackSubject");
const scoreCircle = document.getElementById("scoreCircle");
const scoreValue = document.getElementById("scoreValue");
const feedbackText = document.getElementById("feedbackText");
const improvementText = document.getElementById("improvementText");
const transcriptList = document.getElementById("transcriptList");
const newInterviewBtn = document.getElementById("newInterviewBtn");

// Subject Icons Map
const iconMap = {
    "Self Introduction": "fas fa-user text-blue-400",
    "Generative AI": "fas fa-brain text-purple-400",
    "Python": "fab fa-python text-yellow-400",
    "English": "fas fa-language text-green-400",
    "HTML": "fab fa-html5 text-orange-400",
    "CSS": "fab fa-css3-alt text-blue-400"
};


// ========== UI STATE FUNCTIONS ==========

function showInterviewPanel(subject) {
    currentSubject = subject;
    
    subjectBtns.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.subject === subject);
    });
    
    welcomeState.classList.add("hidden");
    interviewState.classList.remove("hidden");
    feedbackSection.classList.add("hidden");
    transcriptList.replaceChildren();
    
    subjectBadge.textContent = subject;
    subjectIcon.className = iconMap[subject] + " text-2xl";
    questionNum.textContent = "1";
    typedAnswer.value = "";
    typedAnswerArea.classList.add("hidden");
    submitTypedAnswerBtn.disabled = true;
    toggleTypedAnswerBtn.classList.add("hidden");
    interviewerMessage.textContent = "";
    interviewerMessage.classList.add("hidden");
    assistantAudio.pause();
    assistantAudio.removeAttribute("src");
    assistantAudio.classList.add("hidden");
    if (currentAudioUrl) URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
    
    speakingBubble.classList.add("hidden");
    startInterviewBtn.classList.remove("hidden");
    recordBtn.classList.add("hidden");
    recordBtn.disabled = true;
    submitBtn.disabled = true;
    endInterviewBtn.disabled = true;
    recordingStatus.textContent = "Click Start Interview to begin";
}

function updateQuestionNumber(number) {
    questionNum.textContent = number;
}

function showSpeakingBubble() {
    speakingBubble.classList.remove("hidden");
}

function hideSpeakingBubble() {
    speakingBubble.classList.add("hidden");
}

function enableRecording() {
    recordBtn.disabled = false;
    endInterviewBtn.disabled = false;
    toggleTypedAnswerBtn.classList.remove("hidden");
    submitTypedAnswerBtn.disabled = typedAnswerArea.classList.contains("hidden");
    toggleTypedAnswerBtn.disabled = false;
    recordingStatus.textContent = "Click to record";
}

function disableRecording() {
    recordBtn.disabled = true;
    submitBtn.disabled = true;
    submitTypedAnswerBtn.disabled = true;
    toggleTypedAnswerBtn.disabled = true;
    submitBtn.classList.add("hidden");
}

function showFeedbackSection() {
    feedbackSection.classList.remove("hidden");
    getFeedbackArea.classList.remove("hidden");
    feedbackContent.classList.add("hidden");
    endInterviewBtn.disabled = true;
    disableRecording();
    submitTypedAnswerBtn.disabled = true;
    recordingStatus.textContent = "Interview ended";
    hideSpeakingBubble();
}

function displayFeedback(data) {
    feedbackSubject.textContent = data.subject || currentSubject;
    scoreValue.textContent = data.candidate_score || 0;
    
    const offset = 301.6 - ((data.candidate_score || 0) / 5) * 301.6;
    scoreCircle.style.strokeDashoffset = offset;
    
    feedbackText.textContent = data.feedback || "No feedback available";
    improvementText.textContent = data.areas_of_improvement || "No suggestions available";
    
    getFeedbackArea.classList.add("hidden");
    feedbackContent.classList.remove("hidden");
}

function displayTranscript(transcript = []) {
    transcriptList.replaceChildren();
    transcript.forEach((entry) => {
        const card = document.createElement("article");
        card.className = "rounded-xl border border-zinc-200 bg-white p-4";

        const heading = document.createElement("h5");
        heading.className = "mb-2 text-sm font-semibold text-indigo-700";
        heading.textContent = `Question ${entry.question_number}`;

        const question = document.createElement("p");
        question.className = "text-sm leading-relaxed text-slate-800";
        question.textContent = entry.question || "Question unavailable";

        const answerLabel = document.createElement("p");
        answerLabel.className = "mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500";
        answerLabel.textContent = "Your response";

        const answer = document.createElement("p");
        answer.className = "mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700";
        answer.textContent = entry.answer || "Not answered (interview ended early)";

        card.append(heading, question, answerLabel, answer);
        transcriptList.append(card);
    });
}

function completeInterview() {
    showFeedbackSection();
    getFeedback();
}

function resetToWelcome() {
    currentSubject = null;
    isSpeaking = false;
    mediaRecorder = null;
    recordingChunks = [];
    recordedBlob = null;
    typedAnswer.value = "";
    typedAnswerArea.classList.add("hidden");
    submitTypedAnswerBtn.disabled = true;
    toggleTypedAnswerBtn.classList.add("hidden");
    
    if (currentAudio) {
        currentAudio.pause();
        currentAudio = null;
    }
    window.speechSynthesis?.cancel();
    
    subjectBtns.forEach((btn) => {
        btn.classList.remove("active");
    });
    
    welcomeState.classList.remove("hidden");
    interviewState.classList.add("hidden");
    
    recordBtn.classList.remove("bg-red-500", "text-white", "recording-active");
    recordBtn.classList.add("bg-zinc-800/80", "text-gray-400");
    micIcon.classList.remove("hidden");
    stopIcon.classList.add("hidden");
    submitBtn.classList.add("hidden");
    
    speakingBubble.classList.add("hidden");
    
    scoreCircle.style.strokeDashoffset = 301.6;
    getFeedbackBtn.textContent = "Get Feedback";
    getFeedbackBtn.disabled = false;
}


// ========== AUDIO FUNCTIONS ==========

function setInterviewerQuestion(response, fallbackQuestion = "") {
    const encodedQuestion = response.headers.get("X-Interview-Question");
    const question = encodedQuestion ? decodeURIComponent(encodedQuestion) : fallbackQuestion;
    if (question) {
        interviewerMessage.textContent = question;
        interviewerMessage.classList.remove("hidden");
    }
    return question;
}

function speakQuestion(question, onComplete = enableRecording) {
    if (!question || !("speechSynthesis" in window)) return false;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(question);
    utterance.lang = "en-US";
    utterance.onstart = () => {
        isSpeaking = true;
        speakingBubble.classList.remove("hidden");
        recordBtn.disabled = true;
        recordingStatus.textContent = "Natalie is speaking...";
    };
    utterance.onend = utterance.onerror = () => {
        isSpeaking = false;
        speakingBubble.classList.add("hidden");
        onComplete();
    };
    window.speechSynthesis.speak(utterance);
    return true;
}

async function handleAudioStream(response, onComplete) {
    const question = setInterviewerQuestion(response);
    const audioBlob = await response.blob();
    if (!audioBlob.size) throw new Error("The voice service returned empty audio.");

    if (currentAudioUrl) URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = URL.createObjectURL(new Blob([audioBlob], { type: "audio/mpeg" }));
    assistantAudio.src = currentAudioUrl;
    currentAudio = assistantAudio;
    isSpeaking = true;
    recordBtn.disabled = true;
    endInterviewBtn.disabled = false;
    speakingBubble.classList.remove("hidden");
    recordingStatus.textContent = "Natalie is speaking...";
    assistantAudio.onended = () => {
        isSpeaking = false;
        speakingBubble.classList.add("hidden");
        if (onComplete) onComplete();
        else enableRecording();
    };
    assistantAudio.onerror = () => {
        isSpeaking = false;
        speakingBubble.classList.add("hidden");
        if (!speakQuestion(question, onComplete || enableRecording)) {
            recordingStatus.textContent = "Audio could not play. Check your device volume and try starting the question again.";
            if (onComplete) onComplete();
            else enableRecording();
        }
    };

    try {
        await assistantAudio.play();
    } catch (_) {
        isSpeaking = false;
        speakingBubble.classList.add("hidden");
        if (speakQuestion(question, onComplete || enableRecording)) recordingStatus.textContent = "Using your browser's built-in voice.";
        else {
            recordingStatus.textContent = "Audio could not play automatically. Check your device volume and try again.";
            if (onComplete) onComplete();
            else enableRecording();
        }
    }
}

async function handleAudioFallback(response) {
    const data = await response.json();
    const question = data.question || "";
    if (question) setInterviewerQuestion(response, question);
    const questionNumber = response.headers.get("X-Question-Number") || data.question_number;
    if (questionNumber) updateQuestionNumber(questionNumber);
    recordingStatus.textContent = data.error || "Using your browser's built-in voice.";
    const afterSpeech = data.complete ? completeInterview : enableRecording;
    if (question && !speakQuestion(question, afterSpeech)) afterSpeech();
    if (!data.complete) endInterviewBtn.disabled = false;
}


// ========== RECORDING FUNCTIONS ==========

function startRecording() {
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
        const options = { mimeType: "audio/webm;codecs=opus" };
        
        if (!MediaRecorder.isTypeSupported(options.mimeType)) {
            options.mimeType = "audio/webm";
        }
        
        mediaRecorder = new MediaRecorder(stream, options);
        recordingChunks = [];

        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
                recordingChunks.push(e.data);
            }
        };
        
        mediaRecorder.onstop = () => {
            recordedBlob = new Blob(recordingChunks, { type: "audio/webm" });
            stream.getTracks().forEach((track) => track.stop());
        };

        mediaRecorder.start();
        
        recordBtn.classList.remove("bg-zinc-800/80", "text-gray-400");
        recordBtn.classList.add("bg-red-500", "text-white", "recording-active");
        micIcon.classList.add("hidden");
        stopIcon.classList.remove("hidden");
        recordingStatus.textContent = "Recording...";
        submitBtn.classList.add("hidden");
        endInterviewBtn.disabled = false;
    });
}

function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
        
        recordBtn.classList.remove("bg-red-500", "text-white", "recording-active");
        recordBtn.classList.add("bg-zinc-800/80", "text-gray-400");
        micIcon.classList.remove("hidden");
        stopIcon.classList.add("hidden");
        recordingStatus.textContent = "Recording complete";
        submitBtn.classList.remove("hidden");
        submitBtn.disabled = false;
    }
}


// ========== API FUNCTIONS ==========

const API_BASE_URL = ["localhost", "127.0.0.1"].includes(window.location.hostname)
    ? "http://127.0.0.1:5000"
    : "";
const startInterviewApiUrl = `${API_BASE_URL}/start-interview`;


async function startInterview() {
    startInterviewBtn.classList.add("hidden");
    recordBtn.classList.remove("hidden");
    recordingStatus.textContent = "Connecting...";
    
    try {
        const response = await fetch(startInterviewApiUrl, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subject: currentSubject })
        });

        if (!response.ok) {
            if (response.headers.get("content-type")?.includes("application/json")) {
                const data = await response.clone().json();
                if (data.question) {
                    await handleAudioFallback(response);
                    return;
                }
                throw new Error(data.error || `Interview start failed (HTTP ${response.status}).`);
            }
            throw new Error(`Interview start failed (HTTP ${response.status}).`);
        }
        
        const contentType = response.headers.get("content-type");
        
        if (contentType && contentType.includes("audio/")) {
            await handleAudioStream(response, () => {
                enableRecording();
                endInterviewBtn.disabled = false;
            });
        } else {
            const data = await response.json();
            console.log("Question:", data.question);
            enableRecording();
            endInterviewBtn.disabled = false;
        }
    } catch (error) {
        recordingStatus.textContent = error.message || "Could not start the interview";
        hideSpeakingBubble();
        recordBtn.classList.add("hidden");
        startInterviewBtn.classList.remove("hidden");
    }
}

const submitAnswerApiUrl = `${API_BASE_URL}/submit-answer`;


async function submitAnswer() {
    const typedResponse = typedAnswer.value.trim();
    if (!recordedBlob && !typedResponse) {
        recordingStatus.textContent = "Type an answer or record your voice first.";
        return;
    }

    disableRecording();
    submitTypedAnswerBtn.disabled = true;
    recordingStatus.textContent = "Submitting...";

    const formData = new FormData();
    if (typedResponse) {
        formData.append("answer", typedResponse);
    } else {
        formData.append("audio", recordedBlob, "answer.webm");
    }

    try {
        const response = await fetch(submitAnswerApiUrl, {
            method: "POST",
            credentials: "include",
            body: formData
        });
        
        if (!response.ok) {
            if (response.headers.get("content-type")?.includes("application/json")) {
                const data = await response.clone().json();
                if (data.question) {
                    await handleAudioFallback(response);
                    recordedBlob = null;
                    recordingChunks = [];
                    typedAnswer.value = "";
                    return;
                }
                throw new Error(data.error || `Answer submission failed (HTTP ${response.status}).`);
            }
            throw new Error(`Answer submission failed (HTTP ${response.status}).`);
        }

        const contentType = response.headers.get("content-type");
        const isComplete = response.headers.get('X-Interview-Complete') === 'true';
        const questionNumber = response.headers.get('X-Question-Number');
        
        if (questionNumber) {
            updateQuestionNumber(questionNumber);
        }
        
        if (contentType && contentType.includes("audio/")) {
            await handleAudioStream(response, () => {
                recordedBlob = null;
                recordingChunks = [];
                typedAnswer.value = "";
                if (isComplete) completeInterview();
                else {
                    enableRecording();
                    endInterviewBtn.disabled = false;
                }
            });
        } else {
            const data = await response.json();
            console.log("Response:", data);
            recordedBlob = null;
            recordingChunks = [];
            typedAnswer.value = "";
            
            if (isComplete) {
                completeInterview();
            } else {
                enableRecording();
                endInterviewBtn.disabled = false;
            }
        }
    } catch (error) {
        recordingStatus.textContent = error.message || "Connection error";
        hideSpeakingBubble();
        enableRecording();
    }
}



async function endInterview() {
    window.speechSynthesis?.cancel();
    if (currentAudio) currentAudio.pause();
    if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
    disableRecording();
    endInterviewBtn.disabled = true;
    recordingStatus.textContent = "Ending interview...";
    
    await getFeedback();
}

const getFeedbackApiUrl = `${API_BASE_URL}/get-feedback`;

async function getFeedback() {
    showFeedbackSection();
    getFeedbackBtn.textContent = "Generating...";
    getFeedbackBtn.disabled = true;

    try {
        const response = await fetch(getFeedbackApiUrl, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({})
        });
        
        const data = await response.json();
        displayTranscript(data.transcript || []);
        if (!response.ok) throw new Error(data.error || `Feedback failed (HTTP ${response.status}).`);
        if (data.success) {
            displayFeedback(data.feedback);
        }
    } catch (error) {
        getFeedbackArea.classList.remove("hidden");
        getFeedbackBtn.textContent = "Feedback unavailable - Retry";
        getFeedbackBtn.disabled = false;
        recordingStatus.textContent = error.message || "Could not generate feedback.";
    }
}


// ========== EVENT LISTENERS ==========

subjectBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
        if (currentSubject === btn.dataset.subject) return;
        resetToWelcome();
        showInterviewPanel(btn.dataset.subject);
    });
});

startInterviewBtn.addEventListener("click", startInterview);

recordBtn.addEventListener("click", () => {
    if (isSpeaking || recordBtn.disabled) return;
    
    if (!mediaRecorder || mediaRecorder.state === "inactive") {
        startRecording();
    } else {
        stopRecording();
    }
});

submitBtn.addEventListener("click", submitAnswer);
submitTypedAnswerBtn.addEventListener("click", submitAnswer);
toggleTypedAnswerBtn.addEventListener("click", () => {
    const opening = typedAnswerArea.classList.contains("hidden");
    typedAnswerArea.classList.toggle("hidden", !opening);
    toggleTypedAnswerBtn.textContent = opening ? "Hide typed answer" : "Type an answer instead";
    submitTypedAnswerBtn.disabled = !opening;
    if (opening) typedAnswer.focus();
});
endInterviewBtn.addEventListener("click", endInterview);
getFeedbackBtn.addEventListener("click", getFeedback);
newInterviewBtn.addEventListener("click", resetToWelcome);
