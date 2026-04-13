import os
import json
import config


def get_weak_areas(conv_id):
    """Analyze quiz history and return a summary of weak areas."""
    history_path = os.path.join(config.DATA_DIR, conv_id, "quiz_history.json")
    if not os.path.exists(history_path):
        return ""

    with open(history_path, "r", encoding="utf-8") as f:
        history = json.load(f)

    wrong_questions = []
    for quiz in history.get("quizzes", []):
        for result in quiz.get("results", []):
            if not result.get("answered_right", True):
                wrong_questions.append({
                    "question": result.get("question", ""),
                    "correct_answer": result.get("correct_answer", ""),
                    "lecture": result.get("lecture", ""),
                })

    if not wrong_questions:
        return ""

    # Build a summary of weak topics
    summary_parts = []
    for wq in wrong_questions[-10:]:  # Last 10 wrong answers
        summary_parts.append(
            f"- Question: {wq['question']} (Correct answer: {wq['correct_answer']})"
        )

    return "The student has previously gotten these questions wrong:\n" + "\n".join(summary_parts)
