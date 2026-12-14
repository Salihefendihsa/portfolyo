#!/bin/sh
set -eu
repo=Salihefendihsa/portfolyo
fail() { echo "$*" >&2; exit 1; }
pair=no
if [ "${1:-}" = --pair ]; then pair=yes; shift; fi
[ "$#" -eq 1 ] && [ -n "$1" ] || fail "Usage: sh scripts/submit.sh [--pair] 'commit title'"
cd "$(git rev-parse --show-toplevel)"
case "$(git remote get-url --push origin)" in
  "https://github.com/$repo"|"https://github.com/$repo.git"|"git@github.com:$repo.git") ;;
  *) fail "Check origin before publishing." ;;
esac
[ "$(git branch --show-current)" = main ] || fail "Start on main with reviewed changes staged."
git diff --cached --quiet && fail "Stage the files to publish."
git diff --cached --check
git diff --quiet || fail "Unstaged changes present."
[ -z "$(git ls-files --others --exclude-standard)" ] || fail "Review untracked files first."
gh auth status --hostname github.com
git fetch origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ] || fail "Update main first."
branch=feat/guncelleme-$(date -u +%Y%m%d-%H%M%S)
git switch -c "$branch"
if [ "$pair" = yes ]; then
  git commit -m "$1" --trailer "Co-authored-by: talhamercan <131887008+talhamercan@users.noreply.github.com>"
else
  git commit -m "$1"
fi
sha=$(git rev-parse HEAD)
git push -u origin "HEAD:refs/heads/$branch"
pr=$(gh pr create --repo "$repo" --base main --head "$branch" --title "$1" --body "Değişiklik özeti: $1")
echo "$pr"
gh pr merge "$pr" --merge --delete-branch --match-head-commit "$sha"
