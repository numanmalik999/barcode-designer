# CLAUDE.md

## How to work on code

Adapted from [andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) `CLAUDE.md`. These rules lean toward caution over speed; use judgment on trivial tasks.

### 1. Think before coding
Don't assume, don't hide confusion, and say what the tradeoffs are.
- State your assumptions. If you're unsure, ask.
- If the request can be read more than one way, lay out the readings instead of quietly picking one.
- If there's a simpler approach, say so, and push back when it's warranted.
- If something is unclear, stop, name what's confusing, and ask.

### 2. Simplicity first
Write the least code that solves the problem, with nothing speculative.
- No features beyond what was asked, no abstractions for code used once, no unrequested "flexibility" or config.
- No error handling for cases that can't happen.
- If 200 lines could be 50, rewrite it. Ask: "Would a senior engineer call this overcomplicated?"

### 3. Surgical changes
Touch only what you must, and clean up only your own mess.
- Don't "improve" nearby code, comments or formatting, and don't refactor what isn't broken. Match the existing style.
- If you spot unrelated dead code, mention it; don't delete it.
- Remove imports, variables and functions that *your* change made unused, and nothing else.
- Test: every changed line should trace directly to the request.

### 4. Goal-driven execution
Define success criteria, then loop until they're verified.
- "Add validation" → write tests for invalid inputs, then make them pass. "Fix the bug" → write a test that reproduces it, then make it pass. "Refactor X" → tests pass before and after.
- For multi-step tasks, state a short plan where each step names its check: `1. [step] → verify: [check]`.

These rules are working if diffs have fewer unnecessary changes, fewer rewrites come from overcomplication, and clarifying questions come before implementation rather than after mistakes.
