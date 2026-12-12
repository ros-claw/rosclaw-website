#!/usr/bin/env python3
"""Export approved, active public metadata from the ROSClaw crawler's SQLite database."""

import argparse
import json
import re
import sqlite3
import uuid
from datetime import date
from pathlib import Path
from urllib.parse import quote, urlencode, urlsplit


CATEGORIES = {
    "robot-middleware": "Robot Middleware",
    "hardware-control": "Robot Control",
    "manipulation": "Manipulation",
    "navigation": "Navigation and SLAM",
    "perception": "Robot Perception",
    "spatial-intelligence": "Spatial Intelligence",
    "simulation-digital-twin": "Simulation and Digital Twin",
    "embodied-learning": "VLA and Robot Learning",
    "data-flywheel": "Robot Data and Evaluation",
    "safety-validation": "Safety and Validation",
    "diagnostics-calibration": "Diagnostics and Calibration",
    "edge-deployment": "Edge Deployment",
    "aerial-autonomy": "Drones and Aerial Autonomy",
    "autonomous-vehicles": "Autonomous Vehicles",
    "industrial-automation": "Industrial Automation",
    "robot-platforms": "Robot Platforms",
    "fabrication": "Agentic Fabrication",
    "human-robot-interaction": "Human-Robot Interaction",
}
SOURCE_HOSTS = {"github.com", "registry.modelcontextprotocol.io"}
# A token prefix must start outside an ASCII identifier. Otherwise a public
# slug such as "risk-assessment-checklist-reviewer" looks like a key.
SENSITIVE_TEXT = re.compile(
    r"(?i)gh[pousr]_[\w]{20,}|github_pat_[\w]{20,}|(?<![a-z0-9_])sk-[\w-]{20,}|"
    r"eyJ[\w-]+\.[\w-]+\.[\w-]+|(?:api[_ -]?key|token|secret|password)\s*[:=]\s*\S+"
)


def public_text(value, maximum):
    return SENSITIVE_TEXT.sub("[redacted]", " ".join(str(value or "").split()))[:maximum]


def source_url(row, kind):
    parsed = urlsplit(row["url"] or row["source_repo"] or "")
    if parsed.scheme != "https" or parsed.netloc.lower() not in SOURCE_HOSTS:
        raise ValueError(f"Unsupported public source for {row['full_name']}")
    if parsed.hostname == "registry.modelcontextprotocol.io":
        return parsed._replace(path="/v0.1/servers", query=urlencode({"search": row["full_name"]}), fragment="").geturl()
    path = parsed.path
    if not path:
        raise ValueError(f"Missing GitHub source for {row['full_name']}")
    if kind == "skills" and parsed.hostname == "github.com" and "/blob/" in path:
        source_path = row["source_path"]
        if source_path and source_path != "." and path.endswith("/" + quote(source_path.strip("/"), safe="/")):
            path = path.replace("/blob/", "/tree/", 1)
    return parsed._replace(path=path, query="", fragment="").geturl()


def snapshot_rows(db, kind, table):
    approved = db.execute(
        f"""SELECT * FROM {table} WHERE decision = 'keep' AND lifecycle_status = 'active'
            ORDER BY lower(full_name), NULLIF(site_id, '') IS NULL, url"""
    )
    seen_names = set()
    seen_ids = set()
    rows = []
    for row in approved:
        url = source_url(row, kind)
        name = row["full_name"]
        if not re.fullmatch(r"[^/\s]+/[^/\x00-\x1f\x7f]+", name) or SENSITIVE_TEXT.search(name):
            raise ValueError(f"Invalid registry name in {table} row {row['id']}")
        source_id = uuid.uuid5(uuid.NAMESPACE_URL, f"rosclaw:{kind}:{name}:{url}")
        if name.lower() in seen_names:
            name = f"{name}--{source_id.hex[:12]}"
        item_id = str(uuid.UUID(row["site_id"])) if row["site_id"] else str(source_id)
        if name.lower() in seen_names or item_id in seen_ids:
            raise ValueError(f"Duplicate entry in {table} row {row['id']}")
        seen_names.add(name.lower())
        seen_ids.add(item_id)

        review = json.loads(row["raw_data"] or "{}")
        category = next(iter(review.get("review_categories") or []), "")
        raw_tags = json.loads(row["topics"] or "[]")
        item = {
            "id": item_id,
            "name": name,
            "description": public_text(row["description"], 360),
            "author_name": row["full_name"].split("/", 1)[0],
            "github_repo_url": url,
            "github_stars": max(0, row["stars"] or 0),
            "category": CATEGORIES.get(category, "General"),
            "tags": [public_text(tag, 60) for tag in raw_tags[:16] if isinstance(tag, str)],
            "status": "approved",
        }
        if row["version"]:
            item["version"] = public_text(row["version"], 60)
        if kind == "skills":
            item["display_name"] = public_text(row["name"], 120)
        rows.append(item)
    if not rows:
        raise ValueError(f"No approved entries in {table}")
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path)
    parser.add_argument("--date", required=True, type=date.fromisoformat)
    parser.add_argument(
        "--out", type=Path,
        default=Path(__file__).resolve().parents[1] / "content" / "registry-snapshot.json",
    )
    args = parser.parse_args()
    with sqlite3.connect(f"{args.database.resolve().as_uri()}?mode=ro", uri=True) as db:
        db.row_factory = sqlite3.Row
        skills = snapshot_rows(db, "skills", "skills")
        mcps = snapshot_rows(db, "mcps", "mcps")

    def write_rows(file, rows):
        file.write(",\n".join("    " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in rows))

    temporary = args.out.with_suffix(".json.tmp")
    with temporary.open("w", encoding="utf-8", newline="\n") as file:
        file.write(f'{{\n  "date": "{args.date.isoformat()}",\n  "skills": [\n')
        write_rows(file, skills)
        file.write('\n  ],\n  "mcps": [\n')
        write_rows(file, mcps)
        file.write("\n  ]\n}\n")
    temporary.replace(args.out)
    print(f"Exported {len(skills)} skills and {len(mcps)} MCPs")


if __name__ == "__main__":
    main()
