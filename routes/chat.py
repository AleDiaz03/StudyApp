import os
import json
from flask import Blueprint, jsonify, request
import config

chat_bp = Blueprint("chat", __name__)


@chat_bp.route("/<conv_id>/chat", methods=["POST"])
def chat(conv_id):
    config_path = os.path.join(config.DATA_DIR, conv_id, "config.json")
    if not os.path.exists(config_path):
        return jsonify({"error": "Conversation not found"}), 404

    data = request.get_json()
    user_message = data.get("message", "").strip()
    chat_history = data.get("history", [])

    if not user_message:
        return jsonify({"error": "Message is required"}), 400

    with open(config_path, "r", encoding="utf-8") as f:
        conv = json.load(f)

    # RAG retrieval
    context_chunks = []
    try:
        from services.rag import RAGService
        rag = RAGService(config.CHROMA_DIR)
        results = rag.query(conv_id, user_message, n_results=config.RAG_TOP_K)
        if results and results["documents"] and results["documents"][0]:
            context_chunks = results["documents"][0]
    except Exception as e:
        print(f"RAG retrieval error: {e}")

    # Build messages
    system_content = conv.get("system_prompt", "")
    if context_chunks:
        context_text = "\n\n---\n\n".join(context_chunks)
        system_content += f"\n\nHere is relevant content from the lecture slides:\n\n{context_text}"

    if not system_content:
        system_content = "You are a helpful study assistant. Answer questions based on the lecture content provided."

    messages = [{"role": "system", "content": system_content}]

    # Add chat history (last 10 messages to stay within context)
    for msg in chat_history[-10:]:
        messages.append({"role": msg["role"], "content": msg["content"]})

    messages.append({"role": "user", "content": user_message})

    # Call LLM
    try:
        from services.llm import LLMService
        llm = LLMService(config.HF_TOKEN, config.HF_PROVIDER, config.HF_MODEL)
        response = llm.chat(messages)
        return jsonify({"response": response})
    except Exception as e:
        return jsonify({"error": f"LLM error: {str(e)}"}), 500
