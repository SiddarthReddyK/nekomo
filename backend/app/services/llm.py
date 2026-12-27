from collections.abc import Iterator

from google import genai
from google.genai import types
from groq import Groq

from app.config import (
    LLM_PROVIDER,
    LLM_MODEL,
    GEMINI_API_KEY,
    GROQ_API_KEY,
)

SYSTEM_PROMPT = "You are Nekomo, a friendly, concise chatbot."


def stream_reply(history: list[dict[str, str]]) -> Iterator[str]:
    if LLM_PROVIDER == "gemini":
        if not GEMINI_API_KEY:
            raise ValueError("Missing Gemini API key")

        contents = []

        for message in history:
            role = (
                "model"
                if message["role"] == "assistant"
                else "user"
            )

            contents.append({
                "role": role,
                "parts": [{"text": message["content"]}],
            })

        with genai.Client(api_key=GEMINI_API_KEY) as client:
            stream = client.models.generate_content_stream(
                model=LLM_MODEL,
                contents=contents,
                config=types.GenerateContentConfig(system_instruction=SYSTEM_PROMPT),
            )

            for chunk in stream:
                if chunk.text:
                    yield chunk.text
    elif LLM_PROVIDER == "groq":
        if not GROQ_API_KEY:
            raise ValueError("Missing Groq API key")

        with Groq(api_key=GROQ_API_KEY) as client:
            stream = client.chat.completions.create(
                model=LLM_MODEL,
                messages=[{"role": "system", "content": SYSTEM_PROMPT}, *history],
                stream=True,
            )

            for chunk in stream:
                if chunk.choices:
                    text = chunk.choices[0].delta.content

                    if text:
                        yield text
    else:
        raise ValueError("Unsupported LLM provider")

