// API wrapper for all backend calls
const API = {
    async get(url) {
        const res = await fetch(url);
        if (!res.ok) {
            const err = await res.json().catch(() => ({ error: res.statusText }));
            throw new Error(err.error || res.statusText);
        }
        return res.json();
    },

    async post(url, data) {
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ error: res.statusText }));
            throw new Error(err.error || res.statusText);
        }
        return res.json();
    },

    async postForm(url, formData) {
        const res = await fetch(url, {
            method: "POST",
            body: formData,
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ error: res.statusText }));
            throw new Error(err.error || res.statusText);
        }
        return res.json();
    },

    async del(url) {
        const res = await fetch(url, { method: "DELETE" });
        if (!res.ok) {
            const err = await res.json().catch(() => ({ error: res.statusText }));
            throw new Error(err.error || res.statusText);
        }
        return res.json();
    },

    // Specific endpoints
    setup: {
        status: () => API.get("/api/setup/status"),
        saveToken: (data) => API.post("/api/setup/token", data),
    },
    conversations: {
        list: () => API.get("/api/conversations"),
        get: (id) => API.get(`/api/conversations/${id}`),
        create: (formData) => API.postForm("/api/conversations", formData),
        delete: (id) => API.del(`/api/conversations/${id}`),
    },
    chat: {
        send: (convId, message, history) => API.post(`/api/conversations/${convId}/chat`, { message, history }),
    },
    flashcards: {
        generate: (convId, data) => API.post(`/api/conversations/${convId}/flashcards/generate`, data),
        load: (convId) => API.get(`/api/conversations/${convId}/flashcards`),
        save: (convId, cards) => API.post(`/api/conversations/${convId}/flashcards/save`, { cards }),
        exportUrl: (convId) => `/api/conversations/${convId}/flashcards/export`,
    },
    quiz: {
        generate: (convId, data) => API.post(`/api/conversations/${convId}/quiz/generate`, data),
        grade: (convId, data) => API.post(`/api/conversations/${convId}/quiz/grade`, data),
        submit: (convId, data) => API.post(`/api/conversations/${convId}/quiz/submit`, data),
        history: (convId) => API.get(`/api/conversations/${convId}/quiz/history`),
    },
};
