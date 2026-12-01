#!/usr/bin/env bash
# resolve-or-install-optional-python.sh — sourced helper; defines functions only.
#
# Python is an optional prerequisite. This helper finds a usable Python 3.8+ by
# running each candidate, offers an install when none is found (interactive runs
# only), and exports TDK_OPTIONAL_PYTHON_STATUS for setup.ts:
#   found     Python 3.8+ that can create virtual environments
#   no-venv   Python 3.8+ without venv/ensurepip
#   declined  no Python, and the user answered no to the install offer
#   missing   no Python, and no install was offered or it did not produce one
#
# Callers: .specify/setup.sh (tdk_ensure_optional_python) and
# setup-python-venv.sh (tdk_resolve_python). Every function is safe under
# `set -euo pipefail`; tdk_ensure_optional_python always returns 0.
#
# Facts checked on 2026-11-29 (sources in brackets):
# - PYTHON_MANAGER_AUTOMATIC_INSTALL=false stops the Python install manager from
#   installing a runtime when a `python`/`py` alias is launched: its config_bool()
#   treats values not starting with t/y/1 as false, and find_one() then raises
#   AutomaticInstallDisabledError. [github.com/python/pymanager, release 26.4,
#   src/manage/config.py and src/manage/__init__.py]
# - 3.14 is in bugfix status and 3.14.10 is its latest release with a Windows
#   .exe installer. The hashes below match both the python.org release API and the
#   winget manifest for Python.Python.3.14 3.14.10.
#   [devguide.python.org/versions, python.org/api/v2/downloads/release_file/?release=1171,
#   github.com/microsoft/winget-pkgs manifests/p/Python/Python/3/14/3.14.10]
# - Installer options: /quiet; InstallAllUsers=0 installs just-for-me into
#   %LocalAppData%\Programs\Python\PythonXY; PrependPath=1 adds the install and
#   Scripts directories to the user PATH; Include_launcher=0 skips the Python
#   install manager, whose all-users install is the part that needs elevation.
#   [docs.python.org/3.14/using/windows.html]
# - winget appends --custom to the manifest's own switches
#   (InstallAllUsers=0 PrependPath=1) instead of replacing them, and --scope user
#   excludes the manifest's unscoped zip/portable entries.
#   [github.com/microsoft/winget-cli ShellExecuteInstallerHandler.cpp, ManifestComparator.cpp]
# - Debian/Ubuntu ship ensurepip in python3-venv; python-is-python3 provides the
#   bare `python` command there. On Fedora the bare command is in
#   python-unversioned-command, which python3 does not pull in.
# Not verifiable without a Windows machine: that the installer never asks for
# elevation, the exact install directory on arm64, and whether the installer
# returns only after it has finished.
#
# Bumping the pinned Windows version: set PY_VERSION, set PY_WINGET_ID when the
# minor version changes, and copy both SHA-256 values from the python.org release
# API (lowercase). python.org publishes no .exe installer from 3.16 on; that
# release needs a move to the Python install manager instead.

PY_VERSION="3.14.10"
PY_WINGET_ID="Python.Python.3.14"
PY_SHA256_AMD64="92480239264744fe0386a1bd8275786fefa126e3129e56a68e22b52c73329965"
PY_SHA256_ARM64="5b9547e4edae2f6fb2fbfec5e26cf91b4ea191e3b07f7727d5a2c5c2cca93ed3"
PY_DOWNLOAD_TIMEOUT=300
PY_INSTALL_TIMEOUT=900

# Prints sys.executable first so that a Python too old or without venv still
# reports which interpreter it is. Parses under Python 2 as well.
_TDK_PY_PROBE='import sys
print(sys.executable)
if sys.version_info < (3, 8): sys.exit(10)
try:
    import venv, ensurepip
except ImportError:
    sys.exit(11)'

_tdk_py_os() {
  local kernel=""
  kernel=$(uname -s 2>/dev/null) || kernel=""
  case "$kernel" in
    MINGW*|MSYS*|CYGWIN*) echo windows ;;
    Darwin) echo macos ;;
    Linux) echo linux ;;
    *) echo other ;;
  esac
}

_tdk_py_have() {
  command -v "$1" >/dev/null 2>&1
}

_tdk_py_timeout() {
  local seconds=$1
  shift
  if _tdk_py_have timeout; then
    timeout "$seconds" "$@"
  else
    "$@"
  fi
}

# Converts a Windows path to the POSIX form Git Bash understands.
_tdk_py_posix_path() {
  local converted=""
  if _tdk_py_have cygpath && converted=$(cygpath -u "$1" 2>/dev/null) && [ -n "$converted" ]; then
    printf '%s\n' "$converted"
  else
    printf '%s\n' "$1"
  fi
}

