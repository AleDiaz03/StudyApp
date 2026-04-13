import json
from huggingface_hub import InferenceClient


class LLMService:
    def __init__(self, token, provider="cerebras", model="Qwen/Qwen3-32B"):
        self.client = InferenceClient(provider=provider, token=token)
        self.model = model

    def chat(self, messages):
        response = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            max_tokens=2048,
        )
        return response.choices[0].message.content

    def structured_output(self, messages, json_schema):
        response = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            response_format={
                "type": "json_object",
            },
            max_tokens=4096,
        )
        text = response.choices[0].message.content
        # Extract JSON from response (handle markdown code blocks)
        import re
        json_match = re.search(r'```(?:json)?\s*([\s\S]*?)```', text)
        if json_match:
            text = json_match.group(1).strip()
        return json.loads(text)
