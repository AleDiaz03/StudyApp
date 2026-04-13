# Study App - Implementation Plan

## Context

This is a, local study app for university courses. The user uploads lecture PDFs, and an LLM analyzes them to power three features: chat Q&A, flashcard generation, and exam/quiz mode. The app will be shared with ~20 friends, so it must be easy to set up (`python app.py`) and free to run. No scaling concerns.

## Setup

- Install dependencies: `uv pip install -r requirements.txt`
- Run the app: `python app.py`

---

## Tech Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | HTML + Tailwind (CDN) + vanilla JS | No build step, simple to share |
| Backend | Python Flask | Already has .venv, good PDF libraries |
| LLM | HF Inference API via Cerebras provider (`Qwen/Qwen3-32B`) | Free tier: 30 RPM, 1M tokens/day. Supports structured JSON output |
| Embeddings | `sentence-transformers/all-MiniLM-L6-v2` (local) | Runs locally via ChromaDB default, no API calls needed |
| Vector Store | ChromaDB (persistent, file-based) | Lightweight, Python-native, no server needed |
| PDF Parsing | PyMuPDF (fitz) | Fast, reliable text extraction |

**Fallback model**: `meta-llama/Llama-3.3-70B-Instruct` via SambaNova (10 RPM free). Model/provider are configurable in `.env`.

---

## File Structure

```
app_estudiar/
├── .env                          # HF_TOKEN, HF_PROVIDER, HF_MODEL, USER_NAME
├── .gitignore
├── requirements.txt
├── app.py                        # Flask entry point, auto-opens browser
├── config.py                     # Reads .env, defines defaults
│
├── routes/
│   ├── __init__.py
│   ├── setup.py                  # First-time token check + save
│   ├── conversations.py          # CRUD for conversations + PDF upload
│   ├── chat.py                   # Chat endpoint with RAG
│   ├── flashcards.py             # Generate, load, save, export
│   └── quiz.py                   # Generate, submit, history
│
├── services/
│   ├── __init__.py
│   ├── llm.py                    # HF InferenceClient wrapper (chat + structured output)
│   ├── rag.py                    # ChromaDB add/query operations
│   ├── pdf_parser.py             # Text extraction + chunking (512 tokens, 50 overlap)
│   ├── flashcard_generator.py    # Prompt engineering for flashcards
│   ├── quiz_generator.py         # Per-question generation with type-specific schemas
│   └── weak_areas.py             # Analyze quiz_history for weak topics
│
├── static/
│   ├── css/styles.css            # Custom styles (flip animation, etc.)
│   └── js/
│       ├── app.js                # Hash router, global state, init
│       ├── api.js                # Fetch wrapper for all endpoints
│       ├── home.js               # Home screen (conversation grid)
│       ├── conversation.js       # Split-screen layout orchestrator
│       ├── chat.js               # Chat panel
│       ├── flashcards.js         # Flashcard tab
│       ├── quiz.js               # Quiz tab
│       └── components.js         # Reusable UI (modal, card, etc.)
│
├── templates/
│   └── index.html                # Single HTML shell (SPA)
│
├── data/conversations/{id}/      # Per-conversation storage
│   ├── config.json               # name, system_prompt, created_date
│   ├── pdfs/                     # Uploaded PDF files
│   ├── flashcards.json           # Saved flashcards
│   └── quiz_history.json         # Cumulative quiz results
│
└── chroma_data/                  # ChromaDB persistent storage
```

---

## Feature Details

### 1. First-Time Setup
- App launches, frontend calls `GET /api/setup/status`
- If no valid token: modal prompts for HF token + user name
- Token validated via test API call, saved to `.env`
- `.env` stores: `HF_TOKEN`, `HF_PROVIDER=cerebras`, `HF_MODEL=Qwen/Qwen3-32B`, `USER_NAME`

### 2. Home Screen
- "Welcome back, {USER_NAME}!" header
- Grid of conversation cards (name + date) from `data/conversations/`
- "+" card with "New Lecture" opens creation modal:
  - Conversation name input
  - System prompt textarea with helper examples below (e.g., "This is a macroeconomics course, explain in simple terms but retain technicalities")
  - PDF file upload (multiple files, PDFs only)
- On create: folder created, PDFs parsed + chunked + indexed to ChromaDB (with loading indicator)

