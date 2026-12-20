"""The real VISION AI backend with stand-in models, for browser tests. No GPU, separate database.

Run it in the backend's app image (see README.md); it needs that project's MongoDB and Qdrant.
"""

import itertools
import sys
import threading
import time
from pathlib import Path

sys.path.insert(0, "/srv")

from app import config  # noqa: E402

config.DEFAULT_TENANT = "uitest"
config.CORS_ORIGINS = ["http://localhost:5180", "http://127.0.0.1:5180"]
config.TEXT_EMBED_URL, config.TEXT_EMBED_MODEL = "http://fake", "fake-embed"
config.VLM_CONCURRENCY = 1
config.RERANK_URL, config.AGENT_PROVIDER = "http://fake", "local"  # so health reports them as set

import uvicorn  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import create_app  # noqa: E402
from app.pipeline.context import Context  # noqa: E402
from app.pipeline.worker import run_one  # noqa: E402
from app.store.jobs import JobQueue  # noqa: E402
from app.store.mongo import VideoStore  # noqa: E402
from app.store.qdrant import TextIndex, VectorStore  # noqa: E402
from tests.conftest import FakeReasoner, FakeReranker, fake_embed, fake_perceive, fake_text_embed, fake_vector  # noqa: E402

NAME = "vip_uitest"
NOTES = itertools.cycle([
    "cars and motorcycles move along a busy road while a blue bus turns at the junction",
    "a red truck drives along a road and stops near the entrance",
    "two people walk through a shop aisle and one picks up a bottle",
])


class FakeChat:
    model = "fake-chat"

    def complete(self, messages, **options):
        if "tools" in options:
            return {"content": "I looked at your videos; nothing matched that with certainty."}
        if "search query" in messages[0]["content"]:
            return {"content": messages[-1]["content"].split("Last question:")[-1].strip()}
        return {"content": "A vehicle is visible on the road [1]. It appears again later [2], though the notes are brief."}

    def stream(self, messages, **options):
        for word in self.complete(messages)["content"].split(" "):
            time.sleep(0.05)
            yield word + " "


def reasoner():
    return FakeReasoner(categories=["road_accident"], accidents={0}, description=next(NOTES))


def slow(function):
    def run(path):
        time.sleep(0.6)  # long enough to see "processing" in the interface
        return function(path)
    return run


def build():
    app = create_app(database=NAME, collection=NAME, api_keys={})
    app.state.embed_text = lambda text: fake_vector()
    app.state.text_embed, app.state.reranker = fake_text_embed, FakeReranker()
    app.state.reasoner = lambda: FakeReasoner(filters={})
    app.state.agent_model = FakeChat
    return app


def worker():
    vectors = VectorStore(collection=NAME)
    context = Context(
        VideoStore(database=NAME), vectors, embed=slow(fake_embed), perceive=slow(fake_perceive),
        text_embed=fake_text_embed, text_index=TextIndex(vectors.client, f"{NAME}_text"),
        embed_text=lambda text: fake_vector(), reasoner=reasoner, summariser=reasoner,
    )
    return context, JobQueue(context.videos.db)


def clean():
    store, vectors = VideoStore(database=NAME), VectorStore(collection=NAME)
    store.client.drop_database(NAME)
    for collection in vectors.client.get_collections().collections:
        if collection.name.startswith(NAME):
            vectors.client.delete_collection(collection.name)


def seed():
    with TestClient(build(), base_url="http://127.0.0.1") as client:
        for name, about, files in (
            ("Road cameras", "Junction and highway footage", ["traffic.mp4", "accident.mp4"]),
            ("Shop floor", "Aisle cameras", ["shop.mp4"]),
        ):
            knowledge_id = client.post("/knowledge", json={"name": name, "description": about}).json()["knowledge_id"]
            for number, file in enumerate(files):
                with open(f"/seed/{file}", "rb") as data:
                    reply = client.post(f"/knowledge/{knowledge_id}/videos", files={"video": (file, data)},
                                        data={"camera_id": f"gate-{number + 1}", "recorded_at": "2026-12-19T09:00:00+05:30"})  # fmt: skip
                    reply.raise_for_status()
    context, queue = worker()
    while run_one(context, queue):
        pass


def work_forever():
    context, queue = worker()
    while True:
        if not run_one(context, queue):
            time.sleep(0.5)


if __name__ == "__main__":
    Path(config.TMP_DIR).mkdir(parents=True, exist_ok=True)
    clean()
    seed()
    threading.Thread(target=work_forever, daemon=True).start()
    print("fake backend ready", flush=True)
    uvicorn.run(build(), host="0.0.0.0", port=8000, log_level="warning")
