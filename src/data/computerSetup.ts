/**
 * The commands of the page "Set up a computer". Each block is pasted as a whole, so a block stops
 * at the first problem, asks for no input halfway, and can be pasted again without harm: it never
 * replaces the settings, the token or a basin that is already there.
 */

export const EXAMPLE = 'illinois-river/wetspa.json'

export const TOOLS =
  'sudo apt update && sudo apt install -y git gh cmake gfortran python3-venv xz-utils'

export const GITHUB = 'gh auth login --hostname github.com --git-protocol https --web'

export const INSTALL = `cd ~ &&
{ [ -e rffm-wetspa ] || git clone https://github.com/AliSafari-IT/rffm-wetspa.git; } &&
{ [ -e rffm-simulation-engine ] || git clone https://github.com/AliSafari-IT/rffm-simulation-engine.git; } &&
cmake -S rffm-wetspa/core -B rffm-wetspa/build -DCMAKE_BUILD_TYPE=Release &&
cmake --build rffm-wetspa/build &&
python3 -m venv ~/rffm &&
~/rffm/bin/pip install ./rffm-wetspa/python ./rffm-simulation-engine &&
echo "Ready: the model and the runner are installed."`

export const CONFIGURE = `mkdir -p ~/rffm-workspace ~/.config/rffm ~/.config/systemd/user &&
{ [ -e ~/rffm-wetspa/testbasins/examples/illinois-river.tar.xz ] || git -C ~/rffm-wetspa pull --ff-only; } &&
{ [ -e ~/rffm-workspace/illinois-river ] || tar -xJf ~/rffm-wetspa/testbasins/examples/illinois-river.tar.xz -C ~/rffm-workspace; } &&
{ [ -e ~/.config/rffm/runner.toml ] || printf '%s\\n' 'workspace = "~/rffm-workspace"' 'api_url = "https://rffm.cloud"' > ~/.config/rffm/runner.toml; } &&
{ [ -e ~/.config/systemd/user/rffm-runner.service ] || cp ~/rffm-simulation-engine/packaging/rffm-runner.service ~/.config/systemd/user/; } &&
echo "Ready: the runner has its settings and an example basin."`

/** Asks for the token itself, so that it is not kept in the history of the terminal. */
export const SAVE_TOKEN = `bash -c 'mkdir -p ~/.config/rffm && read -rsp "Paste the token and press Enter: " token && install -m 600 /dev/null ~/.config/rffm/token && printf "%s\\n" "$token" > ~/.config/rffm/token && echo "Saved."'`

/** Also right when the runner is on already: it then starts again, with the new token. */
export const START = `systemctl --user daemon-reload &&
systemctl --user enable rffm-runner &&
systemctl --user restart rffm-runner`

export const STAY_ON = 'loginctl enable-linger'

export const LOG = 'journalctl --user -u rffm-runner -n 20 --no-pager'
