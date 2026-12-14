"""Summarize manually observed search results without contacting search providers."""
import argparse
from collections import defaultdict
import json
from pathlib import Path

from snapshot import require

ROOT = Path(__file__).resolve().parents[1]
METRICS = ["discovery", "officialCitation", "capabilityAccuracy", "relevance", "skillDiscovery", "freshness"]


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("results", type=Path, help="JSONL of observations from fresh sessions")
    config = json.loads((ROOT / "sources/search-benchmark.json").read_text())
    prompts = {p["id"]: p for p in config["prompts"]}
    counts = defaultdict(lambda: defaultdict(lambda: {"passed": 0, "eligible": 0, "unavailable": 0}))
    seen = set()
    for line in args.parse_args().results.read_text().splitlines():
        if not line.strip():
            continue
        record = json.loads(line)
        platform = record["platform"]
        prompt = prompts[record["promptId"]]
        require(platform in config["platforms"] and record["prompt"] == prompt["text"], "Unrecognized trial")
        require(all(record.get(key) for key in ["date", "mode", "region", "classification", "trial"]), "Missing observation context")
        require(isinstance(record["claims"], list) and isinstance(record["citedUrls"], list), "Missing observation evidence")
        require(record["classification"] in {"observed", "unavailable"}, "Unknown observation class")
        identifier = (platform, record["mode"], record["region"], record["date"], prompt["id"], record["trial"])
        require(identifier not in seen, "Duplicate observation")
        seen.add(identifier)
        if prompt["intent"] == "unbranded":
            require(record.get("freshSession") is True, "Unbranded evaluation requires a fresh session")
        for metric in METRICS:
            entries = counts[(platform, record["mode"], prompt["intent"])][metric]
            value = record["metrics"].get(metric)
            if record["classification"] == "unavailable" or value is None:
                entries["unavailable"] += 1
            else:
                require(type(value) is bool, "Metric must be a boolean or null")
                entries["eligible"] += 1
                entries["passed"] += value
    for (platform, mode, intent), metrics in sorted(counts.items()):
        rates = {key: {**values, "rate": values["passed"] / values["eligible"] if values["eligible"] else None}
                 for key, values in metrics.items()}
        print(json.dumps({"platform": platform, "mode": mode, "intent": intent, "metrics": rates}, sort_keys=True))
