#!/bin/bash
# Setup Python Virtual Environment for Claude Code
# Location: .venv in project root
# Compatible with: Linux, macOS, Git Bash, WSL
# Run from: scripts/bash/setup-python-venv.sh
#
# Exit codes (setup.ts maps them to step messages):
#   0  venv ready
#   3  no usable Python 3.8+ found
#   5  Python found, but it lacks venv/ensurepip
#   4  building the venv failed or was interrupted; the previous .venv is
#      restored, or kept at .venv.tdk-bak for the next run to restore
# Every error line goes to stderr, including the output of `-m venv` and pip,
# because the caller discards stdout.

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
NC='\033[0m' # No Color

# Get project root (script directory parent)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
VENV_PATH="$PROJECT_ROOT/.venv"
BACKUP_PATH="$PROJECT_ROOT/.venv.tdk-bak"
# Written as the last build step, so a .venv without it is a partial build.
COMPLETE_MARKER="$VENV_PATH/.tdk-venv-complete"

echo -e "${CYAN}=== Claude Code Python venv Setup ===${NC}"
echo -e "${WHITE}Project: $PROJECT_ROOT${NC}"

if ! source "$SCRIPT_DIR/resolve-or-install-optional-python.sh"; then
    echo -e "${RED}✗ resolve-or-install-optional-python.sh is missing or unreadable${NC}" >&2
    exit 4
fi

# Resolve before touching .venv, so a machine without a usable Python keeps
# whatever venv it already has.
rc=0
tdk_resolve_python || rc=$?
case "$rc" in
    0) ;;
    2)
        echo -e "${RED}TDK_PYTHON_NO_VENV: Python found ($TDK_PYTHON_EXE) but venv/ensurepip missing — install python3-venv${NC}" >&2
        exit 5 ;;
    *)
        echo -e "${RED}TDK_PYTHON_MISSING: Python 3.8+ not found${NC}" >&2
        echo -e "${YELLOW}  Tried: ${TDK_PYTHON_TRIED:-nothing}${NC}" >&2
        exit 3 ;;
esac

PYTHON_VERSION=$("$TDK_PYTHON_EXE" --version 2>&1) || PYTHON_VERSION="version unknown"
echo -e "${GREEN}✓ Python found: $PYTHON_VERSION ($TDK_PYTHON_EXE)${NC}"

# Puts the previous venv back after a failed or interrupted build. Every step
# tolerates failure, because this runs from `||` and from a signal trap where
# `set -e` would otherwise stop it halfway. When the partial .venv cannot be
# removed (a locked file on Windows), the backup stays in place and the next
# run restores it; mv is never run onto an existing .venv, which would nest the
# backup inside it.
restore_previous_venv() {
    rm -rf "$VENV_PATH" 2>/dev/null || true
    if [ ! -e "$BACKUP_PATH" ]; then
        echo -e "${YELLOW}  no previous .venv${NC}" >&2
    elif [ -e "$VENV_PATH" ]; then
        echo -e "${RED}  could not remove the partial .venv; the previous one is kept at $BACKUP_PATH and the next run restores it${NC}" >&2
    elif mv "$BACKUP_PATH" "$VENV_PATH" 2>/dev/null; then
        echo -e "${YELLOW}  previous .venv restored${NC}" >&2
    else
        echo -e "${RED}  could not restore the previous .venv; it is kept at $BACKUP_PATH and the next run restores it${NC}" >&2
    fi
}

# Called as `command || on_child_failure "<what>"`, so $? is that command's
# exit code. Always exits 4: codes 3 and 5 are reserved for the resolve step.
on_child_failure() {
    local code=$?
    trap '' INT TERM HUP
    echo -e "${RED}✗ $1 failed (exit $code)${NC}" >&2
    restore_previous_venv
    exit 4
}

# Best effort only: SIGKILL, power loss and a closed window cannot be trapped,
# which is why the next run also checks the marker below.
on_interrupt() {
    trap '' INT TERM HUP
    echo -e "${RED}✗ venv setup was interrupted${NC}" >&2
    restore_previous_venv
    exit 4
}

# A backup exists only when an earlier run stopped before it finished. A .venv
# with the marker was completed and the backup is older; any other .venv is a
# partial build and the backup is the venv to keep.
if [ -e "$BACKUP_PATH" ]; then
    if [ -e "$COMPLETE_MARKER" ]; then
        rm -rf "$BACKUP_PATH" || { echo -e "${RED}✗ Could not remove the old $BACKUP_PATH${NC}" >&2; exit 4; }
    else
        rm -rf "$VENV_PATH" 2>/dev/null || true
        if [ -e "$VENV_PATH" ] || ! mv "$BACKUP_PATH" "$VENV_PATH"; then
            echo -e "${RED}✗ Could not restore the previous .venv from $BACKUP_PATH (is a process using .venv?); both were left in place${NC}" >&2
            exit 4
        fi
        echo -e "${YELLOW}Restored the .venv kept by an interrupted run${NC}"
    fi
