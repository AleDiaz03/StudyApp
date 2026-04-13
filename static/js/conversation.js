// Conversation view orchestrator

async function loadConversation(convId) {
    try {
        const conv = await API.conversations.get(convId);
        window.appState.currentConvId = convId;
        window.appState.currentConv = conv;

        // Set title
        document.getElementById("conv-title").textContent = conv.name;

        // Init all panels
        window.initChat();
        window.initFlashcards(conv.pdfs || []);
        window.initQuiz(conv.pdfs || []);

        // Default to flashcards tab
        window.switchTab("flashcards");

    } catch (err) {
        alert(`Error loading conversation: ${err.message}`);
        window.goHome();
    }
}

function switchTab(tab) {
    const fcPanel = document.getElementById("flashcards-panel");
    const quizPanel = document.getElementById("quiz-panel");
    const fcTab = document.getElementById("tab-flashcards");
    const quizTab = document.getElementById("tab-quiz");

    if (tab === "flashcards") {
        fcPanel.classList.remove("hidden");
        quizPanel.classList.add("hidden");
        fcTab.classList.add("tab-active");
        quizTab.classList.remove("tab-active");
    } else {
        fcPanel.classList.add("hidden");
        quizPanel.classList.remove("hidden");
        quizTab.classList.add("tab-active");
        fcTab.classList.remove("tab-active");
    }
}

// Expose
window.loadConversation = loadConversation;
window.switchTab = switchTab;
