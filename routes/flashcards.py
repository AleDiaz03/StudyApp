import os
import io
import csv
import json
from flask import Blueprint, jsonify, request, Response
import config

flashcards_bp = Blueprint("flashcards", __name__)


@flashcards_bp.route("/<conv_id>/flashcards/generate", methods=["POST"])
def generate_flashcards(conv_id):
    config_path = os.path.join(config.DATA_DIR, conv_id, "config.json")
    if not os.path.exists(config_path):
        return jsonify({"error": "Conversation not found"}), 404

    data = request.get_json()
    lectures = data.get("lectures", [])  # list of PDF filenames
    count = data.get("count", 10)
    chat_context = data.get("chat_context", "")  # recent chat for linked generation

    with open(config_path, "r", encoding="utf-8") as f:
        conv = json.load(f)

    # Get relevant chunks from selected lectures
    chunks = []
    try:
        from services.rag import RAGService
        rag = RAGService(config.CHROMA_DIR)
        # Query broadly to get lecture content
        query = f"key concepts and important topics from lectures"
        if chat_context:
            query = chat_context

        where_filter = None
        if lectures:
            if len(lectures) == 1:
                where_filter = {"source_pdf": lectures[0]}
            else:
                where_filter = {"source_pdf": {"$in": lectures}}

        results = rag.query(conv_id, query, n_results=min(count * 3, 20), where_filter=where_filter)
        if results and results["documents"] and results["documents"][0]:
            chunks = results["documents"][0]
    except Exception as e:
        return jsonify({"error": f"Failed to retrieve lecture content: {str(e)}"}), 500

    if not chunks:
        return jsonify({"error": "No lecture content found. Make sure PDFs are uploaded."}), 400

    # Generate flashcards via LLM
    try:
        from services.flashcard_generator import generate_flashcards as gen_cards
        cards = gen_cards(conv.get("system_prompt", ""), chunks, count, chat_context)
        return jsonify({"cards": cards})
    except Exception as e:
        return jsonify({"error": f"Flashcard generation failed: {str(e)}"}), 500


@flashcards_bp.route("/<conv_id>/flashcards", methods=["GET"])
def load_flashcards(conv_id):
    flashcards_path = os.path.join(config.DATA_DIR, conv_id, "flashcards.json")
    if not os.path.exists(flashcards_path):
        return jsonify({"cards": []})

    with open(flashcards_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    return jsonify(data)


@flashcards_bp.route("/<conv_id>/flashcards/save", methods=["POST"])
def save_flashcards(conv_id):
    conv_dir = os.path.join(config.DATA_DIR, conv_id)
    if not os.path.exists(conv_dir):
        return jsonify({"error": "Conversation not found"}), 404

    data = request.get_json()
    cards = data.get("cards", [])

    flashcards_path = os.path.join(conv_dir, "flashcards.json")
    with open(flashcards_path, "w", encoding="utf-8") as f:
        json.dump({"cards": cards}, f, indent=2, ensure_ascii=False)

    return jsonify({"success": True, "count": len(cards)})


@flashcards_bp.route("/<conv_id>/flashcards/export", methods=["GET"])
def export_flashcards(conv_id):
    flashcards_path = os.path.join(config.DATA_DIR, conv_id, "flashcards.json")
    if not os.path.exists(flashcards_path):
        return jsonify({"error": "No saved flashcards found"}), 404

    with open(flashcards_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Front", "Back"])
    for card in data.get("cards", []):
        writer.writerow([card.get("front", ""), card.get("back", "")])

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename=flashcards_{conv_id}.csv"},
    )
