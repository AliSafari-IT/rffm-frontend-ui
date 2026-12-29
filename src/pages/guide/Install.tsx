import { Link } from 'react-router'
import { GITHUB } from '../../data/computerSetup'
import { Code, Note, Page } from './parts'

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

      <h2>1. Get the tools that build the model</h2>
      <p>On Ubuntu, Debian and WSL:</p>
      <Code>{`sudo apt update
sudo apt install git gh cmake gfortran python3-venv xz-utils`}</Code>
      <p>
        On another Linux, install the packages with the same purpose: Git, the GitHub command line
        program, CMake, the GNU Fortran compiler and Python 3.11 or newer.
      </p>

      <h2>2. Get the programs</h2>
      <p>
        The model and the map tool are not public yet. Ask the admin to give your GitHub account
        access to them, and sign in to GitHub once in the terminal:
      </p>
      <Code>{GITHUB}</Code>
      <p>Then get the programs:</p>
      <Code>{`cd ~
git clone https://github.com/AliSafari-IT/rffm-wetspa.git
git clone https://github.com/AliSafari-IT/rffm-simulation-engine.git
git clone https://github.com/AliSafari-IT/rffm-data-pipeline.git`}</Code>
      <p>
        The first one is the model, the second the runner and the third the map tool. When GitHub
        says that the first or the third does not exist, you do not have access yet. See{' '}
        <Page to="before-you-start">Before you start</Page>. You can go on without the map tool, but
        not without the model.
      </p>

      <h2>3. Build the model</h2>
      <Code>{`cmake -S ~/rffm-wetspa/core -B ~/rffm-wetspa/build -DCMAKE_BUILD_TYPE=Release
cmake --build ~/rffm-wetspa/build`}</Code>
      <p>
        This makes the program <code>~/rffm-wetspa/build/wetspa</code>.
      </p>

      <h2>4. Install the commands</h2>
      <Code>{`python3 -m venv ~/rffm
~/rffm/bin/pip install ~/rffm-wetspa/python ~/rffm-simulation-engine`}</Code>
      <p>Now tell your terminal where everything is:</p>
      <Code>{`cat >> ~/.bashrc <<'END'
export PATH="$HOME/rffm/bin:$PATH"
export RFFM_WETSPA_BIN="$HOME/rffm-wetspa/build/wetspa"
END
source ~/.bashrc`}</Code>

      <h2>5. Test it with an example basin</h2>
      <p>
        The model comes with a real basin, the Illinois River at Tahlequah in Oklahoma, with eleven
        years of hourly measured flow. Make the folder that will hold all your basins, the{' '}
        <strong>workspace</strong>, and unpack the example in it:
      </p>
      <Code>{`mkdir -p ~/rffm-workspace
tar -xJf ~/rffm-wetspa/testbasins/examples/illinois-river.tar.xz -C ~/rffm-workspace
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
        <a href="https://docs.docker.com/engine/install/">Install Docker</a> first, then build the
        tool. The first time it downloads a few gigabytes.
      </p>
      <Code>{`cd ~/rffm-data-pipeline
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

      <h2>Update later</h2>
      <p>
        Update when no run is active, because a run that is stopped begins again. Your settings and
        your basins stay as they are.
      </p>
      <Code>{`systemctl --user stop rffm-runner
git -C ~/rffm-wetspa pull
git -C ~/rffm-simulation-engine pull
git -C ~/rffm-data-pipeline pull
cmake -S ~/rffm-wetspa/core -B ~/rffm-wetspa/build -DCMAKE_BUILD_TYPE=Release
cmake --build ~/rffm-wetspa/build
~/rffm/bin/pip install ~/rffm-wetspa/python ~/rffm-simulation-engine
docker build -f ~/rffm-data-pipeline/docker/Dockerfile -t rffm-data-pipeline ~/rffm-data-pipeline
systemctl --user start rffm-runner`}</Code>
      <p>
        If you start the runner by hand, stop it with Ctrl+C instead of the first line, and start it
        again at the end.
      </p>
    </>
  )
}
