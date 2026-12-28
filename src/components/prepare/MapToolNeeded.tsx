import { canMakeMaps, type Computer } from '../../data/api'

const INSTALL = `git clone https://github.com/AliSafari-IT/rffm-data-pipeline.git ~/rffm-data-pipeline
git -C ~/rffm-simulation-engine pull
~/rffm/bin/pip install --upgrade ~/rffm-simulation-engine ~/rffm-data-pipeline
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
        <strong>{names} cannot make maps yet.</strong> Install the map tool beside the runner, and
        update the runner. It needs no QGIS and no Docker. Leave out the first line when you already
        have the folder.
      </p>
      <pre className="code">{INSTALL}</pre>
      <p>This page notices it by itself, about a minute later.</p>
    </div>
  )
}
