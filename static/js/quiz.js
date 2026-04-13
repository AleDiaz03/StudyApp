// Quiz tab logic

let quizState = {
    questions: [],       // distribution array of types, e.g. ["mcq","mcq","tf","sa"]
    currentIndex: 0,
    results: [],
    score: 0,
    currentQuestion: null,
    answered: false,
    focusWeak: false,
    lectures: [],
    isReviewMode: false,
    reviewQuestions: [],
};

let quizAllSelected = true;

function initQuiz(pdfs) {
    quizAllSelected = true;

    // Render lecture checkboxes inside dropdown
    const list = document.getElementById("quiz-lecture-list");
    list.innerHTML = pdfs.map(pdf => `
        <label class="flex items-center gap-2 text-xl cursor-pointer hover:bg-pastel-yellow p-2 border-b border-gray-200">
            <input type="checkbox" class="quiz-lecture-cb" value="${pdf}" checked onchange="window.updateQuizLabel()">
            <span class="truncate">${pdf}</span>
        </label>
    `).join("");

    updateQuizLabel();

    // Reset UI
    document.getElementById("quiz-setup").classList.remove("hidden");
    document.getElementById("quiz-active").classList.add("hidden");
    document.getElementById("quiz-results").classList.add("hidden");

    // Load history
    loadQuizHistory();
}

function toggleQuizDropdown() {
    document.getElementById("quiz-dropdown-menu").classList.toggle("hidden");
}

function updateQuizLabel() {
    const all = document.querySelectorAll(".quiz-lecture-cb");
    const checked = document.querySelectorAll(".quiz-lecture-cb:checked");
    const label = document.getElementById("quiz-dropdown-label");
    const btn = document.getElementById("quiz-select-all-btn");

    if (checked.length === 0) {
        label.textContent = "No lectures selected";
    } else if (checked.length === all.length) {
        label.textContent = "All lectures selected";
        quizAllSelected = true;
        btn.textContent = "Deselect All";
    } else {
        label.textContent = `${checked.length} of ${all.length} selected`;
        quizAllSelected = false;
        btn.textContent = "Select All";
    }
}

function toggleAllQuizLectures() {
    quizAllSelected = !quizAllSelected;
    document.querySelectorAll(".quiz-lecture-cb").forEach(cb => cb.checked = quizAllSelected);
    updateQuizLabel();
}

function toggleWeak() {
    quizState.focusWeak = !quizState.focusWeak;
    const btn = document.getElementById("quiz-weak-toggle");
    if (quizState.focusWeak) {
        btn.textContent = "ON";
        btn.className = "p-2 px-4 bg-pastel-mint border-3 border-black font-body text-xl";
    } else {
        btn.textContent = "OFF";
        btn.className = "p-2 px-4 bg-gray-200 border-3 border-black font-body text-xl";
    }
}

function validateDistribution() {
    const mcq = parseInt(document.getElementById("quiz-mcq").value) || 0;
    const tf = parseInt(document.getElementById("quiz-tf").value) || 0;
    const sa = parseInt(document.getElementById("quiz-sa").value) || 0;
    const total = parseInt(document.getElementById("quiz-total").value) || 0;
    const sum = mcq + tf + sa;
    const warn = document.getElementById("dist-warning");

    if (sum !== total) {
        warn.textContent = `Distribution sums to ${sum}, but total is ${total}. They must match.`;
        warn.classList.remove("hidden");
        return false;
    }
    warn.classList.add("hidden");
    return true;
}

function updateDistribution() {
    // Auto-adjust when total changes
    const total = parseInt(document.getElementById("quiz-total").value) || 10;
    const third = Math.floor(total / 3);
    const remainder = total - third * 3;
    document.getElementById("quiz-mcq").value = third + (remainder > 0 ? 1 : 0);
    document.getElementById("quiz-tf").value = third + (remainder > 1 ? 1 : 0);
    document.getElementById("quiz-sa").value = third;
    validateDistribution();
}

function buildQuestionQueue() {
    const mcq = parseInt(document.getElementById("quiz-mcq").value) || 0;
    const tf = parseInt(document.getElementById("quiz-tf").value) || 0;
    const sa = parseInt(document.getElementById("quiz-sa").value) || 0;

    const queue = [];
    for (let i = 0; i < mcq; i++) queue.push("mcq");
    for (let i = 0; i < tf; i++) queue.push("tf");
    for (let i = 0; i < sa; i++) queue.push("short_answer");

    // Shuffle
    for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    return queue;
}

