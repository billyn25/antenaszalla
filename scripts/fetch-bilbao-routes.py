#!/usr/bin/env python3
"""Refresh static road journeys; no estimated crow-flight fallback is allowed.

Run manually from any working directory. Production builds read the committed
JSON and never call a public routing service. Successful batches are cached so
that an interrupted refresh can resume without repeating requests.
"""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import time
import urllib.error
import urllib.request


ROOT = Path(__file__).resolve().parents[1]
ENDPOINT = "https://routing.openstreetmap.de/routed-car"
ORIGIN_CODE = "48020"
BATCH_SIZE = 50


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="Ignore cached routing responses")
    parser.add_argument("--cache-dir", type=Path, default=ROOT / ".cache" / "bilbao-routes")
    args = parser.parse_args()
    geography = json.loads((ROOT / "content/municipal-geography.json").read_text())
    towns = sorted(geography["municipalities"], key=lambda t: t["code"])
    origin = next(t for t in towns if t["code"] == ORIGIN_CODE)
    if len({t["code"] for t in towns}) != len(towns):
        raise ValueError("Duplicate INE code in source geography")
    args.cache_dir.mkdir(parents=True, exist_ok=True)
    routes = {}
    batches = []
    for start in range(0, len(towns), BATCH_SIZE):
        members = towns[start : start + BATCH_SIZE]
        coords = ";".join(f"{t['lon']},{t['lat']}" for t in [origin] + members)
        indexes = ";".join(str(i) for i in range(1, len(members) + 1))
        url = f"{ENDPOINT}/table/v1/driving/{coords}?sources=0&destinations={indexes}&annotations=distance,duration"
        key = hashlib.sha256(url.encode()).hexdigest()
        cache = args.cache_dir / f"{key}.json"
        if cache.exists() and not args.refresh:
            envelope = json.loads(cache.read_text())
        else:
            for attempt in range(3):
                try:
                    request = urllib.request.Request(url, headers={
                        "User-Agent": "AntenasZalla-route-data/1.0 (+https://antenaszalla.com/)",
                        "Accept": "application/json",
                    })
                    with urllib.request.urlopen(request, timeout=45) as response:
                        body = response.read()
                    envelope = {
                        "url": url,
                        "retrievedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                        "sha256": hashlib.sha256(body).hexdigest(),
                        "response": json.loads(body),
                    }
                    cache.write_text(json.dumps(envelope, ensure_ascii=False) + "\n")
                    break
                except (urllib.error.URLError, TimeoutError) as error:
                    if attempt == 2:
                        raise RuntimeError(f"Routing batch {start} failed; committed data were not changed") from error
                    time.sleep(2 * (attempt + 1))
            time.sleep(1.05)
        result = envelope["response"]
        if result.get("code") != "Ok" or result.get("fallback_speed_cells"):
            raise ValueError(f"Road-only routing failed in batch {start}: {result.get('code')}")
        distances = result.get("distances", [[]])[0]
        durations = result.get("durations", [[]])[0]
        destinations = result.get("destinations", [])
        if any(len(values) != len(members) for values in [distances, durations, destinations]):
            raise ValueError(f"Incomplete route matrix in batch {start}")
        batches.append({
            "firstCode": members[0]["code"],
            "lastCode": members[-1]["code"],
            "count": len(members),
            "retrievedAt": envelope["retrievedAt"],
            "responseSha256": envelope["sha256"],
            "requestUrl": url,
        })
        for town, meters, seconds, snap in zip(members, distances, durations, destinations):
            if not all(isinstance(n, (int, float)) and math.isfinite(n) and n >= 0 for n in [meters, seconds]):
                raise ValueError(f"No road route for {town['code']} {town['name']}")
            is_origin = town["code"] == ORIGIN_CODE
            if not is_origin and (meters <= 0 or seconds <= 0):
                raise ValueError(f"Zero road journey outside Bilbao: {town['name']}")
            if snap.get("distance", math.inf) > 1000:
                raise ValueError(f"Routing waypoint over 1 km from source coordinate: {town['name']}")
            routes[town["code"]] = {
                "name": town["name"],
                "lat": town["lat"],
                "lon": town["lon"],
                "distanceMeters": meters,
                "durationSeconds": seconds,
                "km": 0 if is_origin else max(1, math.floor(meters / 1000 + 0.5)),
                "minutes": 0 if is_origin else max(5, 5 * math.floor(seconds / 300 + 0.5)),
                "sameMunicipality": is_origin,
                "snappedLat": snap["location"][1],
                "snappedLon": snap["location"][0],
                "snapMeters": round(snap["distance"], 1),
            }
        print(f"Road journeys checked: {len(routes)}/{len(towns)}", flush=True)
    if set(routes) != {t["code"] for t in towns}:
        raise ValueError("The route inventory does not match the municipal inventory")
    document = {
        "version": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "origin": {
            "code": ORIGIN_CODE,
            "name": "Bilbao",
            "label": "Centro de Bilbao",
            "lat": origin["lat"],
            "lon": origin["lon"],
            "meaning": "Punto municipal de referencia; no identifica una oficina ni la posición de un técnico.",
        },
        "source": {
            "provider": "OSRM / OpenStreetMap",
            "endpoint": ENDPOINT,
            "documentation": "https://project-osrm.org/docs/v5.24.0/api/#table-service",
            "mapAttribution": "https://www.openstreetmap.org/copyright",
            "coordinates": geography["source"],
            "coordinatesEdition": geography["edition"],
            "mode": "driving",
            "liveTraffic": False,
            "crowFlightFallback": False,
            "rounding": "Kilómetros enteros y minutos al múltiplo de cinco más próximo. Se conservan metros y segundos originales.",
        },
        "note": "Desde el centro de Bilbao al núcleo de referencia. Conducción orientativa sin tráfico; la hora de visita se confirma al contactar.",
        "total": len(routes),
        "missingRoutes": [],
        "batches": batches,
        "routes": routes,
    }
    output = ROOT / "content/bilbao-routes.json"
    temporary = output.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n")
    temporary.replace(output)
    print(f"Saved {len(routes)} verified road routes to {output}", flush=True)


if __name__ == "__main__":
    main()
