#!/bin/bash

PREFIX="badge"
START=1
DIGITS=5
MAX_LENGTH=20

FOLDER="/Users/aa/Documents/APPS/wtt/waterthetrees/wtt_front/client/src/assets/images/badges"

cd "$FOLDER" || exit 1

i=$START

for file in *; do
    [ -f "$file" ] || continue

    # Preserve extension
    ext="${file##*.}"
    if [[ "$file" == *.* ]]; then
        ext=".$ext"
    else
        ext=""
    fi

    # Calculate available filename length
    num=$(printf "%0${DIGITS}d" "$i")
    base="${PREFIX}_${num}"

    # Shorten prefix if needed
    available=$((MAX_LENGTH - ${#ext}))
    base="${base:0:$available}"

    newname="${base}${ext}"

    mv -n -- "$file" "$newname"

    ((i++))
done