async function startQuiz() {
    if (!validateDistribution()) return;

    const lectures = Array.from(document.querySelectorAll(".quiz-lecture-cb:checked")).map(cb => cb.value);
    if (lectures.length === 0) {
        alert("Please select at least one lecture.");
        return;
    }

    quizState.questions = buildQuestionQueue();
    quizState.currentIndex = 0;
    quizState.results = [];
    quizState.score = 0;
    quizState.lectures = lectures;
    quizState.answered = false;
    quizState.isReviewMode = false;

    document.getElementById("quiz-setup").classList.add("hidden");
    document.getElementById("quiz-active").classList.remove("hidden");
    document.getElementById("quiz-results").classList.add("hidden");

    await generateNextQuestion();
}

async function generateNextQuestion() {
    const idx = quizState.currentIndex;
    const total = quizState.questions.length;

    if (idx >= total) {
        showQuizResults();
        return;
    }

    document.getElementById("quiz-progress").textContent = `Question ${idx + 1} / ${total}`;
    document.getElementById("quiz-score-live").textContent = `Score: ${quizState.score}`;
    document.getElementById("quiz-loading").classList.remove("hidden");
    document.getElementById("quiz-question-area").classList.add("hidden");
    document.getElementById("quiz-feedback").classList.add("hidden");
    document.getElementById("quiz-next-btn").classList.add("hidden");
    quizState.answered = false;

    const questionType = quizState.questions[idx];
    const previousQuestions = quizState.results.map(r => r.question);
    const chatContext = window.getRecentChatContext ? window.getRecentChatContext() : "";

    try {
        const question = await API.quiz.generate(window.appState.currentConvId, {
            question_type: questionType,
            lectures: quizState.lectures,
            focus_weak: quizState.focusWeak,
            chat_context: chatContext,
            previous_questions: previousQuestions,
        });
        quizState.currentQuestion = question;
        renderQuestion(question);
    } catch (err) {
        document.getElementById("quiz-loading").classList.add("hidden");
        alert(`Error generating question: ${err.message}`);
    }
}

function renderQuestion(q) {
    document.getElementById("quiz-loading").classList.add("hidden");
    document.getElementById("quiz-question-area").classList.remove("hidden");

    // Type badge
    const badge = document.getElementById("quiz-type-badge");
    const typeLabels = { mcq: "Multiple Choice", tf: "True / False", short_answer: "Short Answer" };
    const typeColors = { mcq: "bg-pastel-blue", tf: "bg-pastel-peach", short_answer: "bg-pastel-lavender" };
    badge.textContent = typeLabels[q.question_type] || q.question_type;
    badge.className = `inline-block px-3 py-1 border-3 border-black font-heading text-xs mb-3 ${typeColors[q.question_type] || ""}`;

    document.getElementById("quiz-question-text").textContent = q.question;

    // Hide all answer types
    document.getElementById("quiz-mcq-options").classList.add("hidden");
    document.getElementById("quiz-tf-buttons").classList.add("hidden");
    document.getElementById("quiz-sa-input").classList.add("hidden");
    document.getElementById("quiz-statement").classList.add("hidden");

    if (q.question_type === "mcq") {
        const container = document.getElementById("quiz-mcq-options");
        container.classList.remove("hidden");
        container.innerHTML = q.options.map((opt, i) => `
            <button onclick="window.answerMCQ(${i})"
                class="quiz-option w-full p-3 bg-white border-3 border-black text-left text-xl font-body hover:bg-pastel-blue transition-colors"
                style="box-shadow: 2px 2px 0 #000;" data-index="${i}">
                <span class="font-heading text-xs mr-2">${String.fromCharCode(65 + i)}.</span> ${q.options[i]}
            </button>
        `).join("");
    } else if (q.question_type === "tf") {
        document.getElementById("quiz-tf-buttons").classList.remove("hidden");
        if (q.statement) {
            document.getElementById("quiz-statement").textContent = `"${q.statement}"`;
            document.getElementById("quiz-statement").classList.remove("hidden");
        }
    } else if (q.question_type === "short_answer") {
        document.getElementById("quiz-sa-input").classList.remove("hidden");
        document.getElementById("quiz-sa-text").value = "";
        document.getElementById("quiz-sa-text").focus();
    }
}

