import L from 'leaflet'
import type { Road } from './data'

// Approx. 50 m cells around the Banda Aceh study area, with room for smoothing.
const cell = 0.00045
const radius = 14

export function exposureMap(roads: Road[]) {
  const area = L.latLngBounds([])
  for (const road of roads) {
    for (const [lon,lat] of road.geometry.coordinates) area.extend([lat,lon])
  }
  const margin = (radius + 1) * cell
  const bounds = L.latLngBounds(
    [area.getSouth() - margin, area.getWest() - margin],
    [area.getNorth() + margin, area.getEast() + margin],
  )
  const canvas = document.createElement('canvas')
  const width = canvas.width = Math.ceil((bounds.getEast() - bounds.getWest()) / cell)
  const height = canvas.height = Math.ceil((bounds.getNorth() - bounds.getSouth()) / cell)
  const grid = new Float32Array(width * height)

  // Distribute each road's exposure along its geometry, proportional to segment length.
  for (const { properties, geometry } of roads) {
    if (!properties.risk_km) continue
    const points = geometry.coordinates
    const lengths = points.slice(1).map(([x,y], i) =>
      Math.hypot(x - points[i][0], y - points[i][1]))
    const total = lengths.reduce((a,b) => a+b, 0)
    if (!total) continue
    lengths.forEach((length,i) => {
      const steps = Math.ceil(length / cell)
      const [lon, lat] = points[i]
      for (let n = 0; n < steps; n++) {
        const t = (n + 0.5) / steps
        const x = Math.floor((lon + t * (points[i+1][0] - lon) - bounds.getWest()) / cell)
        const y = Math.floor((bounds.getNorth() - lat - t * (points[i+1][1] - lat)) / cell)
        grid[y * width + x] += properties.risk_km * length / (total * steps)
      }
    })
  }

  // Gaussian smoothing for the overview only. Hotspot membership comes from the devkit.
  const density = new Float32Array(grid.length)
  const weights = Array.from({length: radius * 2 + 1}, (_,i) => Math.exp(-((i - radius) ** 2) / 50))
  grid.forEach((value, index) => {
    if (!value) return
    weights.forEach((vertical, y) => {
      const start = index + (y - radius) * width - radius
      for (let x=0; x<weights.length; x++) density[start+x] += value * vertical * weights[x]
    })
  })
  const peak = density.reduce((max, value) => Math.max(max, value), 0)
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(width, height)
  const colors = [[255,222,84,0], [255,213,65,134], [255,154,29,183], [248,82,35,207], [215,24,55,228], [151,9,53,232]]
  density.forEach((value, index) => {
    if (!value) return
    const level = Math.sqrt(value / peak) * (colors.length - 1)
    const base = Math.min(Math.floor(level), colors.length - 2)
    colors[base].forEach((channel,i) => {
      pixels.data[index*4+i] = channel + (colors[base+1][i] - channel) * (level - base)
    })
  })
  ctx.putImageData(pixels,0,0)
  return { url: canvas.toDataURL(), bounds }
}
