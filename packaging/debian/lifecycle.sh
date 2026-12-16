#!/bin/sh
# dpkg copies this file into each of the four maintainer-script roles.
set -eu
PATH=/usr/sbin:/usr/bin:/sbin:/bin
LC_ALL=C
export PATH LC_ALL
umask 077

state=/var/lib/predator-ubuntu-sense
private=$state/private
proc=/proc

fail() {
    printf 'Predator Ubuntu Sense: %s\n' "$*" >&2
    printf '%s\n' 'Use offline maintenance. Keep all app, CLI and helper clients closed throughout the dpkg operation.' >&2
    exit 1
}

# These dpkg recovery calls must succeed without provisioning or repairing state.
case "${DPKG_MAINTSCRIPT_NAME:-}:${1:-}" in
    postinst:abort-install|postinst:abort-upgrade|postinst:abort-remove|postinst:abort-deconfigure|\
    postrm:abort-install|postrm:abort-upgrade|postrm:upgrade)
        exit 0
        ;;
    preinst:install|preinst:upgrade|prerm:remove|prerm:upgrade|prerm:deconfigure|prerm:failed-upgrade|\
    postinst:configure|postrm:remove|postrm:purge|postrm:failed-upgrade|postrm:disappear)
        ;;
    *) fail "Unsupported dpkg lifecycle call." ;;
esac
[ "$(id -u)" = 0 ] || fail "The maintainer script requires root."

# Enumerate the immediate parent to distinguish an absent name (including on
# dangling links) from an unreadable directory or failed lookup.
entry_exists() {
    found=$(find -P "$1" -mindepth 1 -maxdepth 1 -name "$2" -printf x -quit) ||
        fail "Cannot inspect $1 for $2."
    [ "$found" = x ]
}

check_local_paths() {
    for path in \
        /usr/local/bin/predatorctl \
        /usr/local/bin/predator-helper \
        /usr/local/bin/predator-ubuntu-sense-desktop \
        /usr/share/polkit-1/actions/com.predatorubuntu.sense.policy \
        /etc/polkit-1/rules.d/49-predator-ubuntu-sense.rules
    do
        remaining=${path#/}
        parent=/
        while :; do
            name=${remaining%%/*}
            if ! entry_exists "$parent" "$name"; then
                break
            fi
            current=${parent%/}/$name
            [ "$remaining" != "$name" ] || fail "Local installation conflict at $path."
            [ ! -L "$current" ] && [ -d "$current" ] ||
                fail "Cannot verify local installation paths through $current."
            remaining=${remaining#*/}
            parent=$current
        done
    done
}

check_ancestors() {
    for directory in / /var /var/lib; do
        [ ! -L "$directory" ] && [ -d "$directory" ] ||
            fail "Untrusted state ancestor $directory."
        metadata=$(stat -c '%u:%a' -- "$directory") || fail "Cannot inspect $directory."
        mode=${metadata#*:}
        [ "${metadata%%:*}" = 0 ] && [ "$((0$mode & 022))" -eq 0 ] ||
            fail "Untrusted state ancestor $directory."
    done
}

check_directory() {
    [ ! -L "$1" ] && [ -d "$1" ] ||
        fail "Missing or invalid state directory $1."
    metadata=$(stat -c '%u:%g:%a' -- "$1") || fail "Cannot inspect $1."
    [ "$metadata" = "0:0:$2" ] || fail "Unexpected owner or mode on $1."
}

check_pending() {
    for directory in "$state" "$private"; do
        if entry_exists "$directory" mutation.pending; then
            fail "Protected pending state at $directory/mutation.pending."
        fi
    done
}

check_existing_state() {
    check_directory "$state" 755
    check_directory "$private" 700
    check_pending
    check_locked_state 9< "$private" || fail "Cannot verify protected state."
}

check_locked_state() {
    # Linux Rust File::try_lock and util-linux flock use the same inode lock.
    # The descriptor is closed when this subshell returns.
    (
        flock -n -x 9 || fail "The helper lock is busy or unavailable."
        opened=$(stat -Lc '%d:%i:%u:%g:%a' "$proc/self/fd/9") ||
            fail "Cannot inspect the open helper lock."
        named=$(stat -c '%d:%i:%u:%g:%a' -- "$private") ||
            fail "Cannot inspect the named helper lock."
        [ "$opened" = "$named" ] || fail "The helper lock directory changed."
        check_directory "$state" 755
        check_directory "$private" 700
        check_pending
    )
}

check_clients() {
    [ "$(stat -fc '%t' -- "$proc")" = 9fa0 ] && [ -r "$proc/self/stat" ] ||
        fail "Cannot inspect processes through procfs."
    # Expand the PID glob once before parsing space-delimited proc fields.
    set -- "$proc"/[0-9]*
    set -f
    for process do
        # dpkg runs named maintainer scripts; their own comm can be
        # truncated to predator-ubuntu. Exclude only this shell PID.
        [ "${process##*/}" != "$$" ] || continue
        [ -d "$process" ] || continue
        if ! IFS= read -r record 2>/dev/null < "$process/stat"; then
            [ ! -d "$process" ] && continue
            fail "Cannot inspect process ${process##*/}."
        fi

        # comm can contain spaces and parentheses. Linux truncates the
        # desktop name to 15 bytes. Also inspect exe, including deleted files.
        comm=${record%)*}
        comm=${comm#*(}
        case "$comm" in
            predatorctl|predator-helper|predator-ubuntu)
                fail "Active client at PID ${process##*/}."
                ;;
        esac
        if executable=$(readlink -- "$process/exe" 2>/dev/null); then
            executable=${executable%' (deleted)'}
            case "${executable##*/}" in
                predatorctl|predator-helper|predator-ubuntu-sense-desktop)
                    fail "Active client at PID ${process##*/}."
                    ;;
            esac
            continue
        fi

        # A process can exit during the scan. Kernel threads and dead
        # processes have no exe. Other inaccessible executables are unknown.
        if ! IFS= read -r record 2>/dev/null < "$process/stat"; then
            [ ! -d "$process" ] && continue
            fail "Cannot recheck process ${process##*/}."
        fi
        set -- ${record##*) }
        [ "$#" -ge 7 ] || fail "Invalid process metadata at $process."
        case "$7" in
            ''|*[!0-9]*) fail "Invalid process flags at $process." ;;
        esac
        case "$1" in
            X|Z) continue ;;
        esac
        [ "$(($7 & 0x00200000))" -ne 0 ] || fail "Cannot inspect executable at $process."
    done
    set +f
}

