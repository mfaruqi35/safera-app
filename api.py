import json
from heapq import heappop, heappush
from math import inf
from pathlib import Path
from typing import Annotated, Literal

from fastapi import Body, FastAPI, HTTPException, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel, Field

DATA = Path(__file__).resolve().parent / "data" / "devkit"


def read_data(filename):
    return json.loads((DATA / filename).read_text(encoding="utf-8"))


app = FastAPI(
    title="SAFERA API", version="0.1.0", docs_url=None,
    description="Simulasi risiko perjalanan pengemudi di Banda Aceh. "
    "Buka **POST /api/demo/routes**, pilih **Try it out**, lalu **Execute** untuk mencoba tanpa input. "
    "Angka paparan berasal dari model dan tidak menunjukkan jumlah kecelakaan.",
    openapi_tags=[{"name": name} for name in ["Rute", "Data wilayah", "Prototipe"]],
)
ROOT = Path(__file__).resolve().parent
SWAGGER = ROOT / "node_modules" / "swagger-ui-dist"


@app.get("/api/openapi.json", include_in_schema=False)
def api_schema():
    return app.openapi()


@app.get("/api/docs", include_in_schema=False)
@app.get("/docs", include_in_schema=False)
def documentation():
    page = ROOT / "docs.html"
    if all((SWAGGER / name).is_file() for name in ("swagger-ui-bundle.js", "swagger-ui.css")):
        return FileResponse(page)

    # The Python service can deploy separately from the Vite build on Render.
    html = page.read_text(encoding="utf-8")
    for name, digest in {
        "swagger-ui.css": "z/AtSaOHGn5MJ5auAHXUypohywlIWLBZo1jeGmhdpVIbCnFhxAH92cwdV41oyINc",
        "swagger-ui-bundle.js": "fUpRgC19yPykTqzdrUbdAg8NTiu16NEKf9U12J+IJWCg8/1mEI8f2+PEIz60Wyd+",
    }.items():
        html = html.replace(
            f'"/api/docs/{name}"',
            f'"https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.36.0/{name}" '
            f'integrity="sha384-{digest}" crossorigin="anonymous"',
        )
    return HTMLResponse(html)


@app.get("/api/docs/safera-neon.svg", include_in_schema=False)
def docs_logo():
    return FileResponse(ROOT / "public" / "safera-neon.svg", media_type="image/svg+xml")


@app.get("/api/docs/swagger-ui.css", include_in_schema=False)
def docs_style():
    return FileResponse(SWAGGER / "swagger-ui.css")


@app.get("/api/docs/swagger-ui-bundle.js", include_in_schema=False)
def docs_script():
    return FileResponse(SWAGGER / "swagger-ui-bundle.js", media_type="text/javascript")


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


@app.get("/api/v1/roads", tags=["Data wilayah"], summary="Ruas jalan dan risiko",
         description="Daftar fitur GeoJSON LineString. Koordinat ditulis sebagai bujur, lintang. "
         "H adalah indeks bahaya, hot menandai zona rawan dan highRisk menandai 10% ruas dengan intensitas risiko tertinggi.",
         responses={200: {"content": {"application/json": {"schema": {"type": "array", "items": {"type": "object"}}}}}})
def roads():
    return Response(roads_json, media_type="application/json")


@app.get("/api/v1/dashboard/summary", tags=["Data wilayah"], summary="Indikator dasbor K3",
         description="Jumlah dan panjang ruas rawan, paparan per kecamatan, koridor prioritas, dan skenario simulasi.")
def summary():
    return {**kpi, "total": len(features)}


@app.get("/api/demo/mitra", tags=["Prototipe"], summary="Gambar referensi mitra",
         description="Gambar PNG dari devkit. Untuk simulasi interaktif, buka ANTAR di situs SAFERA.",
         response_class=FileResponse, responses={200: {"content": {"image/png": {}}}})
def driver_mockup():
    return FileResponse(DATA / "ref_app.png")


class Candidate(BaseModel):
    start: int = Field(ge=0, lt=len(nodes), description="Indeks simpul awal dalam graph.json, mulai dari nol.")
    edges: list[Annotated[int, Field(ge=0, lt=len(graph["edges"]))]] = Field(min_length=1, max_length=5000, description="Urutan indeks sisi yang tersambung dalam graph.json, mulai dari nol.")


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


class RouteMetrics(BaseModel):
    end: int
    path: list[tuple[float, float]] = Field(description="Koordinat [bujur, lintang] sepanjang rute.")
    km: float
    seconds: float
    risk: float = Field(description="Jumlah indeks bahaya dikalikan panjang ruas dalam km.")
    hotKm: float = Field(description="Jarak di zona rawan dalam km.")
    complete: bool = Field(description="Semua ruas memiliki data zona rawan.")


class Comparison(BaseModel):
    fastest: RouteMetrics
    alternative: RouteMetrics
    selected: Literal["fastest", "alternative"]
    reason: str
    delay: float = Field(description="Tambahan waktu alternatif dalam detik.")
    extraPct: float = Field(description="Persentase tambahan waktu.")
    reductionPct: float | None = Field(description="Penurunan indeks paparan (%), kosong jika nilai awal nol.")


@app.post("/api/v1/routes/evaluate", tags=["Rute"], response_model=Comparison,
          summary="Bandingkan dua rute mitra",
          description="Gunakan indeks dari data/devkit/graph.json. Kedua kandidat harus berawal dan berakhir "
          "di simpul yang sama. Rute yang lebih cepat menjadi acuan. Alternatif dipilih otomatis jika acuan "
          "melewati zona rawan, paparan turun, dan tambahan waktu tidak lebih dari 3%.",
          responses={422: {"description": "Periksa indeks, sambungan ruas, asal, dan tujuan."}})
def evaluate(first: Annotated[Candidate, Body(examples=[{"start": 12, "edges": [18]}])],
             second: Annotated[Candidate, Body(examples=[{"start": 12, "edges": [19, 1665]}])]):
    a, b = measure(first), measure(second)
    if first.start != second.start or a["end"] != b["end"]:
        raise HTTPException(422, "Asal dan tujuan kedua rute harus sama.")
    return compare(a, b) if a["seconds"] <= b["seconds"] else compare(b, a)


def nearest(point):
    lon, lat = point
    return min(range(len(nodes)), key=lambda i:
               (nodes[i][0] - lon) ** 2 + (nodes[i][1] - lat) ** 2)


@app.post("/api/demo/routes", tags=["Rute"], response_model=Comparison,
          summary="Coba perjalanan Banda Aceh",
          description="Menghitung rute tercepat dan alternatif SAFERA (λ = 2) pada graf dua arah "
          "dengan asal dan tujuan dari test_case.json. Hasil yang sama dipakai oleh demo ANTAR.")
def demo():
    start = nearest(example["origin_lonlat"])
    end = nearest(example["dest_lonlat"])
    return evaluate(shortest_path(start, end, 0), shortest_path(start, end, 2))