### 3. Conversation View (Split Screen)
- **Left (50%)**: Chat panel - always visible
- **Right (50%)**: Toggle between Flashcards (default) and Exam Mode via nav buttons
- Chat and right panel are **linked** - chat context can influence generation

### 4. Chat (Left Panel)
- Standard chat UI: message list, text input, send button
- Each message uses RAG: query ChromaDB for top-5 relevant chunks, inject as context
- System prompt from config.json prepended to every call
- Chat does NOT persist between sessions (fresh each time)

### 5. Flashcards (Right Panel - Default Tab)
- **Controls**: Lecture checkboxes (each PDF) + "Select All" | Number input | "Generate" | "Load Saved" | "Export CSV"
- **Generation**: Retrieve chunks from selected lectures, send to LLM with structured output schema `{cards: [{front, back}]}`
- **Display**: Card with flip animation on click (front = question, back = answer)
- **Navigation**: Left arrow | Right arrow | "Save" button
- **Persistence**: Save to `flashcards.json` in conversation folder. Load button loads them back (not auto-loaded). Export downloads CSV.

### 6. Exam Mode (Right Panel - Second Tab)

**Setup screen:**
- Lecture checkboxes + "Select All"
- Total number of questions
- Distribution inputs: MCQ count + T/F count + Short Answer count (must sum to total)
- "Focus on weak areas" toggle
- Start button

**Quiz flow:**
- Questions generated **one at a time** via LLM structured output
- Types mixed randomly per the distribution
- MCQ: 4 clickable options | T/F: two buttons | Short Answer: text input
- After answering: correct/incorrect badge + explanation
- Short answer grading: follow-up LLM call comparing user answer to correct answer
- Each result stored as: `{lecture, question, correct_answer, explanation, answered_right, user_answer, question_type}`

**Quiz end:**
- Score summary (e.g., 7/10) + breakdown by type
- Question list with right/wrong indicators
- "Review Mistakes" button: re-quizzes only on wrong answers with varied phrasing

**"Focus on weak areas"**: Include past wrong questions in the generation prompt, instruct LLM to generate questions on similar topics with different phrasing.

**History**: Simple list in exam tab showing past quizzes (date + score). Stored in `quiz_history.json`.

---

