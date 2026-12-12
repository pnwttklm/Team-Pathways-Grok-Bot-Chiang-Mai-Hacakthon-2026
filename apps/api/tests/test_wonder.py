import asyncio

import pytest
from fastapi import HTTPException

from app import main


def test_saved_reflection_recall_scopes_owner_and_journey(monkeypatch):
    record = {"id": "m1", "journeyId": "j1", "placeId": "p1", "reflection": "Purple cup"}
    monkeypatch.setattr(main, "_owned_memories", lambda owner, query: (
        [record] if owner == "alice" and query == "p1" else [], "Local journal"
    ))

    async def reply(system, prompt):
        assert "Purple cup" in prompt
        return {"ok": True, "text": "You noticed a purple cup."}

    monkeypatch.setattr(main, "grok_text", reply)
    body = main.WonderRequest(journeyId="j1", memoryId="m1", placeId="p1", question="What color?")
    result = asyncio.run(main.wonder(body, "alice"))
    assert result["suggestedAction"] == "connect_memory"
    assert result["answer"] == "You noticed a purple cup."
    for owner, journey in [("bob", "j1"), ("alice", "j2")]:
        with pytest.raises(HTTPException) as failure:
            asyncio.run(main.wonder(body.model_copy(update={"journeyId": journey}), owner))
        assert failure.value.status_code == 404


def test_foreign_journey_rejected_before_memory_save(monkeypatch):
    monkeypatch.setattr(main.store, "get_journey", lambda _: {"id": "j1", "ownerId": "alice"})
    body = main.MemorySaveRequest(journeyId="j1", placeId="p1", observedFact="cup",
                                  reflection="Purple", evidenceIds=[])
    with pytest.raises(HTTPException) as failure:
        main.save_memory(body, "bob")
    assert failure.value.status_code == 404