function answerMCQ(selectedIndex) {
    if (quizState.answered) return;
    quizState.answered = true;

    const q = quizState.currentQuestion;
    const correct = selectedIndex === q.correct_index;

    // Highlight options
    document.querySelectorAll(".quiz-option").forEach((btn, i) => {
        btn.classList.add("answered");
        if (i === q.correct_index) btn.classList.add("correct");
        if (i === selectedIndex && !correct) btn.classList.add("incorrect");
    });

    recordAnswer(correct, q.options[selectedIndex], q.options[q.correct_index], q.explanation);
}

function answerTF(userAnswer) {
    if (quizState.answered) return;
    quizState.answered = true;

    const q = quizState.currentQuestion;
    const correct = userAnswer === q.correct_answer;

    // Highlight buttons
    const buttons = document.getElementById("quiz-tf-buttons").querySelectorAll("button");
    buttons.forEach(btn => btn.classList.add("opacity-50"));
    if (correct) {
        buttons[userAnswer ? 0 : 1].classList.remove("opacity-50");
        buttons[userAnswer ? 0 : 1].classList.add("ring-4", "ring-green-500");
    } else {
        buttons[userAnswer ? 0 : 1].classList.remove("opacity-50");
        buttons[userAnswer ? 0 : 1].classList.add("ring-4", "ring-red-500");
        buttons[q.correct_answer ? 0 : 1].classList.remove("opacity-50");
        buttons[q.correct_answer ? 0 : 1].classList.add("ring-4", "ring-green-500");
    }

    recordAnswer(correct, String(userAnswer), String(q.correct_answer), q.explanation);
}

async function submitShortAnswer() {
    if (quizState.answered) return;
    quizState.answered = true;

    const userAnswer = document.getElementById("quiz-sa-text").value.trim();
    if (!userAnswer) {
        quizState.answered = false;
        return;
    }

    const q = quizState.currentQuestion;

    // Grade with LLM
    document.getElementById("quiz-feedback").classList.remove("hidden");
    document.getElementById("quiz-feedback-result").textContent = "Grading...";
    document.getElementById("quiz-feedback-text").textContent = "";

    try {
        const grade = await API.quiz.grade(window.appState.currentConvId, {
            question: q.question,
            correct_answer: q.correct_answer,
            user_answer: userAnswer,
        });
        recordAnswer(grade.correct, userAnswer, q.correct_answer, grade.feedback || q.explanation);
    } catch {
        // Fallback: simple keyword matching
        const keywords = q.keywords || [];
        const lowerAnswer = userAnswer.toLowerCase();
        const matched = keywords.some(kw => lowerAnswer.includes(kw.toLowerCase()));
        recordAnswer(matched, userAnswer, q.correct_answer, q.explanation);
    }
}

function recordAnswer(correct, userAnswer, correctAnswer, explanation) {
    if (correct) quizState.score++;

    quizState.results.push({
        question: quizState.currentQuestion.question,
        question_type: quizState.currentQuestion.question_type,
        correct_answer: correctAnswer,
        user_answer: userAnswer,
        answered_right: correct ? 1 : 0,
        explanation: explanation,
        lecture: quizState.lectures.join(", "),
    });

    // Show feedback
    const feedbackEl = document.getElementById("quiz-feedback");
    const resultEl = document.getElementById("quiz-feedback-result");
    const textEl = document.getElementById("quiz-feedback-text");

    feedbackEl.classList.remove("hidden");
    if (correct) {
        feedbackEl.className = "bg-pastel-mint border-3 border-black p-4 mb-4";
        feedbackEl.style.boxShadow = "3px 3px 0 #000";
        resultEl.textContent = "Correct!";
    } else {
        feedbackEl.className = "bg-pastel-pink border-3 border-black p-4 mb-4";
        feedbackEl.style.boxShadow = "3px 3px 0 #000";
        resultEl.textContent = `Incorrect. Answer: ${correctAnswer}`;
    }
    textEl.textContent = explanation || "";

    // Update live score
    document.getElementById("quiz-score-live").textContent = `Score: ${quizState.score}`;

    // Show next button
    document.getElementById("quiz-next-btn").classList.remove("hidden");

    // Update button text if last question
    if (quizState.currentIndex + 1 >= quizState.questions.length) {
        document.getElementById("quiz-next-btn").textContent = "See Results";
    } else {
        document.getElementById("quiz-next-btn").textContent = "Next Question";
    }
}

