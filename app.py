import os
import webbrowser
import threading
from flask import Flask, send_from_directory

def create_app():
    app = Flask(__name__, static_folder="static", template_folder="templates")
    app.config["MAX_CONTENT_LENGTH"] = 500 * 1024 * 1024  # 500MB max upload

    # Ensure data directories exist
    os.makedirs(os.path.join(os.path.dirname(__file__), "data", "conversations"), exist_ok=True)
    os.makedirs(os.path.join(os.path.dirname(__file__), "chroma_data"), exist_ok=True)

    # Register blueprints
    from routes.setup import setup_bp
    from routes.conversations import conversations_bp
    from routes.chat import chat_bp
    from routes.flashcards import flashcards_bp
    from routes.quiz import quiz_bp

    app.register_blueprint(setup_bp, url_prefix="/api/setup")
    app.register_blueprint(conversations_bp, url_prefix="/api/conversations")
    app.register_blueprint(chat_bp, url_prefix="/api/conversations")
    app.register_blueprint(flashcards_bp, url_prefix="/api/conversations")
    app.register_blueprint(quiz_bp, url_prefix="/api/conversations")

    @app.route("/")
    def index():
        return send_from_directory("templates", "index.html")

    return app


if __name__ == "__main__":
    app = create_app()
    port = 5000
    threading.Timer(1.0, lambda: webbrowser.open(f"http://127.0.0.1:{port}")).start()
    app.run(host="127.0.0.1", port=port, debug=False)
