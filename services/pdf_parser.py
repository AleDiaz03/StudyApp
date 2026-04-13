import os
import fitz  # PyMuPDF
from config import CHUNK_SIZE, CHUNK_OVERLAP


def extract_text_from_pdf(pdf_path):
    """Extract text from a PDF, page by page."""
    doc = fitz.open(pdf_path)
    pages = []
    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text().strip()
        if text:
            pages.append({"page": page_num + 1, "text": text})
    doc.close()
    return pages


def chunk_text(text, chunk_size=CHUNK_SIZE, overlap=CHUNK_OVERLAP):
    """Split text into overlapping chunks."""
    if len(text) <= chunk_size:
        return [text]

    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size

        # Try to break at a paragraph or sentence boundary
        if end < len(text):
            # Look for paragraph break
            break_pos = text.rfind("\n\n", start + chunk_size // 2, end)
            if break_pos == -1:
                # Look for sentence break
                break_pos = text.rfind(". ", start + chunk_size // 2, end)
                if break_pos != -1:
                    break_pos += 2
            if break_pos > start:
                end = break_pos

        chunks.append(text[start:end].strip())
        start = end - overlap

    return [c for c in chunks if c]


def extract_and_chunk_pdfs(pdf_dir, filenames):
    """Extract and chunk all PDFs, returning lists for ChromaDB."""
    all_chunks = []
    all_metadatas = []
    all_ids = []

    for filename in filenames:
        pdf_path = os.path.join(pdf_dir, filename)
        if not os.path.exists(pdf_path):
            continue

        pages = extract_text_from_pdf(pdf_path)
        full_text = "\n\n".join([p["text"] for p in pages])
        chunks = chunk_text(full_text)

        for i, chunk in enumerate(chunks):
            # Figure out which page this chunk is from (approximate)
            page_num = 1
            char_count = 0
            for p in pages:
                char_count += len(p["text"]) + 2
                if char_count > i * CHUNK_SIZE:
                    page_num = p["page"]
                    break

            all_chunks.append(chunk)
            all_metadatas.append({
                "source_pdf": filename,
                "chunk_index": i,
                "page_number": page_num,
            })
            all_ids.append(f"{filename}_chunk_{i}")

    return all_chunks, all_metadatas, all_ids
