// Flashcards tab logic

let flashcards = [];
let currentCardIndex = 0;
let isCardFlipped = false;

let fcAllSelected = true;

function initFlashcards(pdfs) {
    flashcards = [];
    currentCardIndex = 0;
    isCardFlipped = false;
    fcAllSelected = true;

    // Render lecture checkboxes inside dropdown
    const list = document.getElementById("fc-lecture-list");
    list.innerHTML = pdfs.map(pdf => `
        <label class="flex items-center gap-2 text-xl cursor-pointer hover:bg-pastel-yellow p-2 border-b border-gray-200">
            <input type="checkbox" class="fc-lecture-cb" value="${pdf}" checked onchange="window.updateFcLabel()">
            <span class="truncate">${pdf}</span>
        </label>
    `).join("");

    updateFcLabel();
    document.getElementById("flashcard-display").classList.add("hidden");
    document.getElementById("flashcard-controls").classList.remove("hidden");
}

function toggleFcDropdown() {
    document.getElementById("fc-dropdown-menu").classList.toggle("hidden");
}

function updateFcLabel() {
    const all = document.querySelectorAll(".fc-lecture-cb");
    const checked = document.querySelectorAll(".fc-lecture-cb:checked");
    const label = document.getElementById("fc-dropdown-label");
    const btn = document.getElementById("fc-select-all-btn");

    if (checked.length === 0) {
        label.textContent = "No lectures selected";
    } else if (checked.length === all.length) {
        label.textContent = "All lectures selected";
        fcAllSelected = true;
        btn.textContent = "Deselect All";
    } else {
        label.textContent = `${checked.length} of ${all.length} selected`;
        fcAllSelected = false;
        btn.textContent = "Select All";
    }
}

function toggleAllFcLectures() {
    fcAllSelected = !fcAllSelected;
    document.querySelectorAll(".fc-lecture-cb").forEach(cb => cb.checked = fcAllSelected);
    updateFcLabel();
}

function getSelectedFcLectures() {
    return Array.from(document.querySelectorAll(".fc-lecture-cb:checked")).map(cb => cb.value);
}

async function generateFlashcards() {
    const lectures = getSelectedFcLectures();
    if (lectures.length === 0) {
        alert("Please select at least one lecture.");
        return;
    }

    const count = parseInt(document.getElementById("fc-count").value) || 10;
    const chatContext = window.getRecentChatContext ? window.getRecentChatContext() : "";

    document.getElementById("fc-loading").classList.remove("hidden");
    document.getElementById("flashcard-display").classList.add("hidden");

    try {
        const res = await API.flashcards.generate(window.appState.currentConvId, {
            lectures,
            count,
            chat_context: chatContext,
        });
        flashcards = res.cards;
        currentCardIndex = 0;
        isCardFlipped = false;
        renderCurrentCard();
        document.getElementById("flashcard-display").classList.remove("hidden");
    } catch (err) {
        alert(`Error: ${err.message}`);
    }

    document.getElementById("fc-loading").classList.add("hidden");
}

async function loadFlashcards() {
    try {
        const res = await API.flashcards.load(window.appState.currentConvId);
        if (res.cards && res.cards.length > 0) {
            flashcards = res.cards;
            currentCardIndex = 0;
            isCardFlipped = false;
            renderCurrentCard();
            document.getElementById("flashcard-display").classList.remove("hidden");
        } else {
            alert("No saved flashcards found.");
        }
    } catch (err) {
        alert(`Error: ${err.message}`);
    }
}

async function saveFlashcards() {
    if (flashcards.length === 0) {
        alert("No flashcards to save.");
        return;
    }
    try {
        await API.flashcards.save(window.appState.currentConvId, flashcards);
        alert(`Saved ${flashcards.length} flashcards!`);
    } catch (err) {
        alert(`Error: ${err.message}`);
    }
}

function exportFlashcards() {
    window.open(API.flashcards.exportUrl(window.appState.currentConvId), "_blank");
}

function renderCurrentCard() {
    if (flashcards.length === 0) return;

    const card = flashcards[currentCardIndex];
    document.getElementById("fc-front").textContent = card.front;
    document.getElementById("fc-back").textContent = card.back;
    document.getElementById("fc-counter").textContent = `${currentCardIndex + 1} / ${flashcards.length}`;

    // Reset flip
    isCardFlipped = false;
    document.getElementById("flashcard").classList.remove("flipped");
}

function flipCard() {
    isCardFlipped = !isCardFlipped;
    const el = document.getElementById("flashcard");
    if (isCardFlipped) {
        el.classList.add("flipped");
    } else {
        el.classList.remove("flipped");
    }
}

function prevCard() {
    if (currentCardIndex > 0) {
        currentCardIndex--;
        renderCurrentCard();
    }
}

function nextCard() {
    if (currentCardIndex < flashcards.length - 1) {
        currentCardIndex++;
        renderCurrentCard();
    }
}

// Expose
window.generateFlashcards = generateFlashcards;
window.loadFlashcards = loadFlashcards;
window.saveFlashcards = saveFlashcards;
window.exportFlashcards = exportFlashcards;
window.flipCard = flipCard;
window.prevCard = prevCard;
window.nextCard = nextCard;
window.toggleAllFcLectures = toggleAllFcLectures;
window.toggleFcDropdown = toggleFcDropdown;
window.updateFcLabel = updateFcLabel;
window.initFlashcards = initFlashcards;
