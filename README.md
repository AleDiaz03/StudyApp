# Study App

Upload your lecture PDFs and use AI to chat about them, generate flashcards, and take quizzes.

## How to run

1. If not done already, install [Python](https://www.python.org/downloads/) (3.10 or newer)

2. Open a terminal in this folder:
   - **Windows**: Right-click the folder > "Open in Terminal"
   - **Mac**: Open Terminal, then `cd path/to/app_estudiar`

3. Create a virtual environment:
   - **Windows**: `python -m venv .venv`
   - **Mac**: `python3 -m venv .venv`

4. Activate it:
   - **Windows**: `.venv\Scripts\activate`
   - **Mac**: `source .venv/bin/activate`

5. Install dependencies:
   - **Windows**: `pip install -r requirements.txt`
   - **Mac**: `pip3 install -r requirements.txt`

6. Run the app:
   - **Windows**: `python app.py`
   - **Mac**: `python3 app.py`

7. A browser tab will open automatically. The first time it will ask you for a free [Hugging Face token](https://huggingface.co/settings/tokens) and your name. That's it!
