from transformers import AutoTokenizer, AutoModelForSequenceClassification, Trainer, TrainingArguments
from datasets import Dataset
import pandas as pd
from sklearn.model_selection import train_test_split

# Load dataset
data = pd.read_csv("data/data.csv")

# Train test split
train_df, test_df = train_test_split(data, test_size=0.1)

train_dataset = Dataset.from_pandas(train_df)
test_dataset = Dataset.from_pandas(test_df)

# Load tokenizer
model_name = "nlpaueb/legal-bert-base-uncased"
tokenizer = AutoTokenizer.from_pretrained(model_name)

# Tokenize
def tokenize(example):
    return tokenizer(example["text"], truncation=True, padding="max_length")

train_dataset = train_dataset.map(tokenize, batched=True)
test_dataset = test_dataset.map(tokenize, batched=True)

train_dataset = train_dataset.rename_column("label","labels")
test_dataset = test_dataset.rename_column("label","labels")

train_dataset.set_format("torch")
test_dataset.set_format("torch")

# Load model
model = AutoModelForSequenceClassification.from_pretrained(
    model_name,
    num_labels=6
)

# Training arguments
training_args = TrainingArguments(
    output_dir="case_classifier",
    per_device_train_batch_size=16,
    num_train_epochs=2
)

# Trainer
trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=train_dataset
)

# Train
trainer.train()

# Save model
model.save_pretrained("case_classifier")
tokenizer.save_pretrained("case_classifier")