import json
from heapq import heappop, heappush
from math import inf
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

DATA = Path(__file__).resolve().parent.parent / "SAFERA_devkit"


def read_data(filename):
    return json.loads((DATA / filename).read_text(encoding="utf-8"))


app = FastAPI(title="SAFERA", version="0.1.0")
app.add_middleware(GZipMiddleware, minimum_size=1024)

graph = read_data("graph.json")
nodes = graph["nodes"]
edges = graph["edges"]
adjacency = [[] for _ in nodes]
for edge_id, (start, end, *_) in enumerate(edges):
    adjacency[start].append((end, edge_id))
    adjacency[end].append((start, edge_id))

features = read_data("ways_risk.geojson")["features"]
hotspot = {f["properties"]["way"]: f["properties"]["hot"] for f in features}
intensity = {f["properties"]["way"]: f["properties"]["risk"] for f in features}
top_risk = set(sorted(
    hotspot, key=intensity.get,
    reverse=True
)[:round(len(features) / 10)])
for feature in features:
    props = feature["properties"]
    props["highRisk"] = props["way"] in top_risk
roads_json = json.dumps(features, separators=(",", ":"))
kpi = read_data("kpi.json")
example = read_data("test_case.json")


@app.get("/api/v1/roads")
def roads():
    return Response(roads_json, media_type="application/json")


@app.get("/api/v1/dashboard/summary")
def summary():
    return {**kpi, "total": len(features)}


@app.get("/api/demo/mitra")
def driver_mockup():
    return FileResponse(DATA / "ref_app.png")


class Candidate(BaseModel):
    start: int = Field(ge=0, lt=len(nodes))
    edges: list[Annotated[int, Field(ge=0, lt=len(graph["edges"]))]] = Field(min_length=1, max_length=5000)


def shortest_path(start, end, weight):
    distance = {start: 0.0}
    previous = {}
    queue = [(0.0, start)]
    while queue:
        cost, current = heappop(queue)
        if current == end:
            break
        if cost > distance[current]:
            continue
        for neighbor, index in adjacency[current]:
            _, _, _, seconds, hazard, _ = edges[index]
            updated = cost + seconds * (1 + weight * hazard)
            if updated < distance.get(neighbor, inf):
                distance[neighbor] = updated
                previous[neighbor] = (current, index)
                heappush(queue, (updated, neighbor))

    if end not in previous:
        raise HTTPException(422, "Titik perjalanan sama atau tidak terhubung.")
    path = []
    while end != start:
        end, index = previous[end]
        path.append(index)
    return Candidate(start=start, edges=path[::-1])


def measure(candidate):
    current = candidate.start
    path = [nodes[current]]
    km = time = risk = hot_km = 0.0
    complete = True
    for index in candidate.edges:
        a, b, length, seconds, hazard, way = edges[index]
        if current not in (a, b):
            raise HTTPException(422, "Ruas rute tidak tersambung.")
        current = b if current == a else a
        path.append(nodes[current])
        time += seconds
        km += length / 1000
        risk += hazard * length / 1000
        if way not in hotspot:
            complete = False
        elif hotspot[way]:
            hot_km += length / 1000

    if time <= 0 or current == candidate.start:
        raise HTTPException(422, "Periksa waktu tempuh dan kedua titik perjalanan.")
    return dict(end=current, path=path, km=km, seconds=time, risk=risk,
                hotKm=hot_km, complete=complete)


def compare(fastest, alternative):
    delay = alternative["seconds"] - fastest["seconds"]
    extra = 100 * delay / fastest["seconds"]
    reduction = None
    if fastest["risk"] > 0:
        reduction = 100 * (1 - alternative["risk"] / fastest["risk"])

    selected = "fastest"
    if fastest["path"] == alternative["path"]:
        reason = "Kedua kandidat melewati jalur yang sama."
    elif not fastest["hotKm"]:
        reason = "Rute tercepat tidak melewati hotspot yang teridentifikasi."
    elif reduction is None or reduction <= 0:
        reason = "Alternatif tidak mengurangi indeks paparan."
    elif extra > 3 + 1e-9:
        reason = "Tambahan waktu melampaui batas 3% untuk pemilihan otomatis."
    else:
        selected = "alternative"
        reason = "Alternatif mengurangi paparan dengan tambahan waktu maksimal 3%."
    return dict(fastest=fastest, alternative=alternative, selected=selected, reason=reason,
                delay=delay, extraPct=extra, reductionPct=reduction)


@app.post("/api/v1/routes/evaluate")
def evaluate(first: Candidate, second: Candidate):
    a, b = measure(first), measure(second)
    if first.start != second.start or a["end"] != b["end"]:
        raise HTTPException(422, "Asal dan tujuan kedua rute harus sama.")
    return compare(a, b) if a["seconds"] <= b["seconds"] else compare(b, a)


def nearest(point):
    lon, lat = point
    return min(range(len(nodes)), key=lambda i:
               (nodes[i][0] - lon) ** 2 + (nodes[i][1] - lat) ** 2)


@app.post("/api/demo/routes")
def demo():
    start = nearest(example["origin_lonlat"])
    end = nearest(example["dest_lonlat"])
    return evaluate(shortest_path(start, end, 0), shortest_path(start, end, 2))

