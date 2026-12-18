---
category_name: "Tutorials"
title: "DDoS Attack Detection with Random Forest on CIC-DDoS2019 (Step by Step in Python)"
description: "Load the CIC-DDoS2019 dataset, clean it, train a Random Forest and evaluate it, with complete Python code."
tags: [Machine Learning, DDoS, Python, scikit-learn, Network Security]
---

Distributed Denial of Service (DDoS) attacks flood a server with traffic until real users can't reach it. In this tutorial we build a classical machine-learning classifier that tells benign network flows apart from DDoS flows. We use the **CIC-DDoS2019** dataset from the Canadian Institute for Cybersecurity.

**You will need:** Python 3, `pandas`, `scikit-learn`, `matplotlib`.

```
pip install pandas scikit-learn matplotlib
```

## 1. Get the dataset

CIC-DDoS2019 is available from the Canadian Institute for Cybersecurity (University of New Brunswick) website. It comes as CSV files, one per attack type (for example `DrDoS_DNS.csv`, `Syn.csv`). Each row is a network flow with about 80 features extracted by CICFlowMeter, plus a `Label` column.

The full dataset is very large, so start with one or two CSV files.

## 2. Load and clean the data

```python
import pandas as pd
import numpy as np

df = pd.read_csv("DrDoS_DNS.csv", low_memory=False)

# Column names in this dataset contain leading spaces, e.g. " Label"
df.columns = df.columns.str.strip()

# Drop identifier columns that would let the model "cheat"
drop_cols = ["Unnamed: 0", "Flow ID", "Source IP", "Destination IP",
             "Source Port", "Destination Port", "Timestamp", "SimillarHTTP"]
df = df.drop(columns=[c for c in drop_cols if c in df.columns])

# Replace infinite values and drop rows with missing values
df = df.replace([np.inf, -np.inf], np.nan).dropna()

print(df["Label"].value_counts())
```

> **Why drop IPs and timestamps?** In this dataset, attack traffic comes from particular machines at particular times. A model that learns IP addresses will look excellent in testing but fail on new networks. Keep only flow-behaviour features.

## 3. Prepare features and labels

We turn this into a binary problem: BENIGN vs ATTACK.

```python
y = (df["Label"] != "BENIGN").astype(int)       # 1 = attack, 0 = benign
X = df.drop(columns=["Label"]).select_dtypes(include=[np.number])

from sklearn.model_selection import train_test_split
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.3, random_state=42, stratify=y)
```

The data is heavily imbalanced (far more attack rows than benign rows), so `stratify=y` keeps the same ratio in the training and test sets.

## 4. Train a Random Forest

```python
from sklearn.ensemble import RandomForestClassifier

model = RandomForestClassifier(n_estimators=100, n_jobs=-1,
                               class_weight="balanced", random_state=42)
model.fit(X_train, y_train)
```

`class_weight="balanced"` tells the model to pay more attention to the minority class.

## 5. Evaluate

```python
from sklearn.metrics import classification_report, confusion_matrix

y_pred = model.predict(X_test)
print(confusion_matrix(y_test, y_pred))
print(classification_report(y_test, y_pred, target_names=["BENIGN", "ATTACK"], digits=4))
```

With imbalanced data, **don't judge by accuracy alone**. Look at precision, recall and F1 for the BENIGN class. A model that labels everything as an attack can still score very high accuracy.

## 6. Which features matter most?

```python
import matplotlib.pyplot as plt

imp = pd.Series(model.feature_importances_, index=X.columns).nlargest(15)
imp.sort_values().plot(kind="barh", figsize=(7, 6))
plt.title("Top 15 features — Random Forest")
plt.tight_layout()
plt.show()
```

Feature importance helps you explain the model in a report or paper, and you can use it to train a smaller, faster model on only the top features.

## Ideas to extend this as a project

- Compare Random Forest with Decision Tree, KNN, Logistic Regression and XGBoost.
- Do multi-class classification (DNS, LDAP, SYN, UDP, and so on) instead of binary.
- Train on one day's capture and test on the other day's, to check how well the model generalises.
- Apply feature selection and compare training time against accuracy.

*Questions or stuck somewhere? [Email me](mailto:rakshithn@pesce.ac.in).*
