import os
from dotenv import load_dotenv

load_dotenv()

HF_TOKEN = os.getenv("HF_TOKEN", "")
HF_PROVIDER = os.getenv("HF_PROVIDER", "sambanova")
HF_MODEL = os.getenv("HF_MODEL", "meta-llama/Llama-3.3-70B-Instruct")
USER_NAME = os.getenv("USER_NAME", "Student")

DATA_DIR = os.path.join(os.path.dirname(__file__), "data", "conversations")
CHROMA_DIR = os.path.join(os.path.dirname(__file__), "chroma_data")

CHUNK_SIZE = 2000  # characters (~512 tokens)
CHUNK_OVERLAP = 200  # characters (~50 tokens)
RAG_TOP_K = 5
