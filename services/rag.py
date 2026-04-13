import chromadb


class RAGService:
    def __init__(self, persist_dir="chroma_data"):
        self.client = chromadb.PersistentClient(path=persist_dir)

    def get_collection(self, conversation_id):
        return self.client.get_or_create_collection(
            name=f"conv_{conversation_id}",
            metadata={"hnsw:space": "cosine"},
        )

    def add_documents(self, conversation_id, chunks, metadatas, ids):
        collection = self.get_collection(conversation_id)
        # ChromaDB has batch size limits, add in batches
        batch_size = 100
        for i in range(0, len(chunks), batch_size):
            collection.add(
                documents=chunks[i:i + batch_size],
                metadatas=metadatas[i:i + batch_size],
                ids=ids[i:i + batch_size],
            )

    def query(self, conversation_id, query_text, n_results=5, where_filter=None):
        try:
            collection = self.get_collection(conversation_id)
            if collection.count() == 0:
                return {"documents": [[]], "metadatas": [[]]}

            kwargs = {
                "query_texts": [query_text],
                "n_results": min(n_results, collection.count()),
            }
            if where_filter:
                kwargs["where"] = where_filter

            return collection.query(**kwargs)
        except Exception as e:
            print(f"RAG query error: {e}")
            return {"documents": [[]], "metadatas": [[]]}

    def delete_collection(self, conversation_id):
        try:
            self.client.delete_collection(name=f"conv_{conversation_id}")
        except Exception:
            pass
