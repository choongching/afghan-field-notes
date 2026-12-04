"""After a merge (committed or not), check nothing was lost or resurrected — run in the merge's worktree.

    python3 merge-verify.py <merge-base> <branchA> <branchB> [--skip path ...]

1. Every non-blank line that A or B ADDED since the merge base must exist in the working-tree file.
2. Every line that A or B REMOVED must not be back — unless the other branch re-added it, or it occurs more
   than once in the base (moved/duplicated lines are noise).
Reports each finding as (file, line). A reflowed line (same code split differently) or a list item that gained a
comma shows up as "missing" — read each one; the real catches are lines git dropped while auto-merging.
Generated/vendored trees are skipped by default (tiles, vendor, story, package-lock.json).
"""
import subprocess
import sys

args = [a for a in sys.argv[1:] if not a.startswith('--')]
if len(args) != 3:
    sys.exit(__doc__)
base, A, B = args
skip = ['tiles', 'vendor', 'story', 'package-lock.json']
if '--skip' in sys.argv:
    skip += sys.argv[sys.argv.index('--skip') + 1:]
spec = ['--', '.'] + [f':!{p}' for p in skip]


def diff(branch):
    out = subprocess.run(['git', 'diff', '-U0', base, branch, *spec], capture_output=True, text=True, check=True).stdout
    added, removed, f_new, f_old = {}, {}, None, None
    for line in out.splitlines():
        if line.startswith('--- '):
            f_old = None if line == '--- /dev/null' else line[6:]
        elif line.startswith('+++ '):
            f_new = None if line == '+++ /dev/null' else line[6:]
        elif line.startswith('+') and f_new:
            added.setdefault(f_new, []).append(line[1:])
        elif line.startswith('-') and f_old:
            removed.setdefault(f_old, []).append(line[1:])
    return added, removed


def current(path):
    try:
        with open(path, encoding='utf-8', errors='replace') as fh:
            return set(fh.read().splitlines())
    except FileNotFoundError:
        return None


bad = 0
dA, dB = diff(A), diff(B)
for name, (added, _), (other_added, _) in [(A, dA, dB), (B, dB, dA)]:
    for f, lines in added.items():
        cur = current(f)
        if cur is None:
            print(f'[{name}] FILE MISSING: {f}'); bad += 1; continue
        for l in lines:
            if l.strip() and l not in cur:
                print(f'[{name}] added line missing: {f}: {l[:140]}'); bad += 1
for name, (_, removed), (other_added, _) in [(A, dA, dB), (B, dB, dA)]:
    for f, lines in removed.items():
        cur = current(f)
        if cur is None:
            continue
        base_lines = subprocess.run(['git', 'show', f'{base}:{f}'], capture_output=True, text=True).stdout.splitlines()
        back_ok = set(other_added.get(f, []))
        for l in lines:
            if l.strip() and l in cur and l not in back_ok and base_lines.count(l) == 1:
                print(f'[{name}] removed line is back: {f}: {l[:140]}'); bad += 1
print(f'\n{bad} finding(s)' if bad else 'clean: every added line is present, nothing removed came back')