## API Routes

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/api/setup/status` | Check if HF token exists/valid |
| POST | `/api/setup/token` | Save token + username to .env |
| GET | `/api/conversations` | List all conversations |
| POST | `/api/conversations` | Create conversation + upload PDFs |
| GET | `/api/conversations/<id>` | Get conversation details + PDF list |
| DELETE | `/api/conversations/<id>` | Delete conversation |
| POST | `/api/conversations/<id>/chat` | Chat message (RAG-augmented) |
| POST | `/api/conversations/<id>/flashcards/generate` | Generate flashcards |
| GET | `/api/conversations/<id>/flashcards` | Load saved flashcards |
| POST | `/api/conversations/<id>/flashcards/save` | Save flashcards |
| GET | `/api/conversations/<id>/flashcards/export` | Export as CSV |
| POST | `/api/conversations/<id>/quiz/generate` | Generate one quiz question |
| POST | `/api/conversations/<id>/quiz/submit` | Submit quiz results to history |
| GET | `/api/conversations/<id>/quiz/history` | Get past quiz results |

---

## Implementation Order

### Phase 1: Skeleton + Setup
1. `requirements.txt` - all dependencies
2. `config.py` - load .env, define defaults
3. `app.py` - Flask app, register blueprints, serve index.html, auto-open browser
4. `templates/index.html` - HTML shell with Tailwind CDN
5. `routes/setup.py` - token check/save endpoints
6. `static/js/app.js` - router + state + setup modal
7. `static/js/api.js` - fetch wrapper

**Milestone**: App launches, prompts for token, saves it.

### Phase 2: Home Screen + Conversations
8. `routes/conversations.py` - list, create, delete (file-based)
9. `static/js/home.js` - conversation grid, "New Lecture" modal with system prompt examples
10. `static/js/components.js` - modal, card components

**Milestone**: Can create conversations, see them on home screen.

### Phase 3: PDF Upload + RAG
11. `services/pdf_parser.py` - extract text + chunk (512 tokens, 50 overlap, tagged by source PDF + page)
12. `services/rag.py` - ChromaDB collection per conversation, add/query with lecture filter
13. Upload endpoint + loading indicator UI

**Milestone**: PDFs get chunked and indexed on upload.

### Phase 4: Chat
14. `services/llm.py` - HF InferenceClient wrapper (chat + structured_output methods)
15. `routes/chat.py` - chat endpoint with RAG retrieval (top-5 chunks)
16. `static/js/chat.js` - chat UI
17. `static/js/conversation.js` - split-screen layout

**Milestone**: Working chat about lecture content.

### Phase 5: Flashcards
18. `services/flashcard_generator.py` - prompt + structured output schema
19. `routes/flashcards.py` - all flashcard endpoints
20. `static/js/flashcards.js` - lecture selector, card display, flip animation, nav, save/load/export
21. `static/css/styles.css` - flip animation CSS

**Milestone**: Full flashcard flow.

### Phase 6: Quiz Mode
22. `services/quiz_generator.py` - per-question generation with MCQ/TF/SA schemas
23. `services/weak_areas.py` - analyze quiz_history for weak topics
24. `routes/quiz.py` - generate, submit, history
25. `static/js/quiz.js` - setup screen, question flow, results, review mistakes

**Milestone**: Full quiz flow with history and weak-area focus.

### Phase 7: Polish
26. Loading states, error handling, empty states
27. Edge cases (no PDFs, API errors, rate limiting feedback)
28. Final UI polish

---

## Dependencies (`requirements.txt`)

```
flask>=3.0
python-dotenv>=1.0
huggingface-hub>=0.25
chromadb>=0.5
PyMuPDF>=1.24
sentence-transformers>=3.0
```

Install with: `uv pip install -r requirements.txt`

---

## Design / Aesthetic

**Visual identity**: Clean, retro/pixel-art inspired with pastel tones.

- **Colors**: Pastel palette - soft lavender, mint green, light peach, baby blue, cream/off-white backgrounds. No harsh saturated colors.
- **Buttons**: Square (no border-radius), thick black borders (2-3px solid black). Pastel fill colors. On hover: slightly darker shade or invert.
- **Font**: Video game / pixel-art style. Use Google Font `"Press Start 2P"` for headings and buttons. Use `"VT323"` or `"Silkscreen"` for body text (more readable at smaller sizes while keeping the retro feel).
- **Layout**: Clean with generous whitespace. Lots of text will be on screen (chat, flashcards, quiz), so readability is priority. Body text should be 16px+ with good line-height (1.6+).
- **Cards**: Square corners, thick black borders, pastel backgrounds. Subtle box-shadow (offset, not blur) for a retro feel.
- **Inputs**: Square, thick black borders, pastel background.
- **Overall**: Think "cozy retro classroom" - functional and inviting, not overwhelming despite dense text content.

Tailwind config (via CDN script tag):
```js
tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        heading: ['"Press Start 2P"', 'cursive'],
        body: ['"VT323"', 'monospace'],
      },
      colors: {
        pastel: {
          lavender: '#E6D5F5',
          mint: '#C5E8D5',
          peach: '#FDDCB5',
          blue: '#C5D5E8',
          cream: '#FFF8ED',
          pink: '#F5D5E0',
        }
      },
      borderWidth: {
        3: '3px',
      }
    }
  }
}
```

---

## Verification Plan

1. **Setup**: Run `python app.py`, verify browser opens, token modal appears, token saves to .env
2. **Home**: Create a conversation with name + system prompt + 2 PDFs. Verify folder structure created, PDFs indexed (check ChromaDB has documents)
3. **Chat**: Ask a question about the lecture content. Verify RAG retrieves relevant chunks and LLM responds accurately
4. **Flashcards**: Select one lecture, generate 5 flashcards. Verify they flip, navigate, save to JSON, load back, and export as CSV
5. **Quiz**: Set up a 6-question quiz (2 MCQ, 2 T/F, 2 SA). Verify each type renders correctly, grading works, results save to history
6. **Weak areas**: After getting some wrong, start a new quiz with "Focus on weak areas" enabled. Verify questions target previously-missed topics
7. **Review mistakes**: After a quiz, click "Review Mistakes". Verify it only re-quizzes wrong answers
