// Home screen logic

let selectedFiles = [];

async function renderHome(userName) {
    document.getElementById("welcome-msg").textContent = `Welcome back, ${userName}!`;

    const grid = document.getElementById("conversations-grid");
    grid.innerHTML = '<div class="text-center text-xl col-span-full">Loading...</div>';

    try {
        const conversations = await API.conversations.list();
        grid.innerHTML = createNewLectureCard();
        conversations.forEach(conv => {
            grid.innerHTML += createConversationCard(conv);
        });
    } catch (err) {
        grid.innerHTML = createNewLectureCard();
        grid.innerHTML += `<div class="text-xl text-red-600 col-span-full">Error loading conversations: ${err.message}</div>`;
    }
}

function showNewConvModal() {
    selectedFiles = [];
    document.getElementById("conv-name").value = "";
    document.getElementById("conv-prompt").value = "";
    document.getElementById("file-list").innerHTML = "";
    document.getElementById("conv-error").classList.add("hidden");
    document.getElementById("conv-loading").classList.add("hidden");
    document.getElementById("create-conv-btn").disabled = false;
    document.getElementById("new-conv-modal").classList.remove("hidden");
}

function closeNewConvModal() {
    document.getElementById("new-conv-modal").classList.add("hidden");
}

// File upload handling
document.addEventListener("DOMContentLoaded", () => {
    const dropZone = document.getElementById("drop-zone");
    const fileInput = document.getElementById("file-input");

    if (!dropZone || !fileInput) return;

    dropZone.addEventListener("click", () => fileInput.click());

    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("bg-pastel-yellow");
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("bg-pastel-yellow");
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("bg-pastel-yellow");
        handleFiles(e.dataTransfer.files);
    });

    fileInput.addEventListener("change", () => {
        handleFiles(fileInput.files);
        fileInput.value = "";
    });
});

function handleFiles(files) {
    for (const file of files) {
        if (file.type === "application/pdf" && !selectedFiles.some(f => f.name === file.name)) {
            selectedFiles.push(file);
        }
    }
    renderFileList();
}

function renderFileList() {
    const list = document.getElementById("file-list");
    list.innerHTML = selectedFiles.map((f, i) => `
        <div class="flex items-center justify-between bg-white border-2 border-black p-2 text-lg">
            <span>${f.name}</span>
            <button onclick="removeFile(${i})" class="text-red-600 font-heading text-xs px-2 hover:bg-pastel-pink">X</button>
        </div>
    `).join("");
}

function removeFile(index) {
    selectedFiles.splice(index, 1);
    renderFileList();
}

async function createConversation() {
    const name = document.getElementById("conv-name").value.trim();
    const prompt = document.getElementById("conv-prompt").value.trim();
    const errEl = document.getElementById("conv-error");
    const loadingEl = document.getElementById("conv-loading");
    const btn = document.getElementById("create-conv-btn");

    if (!name) {
        errEl.textContent = "Please enter a lecture name.";
        errEl.classList.remove("hidden");
        return;
    }

    if (selectedFiles.length === 0) {
        errEl.textContent = "Please upload at least one PDF.";
        errEl.classList.remove("hidden");
        return;
    }

    errEl.classList.add("hidden");
    loadingEl.classList.remove("hidden");
    btn.disabled = true;

    try {
        const formData = new FormData();
        formData.append("name", name);
        formData.append("system_prompt", prompt);
        selectedFiles.forEach(f => formData.append("files", f));

        const conv = await API.conversations.create(formData);
        closeNewConvModal();
        window.openConversation(conv.id);
    } catch (err) {
        errEl.textContent = `Error: ${err.message}`;
        errEl.classList.remove("hidden");
        loadingEl.classList.add("hidden");
        btn.disabled = false;
    }
}

// Delete conversation
let deleteTargetId = null;

function showDeleteModal(convId) {
    deleteTargetId = convId;
    document.getElementById("delete-modal").classList.remove("hidden");
}

function closeDeleteModal() {
    document.getElementById("delete-modal").classList.add("hidden");
    deleteTargetId = null;
}

async function confirmDelete() {
    if (!deleteTargetId) return;
    try {
        await API.conversations.delete(deleteTargetId);
        closeDeleteModal();
        renderHome(window.appState.userName);
    } catch (err) {
        alert(`Error deleting: ${err.message}`);
    }
}

// Expose to window
window.showNewConvModal = showNewConvModal;
window.closeNewConvModal = closeNewConvModal;
window.createConversation = createConversation;
window.showDeleteModal = showDeleteModal;
window.closeDeleteModal = closeDeleteModal;
window.confirmDelete = confirmDelete;
window.removeFile = removeFile;
