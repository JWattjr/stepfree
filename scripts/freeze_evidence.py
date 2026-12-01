"""Recompute the authored evidence-record and graph digests."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "evidence"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


notice = sha256(EVIDENCE / "official-notice-snapshot.md")
map_reference = sha256(EVIDENCE / "station-map-reference.md")
graph = sha256(EVIDENCE / "graph.v1.json")
case_path = EVIDENCE / "case.v1.json"
case = json.loads(case_path.read_text(encoding="utf-8"))
case.pop("evidenceVersion", None)
case_digest = hashlib.sha256(
    json.dumps(case, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
).hexdigest()
version_material = "\n".join(
    ["StepFreeEvidenceV1", notice, map_reference, graph, case_digest]
).encode("utf-8")
evidence_version = hashlib.sha256(version_material).hexdigest()

case["evidenceVersion"] = evidence_version
case_path.write_text(
    json.dumps(case, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)

manifest = {
    "caseId": "LST-LIFT-REFURB-2026",
    "graphVersion": case["graphVersion"],
    "graphSha256": graph,
    "caseRecordSha256": case_digest,
    "evidenceVersion": evidence_version,
    "sourceSnapshotDigests": {
        "officialNoticeNormalizedExcerpt": notice,
        "stationMapNormalizedReference": map_reference,
    },
    "digestScope": "Exact SHA-256 of local normalized evidence record files and graph.v1.json bytes; these are not digests of the original remote webpage or PDF bytes.",
    "replayAt": case["replayAt"],
    "sourceAccess": "Browser-confirmed; GenLayer validator retrieval pending semantic probe",
}
(EVIDENCE / "manifest.json").write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print(json.dumps(manifest, ensure_ascii=False, indent=2))
