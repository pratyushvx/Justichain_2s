import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import joblib
import os
import re

class CaseTypePredictor:
    def __init__(self):
        # ✅ Correct base path
        base_dir = os.path.dirname(os.path.abspath(__file__))

        # ❗ FIX PATH (remove duplicate "case_classifier")
        model_path = os.path.join(base_dir, "artifacts", "legalbert")

        print("✅ Loading model from:", model_path)

        # ✅ FORCE LOCAL + FIX TOKENIZER ISSUE
        self.tokenizer = AutoTokenizer.from_pretrained(
            model_path,
            local_files_only=True,
            use_fast=False
        )

        self.model = AutoModelForSequenceClassification.from_pretrained(
            model_path,
            local_files_only=True
        )

        self.model.eval()

        # ✅ Load label encoder
        label_path = os.path.join(model_path, "label_encoder.pkl")
        if os.path.exists(label_path):
            self.label_encoder = joblib.load(label_path)
        else:
            print("⚠️ label_encoder.pkl not found, using default labels")
            self.label_encoder = None

        # Regex cleaning
        self.clean_regex = re.compile(r'[^a-zA-Z\s]')

    def _clean_text(self, text):
        text = text.lower()
        text = self.clean_regex.sub('', text)
        text = re.sub(r'\s+', ' ', text).strip()
        return text

    def predict(self, text):
        cleaned = self._clean_text(text)

        inputs = self.tokenizer(
            cleaned,
            return_tensors='pt',
            truncation=True,
            padding=True,
            max_length=512
        )

        with torch.no_grad():
            outputs = self.model(**inputs)
            logits = outputs.logits
            probs = torch.softmax(logits, dim=-1)
            pred_id = torch.argmax(probs, dim=-1).item()
            confidence = probs[0][pred_id].item()

        # Label mapping
        if self.label_encoder:
            pred_label = self.label_encoder.inverse_transform([pred_id])[0]
        else:
            labels = [
                "Police Misconduct",
                "Property Dispute",
                "Religion Issue",
                "Domestic Violence",
                "Cyber Crime",
                "Fraud"
            ]
            pred_label = labels[pred_id] if pred_id < len(labels) else str(pred_id)

        return {
            "case_type": pred_label,
            "confidence": round(confidence, 3)
        }