function nextQuestion() {
    quizState.currentIndex++;
    if (quizState.currentIndex >= quizState.questions.length) {
        showQuizResults();
    } else {
        generateNextQuestion();
    }
}

async function showQuizResults() {
    document.getElementById("quiz-active").classList.add("hidden");
    document.getElementById("quiz-results").classList.remove("hidden");

    const total = quizState.results.length;
    const score = quizState.score;

    document.getElementById("quiz-final-score").textContent = `${score} / ${total}`;

    // Type breakdown
    const breakdown = {};
    quizState.results.forEach(r => {
        if (!breakdown[r.question_type]) breakdown[r.question_type] = { correct: 0, total: 0 };
        breakdown[r.question_type].total++;
        if (r.answered_right) breakdown[r.question_type].correct++;
    });

    const typeLabels = { mcq: "MCQ", tf: "T/F", short_answer: "Short Answer" };
    document.getElementById("quiz-type-breakdown").innerHTML = Object.entries(breakdown).map(([type, data]) =>
        `<p>${typeLabels[type] || type}: ${data.correct}/${data.total}</p>`
    ).join("");

    // Results list
    document.getElementById("quiz-results-list").innerHTML = quizState.results.map((r, i) => `
        <div class="p-3 border-3 border-black ${r.answered_right ? 'bg-pastel-mint' : 'bg-pastel-pink'} text-lg" style="box-shadow: 2px 2px 0 #000;">
            <p class="font-bold">Q${i + 1}: ${r.question}</p>
            <p>Your answer: ${r.user_answer}</p>
            ${!r.answered_right ? `<p>Correct: ${r.correct_answer}</p>` : ""}
        </div>
    `).join("");

    // Submit to history
    try {
        await API.quiz.submit(window.appState.currentConvId, {
            results: quizState.results,
            score,
            total,
        });
    } catch (e) {
        console.error("Failed to save quiz history:", e);
    }
}

async function reviewMistakes() {
    const mistakes = quizState.results.filter(r => !r.answered_right);
    if (mistakes.length === 0) {
        alert("No mistakes to review! Great job!");
        return;
    }

    // Build a new quiz from mistakes
    quizState.questions = mistakes.map(m => m.question_type);
    quizState.reviewQuestions = mistakes;
    quizState.currentIndex = 0;
    quizState.results = [];
    quizState.score = 0;
    quizState.answered = false;
    quizState.isReviewMode = true;
    quizState.focusWeak = true;  // Force weak focus for review

    document.getElementById("quiz-results").classList.add("hidden");
    document.getElementById("quiz-active").classList.remove("hidden");

    await generateNextQuestion();
}

function resetQuiz() {
    document.getElementById("quiz-results").classList.add("hidden");
    document.getElementById("quiz-active").classList.add("hidden");
    document.getElementById("quiz-setup").classList.remove("hidden");
    loadQuizHistory();
}

async function loadQuizHistory() {
    try {
        const history = await API.quiz.history(window.appState.currentConvId);
        const list = document.getElementById("quiz-history-list");
        if (history.quizzes && history.quizzes.length > 0) {
            list.innerHTML = history.quizzes.slice(-10).reverse().map(q => {
                const date = new Date(q.date).toLocaleDateString();
                return `<div class="p-2 bg-white border-2 border-black">${date} - Score: ${q.score}/${q.total}</div>`;
            }).join("");
        } else {
            list.innerHTML = '<p class="text-gray-500">No quizzes taken yet.</p>';
        }
    } catch {
        // Ignore
    }
}

// Expose
window.startQuiz = startQuiz;
window.answerMCQ = answerMCQ;
window.answerTF = answerTF;
window.submitShortAnswer = submitShortAnswer;
window.nextQuestion = nextQuestion;
window.reviewMistakes = reviewMistakes;
window.resetQuiz = resetQuiz;
window.toggleWeak = toggleWeak;
window.validateDistribution = validateDistribution;
window.updateDistribution = updateDistribution;
window.toggleAllQuizLectures = toggleAllQuizLectures;
window.toggleQuizDropdown = toggleQuizDropdown;
window.updateQuizLabel = updateQuizLabel;
window.initQuiz = initQuiz;
