import { ChevronDown, RotateCcw } from 'lucide-react'
import { regionName, type Region } from './useRegion'
import { format } from './data'

export function RegionFilter({ region, onChange }: { region: Region; onChange?: () => void }) {
  function select(code: string) {
    region.setCode(code)
    onChange?.()
  }

  return <div className="region-controls" role="group" aria-label="Filter wilayah">
    <div className="region-fields">
      {region.levels.map(level =>
        <label className="region-picker" key={level.label}>
          <span>{level.label}</span>
          <select aria-label={level.label} value={level.value || level.parent} disabled={!level.options.length}
            onChange={event => select(event.target.value)}>
            <option value={level.parent}>{level.placeholder}</option>
            {level.options.map(code => <option key={code} value={code}>{regionName(code)}</option>)}
          </select>
          <ChevronDown size={15} />
        </label>)}
      <button type="button" className="link" disabled={!region.code} onClick={() => select('')}>
        <RotateCcw size={15} />Reset wilayah
      </button>
    </div>
    <p role="status"><b>{format(region.roads.length)} ruas</b> {region.partial
      ? 'Sebagian Aceh Besar' : region.code ? 'Menurut titik tengah ruas' : 'Seluruh wilayah studi'}</p>
  </div>
}
