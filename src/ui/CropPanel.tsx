import { flip, setRatio, turn } from '../engine/geometry';
import { freshGeometry, type Geometry } from '../model/edit';
import { Dial } from './controls/Dial';
import { Icon } from './icons';
import { apply, change, commit, getEngine, useStore } from './store';

const RATIOS: [string, number | null][] = [['Free', null], ['1:1', 1], ['4:5', 4 / 5], ['9:16', 9 / 16], ['3:4', 3 / 4], ['3:2', 3 / 2], ['16:9', 16 / 9]];
const degrees = (v: number) => `${v.toFixed(1).replace('-', '−').replace(/\.0$/, '')}°`;

export function CropPanel() {
  const edit = useStore((s) => s.edit), e = getEngine(), geo = edit.geo; if (!e) return null;
  const put = (g: Geometry) => apply({ ...edit, geo: g });
  return (
    <div className="panel crop-panel">
      <div className="ratios" role="group" aria-label="Shape">
        {RATIOS.map(([name, r]) => <button key={name} className="pill" aria-pressed={r === null ? geo.ratio === null : Math.abs((geo.ratio ?? 0) - r) < 1e-6} onClick={() => put(setRatio(geo, r, e.w, e.h))}>{name}</button>)}
      </div>
      <div className="straighten">
        <p className="caption">Straighten</p>
        <Dial label="Straighten" min={-45} max={45} step={0.5} pixels={5} value={geo.angle} format={degrees} onChange={(angle) => change({ ...edit, geo: { ...geo, angle } })} onCommit={commit} />
      </div>
      <div className="tools">
        <button className="pill" onClick={() => put(turn(geo))}><Icon name="rotate" />Rotate</button>
        <button className="pill" onClick={() => put(flip(geo))}><Icon name="flip" />Flip</button>
        <button className="pill" onClick={() => put(freshGeometry())}><Icon name="reset" />Reset</button>
      </div>
    </div>
  );
}
