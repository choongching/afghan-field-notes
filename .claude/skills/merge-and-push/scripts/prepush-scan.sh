#!/usr/bin/env bash
# What is about to be published? Scan the commits a push would send to the PUBLIC repo.
#   bash prepush-scan.sh [range]          # default: origin/main..main
# Checks: forbidden paths (project rules), files > 5 MB, secret-looking strings, the committer's own email,
# and hidden metadata (EXIF/GPS/XMP) in new images — a travel diary must never leak where a photo was taken.
# Prints the commit list and a verdict; exits 1 if anything needs a look. Read every hit before pushing.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
RANGE="${1:-origin/main..main}"
FROM="${RANGE%%..*}"; TO="${RANGE##*..}"
git fetch -q origin 2>/dev/null || echo "(could not fetch origin — comparing with the last known state)"
issues=0
echo "== commits to publish ($RANGE):"; git log --oneline "$RANGE" | cat
[ -z "$(git log --oneline "$RANGE")" ] && { echo "nothing to push"; exit 0; }

echo "== forbidden paths:"
hits=$(git diff --name-only "$FROM" "$TO" | grep -E '^(local-r2/|data/raw/|tiles/raw/|\.field-notes)|(^|/)\.env|credentials|settings\.local\.json|\.pem$|id_rsa')
[ -n "$hits" ] && { echo "$hits"; issues=1; } || echo "none"

echo "== files over 5 MB:"
big=$(git diff --name-only --diff-filter=AM "$FROM" "$TO" | while read -r f; do s=$(git cat-file -s "$TO:$f" 2>/dev/null) && [ "$s" -gt 5000000 ] && echo "$s $f"; done)
[ -n "$big" ] && { echo "$big"; issues=1; } || echo "none"

echo "== secret-looking strings in added lines:"
# (this script is skipped: its own patterns would match themselves)
sec=$(git diff "$FROM" "$TO" -- . ':!vendor' ':!tiles' ':!package-lock.json' ':!.claude/skills/merge-and-push/scripts/prepush-scan.sh' | grep -E '^\+' | grep -nE 'AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30}|github_pat_|xox[bap]-|-----BEGIN [A-Z ]*PRIVATE|(api[_-]?key|secret|password|token)["'"'"' ]*[:=] *["'"'"'][^"'"'"']{8,}' | head -20)
[ -n "$sec" ] && { echo "$sec"; issues=1; } || echo "none"

echo "== the committer's own email in added lines:"
me=$(git config user.email)
if [ -n "$me" ] && git diff "$FROM" "$TO" | grep -E '^\+' | grep -qiF "$me"; then echo "FOUND — remove it"; issues=1; else echo "none"; fi

echo "== metadata in new images:"
git diff --name-only --diff-filter=AM "$FROM" "$TO" | grep -iE '\.(jpe?g|png|webp|heic|tiff?)$' | grep -vE '^tiles/t[0-9]/' > /tmp/prepush-imgs.$$
# images are read from the commit being pushed (not the working tree, which may be another branch)
python3 - "$TO" /tmp/prepush-imgs.$$ <<'EOF'
import io, subprocess, sys
try:
    from PIL import Image
except ImportError:
    print('Pillow missing: pip3 install --user pillow'); sys.exit(1)
rev, lst = sys.argv[1], sys.argv[2]
paths = [p for p in open(lst).read().split('\n') if p]
bad = 0
for p in paths:
    data = subprocess.run(['git', 'show', f'{rev}:{p}'], capture_output=True).stdout
    try:
        im = Image.open(io.BytesIO(data)); ex = im.getexif()
    except Exception as e:
        print('unreadable', p, e); continue
    gps = ex.get_ifd(0x8825) if ex else {}
    keys = [k for k in ('exif', 'xmp', 'XML:com.adobe.xmp') if k in im.info]
    if gps or len(ex) or keys:
        bad += 1; print('METADATA', 'GPS!' if gps else '', p, keys)
print(f'{len(paths)} image(s) checked, {bad} with metadata')
sys.exit(1 if bad else 0)
EOF
[ $? -ne 0 ] && issues=1
rm -f /tmp/prepush-imgs.$$

echo "== totals:"; git diff --shortstat "$FROM" "$TO"
if [ $issues -eq 0 ]; then echo "VERDICT: clean"; else echo "VERDICT: look at the hits above before pushing"; exit 1; fi