provision_state() (
    parent=${state%/*}
    if entry_exists "$parent" '.predator-ubuntu-sense.stage.*'; then
        fail "Found an earlier state staging directory in $parent."
    fi
    stage=$(mktemp -d -- "$parent/.predator-ubuntu-sense.stage.XXXXXXXX") ||
        fail "Cannot stage protected state in $parent."
    cleanup_stage() {
        # Remove only empty staging directories created by this invocation.
        if [ -n "$stage" ]; then
            if [ -d "$stage/private" ]; then
                rmdir -- "$stage/private" || return
            fi
            rmdir -- "$stage"
        fi
    }
    trap cleanup_stage EXIT
    trap 'exit 1' HUP INT TERM

    mkdir -- "$stage/private" || fail "Cannot stage the private directory."
    chown 0:0 -- "$stage" "$stage/private" || fail "Cannot set staged ownership."
    chmod 00755 -- "$stage" && chmod 00700 -- "$stage/private" ||
        fail "Cannot set staged permissions."
    check_directory "$stage" 755
    check_directory "$stage/private" 700
    sync -- "$stage/private" "$stage" || fail "Cannot sync staged state."
    if entry_exists "$parent" "${state##*/}"; then
        fail "Protected state appeared during provisioning."
    fi
    mv -nT -- "$stage" "$state" || fail "Cannot publish protected state."
    [ ! -d "$stage" ] || fail "Protected state already exists."
    stage=
    # After publication, retain the complete tree even if directory sync fails.
    sync -- "$parent" || fail "Cannot sync the published state directory."
)

case "$DPKG_MAINTSCRIPT_NAME:$1" in
    preinst:*|postinst:configure) check_local_paths ;;
esac
check_clients
check_ancestors
if entry_exists "${state%/*}" "${state##*/}"; then
    check_existing_state
elif [ "$DPKG_MAINTSCRIPT_NAME:$1" = preinst:install ] && [ "$#" -eq 1 ]; then
    command -v flock >/dev/null || fail "The helper lock tool is unavailable."
    provision_state
else
    fail "Protected state is missing. Inspect the existing installation and preserved evidence."
fi
