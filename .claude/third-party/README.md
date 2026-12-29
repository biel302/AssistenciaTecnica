# Skills de terceiros

Cópias em `.claude/skills/`, fixadas por commit: nada se atualiza sozinho.
Para atualizar, copie de um commit novo, revise o diff e troque o hash aqui.

| Origem | Commit | Skills |
|---|---|---|
| obra/superpowers | `522986dabe61efd8bee711a6ffe30df679cf6195` | brainstorming, writing-plans, executing-plans, subagent-driven-development, dispatching-parallel-agents, test-driven-development, systematic-debugging, verification-before-completion, requesting-code-review, receiving-code-review, using-git-worktrees, finishing-a-development-branch |
| mattpocock/skills | `558baad362af1352fb24c7998d758ba15ed8d581` | codebase-design, domain-modeling, improve-codebase-architecture, prototype, research, grill-with-docs, grilling, grill-me, handoff, writing-for-agents, setup-ts-deep-modules |
| dietrichgebert/ponytail | `c01848810e995f356b91dfcf5d1d24fa8c5dda67` | ponytail, ponytail-review, ponytail-audit, ponytail-debt |
| nextlevelbuilder/ui-ux-pro-max-skill | `c5bf3c9af7498dd38ffc0cf74b3c244208d42ea6` | ui-ux-pro-max (sem `scripts/tests`) |
| pbakaus/impeccable (impeccable.style) | `775c2d8710b42e8006d744013edf6c4cbeedd09d` | impeccable |

## Deixado de fora de propósito

- **Todos os hooks** de superpowers, ponytail e impeccable: rodam sem aprovação e
  injetam instruções em toda sessão; o do impeccable também baixa um binário.
- **using-superpowers**: obriga a carregar skills antes de qualquer resposta.
- **tdd, diagnosing-bugs, code-review** (mattpocock): duplicam skills equivalentes
  do superpowers ou o `/code-review` nativo.
- **Demais skills de marketing, slides, cursos e issue tracker**: fora do escopo.

O launcher `impeccable/scripts/impeccable` baixa um binário do GitHub na primeira
execução e confere o SHA-256 contra `engine-checksums.txt`. Telemetria e checagem de
atualização estão desligadas em `.claude/settings.json`.
