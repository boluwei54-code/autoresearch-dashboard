"""Verify the teaching validation split and recompute paired correctness."""
import argparse
from collections import Counter, defaultdict
import csv
import json
from pathlib import Path


def read_rows(path):
    with path.open(newline="", encoding="utf-8") as file:
        rows = list(csv.DictReader(file))
    keyed = {row["sample_id"]: row for row in rows}
    if len(rows) != len(keyed):
        raise ValueError(f"{path}: duplicate sample IDs")
    return keyed


def score(expected, predicted, behavior_out):
    if expected.keys() != predicted.keys():
        raise ValueError("Validation and prediction sample IDs differ")
    counts = defaultdict(lambda: dict(total=0, baseline=0, candidate=0, gained=0, lost=0))
    behavior = []
    distributions = {"baseline": Counter(), "candidate": Counter()}
    for sample_id, reference in expected.items():
        row = predicted[sample_id]
        group = reference["group"]
        if row["group"] != group:
            raise ValueError(f"{sample_id}: group mismatch")
        parsed = {}
        for method in distributions:
            response = row[f"{method}_prediction"]
            status = ("empty" if not response else "valid" if response in {"review", "no_review"} else "invalid")
            parsed[f"{method}_output"] = response
            parsed[f"{method}_status"] = status
            distributions[method][response if status == "valid" else status] += 1
        behavior.append({"sample_id": sample_id, "group": group, "label": row["label"], **parsed})
        baseline = row["baseline_prediction"] == row["label"]
        candidate = row["candidate_prediction"] == row["label"]
        stats = counts[group]
        stats["total"] += 1
        stats["baseline"] += baseline
        stats["candidate"] += candidate
        stats["gained"] += candidate and not baseline
        stats["lost"] += baseline and not candidate
    if behavior:
        with behavior_out.open("w", newline="", encoding="utf-8") as file:
            writer = csv.DictWriter(file, fieldnames=list(behavior[0]))
            writer.writeheader()
            writer.writerows(behavior)
    return {"groups": dict(counts), "behavior": distributions}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("validation_index", type=Path)
    parser.add_argument("paired_results", type=Path)
    parser.add_argument("--behavior-out", type=Path, default=Path("behavior.csv"))
    args = parser.parse_args()
    print(json.dumps(score(read_rows(args.validation_index), read_rows(args.paired_results), args.behavior_out), indent=2))
