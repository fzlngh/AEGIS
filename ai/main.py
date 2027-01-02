import os
import secrets
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

KEY = os.environ["ENGINE_KEY"]
DUMMY = os.getenv("ENGINE_MODE") == "dummy"  # hanya untuk uji koneksi
LABELS = {"AMAN", "RENDAH", "TINGGI", "KRITIS"}
clf = None
if not DUMMY and os.getenv("MODEL_DIR"):
    try:
        from transformers import pipeline
        clf = pipeline("text-classification", model=os.environ["MODEL_DIR"])
    except Exception as e:  # folder model belum ada: server tetap hidup
        print("model gagal dimuat:", e)

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

class In(BaseModel):
    text: str

@app.get("/health")
def health():
    return {"ok": True, "mode": "dummy" if DUMMY else "model" if clf else "tanpa-model"}

@app.post("/classify")
def classify(body: In, x_engine_key: str = Header("")):
    if not secrets.compare_digest(x_engine_key.encode(), KEY.encode()):
        raise HTTPException(401, "key salah")
    if DUMMY:
        bad = any(w in body.text.lower() for w in ("hapus database", "drop table", "rm -rf"))
        return {"level": "KRITIS" if bad else "AMAN", "confidence": 0.99}
    if not clf:
        raise HTTPException(503, "model belum dipasang")
    r = clf(body.text, truncation=True, max_length=512)[0]
    if r["label"] not in LABELS:
        raise HTTPException(503, "label model tidak sesuai")
    return {"level": r["label"], "confidence": r["score"]}