fi

# Keep the existing venv aside until the new one is complete. The new venv is
# built in place because its scripts embed their absolute path.
if [ -e "$VENV_PATH" ]; then
    echo -e "${YELLOW}Moving existing venv aside...${NC}"
    if ! mv "$VENV_PATH" "$BACKUP_PATH"; then
        echo -e "${RED}✗ Could not move the existing .venv aside (is a process using it?); it was left unchanged${NC}" >&2
        exit 4
    fi
fi
trap on_interrupt INT TERM HUP

# Create new virtual environment
echo -e "${YELLOW}Creating virtual environment...${NC}"
"$TDK_PYTHON_EXE" -m venv "$VENV_PATH" 1>&2 || on_child_failure "python -m venv"

# Determine Python executable in venv
if [ -f "$VENV_PATH/bin/python" ]; then
    VENV_PYTHON="$VENV_PATH/bin/python"
elif [ -f "$VENV_PATH/Scripts/python.exe" ]; then
    VENV_PYTHON="$VENV_PATH/Scripts/python.exe"
else
    false || on_child_failure "locating the venv interpreter"
fi

echo -e "${GREEN}✓ Virtual environment created${NC}"

# Upgrade pip
echo -e "${YELLOW}Upgrading pip...${NC}"
"$VENV_PYTHON" -m pip install --upgrade pip --quiet 1>&2 || on_child_failure "pip upgrade"

# Install common dependencies
echo -e "${YELLOW}Installing common dependencies...${NC}"
"$VENV_PYTHON" -m pip install --quiet \
    requests \
    python-dotenv \
    pyyaml \
    gitpython 1>&2 || on_child_failure "pip install"

# Check for requirements.txt in project root
REQUIREMENTS_FILE="$PROJECT_ROOT/requirements.txt"
if [ -f "$REQUIREMENTS_FILE" ]; then
    echo -e "${YELLOW}Installing from requirements.txt...${NC}"
    "$VENV_PYTHON" -m pip install -r "$REQUIREMENTS_FILE" --quiet 1>&2 || on_child_failure "pip install -r requirements.txt"
    echo -e "${GREEN}✓ Requirements installed${NC}"
fi

# Mark the build complete before dropping the backup, and stop trapping once it
# is marked: from here the new venv is the one to keep.
: > "$COMPLETE_MARKER" || on_child_failure "marking the venv complete"
trap - INT TERM HUP
if [ -e "$BACKUP_PATH" ]; then
    rm -rf "$BACKUP_PATH" || echo -e "${YELLOW}! Could not remove $BACKUP_PATH; the next run removes it${NC}" >&2
fi

# Verify installation
echo -e "\n${CYAN}=== Verification ===${NC}"
VENV_PYTHON_VERSION=$("$VENV_PYTHON" --version 2>&1) || VENV_PYTHON_VERSION="version unknown"
echo -e "${GREEN}✓ venv Python: $VENV_PYTHON_VERSION${NC}"

PACKAGE_COUNT=$("$VENV_PYTHON" -m pip list --format=freeze 2>/dev/null | wc -l) || PACKAGE_COUNT="unknown"
echo -e "${GREEN}✓ Installed packages: $PACKAGE_COUNT${NC}"

echo -e "\n${CYAN}=== Setup Complete ===${NC}"
echo -e "${GREEN}Virtual environment ready at: $VENV_PATH${NC}"
echo -e "\n${YELLOW}To use this venv:${NC}"

if [ -f "$VENV_PATH/bin/activate" ]; then
    echo -e "${WHITE}  Activate: source .venv/bin/activate${NC}"
    echo -e "${WHITE}  Or use directly: .venv/bin/python${NC}"
else
    echo -e "${WHITE}  Activate: source .venv/Scripts/activate${NC}"
    echo -e "${WHITE}  Or use directly: .venv/Scripts/python.exe${NC}"
fi

echo -e "\n${YELLOW}This venv can be used by:${NC}"
echo -e "${WHITE}  - Scripts in .claude/skills/${NC}"
echo -e "${WHITE}  - Scripts in .specify/${NC}"
echo -e "${WHITE}  - Project development${NC}"
