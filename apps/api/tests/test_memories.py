from app import store


def test_owner_isolation(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "_MEMORY_FILE", tmp_path / "mem.json")
    store._memories.clear()
    store.save_memory(
        "owner-a",
        {
            "id": "m1",
            "ownerId": "owner-a",
            "journeyId": "j1",
            "placeId": "p1",
            "placeName": "Gate",
            "observedFact": "brick arch",
            "reflection": "quiet morning",
            "retrieval": "keyword",
        },
    )
    assert store.list_memories("owner-b") == []
    found = store.keyword_search("owner-a", "quiet")
    assert len(found) == 1
    assert store.delete_memory("owner-b", "m1") is False
    assert store.delete_memory("owner-a", "m1") is True
