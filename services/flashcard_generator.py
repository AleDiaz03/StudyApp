import config
from services.llm import LLMService


def generate_flashcards(system_prompt, chunks, count, chat_context=""):
    llm = LLMService(config.HF_TOKEN, config.HF_PROVIDER, config.HF_MODEL)

    context_text = "\n\n---\n\n".join(chunks)

    system_msg = "You are a study assistant that creates high-quality flashcards from lecture content. "
    system_msg += "Each flashcard should test understanding, not just memorization. "
    system_msg += "Create cards that cover key concepts, definitions, relationships, and applications."
    if system_prompt:
        system_msg += f"\n\nAdditional context: {system_prompt}"

    user_msg = f"Based on the following lecture content, generate exactly {count} flashcards.\n\n"
    if chat_context:
        user_msg += f"Focus especially on topics related to this recent discussion: {chat_context}\n\n"
    user_msg += f"Lecture content:\n{context_text}\n\n"
    user_msg += f"Respond with a JSON object containing a 'cards' array with exactly {count} objects, each having 'front' (question/term) and 'back' (answer/definition) fields."

    messages = [
        {"role": "system", "content": system_msg},
        {"role": "user", "content": user_msg},
    ]

    result = llm.structured_output(messages, None)

    cards = result.get("cards", [])
    # Ensure we have the right format
    return [{"front": c.get("front", ""), "back": c.get("back", "")} for c in cards[:count]]
