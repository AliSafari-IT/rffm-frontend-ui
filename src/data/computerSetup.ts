/**
 * The commands of the page "Set up a computer". Each block is pasted as a whole, so a block stops
 * at the first problem, asks for no input halfway, and can be pasted again without harm: it never
 * replaces the settings, the token or a basin that is already there.
 */

export const EXAMPLE = 'illinois-river/wetspa.json'

/** For the programs that are public. The model itself comes ready to run. */
export const TOOLS = 'sudo apt update && sudo apt install -y curl git python3-venv xz-utils'

/** For the map tool, which is not public. */
export const GITHUB = 'gh auth login --hostname github.com --git-protocol https --web'

/**
 * Gets the model with the token of the computer, which curl reads from its input, so that other
 * users of the computer cannot see it in the list of processes. An older model is replaced.
 */
const GET_MODEL = `cd ~ &&
printf 'Authorization: Bearer %s' "$(cat ~/.config/rffm/token)" | curl -fL -H @- -o wetspa-program.tar.gz https://rffm.cloud/api/runner/programs/linux-x86_64 &&
mkdir -p wetspa-program && rm -f wetspa-program/*.whl &&
tar -xzf wetspa-program.tar.gz -C wetspa-program --strip-components 1 && rm wetspa-program.tar.gz &&`

/** Pasted again, it also brings the runner up to date. A folder that was left on another commit first
 * goes back to main, because git cannot pull there. */
export const INSTALL = `${GET_MODEL}
if [ -e rffm-simulation-engine ]; then git -C rffm-simulation-engine switch main && git -C rffm-simulation-engine pull --ff-only; else git clone https://github.com/AliSafari-IT/rffm-simulation-engine.git; fi &&
python3 -m venv ~/rffm &&
~/rffm/bin/pip install --force-reinstall ./wetspa-program/*.whl ./rffm-simulation-engine &&
echo "Ready: the model and the runner are installed."`

/** Everything on a computer that is set up already. Not everyone has the map tool. */
export const UPDATE = `${GET_MODEL}
git -C rffm-simulation-engine switch main && git -C rffm-simulation-engine pull --ff-only &&
if [ -e rffm-data-pipeline ]; then git -C rffm-data-pipeline switch main && git -C rffm-data-pipeline pull --ff-only; fi &&
~/rffm/bin/pip install --force-reinstall ./wetspa-program/*.whl ./rffm-simulation-engine $([ ! -e rffm-data-pipeline ] || echo ./rffm-data-pipeline) &&
systemctl --user restart rffm-runner &&
echo "Ready: everything is up to date."`

/** The same without the model, for a computer that has no token to download it. */
export const PULL = `git -C ~/rffm-simulation-engine switch main && git -C ~/rffm-simulation-engine pull --ff-only
if [ -e ~/rffm-data-pipeline ]; then git -C ~/rffm-data-pipeline switch main && git -C ~/rffm-data-pipeline pull --ff-only; fi`

/** The map tool of the guide runs in Docker, from an image that is built on the computer. */
export const BUILD_MAP_TOOL =
  'docker build -f ~/rffm-data-pipeline/docker/Dockerfile -t rffm-data-pipeline ~/rffm-data-pipeline'

/** The service file names a model that people build themselves; without that line, the runner takes
 * the installed one. */
export const CONFIGURE = `mkdir -p ~/rffm-workspace ~/.config/rffm ~/.config/systemd/user &&
{ [ -e ~/rffm-workspace/illinois-river ] || tar -xJf ~/wetspa-program/illinois-river.tar.xz -C ~/rffm-workspace; } &&
{ [ -e ~/.config/rffm/runner.toml ] || printf '%s\\n' 'workspace = "~/rffm-workspace"' 'api_url = "https://rffm.cloud"' > ~/.config/rffm/runner.toml; } &&
{ [ -e ~/.config/systemd/user/rffm-runner.service ] || grep -v RFFM_WETSPA_BIN ~/rffm-simulation-engine/packaging/rffm-runner.service > ~/.config/systemd/user/rffm-runner.service; } &&
echo "Ready: the runner has its settings and an example basin."`

/** Asks for the token itself, so that it is not kept in the history of the terminal. */
export const SAVE_TOKEN = `bash -c 'mkdir -p ~/.config/rffm && read -rsp "Paste the token and press Enter: " token && install -m 600 /dev/null ~/.config/rffm/token && printf "%s\\n" "$token" > ~/.config/rffm/token && echo "Saved."'`

/** Also right when the runner is on already: it then starts again, with the new token. */
export const START = `systemctl --user daemon-reload &&
systemctl --user enable rffm-runner &&
systemctl --user restart rffm-runner`

export const STAY_ON = 'loginctl enable-linger'

export const LOG = 'journalctl --user -u rffm-runner -n 20 --no-pager'
