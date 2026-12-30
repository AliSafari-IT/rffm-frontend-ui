import { Link } from 'react-router'
import { Code, Note, Page, Table } from './parts'

export function Connect() {
  return (
    <>
      <h1>Connect your computer</h1>
      <p className="lead">
        The runner is a small program that takes the runs you start on this website and carries them
        out on your computer. You need an approved account for this.
      </p>
      <Note title="The quick way.">
        <Link to="/account/computer">Set up a computer</Link> has all commands in the right order,
        from the installation to a first run, and shows when your computer is connected. This page
        explains the same steps and all settings.
      </Note>

      <h2>1. Write the settings of the runner</h2>
      <Code>{`mkdir -p ~/.config/rffm
cp ~/rffm-simulation-engine/packaging/runner.example.toml ~/.config/rffm/runner.toml
nano ~/.config/rffm/runner.toml`}</Code>
      <p>
        Change <code>workspace</code> to the folder that holds your basins. Write the full path,
        with your own name in it. In nano, save with Ctrl+O and Enter, and leave with Ctrl+X.
      </p>
      <Table
        caption="Settings in runner.toml"
        head={['Setting', 'Meaning', 'When you leave it out']}
        rows={[
          [
            <code>workspace</code>,
            'The folder with your basins, for example /home/me/rffm-workspace. The runner opens no model outside it.',
            'Needed',
          ],
          [<code>api_url</code>, 'https://rffm.cloud', 'The runner looks on your own computer'],
          [
            <code>workers</code>,
            'Model runs at the same time during a calibration, from 1 to 64. Use at most the number of cores of your processor, and check that the memory is enough.',
            '1',
          ],
          [
            <code>include_observed</code>,
            'false: do not send your measured flow with the results. The charts here then show only the simulated flow.',
            'true: you see measured and simulated flow together (a runner older than version 0.2.0: false)',
          ],
          [
            <code>private_basins</code>,
            'Basins whose measured flow and monthly values are never sent: a list of folders in the workspace, for example ["my-basin"]. A folder covers everything in it.',
            'No basin is private',
          ],
          [
            <code>share_monthly_values</code>,
            'true: send monthly rainfall, evaporation and flow for the charts of the calibration page.',
            'false',
          ],
          [
            <code>share_basin_list</code>,
            'false: do not send the list of the basins in the workspace. You then type the path of a settings file on the website.',
            'true: you choose a basin from the list',
          ],
          [
            <code>token_file</code>,
            'Another place for the token, as a full path.',
            'The file token beside runner.toml',
          ],
          [
            <code>model_command</code>,
            'The model program, when the runner cannot find it.',
            'rffm-wetspa',
          ],
          [
            <code>sfincs_command</code>,
            <>
              "docker": this computer can also <Page to="flood-map">make flood maps</Page>.
            </>,
            'No flood maps',
          ],
        ]}
      />
      <p>
        Read <Page to="privacy">Privacy and roles</Page> before you change one of the sharing
        settings.
      </p>

      <h2>2. Link the computer</h2>
      <ol>
        <li>
          Open <Link to="/account/computer">Set up a computer</Link>. In step 1, type a name such as
          Office PC and press “Link this computer”.
        </li>
        <li>
          You see a <strong>token</strong>, once. It is the key of this computer. Press “Copy the
          token”.
        </li>
        <li>
          Save it on your computer in a file that only you can read. Paste the token in the editor
          that opens:
        </li>
      </ol>
      <Code>{`install -m 600 /dev/null ~/.config/rffm/token
nano ~/.config/rffm/token`}</Code>
      <Note title="Keep the token to yourself.">
        Anyone who has it can receive your runs. If somebody saw it, press “Unlink” on the account
        page. It stops working at once, and you can link the computer again.
      </Note>

      <h2>3. Start the runner</h2>
      <p>To try it, start it by hand. Stop it with Ctrl+C.</p>
      <Code>{`rffm-runner`}</Code>
      <p>
        To let it start with your computer, use it as a service. The file expects the folder{' '}
        <code>~/rffm</code> of this guide. The first command leaves out a line for people who build
        the model themselves.
      </p>
      <Code>{`mkdir -p ~/.config/systemd/user
grep -v RFFM_WETSPA_BIN ~/rffm-simulation-engine/packaging/rffm-runner.service > ~/.config/systemd/user/rffm-runner.service
systemctl --user daemon-reload
systemctl --user enable --now rffm-runner`}</Code>
      <p>
        The service runs while you are signed in to the computer. With{' '}
        <code>loginctl enable-linger</code> it goes on after you sign out. To see what the runner
        does:
      </p>
      <Code>{`journalctl --user -u rffm-runner -f`}</Code>

      <h2>4. Test the connection</h2>
      <ol>
        <li>
          Open <Link to="/runs">Runs</Link>.
        </li>
        <li>
          Under “Run a model once”, choose the example basin with the path{' '}
          <code>illinois-river/wetspa.json</code>. The list appears within about a minute after the
          runner started.
        </li>
        <li>
          Press “Start the run”. The page of the run opens. It says that your computer is connected,
          and after about a minute that the run is finished.
        </li>
        <li>Press “Open the results” to see the hydrograph.</li>
      </ol>
      <p>
        If it stays on “Waiting”, see <Page to="problems">When something goes wrong</Page>.
      </p>
      <p>
        Leave the computer on while a run is active. When the connection drops or the computer
        sleeps, the run goes on afterwards. When you change a setting or the token, the runner uses
        it within seconds, or after the run that is going on.
      </p>
    </>
  )
}
