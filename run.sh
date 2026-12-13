#!/usr/bin/env bash
# Launch the project's Atari build in Windows Altirra from WSL.
set -euo pipefail

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
game="$root/atari/cosmic-abyss.xex"
emulator=${ALTIRRA_EXE:-/mnt/c/Users/grzeg/OneDrive/Desktop/atari/emulator/Altirra64.exe}

if [[ ! -x "$emulator" ]]; then
    printf 'Cannot run %s. Set ALTIRRA_EXE to the WSL path of Altirra64.exe.\n' "$emulator" >&2
    exit 1
fi
if [[ ! -s "$game" ]]; then
    printf 'Missing %s. Run npm run build:atari in %s first.\n' "$game" "$root" >&2
    exit 1
fi

windows_game=$(wslpath -w "$game")
exec "$emulator" "$windows_game"
