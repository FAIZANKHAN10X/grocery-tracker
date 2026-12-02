## graphify

This project has a knowledge graph at `graphify-out/` with god nodes, community structure, and cross-file relationships. `graphify-out/` is gitignored: it stays on disk for local agent queries and is never pushed.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- For codebase questions, first run `graphify query "<question>"` when `graphify-out/graph.json` exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than `GRAPH_REPORT.md` or raw grep.
- Dirty `graphify-out/` files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If `graphify-out/wiki/index.md` exists, use it for broad navigation instead of raw source browsing.
- Read `graphify-out/GRAPH_REPORT.md` only for broad architecture review or when query/path/explain do not surface enough context.
- After important code changes, sync with `graphify update .` (AST-only, no API key, no Gemini). After deletions or refactors that shrink the graph, use `graphify update . --force` so the new graph replaces the old one.
- Keep a single current graph. Each rebuild overwrites `graph.json`, `graph.html`, and `GRAPH_REPORT.md` in place. Do not keep dated copies, extra `graphify-out-*` folders, or leftover temp files (`.graphify_old.json`, extract sidecars). The AST cache under `graphify-out/cache/` is the incremental index — leave it.
- Do not run semantic/Gemini extraction for ordinary code updates.
