import os
from flask import Blueprint, jsonify, request
from dotenv import set_key

setup_bp = Blueprint("setup", __name__)

ENV_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")

# Default provider/model - hf-inference is the serverless free tier
DEFAULT_PROVIDER = "sambanova"
DEFAULT_MODEL = "meta-llama/Llama-3.3-70B-Instruct"


@setup_bp.route("/status", methods=["GET"])
def status():
    from config import HF_TOKEN, USER_NAME
    return jsonify({
        "has_token": bool(HF_TOKEN),
        "user_name": USER_NAME,
    })


@setup_bp.route("/token", methods=["POST"])
def save_token():
    data = request.get_json()
    token = data.get("token", "").strip()
    user_name = data.get("user_name", "Student").strip()
    provider = data.get("provider", DEFAULT_PROVIDER).strip()
    model = data.get("model", DEFAULT_MODEL).strip()

    if not token:
        return jsonify({"error": "Token is required"}), 400

    # Validate token by making a test call
    try:
        from huggingface_hub import InferenceClient
        client = InferenceClient(provider=provider, token=token)
        client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": "Hi"}],
            max_tokens=5,
        )
    except Exception as e:
        error_msg = str(e)
        if "403" in error_msg or "permissions" in error_msg.lower():
            return jsonify({
                "error": "Your token lacks 'Inference Providers' permissions. "
                "Go to huggingface.co/settings/tokens, create a new token, "
                "and enable 'Make calls to Inference Providers' under permissions."
            }), 400
        return jsonify({"error": f"Token validation failed: {error_msg}"}), 400

    # Save to .env
    if not os.path.exists(ENV_PATH):
        with open(ENV_PATH, "w") as f:
            f.write("")

    set_key(ENV_PATH, "HF_TOKEN", token)
    set_key(ENV_PATH, "USER_NAME", user_name)
    set_key(ENV_PATH, "HF_PROVIDER", provider)
    set_key(ENV_PATH, "HF_MODEL", model)

    # Reload config
    import config
    config.HF_TOKEN = token
    config.USER_NAME = user_name
    config.HF_PROVIDER = provider
    config.HF_MODEL = model

    return jsonify({"success": True, "user_name": user_name})
