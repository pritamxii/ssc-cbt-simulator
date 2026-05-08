// Global Variables
let questions = [];
let currentIndex = 0;
let answers = {}; // { index: selectedOptionText }
let statuses = {}; // { index: 'not-visited' | 'not-answered' | 'answered' | 'marked' | 'answered-marked' }
let visited = { 0: true };
let timeLeft = 0;
let timerInterval;

// Your Provided API Key
const API_KEY = "AIzaSyCJc9Q52jxdBbyrM2A0nP0H6tt2gjzXLLs";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`;

// Initialize Lucide Icons
lucide.createIcons();

// --- DOM ELEMENTS ---
const setupScreen = document.getElementById('setup-screen');
const loadingScreen = document.getElementById('loading-screen');
const examScreen = document.getElementById('exam-screen');
const palette = document.getElementById('palette');
const optionsContainer = document.getElementById('options-container');
const timerDisplay = document.getElementById('timer');

// --- APP LOGIC ---

// Start Examination Button Click
document.getElementById('start-btn').addEventListener('click', async () => {
    const sourceText = document.getElementById('source-text').value;
    const qCount = document.getElementById('q-count').value || 25;
    const tLimit = document.getElementById('t-limit').value || 30;

    if (!sourceText.trim()) {
        alert("Please paste some text or study material first!");
        return;
    }

    // Switch to Loading Screen
    setupScreen.classList.add('hidden');
    loadingScreen.classList.remove('hidden');

    try {
        const payload = {
            contents: [{
                parts: [{
                    text: `Generate exactly ${qCount} multiple choice questions based on this material: ${sourceText}`
                }]
            }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        questions: {
                            type: "ARRAY",
                            items: {
                                type: "OBJECT",
                                properties: {
                                    text: { type: "STRING" },
                                    options: { type: "ARRAY", items: { type: "STRING" } },
                                    answer: { type: "STRING" }
                                },
                                required: ["text", "options", "answer"]
                            }
                        }
                    }
                }
            }
        };

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json();
        
        if (data.candidates && data.candidates[0].content.parts[0].text) {
            const parsedData = JSON.parse(data.candidates[0].content.parts[0].text);
            questions = parsedData.questions;
            
            // Set up initial state
            timeLeft = tLimit * 60;
            questions.forEach((_, i) => {
                statuses[i] = 'not-visited';
            });
            statuses[0] = 'not-answered'; // First question is visited by default
            
            startExam();
        } else {
            throw new Error("Invalid API response");
        }

    } catch (err) {
        console.error(err);
        alert("Error generating questions. Please check your internet connection or try again.");
        setupScreen.classList.remove('hidden');
        loadingScreen.classList.add('hidden');
    }
});

function startExam() {
    loadingScreen.classList.add('hidden');
    examScreen.classList.remove('hidden');
    
    startTimer();
    renderQuestion(0);
}

function startTimer() {
    timerInterval = setInterval(() => {
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            submitExam();
            return;
        }
        timeLeft--;
        const mins = Math.floor(timeLeft / 60);
        const secs = timeLeft % 60;
        timerDisplay.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        
        // Red timer alert for last 2 minutes
        if (timeLeft < 120) timerDisplay.classList.add('text-red-600');
    }, 1000);
}

function renderQuestion(index) {
    currentIndex = index;
    const q = questions[index];
    
    // Update status to 'not-answered' if it was 'not-visited'
    if (statuses[index] === 'not-visited') {
        statuses[index] = 'not-answered';
    }

    document.getElementById('q-number').innerText = `Question No. ${index + 1}`;
    document.getElementById('q-text').innerText = q.text;
    
    optionsContainer.innerHTML = '';
    q.options.forEach((opt, i) => {
        const optionDiv = document.createElement('div');
        const isSelected = answers[index] === opt;
        
        optionDiv.className = `flex items-center p-4 border rounded-xl cursor-pointer transition-all ${isSelected ? 'bg-blue-50 border-blue-500 shadow-sm' : 'border-gray-200 hover:bg-gray-50'}`;
        
        optionDiv.innerHTML = `
            <input type="radio" name="option" class="w-4 h-4 text-blue-600" ${isSelected ? 'checked' : ''}>
            <span class="ml-3 font-medium text-gray-800">${opt}</span>
        `;
        
        optionDiv.onclick = () => {
            answers[index] = opt;
            renderQuestion(index); // Re-render to show selection
        };
        
        optionsContainer.appendChild(optionDiv);
    });

    renderPalette();
}

function renderPalette() {
    palette.innerHTML = '';
    questions.forEach((_, i) => {
        const btn = document.createElement('button');
        
        // Determine SSC/Eduquity pattern class
        let statusClass = 'status-not-visited'; // Default
        const isAnswered = answers[i] !== undefined;
        const currentStatus = statuses[i];

        if (currentStatus === 'marked' && isAnswered) {
            statusClass = 'status-marked'; // In reality, this is 'Answered & Marked'
        } else if (currentStatus === 'marked') {
            statusClass = 'status-marked';
        } else if (isAnswered) {
            statusClass = 'status-answered';
        } else if (currentStatus === 'not-answered') {
            statusClass = 'status-not-answered';
        }

        btn.className = `palette-btn ${statusClass} ${i === currentIndex ? 'ring-2 ring-blue-500 ring-offset-2' : ''}`;
        btn.innerText = i + 1;
        btn.onclick = () => renderQuestion(i);
        palette.appendChild(btn);
    });
}

// Navigation Controls
document.getElementById('prev-btn').onclick = () => {
    if (currentIndex > 0) renderQuestion(currentIndex - 1);
};

document.getElementById('save-btn').onclick = () => {
    if (answers[currentIndex]) {
        statuses[currentIndex] = 'answered';
    } else {
        statuses[currentIndex] = 'not-answered';
    }
    
    if (currentIndex < questions.length - 1) {
        renderQuestion(currentIndex + 1);
    }
};

document.getElementById('mark-btn').onclick = () => {
    statuses[currentIndex] = 'marked';
    if (currentIndex < questions.length - 1) {
        renderQuestion(currentIndex + 1);
    } else {
        renderPalette();
    }
};

document.getElementById('clear-btn').onclick = () => {
    delete answers[currentIndex];
    if (statuses[currentIndex] === 'marked') {
        // Keep it marked or reset? SSC usually keeps status until explicitly changed.
    } else {
        statuses[currentIndex] = 'not-answered';
    }
    renderQuestion(currentIndex);
};

// Submission Logic
document.getElementById('submit-btn').onclick = () => {
    if (confirm("Are you sure you want to submit the examination?")) {
        submitExam();
    }
};

function submitExam() {
    clearInterval(timerInterval);
    let score = 0;
    
    questions.forEach((q, i) => {
        if (answers[i] === q.answer) score++;
    });

    const percentage = Math.round((score / questions.length) * 100);
    
    // Simple results display (You can improve this UI later)
    alert(`
        Examination Completed!
        Total Questions: ${questions.length}
        Correct Answers: ${score}
        Percentage: ${percentage}%
    `);
    
    location.reload(); // Returns to setup screen
}
