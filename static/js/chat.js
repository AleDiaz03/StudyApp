// Chat panel logic

let chatHistory = [];
let isChatLoading = false;

function initChat() {
    chatHistory = [];
    const container = document.getElementById("chat-messages");
    container.innerHTML = `
        <div class="text-center text-xl text-gray-500 mt-8">
            Ask questions about your lectures!
        </div>
    `;
}

async function sendMessage() {
    if (isChatLoading) return;
    const input = document.getElementById("chat-input");
    const message = input.value.trim();
    if (!message || !window.appState.currentConvId) return;

    input.value = "";
    isChatLoading = true;

    // Add user message to UI
    addMessageToUI("user", message);
    chatHistory.push({ role: "user", content: message });

    // Show loading
    const loadingId = addMessageToUI("assistant", "Thinking...", true);

    try {
        const res = await API.chat.send(window.appState.currentConvId, message, chatHistory);
        removeMessage(loadingId);
        addMessageToUI("assistant", res.response);
        chatHistory.push({ role: "assistant", content: res.response });
    } catch (err) {
        removeMessage(loadingId);
        addMessageToUI("assistant", `Error: ${err.message}`);
    }

    isChatLoading = false;
}

function addMessageToUI(role, content, isLoading = false) {
    const container = document.getElementById("chat-messages");

    // Remove initial placeholder
    const placeholder = container.querySelector(".text-gray-500");
    if (placeholder) placeholder.remove();

    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const align = role === "user" ? "ml-auto" : "mr-auto";
    const style = role === "user" ? "chat-user" : "chat-assistant";
    const maxW = "max-w-[85%]";
    const loadingClass = isLoading ? "animate-pulse" : "";

    const div = document.createElement("div");
    div.id = id;
    div.className = `${align} ${maxW} ${style} p-4 animate-in ${loadingClass}`;
    div.innerHTML = `<p class="text-xl whitespace-pre-wrap">${escapeHtml(content)}</p>`;

    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    return id;
}

function removeMessage(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

function getRecentChatContext() {
    // Return last few messages for linked generation
    const recent = chatHistory.slice(-4);
    return recent.map(m => `${m.role}: ${m.content}`).join("\n");
}

// Expose
window.sendMessage = sendMessage;
window.initChat = initChat;
window.getRecentChatContext = getRecentChatContext;
