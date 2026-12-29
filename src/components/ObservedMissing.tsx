import { Page } from '../pages/guide/parts'

/** Under a hydrograph: why the measured flow is not in it, though the run has scores against it. */
export function ObservedMissing({ from }: { from: 'run' | 'calibration' | 'file' }) {
  if (from === 'file') {
    return (
      <p className="note">
        <strong>The observed flow is not in this file.</strong> To see it in the chart, pack the
        results again with <code>--include-observed</code> at the end of the command, and open the
        new file. It is not uploaded.
      </p>
    )
  }
  return (
    <p className="note">
      <strong>The observed flow is not in these results.</strong> Your computer sent only the
      scores. To see it in the chart, <Page to="install">update the runner</Page>, see that its
      settings do not keep the flow of this basin on your computer (
      <code>include_observed = false</code> or <code>private_basins</code>), and{' '}
      {from === 'run' ? 'run the model' : 'calibrate'} again.
      {from === 'run' && (
        <>
          {' '}
          To see it without sending it, <Page to="first-run">pack the results in a file</Page> and
          open that here.
        </>
      )}
    </p>
  )
}
