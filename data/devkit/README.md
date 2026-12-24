# SAFERA – Paket Data untuk Prototipe

Semua data berasal dari model di paper SAFERA (Kota Banda Aceh). Koordinat dalam WGS84 (lon, lat).

## 1. `ways_risk.geojson` — layer peta (11.213 ruas jalan)
| Field | Arti |
|---|---|
| `way` | ID ruas (sama dengan kolom `way` di graph.json) |
| `name` | Nama jalan (bisa kosong) |
| `highway` | Kelas jalan OSM (trunk, primary, secondary, ..., residential) |
| `v` | Kecepatan operasional (km/jam) |
| `length` | Panjang ruas (m) |
| `H` | Indeks bahaya 0–1 (makin besar makin berbahaya) |
| `veh_km` | Km tempuh pengemudi hasil simulasi |
| `risk` | Intensitas risiko = H × jumlah perjalanan |
| `risk_km` | Paparan risiko = H × perjalanan × panjang (km) |
| `hot` | 1 = ruas *hotspot* (Getis-Ord Gi*, p < 0,05), 0 = bukan |

Saran tampilan: ruas `hot = 1` warna merah tebal; ruas lain abu-abu, tebal tipis menurut kelas jalan.

## 2. `graph.json` — graf untuk routing (62.533 simpul, 66.714 sisi, tidak berarah)
- `nodes[i] = [lon, lat]`
- `edges[k] = [from, to, length_m, time_s, H, way]`

Biaya sisi untuk rute (Persamaan 2.8 di paper):

```
cost = time_s * (1 + lambda * H)
```

- `lambda = 0` → rute tercepat
- `lambda = 2` → rute SAFERA (default di paper)

Pakai Dijkstra atau A*. Di JavaScript bisa pakai `ngraph.path`. Di Python bisa pakai `networkx`.
Catatan: arah jalan satu arah belum dimodelkan (graf tidak berarah).

Metrik yang ditampilkan untuk setiap rute:
- waktu = Σ time_s / 60 (menit)
- jarak = Σ length_m / 1000 (km)
- km di hotspot = Σ length_m untuk sisi yang `way`-nya ber-`hot = 1`
- paparan risiko = Σ (length_m / 1000 × H)
- penurunan risiko = 1 − risiko_SAFERA / risiko_tercepat

## 3. `test_case.json` — kasus uji
Satu pasangan asal-tujuan dari paper. Hasil yang benar: rute tercepat sekitar 10,5 menit / 6,9 km; rute SAFERA sekitar 10,8 menit / 5,4 km; risiko turun sekitar 49%.
Kalau routing kamu memberi angka ini, berarti implementasinya sudah benar.

## 4. `kpi.json` — angka untuk dasbor
KPI *hotspot*, hasil skenario λ, efek rekayasa dan administratif, 15 ruas berisiko tertinggi, dan ringkasan per kecamatan.

## 5. Gambar referensi
- `ref_app.png` — rancangan 3 layar aplikasi pengemudi
- `ref_dashboard.png` — rancangan dasbor K3
- `ref_arsitektur.png` — arsitektur sistem (Gambar 4.5 di paper)
