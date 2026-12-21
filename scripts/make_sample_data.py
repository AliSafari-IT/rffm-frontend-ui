"""Sample results for the results explorer, from the WetSpa synthetic catchment.

Runs the rffm-wetspa model (distributed and semi-distributed, daily, river routing)
on the synthetic basin of rffm_wetspa.synthetic and writes public/data/sample-runs.json.
The synthetic basin is generated data, so the file can be published.

    PYTHONPATH=../rffm-wetspa/python/src RFFM_WETSPA_BIN=path/to/wetspa \\
        python scripts/make_sample_data.py
"""

from __future__ import annotations

import json
import tempfile
from pathlib import Path

from rffm_wetspa import metrics, run
from rffm_wetspa.synthetic import make_basin

OUT = Path(__file__).resolve().parents[1] / "public" / "data" / "sample-runs.json"
NSTEPS = 365
BALANCE = {
    "rain_mm": "rain",
    "et_mm": "evapotranspiration",
    "surface_runoff_mm": "surface_runoff",
    "interflow_mm": "interflow",
    "groundwater_flow_mm": "groundwater_flow",
}


def rounded(values: list[float], digits: int = 4) -> list[float]:
    return [round(v, digits) for v in values]


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        basin = make_basin(Path(tmp) / "basin", nsteps=NSTEPS, dt_hours=24)
        base = basin.config.model_copy(update={"routing": "river", "maps": []})
        runs = []
        for variant, label in (("distributed", "Fully distributed"), ("semi", "Semi-distributed")):
            res = run(base.model_copy(update={"model": variant, "output_dir": Path(tmp) / variant}))
            q = res.discharge
            runs.append(
                {
                    "id": variant,
                    "label": label,
                    "model": "WetSpa",
                    "variant": variant,
                    "series": {
                        "q": rounded(q["q_m3s"]),
                        "qs": rounded(q["qs_m3s"]),
                        "qi": rounded(q["qi_m3s"]),
                        "qg": rounded(q["qg_m3s"]),
                    },
                    "balance_mm": {
                        name: round(sum(res.balance[col]), 1) for col, name in BALANCE.items()
                    },
                }
            )
        # How closely the fast semi-distributed model follows the distributed one.
        ref, semi = runs[0]["series"]["q"], runs[1]["series"]["q"]
        scores = metrics.summary(semi, ref)
        runs[1]["vs_distributed"] = {
            "nse": round(scores["nse"], 3),
            "rmod": round(scores["rmod"], 3),
            "am": round(scores["am"], 3),
            "am_category": scores["am_category"],
            "volume_pct": round(scores["pbias"], 1),
        }
        summary = res.summary
        data = {
            "basin": {
                "name": "Synthetic catchment",
                "description": (
                    "A generated 18 x 24-cell catchment (100 m cells) with three subbasins, "
                    "used to test WetSpa. Its rainfall and evapotranspiration are synthetic."
                ),
                "cells": summary["cells"],
                "subbasins": summary["subbasins"],
                "area_km2": round(summary["cells"] * 0.01, 2),
                "dt_hours": 24,
            },
            "time": [t.strftime("%Y-%m-%d") for t in q.times],
            "rain_mm": rounded(q["rain_mm"], 2),
            "runs": runs,
        }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KiB)")


if __name__ == "__main__":
    main()
