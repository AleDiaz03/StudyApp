import os
import json
from datetime import datetime
from flask import Blueprint, jsonify, request
import config

quiz_bp = Blueprint("quiz", __name__)


@quiz_bp.route("/<conv_id>/quiz/generate", methods=["POST"])
def generate_question(conv_id):
    config_path = os.path.join(config.DATA_DIR, conv_id, "config.json")
    if not os.path.exists(config_path):
        return jsonify({"error": "Conversation not found"}), 404

    data = request.get_json()
    question_type = data.get("question_type", "mcq")  # mcq, tf, short_answer
    lectures = data.get("lectures", [])
    focus_weak = data.get("focus_weak", False)
    chat_context = data.get("chat_context", "")
    previous_questions = data.get("previous_questions", [])  # avoid duplicates

    with open(config_path, "r", encoding="utf-8") as f:
        conv = json.load(f)

    # Get relevant chunks
    chunks = []
    try:
        from services.rag import RAGService
        rag = RAGService(config.CHROMA_DIR)

        query = "important concepts, definitions, and key topics"
        if chat_context:
            query = chat_context

        where_filter = None
        if lectures:
            if len(lectures) == 1:
                where_filter = {"source_pdf": lectures[0]}
            else:
                where_filter = {"source_pdf": {"$in": lectures}}

        results = rag.query(conv_id, query, n_results=10, where_filter=where_filter)
        if results and results["documents"] and results["documents"][0]:
            chunks = results["documents"][0]
    except Exception as e:
        return jsonify({"error": f"Failed to retrieve content: {str(e)}"}), 500

    if not chunks:
        return jsonify({"error": "No lecture content found."}), 400

    # Get weak areas if requested
    weak_context = ""
    if focus_weak:
        try:
            from services.weak_areas import get_weak_areas
            weak_context = get_weak_areas(conv_id)
        except Exception:
            pass

    # Generate question
    try:
        from services.quiz_generator import generate_question as gen_q
        question = gen_q(
            conv.get("system_prompt", ""),
            chunks,
            question_type,
            weak_context,
            previous_questions,
        )
        return jsonify(question)
    except Exception as e:
        return jsonify({"error": f"Question generation failed: {str(e)}"}), 500


@quiz_bp.route("/<conv_id>/quiz/grade", methods=["POST"])
def grade_answer(conv_id):
    """Grade a short answer question using LLM."""
    data = request.get_json()
    correct_answer = data.get("correct_answer", "")
    user_answer = data.get("user_answer", "")
    question = data.get("question", "")

    try:
        from services.llm import LLMService
        llm = LLMService(config.HF_TOKEN, config.HF_PROVIDER, config.HF_MODEL)

        messages = [
            {"role": "system", "content": "You are a fair exam grader. Compare the student's answer to the correct answer. Be lenient with phrasing but strict on concepts."},
            {"role": "user", "content": f"Question: {question}\nCorrect answer: {correct_answer}\nStudent's answer: {user_answer}\n\nIs the student's answer correct? Respond with JSON: {{\"correct\": true/false, \"feedback\": \"brief explanation\"}}"},
        ]
        response = llm.chat(messages)

        # Try to parse JSON from response
        import re
        json_match = re.search(r'\{.*\}', response, re.DOTALL)
        if json_match:
            result = json.loads(json_match.group())
            return jsonify(result)
        return jsonify({"correct": False, "feedback": response})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@quiz_bp.route("/<conv_id>/quiz/submit", methods=["POST"])
def submit_quiz(conv_id):
    conv_dir = os.path.join(config.DATA_DIR, conv_id)
    if not os.path.exists(conv_dir):
        return jsonify({"error": "Conversation not found"}), 404

    data = request.get_json()
    results = data.get("results", [])
    score = data.get("score", 0)
    total = data.get("total", 0)

    history_path = os.path.join(conv_dir, "quiz_history.json")
    history = {"quizzes": []}
    if os.path.exists(history_path):
        with open(history_path, "r", encoding="utf-8") as f:
            history = json.load(f)

    quiz_entry = {
        "date": datetime.now().isoformat(),
        "score": score,
        "total": total,
        "results": results,
    }
    history["quizzes"].append(quiz_entry)

    with open(history_path, "w", encoding="utf-8") as f:
        json.dump(history, f, indent=2, ensure_ascii=False)

    return jsonify({"success": True})


@quiz_bp.route("/<conv_id>/quiz/history", methods=["GET"])
def get_history(conv_id):
    history_path = os.path.join(config.DATA_DIR, conv_id, "quiz_history.json")
    if not os.path.exists(history_path):
        return jsonify({"quizzes": []})

    with open(history_path, "r", encoding="utf-8") as f:
        history = json.load(f)
    return jsonify(history)
