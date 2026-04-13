import os
import json
import uuid
import shutil
from datetime import datetime
from flask import Blueprint, jsonify, request
from werkzeug.utils import secure_filename
import config

conversations_bp = Blueprint("conversations", __name__)


@conversations_bp.route("", methods=["GET"])
def list_conversations():
    conversations = []
    if os.path.exists(config.DATA_DIR):
        for folder in os.listdir(config.DATA_DIR):
            config_path = os.path.join(config.DATA_DIR, folder, "config.json")
            if os.path.exists(config_path):
                with open(config_path, "r", encoding="utf-8") as f:
                    conv = json.load(f)
                conv["id"] = folder
                # Count PDFs
                pdf_dir = os.path.join(config.DATA_DIR, folder, "pdfs")
                conv["pdf_count"] = len(os.listdir(pdf_dir)) if os.path.exists(pdf_dir) else 0
                conversations.append(conv)
    conversations.sort(key=lambda x: x.get("created_date", ""), reverse=True)
    return jsonify(conversations)


@conversations_bp.route("", methods=["POST"])
def create_conversation():
    name = request.form.get("name", "").strip()
    system_prompt = request.form.get("system_prompt", "").strip()

    if not name:
        return jsonify({"error": "Conversation name is required"}), 400

    conv_id = str(uuid.uuid4())[:8]
    conv_dir = os.path.join(config.DATA_DIR, conv_id)
    pdf_dir = os.path.join(conv_dir, "pdfs")
    os.makedirs(pdf_dir, exist_ok=True)

    # Save config
    conv_config = {
        "name": name,
        "system_prompt": system_prompt,
        "created_date": datetime.now().isoformat(),
    }
    with open(os.path.join(conv_dir, "config.json"), "w", encoding="utf-8") as f:
        json.dump(conv_config, f, indent=2)

    # Save uploaded PDFs
    files = request.files.getlist("files")
    saved_files = []
    for file in files:
        if file and file.filename and file.filename.lower().endswith(".pdf"):
            filename = secure_filename(file.filename)
            file.save(os.path.join(pdf_dir, filename))
            saved_files.append(filename)

    # Index PDFs into ChromaDB
    if saved_files:
        try:
            from services.pdf_parser import extract_and_chunk_pdfs
            from services.rag import RAGService
            rag = RAGService(config.CHROMA_DIR)
            chunks, metadatas, ids = extract_and_chunk_pdfs(pdf_dir, saved_files)
            if chunks:
                rag.add_documents(conv_id, chunks, metadatas, ids)
        except Exception as e:
            print(f"Warning: Failed to index PDFs: {e}")

    conv_config["id"] = conv_id
    conv_config["pdf_count"] = len(saved_files)
    return jsonify(conv_config), 201


@conversations_bp.route("/<conv_id>", methods=["GET"])
def get_conversation(conv_id):
    config_path = os.path.join(config.DATA_DIR, conv_id, "config.json")
    if not os.path.exists(config_path):
        return jsonify({"error": "Conversation not found"}), 404

    with open(config_path, "r", encoding="utf-8") as f:
        conv = json.load(f)
    conv["id"] = conv_id

    # List PDFs
    pdf_dir = os.path.join(config.DATA_DIR, conv_id, "pdfs")
    conv["pdfs"] = os.listdir(pdf_dir) if os.path.exists(pdf_dir) else []
    return jsonify(conv)


@conversations_bp.route("/<conv_id>", methods=["DELETE"])
def delete_conversation(conv_id):
    conv_dir = os.path.join(config.DATA_DIR, conv_id)
    if not os.path.exists(conv_dir):
        return jsonify({"error": "Conversation not found"}), 404

    # Delete ChromaDB collection
    try:
        from services.rag import RAGService
        rag = RAGService(config.CHROMA_DIR)
        rag.delete_collection(conv_id)
    except Exception:
        pass

    shutil.rmtree(conv_dir)
    return jsonify({"success": True})
