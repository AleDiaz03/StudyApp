// Main app router and initialization

window.appState = {
    userName: "Student",
    currentConvId: null,
    currentConv: null,
};

// Views
const views = {
    loading: document.getElementById("loading-screen"),
    home: document.getElementById("home-view"),
    conversation: document.getElementById("conversation-view"),
};

function showView(name) {
    Object.values(views).forEach(v => v.classList.add("hidden"));
    if (views[name]) views[name].classList.remove("hidden");
}

// Router
function handleRoute() {
    const hash = window.location.hash.slice(1) || "/";

    if (hash.startsWith("/conversation/")) {
        const convId = hash.split("/")[2];
        showView("conversation");
        window.loadConversation(convId);
    } else {
        showView("home");
        renderHome(window.appState.userName);
    }
}

window.openConversation = function(convId) {
    window.location.hash = `/conversation/${convId}`;
};

window.goHome = function() {
    window.appState.currentConvId = null;
    window.location.hash = "/";
};

// Setup flow
window.setupApp = async function() {
    const token = document.getElementById("setup-token").value.trim();
    const name = document.getElementById("setup-name").value.trim() || "Student";
    const errEl = document.getElementById("setup-error");
    const loadingEl = document.getElementById("setup-loading");
    const btn = document.getElementById("setup-submit");

    if (!token) {
        errEl.textContent = "Please enter your HuggingFace token.";
        errEl.classList.remove("hidden");
        return;
    }

    errEl.classList.add("hidden");
    loadingEl.classList.remove("hidden");
    btn.disabled = true;

    try {
        await API.setup.saveToken({ token, user_name: name });
        window.appState.userName = name;
        document.getElementById("setup-modal").classList.add("hidden");
        handleRoute();
    } catch (err) {
        errEl.textContent = `Error: ${err.message}`;
        errEl.classList.remove("hidden");
    }

    loadingEl.classList.add("hidden");
    btn.disabled = false;
};

// Init
async function init() {
    showView("loading");

    try {
        const status = await API.setup.status();
        if (!status.has_token) {
            showView("home");
            document.getElementById("setup-modal").classList.remove("hidden");
            return;
        }
        window.appState.userName = status.user_name || "Student";
        handleRoute();
    } catch {
        showView("home");
        document.getElementById("setup-modal").classList.remove("hidden");
    }
}

window.addEventListener("hashchange", handleRoute);
document.addEventListener("DOMContentLoaded", init);

// Close dropdowns when clicking outside
document.addEventListener("click", (e) => {
    const fcMenu = document.getElementById("fc-dropdown-menu");
    const quizMenu = document.getElementById("quiz-dropdown-menu");
    if (fcMenu && !e.target.closest("#fc-dropdown-btn") && !e.target.closest("#fc-dropdown-menu")) {
        fcMenu.classList.add("hidden");
    }
    if (quizMenu && !e.target.closest("#quiz-dropdown-btn") && !e.target.closest("#quiz-dropdown-menu")) {
        quizMenu.classList.add("hidden");
    }
});
