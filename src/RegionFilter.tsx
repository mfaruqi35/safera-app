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
          <select aria-label={level.label} value={level.value || level.parent}
            onChange={event => select(event.target.value)}>
            <option value={level.parent}>{level.placeholder}</option>
            {level.options.map(code => <option key={code} value={code}>{regionName(code)}</option>)}
          </select>
          <ChevronDown size={15} />
        </label>)}
      {region.code && <button className="link" onClick={() => select('')}>
        <RotateCcw size={15} />Semua wilayah
      </button>}
    </div>
    {region.code && <p role="status">{format(region.roads.length)} ruas berdasarkan titik tengah jalan.
      {region.partial && ' Data hanya mencakup sebagian Aceh Besar.'}</p>}
  </div>
}