# "3.14.10" -> "314", the suffix python.org uses for install directories.
_tdk_py_xy() {
  local major=${PY_VERSION%%.*} rest=${PY_VERSION#*.}
  printf '%s%s\n' "$major" "${rest%%.*}"
}

_tdk_py_windows_known_exes() {
  local base=${LOCALAPPDATA:-} xy dir
  [ -n "$base" ] || return 0
  base=$(_tdk_py_posix_path "$base")
  xy=$(_tdk_py_xy)
  for dir in "Python$xy" "Python$xy-64" "Python$xy-arm64"; do
    printf '%s\n' "$base/Programs/Python/$dir/python.exe"
  done
}

_tdk_py_note_tried() {
  if [ -n "$TDK_PYTHON_TRIED" ]; then
    TDK_PYTHON_TRIED="$TDK_PYTHON_TRIED; $1"
  else
    TDK_PYTHON_TRIED=$1
  fi
}

# Probes one candidate command. Returns 0 and sets TDK_PYTHON_EXE when it is
# usable; remembers the first candidate that lacks venv/ensurepip.
_tdk_py_try() {
  local label="$*" out="" rc=0 reason
  case "$1" in
    */*) [ -f "$1" ] || rc=127 ;;
    *) _tdk_py_have "$1" || rc=127 ;;
  esac
  if [ "$rc" -eq 0 ]; then
    out=$(PYTHON_MANAGER_AUTOMATIC_INSTALL=false "$@" -c "$_TDK_PY_PROBE" 2>/dev/null) || rc=$?
  fi
  out=${out%%$'\n'*}
  out=${out%$'\r'}
  if [ -n "$out" ] && [ "$(_tdk_py_os)" = windows ]; then
    out=$(_tdk_py_posix_path "$out")
  fi
  case "$rc" in
    0)
      TDK_PYTHON_EXE=${out:-$1}
      return 0 ;;
    127) reason="not found" ;;
    10) reason="version < 3.8" ;;
    11)
      reason="no venv/ensurepip"
      [ -n "$_TDK_PY_NO_VENV" ] || _TDK_PY_NO_VENV=${out:-$1} ;;
    *) reason="exit $rc" ;;
  esac
  _tdk_py_note_tried "$label ($reason)"
  return 1
}

# Returns 0 (TDK_PYTHON_EXE usable), 2 (TDK_PYTHON_EXE lacks venv/ensurepip)
# or 1 (nothing usable). TDK_PYTHON_TRIED lists each rejected candidate.
tdk_resolve_python() {
  local exe
  TDK_PYTHON_EXE=""
  TDK_PYTHON_TRIED=""
  _TDK_PY_NO_VENV=""
  if [ "$(_tdk_py_os)" = windows ]; then
    # The per-user install directory comes first: right after an install the
    # current shell's PATH does not contain it yet.
    while IFS= read -r exe; do
      [ -n "$exe" ] && [ -f "$exe" ] || continue
      _tdk_py_try "$exe" && return 0
    done <<EOF
$(_tdk_py_windows_known_exes)
EOF
    _tdk_py_try python && return 0
    _tdk_py_try python3 && return 0
    _tdk_py_try py -3 && return 0
  else
    _tdk_py_try python3 && return 0
    _tdk_py_try python && return 0
  fi
  if [ -n "$_TDK_PY_NO_VENV" ]; then
    TDK_PYTHON_EXE=$_TDK_PY_NO_VENV
    return 2
  fi
  return 1
}

_tdk_py_windows_arch() {
  case "$(uname -m 2>/dev/null || true)" in
    aarch64|arm64|ARM64) echo arm64 ;;
    *) echo amd64 ;;
  esac
}

# Downloads, verifies and runs the pinned installer. Runs in a subshell so the
# EXIT trap removes the download directory and the MSYS variables never reach
# the caller's shell.
_tdk_py_run_windows_installer() (
  arch=$1
  expected=$PY_SHA256_AMD64
  [ "$arch" = arm64 ] && expected=$PY_SHA256_ARM64
  file_name="python-$PY_VERSION-$arch.exe"
  url="https://www.python.org/ftp/python/$PY_VERSION/$file_name"
  dir=$(mktemp -d 2>/dev/null) || { echo "  Could not create a download directory" >&2; exit 1; }
  trap 'rm -rf "$dir"' EXIT
  echo "  Downloading $url"
  if ! curl --proto '=https' --tlsv1.2 --max-time "$PY_DOWNLOAD_TIMEOUT" -fsSL -o "$dir/$file_name" "$url"; then
    echo "  Download failed" >&2
    exit 1
  fi
  actual=$(sha256sum "$dir/$file_name" 2>/dev/null) || actual=""
  actual=${actual%% *}
  if [ "$actual" != "$expected" ]; then
    echo "  SHA-256 mismatch for $file_name (expected $expected, got ${actual:-nothing}); the installer was not run" >&2
    exit 1
  fi
  echo "  Running $file_name (this can take a few minutes)"
  MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*' _tdk_py_timeout "$PY_INSTALL_TIMEOUT" "$dir/$file_name" \
    /quiet InstallAllUsers=0 PrependPath=1 Include_launcher=0 Include_test=0
)

_tdk_py_install_windows() {
  local mode=$1 arch file_name winget_rc=0
  arch=$(_tdk_py_windows_arch)
  file_name="python-$PY_VERSION-$arch.exe"
  if _tdk_py_have winget; then
    if [ "$mode" = describe ]; then
      echo "  Will run: winget install --exact --id $PY_WINGET_ID --source winget --scope user --silent --accept-package-agreements --accept-source-agreements --custom \"Include_launcher=0\""
      echo "  winget checks the installer against the hash in its own manifest."
      echo "  Installs Python for the current user only, adds it to your user PATH, and skips the py launcher."
      return 0
    fi
    _tdk_py_timeout "$PY_INSTALL_TIMEOUT" winget install --exact --id "$PY_WINGET_ID" --source winget --scope user --silent \
      --accept-package-agreements --accept-source-agreements --custom "Include_launcher=0" || winget_rc=$?
    # No fallback to the python.org installer: the user agreed to the winget
    # command only, so a failure ends with a manual-install hint instead.
    if [ "$winget_rc" -ne 0 ]; then
      echo "  winget could not install Python (exit $winget_rc). Setup does not try another installer." >&2
      echo "  If Python is still not found, install Python 3.8+ yourself from https://www.python.org/downloads/windows/" >&2
      echo "  with \"Add python.exe to PATH\" enabled, then open a new terminal and re-run bash .specify/setup.sh." >&2
    fi
    return "$winget_rc"
  fi
  if ! _tdk_py_have curl || ! _tdk_py_have sha256sum || ! _tdk_py_have mktemp; then
    echo "  winget, curl or sha256sum is missing, so Python cannot be installed automatically."
    echo "  Install Python 3.8+ from https://www.python.org/downloads/windows/ and enable \"Add python.exe to PATH\"."
    return 1
  fi
  if [ "$mode" = describe ]; then
    echo "  Will download: https://www.python.org/ftp/python/$PY_VERSION/$file_name"
    echo "  Will check its SHA-256, then run it silently for the current user only:"
    echo "    $file_name /quiet InstallAllUsers=0 PrependPath=1 Include_launcher=0 Include_test=0"
    echo "  Installs into %LOCALAPPDATA%\\Programs\\Python\\Python$(_tdk_py_xy), adds it to your user PATH, and skips the py launcher."
    return 0
  fi
  _tdk_py_run_windows_installer "$arch"
}

_tdk_py_install_macos() {
  local mode=$1
  if ! _tdk_py_have brew; then
    echo "  Homebrew was not found. Install Python 3.8+ from https://www.python.org/downloads/macos/"
    return 1
  fi
  if [ "$mode" = describe ]; then
    echo "  Will run: brew install python"
    return 0
  fi
  brew install python
}

# The commands printed by --describe and the commands run come from the same
# arrays, so the prompt always shows exactly what will run. No -y: apt asks
# for itself before it removes anything.
_tdk_py_install_linux() {
  local mode=$1 sudo_mode=root policy="" adds_python_alias=no
  local -a update_cmd install_cmd
  if [ "$(id -u 2>/dev/null || echo unknown)" != 0 ]; then
    if _tdk_py_have sudo; then sudo_mode=sudo; else sudo_mode=none; fi
  fi
  if _tdk_py_have apt-get; then
    update_cmd=(apt-get update)
    install_cmd=(apt-get install python3 python3-venv python3-pip)
    # LC_ALL=C keeps the "Candidate:" label untranslated.
    policy=$(LC_ALL=C apt-cache policy python-is-python3 2>/dev/null) || policy=""
    case "$policy" in
      *"Candidate: (none)"*) ;;
      *"Candidate:"*)
        install_cmd+=(python-is-python3)
        adds_python_alias=yes ;;
    esac
  elif _tdk_py_have dnf; then
    update_cmd=()
    install_cmd=(dnf install python3 python3-pip)
  else
    echo "  No supported package manager (apt-get or dnf) was found."
    echo "  Install Python 3.8+ with your package manager (python3, python3-venv, python3-pip), then re-run setup."
    return 1
  fi
  if [ "$sudo_mode" = none ]; then
    echo "  sudo is not available. As root, run:"
    [ "${#update_cmd[@]}" -eq 0 ] || echo "    ${update_cmd[*]}"
    echo "    ${install_cmd[*]}"
    return 1
  fi
  if [ "$sudo_mode" = sudo ]; then
    [ "${#update_cmd[@]}" -eq 0 ] || update_cmd=(sudo "${update_cmd[@]}")
    install_cmd=(sudo "${install_cmd[@]}")
  fi
  if [ "$mode" = describe ]; then
    [ "${#update_cmd[@]}" -eq 0 ] || echo "  Will run: ${update_cmd[*]}"
    echo "  Will run: ${install_cmd[*]}"
    [ "$adds_python_alias" = no ] || echo "  python-is-python3 makes the python command run python3 for every user on this machine."
    return 0
  fi
  if [ "${#update_cmd[@]}" -gt 0 ]; then
    "${update_cmd[@]}" || return 1
  fi
  "${install_cmd[@]}"
}

# Prints the install it would run and returns 0 when an automatic install is
# possible; prints manual instructions and returns 1 otherwise. With
# --describe nothing is run. Never asks the user anything.
tdk_install_python() {
  local mode=run
  [ "${1:-}" = "--describe" ] && mode=describe
  case "$(_tdk_py_os)" in
    windows) _tdk_py_install_windows "$mode" ;;
    macos) _tdk_py_install_macos "$mode" ;;
    linux) _tdk_py_install_linux "$mode" ;;
    *)
      echo "  Install Python 3.8+ from https://www.python.org/downloads/"
      return 1 ;;
  esac
}

# Called only right after this run installed Python. On Windows the installer
# updates the PATH of new sessions only, so the interpreter's directory is
# added to this one too; new sessions see the same PATH. A Python found without
# an install is left off PATH, so setup still reports a missing bare `python`
# the way a new terminal would. Scripts/ goes last so its tools cannot shadow
# existing commands.
_tdk_py_add_to_path() {
  local dir
  [ "$(_tdk_py_os)" = windows ] || return 0
  [ -n "${TDK_PYTHON_EXE:-}" ] || return 0
  case "$TDK_PYTHON_EXE" in */*) ;; *) return 0 ;; esac
  dir=${TDK_PYTHON_EXE%/*}
  case ":$PATH:" in
    *":$dir:"*) ;;
    *) PATH="$dir:$PATH:$dir/Scripts"; export PATH ;;
  esac
}

_tdk_py_status_from_rc() {
  case "$1" in
    0) echo found ;;
    2) echo no-venv ;;
    *) echo missing ;;
  esac
}

tdk_ensure_optional_python() {
  local rc=0 answer="" install_rc=0
  TDK_OPTIONAL_PYTHON_STATUS=missing
  tdk_resolve_python || rc=$?
  # Ask only when the prompt can be seen and answered: stdin and stdout are
  # both a terminal. Output redirected to a log counts as non-interactive.
  if [ "$rc" -eq 1 ] && [ -t 0 ] && [ -t 1 ]; then
    echo "Python 3.8+ was not found. It is optional; some skills need it."
    if tdk_install_python --describe; then
      printf 'Run the install above? [y/N] '
      read -r answer || answer=""
      case "$answer" in
        y|Y|yes|Yes|YES)
          tdk_install_python || install_rc=$?
          [ "$install_rc" -eq 0 ] || echo "! The Python install exited with code $install_rc" >&2
          rc=0
          tdk_resolve_python || rc=$?
          case "$rc" in 0|2) _tdk_py_add_to_path ;; esac ;;
        *) TDK_OPTIONAL_PYTHON_STATUS=declined ;;
      esac
    fi
  fi
  if [ "$TDK_OPTIONAL_PYTHON_STATUS" != declined ]; then
    TDK_OPTIONAL_PYTHON_STATUS=$(_tdk_py_status_from_rc "$rc")
  fi
  case "$TDK_OPTIONAL_PYTHON_STATUS" in
    found)
      echo "✓ Python found: $TDK_PYTHON_EXE" ;;
    no-venv)
      echo "! Python found ($TDK_PYTHON_EXE) but it cannot create virtual environments: venv/ensurepip is missing. Install python3-venv or your platform's equivalent." >&2 ;;
    *)
      echo "! Python 3.8+ not found (optional). Setup continues without it; see Manual Setup Steps at the end." >&2 ;;
  esac
  export TDK_OPTIONAL_PYTHON_STATUS
  return 0
}
