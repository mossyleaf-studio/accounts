# mossyleaf accounts

## Verification

The `verify-accounts` skill ([SKILL.md](.claude/skills/verify-accounts/SKILL.md)) drives the app the way a user does and captures proof.

- **Use**: before saying a change works, drive the feature it touches with the matching file in `.claude/skills/verify-accounts/features/`.
- **Update**: `features/` lists every feature and every way to reach it. A change that adds, removes, renames or moves anything the user sees or clicks updates it in the same commit.
