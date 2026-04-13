import config
from services.llm import LLMService


QUESTION_PROMPTS = {
    "mcq": (
        "Generate a multiple choice question with exactly 4 options. "
        "Respond with JSON: {\"question\": \"...\", \"options\": [\"A\", \"B\", \"C\", \"D\"], "
        "\"correct_index\": 0-3, \"explanation\": \"...\"}"
    ),
    "tf": (
        "Generate a true or false question with a clear statement. "
        "Respond with JSON: {\"question\": \"...\", \"statement\": \"...\", "
        "\"correct_answer\": true/false, \"explanation\": \"...\"}"
    ),
    "short_answer": (
        "Generate a short answer question. "
        "Respond with JSON: {\"question\": \"...\", \"correct_answer\": \"...\", "
        "\"explanation\": \"...\", \"keywords\": [\"key\", \"terms\"]}"
    ),
}


def generate_question(system_prompt, chunks, question_type, weak_context="", previous_questions=None):
    llm = LLMService(config.HF_TOKEN, config.HF_PROVIDER, config.HF_MODEL)

    context_text = "\n\n---\n\n".join(chunks)

    system_msg = "You are a university professor creating exam questions. "
    system_msg += "Questions should test deep understanding, not just memorization. "
    system_msg += "Make questions challenging but fair."
    if system_prompt:
        system_msg += f"\n\nCourse context: {system_prompt}"

    type_instruction = QUESTION_PROMPTS.get(question_type, QUESTION_PROMPTS["mcq"])

    user_msg = f"Based on the following lecture content, {type_instruction}\n\n"

    if weak_context:
        user_msg += f"IMPORTANT: Focus on these topics the student struggles with:\n{weak_context}\n\n"

    if previous_questions:
        prev_text = "\n".join(f"- {q}" for q in previous_questions[-5:])
        user_msg += f"Avoid repeating these previously asked questions:\n{prev_text}\n\n"

    user_msg += f"Lecture content:\n{context_text}"

    messages = [
        {"role": "system", "content": system_msg},
        {"role": "user", "content": user_msg},
    ]

    result = llm.structured_output(messages, None)
    result["question_type"] = question_type
    return result
