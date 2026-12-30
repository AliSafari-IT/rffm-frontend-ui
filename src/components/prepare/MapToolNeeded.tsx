import { canMakeMaps, type Computer } from '../../data/api'

const INSTALL = `cd ~ &&
{ [ -e rffm-data-pipeline ] || git clone https://github.com/AliSafari-IT/rffm-data-pipeline.git; } &&
git -C rffm-data-pipeline pull &&
git -C rffm-simulation-engine pull &&
~/rffm/bin/pip install --upgrade ./rffm-simulation-engine ./rffm-data-pipeline &&
systemctl --user restart rffm-runner`

/** For linked computers that cannot make maps yet, or do not tell their projects. */
export function MapToolNeeded({ computers }: { computers: Computer[] }) {
  const names = computers.map((computer) => computer.name).join(' and ')
  if (computers.some(canMakeMaps)) {
    return (
      <p className="note">
        <strong>{names} does not tell which projects it has.</strong> Wait a minute after the start
        of the runner, or check that <code>share_basin_list</code> is not <code>false</code> in{' '}
        <code>~/.config/rffm/runner.toml</code>.
      </p>
    )
  }
  return (
    <div className="note">
      <p>
        <strong>To begin, install the map tool on one computer.</strong> {names} cannot make maps
        yet. The maps are made there, so your data stay with you. Open a terminal on that computer
        and paste these lines. They also update the runner. QGIS and Docker are not needed.
      </p>
      <pre className="code">{INSTALL}</pre>
      <p>About a minute later this page shows your projects, and you can start a new one.</p>
    </div>
  )
}

/** The map tool on the computer is from before the tables per sub-basin. */
export const MapToolOld = () => (
  <details className="note">
    <summary>
      Your map tool is older than this page. Update it to get the averages per sub-basin and the
      shared basin data.
    </summary>
    <pre className="code">{INSTALL}</pre>
    <p>Then press “Read the project again”.</p>
  </details>
)
