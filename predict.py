import os, sys
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification
tok = AutoTokenizer.from_pretrained("aegis-model", local_files_only=True)
model = AutoModelForSequenceClassification.from_pretrained("aegis-model", local_files_only=True).eval()
for t in sys.argv[1:]:
    x = tok(t, truncation=True, max_length=256, return_tensors="pt")
    with torch.no_grad():
        p = model(**x).logits.softmax(-1)[0]
    i = int(p.argmax())
    status = "AMAN" if i == 0 and p[0] >= 0.70 else "REVIEW"
    print(f"{model.config.id2label[i]} ({p[i]:.2f}) {status} | {t}")
