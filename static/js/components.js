// Reusable UI components

function createConversationCard(conv) {
    const date = new Date(conv.created_date).toLocaleDateString();
    return `
        <div class="bg-white border-3 border-black p-5 cursor-pointer hover:bg-pastel-yellow transition-colors animate-in relative group"
             style="box-shadow: 4px 4px 0 #000;"
             onclick="window.openConversation('${conv.id}')">
            <button onclick="event.stopPropagation(); window.showDeleteModal('${conv.id}')"
                class="absolute top-2 right-2 w-8 h-8 bg-pastel-pink border-2 border-black text-xs font-heading opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-300"
                style="line-height: 1;">
                X
            </button>
            <h3 class="font-heading text-xs mb-3 pr-8 leading-relaxed">${conv.name}</h3>
            <p class="text-lg text-gray-600">${date}</p>
            <p class="text-lg text-gray-600">${conv.pdf_count || 0} PDF${conv.pdf_count !== 1 ? 's' : ''}</p>
        </div>
    `;
}

function createNewLectureCard() {
    return `
        <div class="border-3 border-dashed border-black p-5 cursor-pointer hover:bg-pastel-mint transition-colors flex flex-col items-center justify-center min-h-[140px]"
             onclick="window.showNewConvModal()">
            <span class="text-5xl mb-2">+</span>
            <p class="font-heading text-xs">New Lecture</p>
        </div>
    `;
}

function createLectureCheckbox(pdf, prefix) {
    return `
        <label class="flex items-center gap-2 text-xl cursor-pointer hover:bg-pastel-yellow p-1">
            <input type="checkbox" class="${prefix}-lecture-cb" value="${pdf}" checked
                class="w-5 h-5 accent-black">
            <span>${pdf}</span>
        </label>
    `;
}
