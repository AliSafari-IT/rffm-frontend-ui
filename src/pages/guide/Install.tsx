import { Link } from 'react-router'
import { BUILD_MAP_TOOL, GITHUB, PULL, TOOLS, UPDATE } from '../../data/computerSetup'
import { Code, Note } from './parts'

export function Install() {
  return (
    <>
      <h1>Install the model</h1>
      <p className="lead">
        You do this once. All commands go into a terminal, one block after the other.
      </p>
      <Note title="Do you want to start runs on this website?">
        <Link to="/account/computer">Set up a computer</Link> installs the model and the runner in
        fewer steps, and links your computer. You then need only step 6 of this page, for the map
        tool.
      </Note>

      <Note title="Do you use Windows?">
        With WSL, follow the steps below. Without WSL you can also run and calibrate the model in
        PowerShell, but not start runs on this website: see{' '}
        <a href="#windows">On Windows without WSL</a>.
      </Note>

      <h2>1. Get the tools</h2>
      <p>On Ubuntu, Debian and WSL:</p>
      <Code>{TOOLS}</Code>
      <p>
        On another Linux, install the packages with the same purpose. Python must be 3.11 or newer.
      </p>

      <h2>2. Download the model</h2>
      <p>
        The Fortran code of the model is not public, so you get a program that is ready to run. Open{' '}
        <Link to="/account/computer">Set up a computer</Link> with an approved account. Read and
        accept the licence there, and press “download the file”. Then unpack it. This looks in the
        folder <code>Downloads</code>:
      </p>
      <Code>{`mkdir -p ~/wetspa-program
rm -f ~/wetspa-program/*.whl
tar -xzf ~/Downloads/wetspa-*-linux-x86_64.tar.gz -C ~/wetspa-program --strip-components 1`}</Code>
      <p>
        In WSL, your downloads are in <code>/mnt/c/Users/your-name/Downloads</code>. If you
        downloaded it more than once, first delete the older files.
      </p>
      <Note title="Do not share the model.">
        The licence does not allow it. Tell others about rffm.cloud, where they can ask for access
        themselves.
      </Note>

      <h2>3. Get the runner</h2>
      <p>You need it to start runs on this website:</p>
      <Code>{`cd ~
git clone https://github.com/AliSafari-IT/rffm-simulation-engine.git`}</Code>

      <h2>4. Install the commands</h2>
      <Code>{`python3 -m venv ~/rffm
~/rffm/bin/pip install --force-reinstall ~/wetspa-program/*.whl ~/rffm-simulation-engine`}</Code>
      <p>Now tell your terminal where they are:</p>
      <Code>{`echo 'export PATH="$HOME/rffm/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc`}</Code>

      <h2>5. Test it with an example basin</h2>
      <p>
        The model comes with a real basin, the Illinois River at Tahlequah in Oklahoma, with eleven
        years of hourly measured flow. Make the folder that will hold all your basins, the{' '}
        <strong>workspace</strong>, and unpack the example in it:
      </p>
      <Code>{`mkdir -p ~/rffm-workspace
tar -xJf ~/wetspa-program/illinois-river.tar.xz -C ~/rffm-workspace
rffm-wetspa run ~/rffm-workspace/illinois-river/wetspa.json`}</Code>
      <p>
        The run takes about a minute. It ends with a list of scores, and the results are in{' '}
        <code>~/rffm-workspace/illinois-river/output</code>. The installation works.
      </p>
      <Note title="What the scores of the example mean.">
        The example is already calibrated. The aggregated measure (AM) at the outlet is about 0.85,
        “very good”. Most flood peaks are still too low, so do not use it to forecast floods.
      </Note>

      <h2>6. Install the map tool</h2>
      <p>
        The map tool makes the model maps from your own files. It uses QGIS inside Docker, so you do
        not have to install QGIS for it.{' '}
        <a href="https://docs.docker.com/engine/install/">Install Docker</a> first.
      </p>
      <p>
        The map tool is not public yet. Ask the admin to give your GitHub account access to it,
        install the package <code>gh</code>, and sign in to GitHub once in the terminal:
      </p>
      <Code>{GITHUB}</Code>
      <p>
        Then get the tool and build it. When GitHub says that it does not exist, you do not have
        access yet. The first time it downloads a few gigabytes.
      </p>
      <Code>{`cd ~
git clone https://github.com/AliSafari-IT/rffm-data-pipeline.git
cd ~/rffm-data-pipeline
docker build -f docker/Dockerfile -t rffm-data-pipeline .`}</Code>
      <p>
        Add a short command for it. It lets the tool see your home folder, so your data must be
        somewhere inside it:
      </p>
      <Code>{`cat >> ~/.bashrc <<'END'
rffm-maps() {
  docker run --rm -u "$(id -u):$(id -g)" -v "$HOME:$HOME" -w "$PWD" rffm-data-pipeline "$@"
}
END
source ~/.bashrc
rffm-maps --help`}</Code>
      <p>
        You see a list of commands, from <code>status</code> to <code>dmip2</code>.
      </p>

      <h2 id="windows">On Windows without WSL</h2>
      <p>
        Install <a href="https://www.python.org/downloads/">Python</a> 3.11 or newer. Open{' '}
        <Link to="/account/computer">Set up a computer</Link>, accept the licence and download the
        file for Windows. Then open PowerShell and unpack and install it:
      </p>
      <Code>{`mkdir $HOME\\wetspa-program -Force
cd $HOME\\wetspa-program
Remove-Item *.whl
tar -xzf (Get-Item $HOME\\Downloads\\wetspa-*-windows-x86_64.tar.gz).FullName --strip-components 1
py -m venv $HOME\\rffm
& $HOME\\rffm\\Scripts\\pip install --force-reinstall (Get-Item *.whl).FullName`}</Code>
      <p>Test it with the example basin. The run takes about a minute:</p>
      <Code>{`mkdir $HOME\\rffm-workspace -Force
& $HOME\\rffm\\Scripts\\python -m tarfile -e illinois-river.tar.xz $HOME\\rffm-workspace
& $HOME\\rffm\\Scripts\\rffm-wetspa run $HOME\\rffm-workspace\\illinois-river\\wetspa.json`}</Code>
      <p>
        Where this guide says <code>rffm-wetspa</code>, write{' '}
        <code>{'& $HOME\\rffm\\Scripts\\rffm-wetspa'}</code>. To update, do the first block again
        with a newer file, after you delete the older one.
      </p>

      <h2>Update later</h2>
      <p>
        Nothing updates by itself. Update when no run is active, because a run that is stopped
        begins again. The link with this website, your settings, your basins and your results stay
        as they are. This updates the model, the runner, and the map tool if you have it:
      </p>
      <Code>{UPDATE}</Code>
      <p>If you make maps with Docker, also build its image again:</p>
      <Code>{BUILD_MAP_TOOL}</Code>
      <p>
        <Link to="/account/computer#update">Set up a computer</Link> tells from which day the model
        on this website is, and your account page tells when a linked computer needs an update.
      </p>
      <p>
        Did you not link this computer? Then get the newest runner, and the map tool if you have it,
        with this. After that, do steps 2 and 4 of this page again, without the last block:
      </p>
      <Code>{PULL}</Code>
      <Note title="Did you build the model from its source code before?">
        Remove the line with <code>RFFM_WETSPA_BIN</code> from{' '}
        <code>~/.config/systemd/user/rffm-runner.service</code> and from <code>~/.bashrc</code>, and
        give the command <code>systemctl --user daemon-reload</code>. Otherwise the old model still
        runs.
      </Note>
      <p>
        If you start the runner by hand, stop it with Ctrl+C first. Leave out the line with{' '}
        <code>systemctl</code>, and start it again at the end.
      </p>
    </>
  )
}
