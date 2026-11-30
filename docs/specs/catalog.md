# Contract · Catalog and content ordering

**Initial implementation** · TASK-01. **Traceability** · REQ-02/03, HU-02/06/08/23/37/39/42/49/51/52. [PRD](../PRD.md) · [User stories and acceptance criteria](../bitacora/480Academy-user-stories.md).

## TASK-01 inputs and outputs

Implement pure JavaScript ESM functions and test them with `node --test`. Use fixtures and keep the functions independent of the database, sign-in, network, framework and Stitch. The suggested initial locations are `src/lib/domain/catalogo.mjs` and `tests/catalogo.test.mjs`. The authenticated service projects these inputs into the catalog and enforces permissions when resources are opened or modified.

1. **Courses.** One record per stable ID. The minimum fields are `id`, `publishedAt` (null for a draft), `createdAt` and `isWelcome`. Pass `mayEdit`, `hasReadGrant`, `grantedAt`, `visitedAt` and `interest` (a finite number or null) for the user and course. `mayEdit` already reflects the global role and current assignment. Exactly one course is Welcome. It is published with automatic read access. Normalize dates to UTC and use null when missing. Populate `visitedAt` only from authorized openings.
2. **Result.** An ordered sequence of entries with ID, group, access state and permitted action (`open` or `notice`). The server applies different projections to cards with and without access. Return only public card metadata to a user without access. Exclude drafts the user cannot edit.
3. **Content lists.** Inputs are `mode` (`fixed` or `adaptive`) and unique units with ID, canonical position, title, `seen`, `lastStartedAt` and `interest`. A topic receives the timestamp of the latest started, unwatched video in its list, if any. Output includes the display position and an ordinal when applicable. The functions preserve input titles and positions.

### ESM interface

The [catalogo.mjs](../../src/lib/domain/catalogo.mjs) module accepts string IDs unique within each collection, ISO 8601 dates in UTC or `null`, and numeric canonical positions.

| Export | Result |
| --- | --- |
| `proyectarCatalogo(cursos)` | List of `{ id, group, access, action }`. `group` ranges from 1 to 5. `access` can be `edit`, `read` or `blocked`. `action` is `notice` for `blocked` and `open` otherwise. The server attaches public card metadata to locked entries |
| `ordenarLista(mode, unidades)` | List of `{ id, position, title, seen, visualPosition }`. `position` is the canonical value and `visualPosition` starts at 1. Only `fixed` adds `ordinal` with the same value as `visualPosition` |
| `resumirTema(videos)` | `{ seen, lastStartedAt }` for composing a unit in the topic list. `lastStartedAt` is `null` if no unwatched video has been started |
| `AVISO_CURSO_BLOQUEADO` | Notice text displayed for `action: 'notice'` |

## Course administration

Administration lists drafts and published courses. An administrator can take a teaching assignment and open the editor from the same row. The editor publishes the course under the existing assignment rule. Publication exposes the card and keeps content under the read access policy.

Administration can load the five [appendix courses](../bitacora/480Academy-anexo-videos-demostrativos.md) together with their media, banks and assessments. It assigns the requesting administrator to the new courses. The operator can specify an additional teacher and a student with read access. A repeated import only creates missing course IDs.

Permanent deletion requires an active administrator, an impact review and the exact course ID. A transaction removes the course, its content, access relationships, learner records, certificates and course analytics. The Welcome course is protected.

## Exact order of My Courses

Assign the first matching row. Within each row, sort descending by the specified keys, with nulls last and ascending ID as the final tie-breaker. Compare IDs consistently and independently of locale.

| Group | Eligibility | Keys |
| --- | --- | --- |
| 1 | Current `mayEdit`, including drafts | `visitedAt`, `publishedAt` or `createdAt` for a draft, ID |
| 2 | Published Welcome, unvisited, without edit access | ID |
| 3 | Published with a read grant, or Welcome, and visited | `visitedAt`, ID |
| 4 | Published with a read grant and unvisited | Interest if the group has sufficient signals, `grantedAt`, ID |
| 5 | Published without a read grant or edit access, excluding Welcome | Interest if the group has sufficient signals, `publishedAt`, ID |
| Excluded | Draft without edit access | Outside the projection |

For TASK-01, an explicit, finite input for every member of a sortable group counts as sufficient. If scores are missing or incomplete, use the fallback for the whole group. This provisional rule ensures a total order. TASK-05 will define how to calculate interest and sufficiency. ID always breaks ties when dates and signals are equal.

Selecting a locked course displays “Para acceder a este curso necesitas adquirirlo. Las compras no están disponibles en esta demostración” (You need to purchase this course to access it. Purchases are unavailable in this demo). After granting read access and refreshing, the same ID moves to the appropriate group and retains valid history. If access is revoked and no other permission applies, a published course returns to the locked group. Opening content records a visit only after authorization. Welcome moves to group 3 on a visit unless group 1 takes priority.

## Ordering within a list

- **Fixed.** Canonical order by position, then ID. Show consecutive ordinals starting at 1 before each title and preserve them when a unit is started, marked watched or unmarked. Teachers edit the canonical order even when students see adaptive mode.
- **Adaptive.** Omit ordinals. First, show a single previously started, unwatched unit with the latest `lastStartedAt`, using position and ID as tie-breakers. Then show all remaining unwatched units by interest if each has a finite score. Use position and ID as fallback for that segment and as tie-breakers. Finally, show watched or completed units in canonical order. Previously started and watched are distinct states.
- **Scope.** Store one setting for the flat course video list, the topic list and each topic's video list. Adapting one list preserves the names, stored positions and modes of the others. Recalculate when entering the list or when it is shown again after completion, marking or unmarking. Any authorized unit can be opened.
- For initial integration, a nonempty topic is complete once all its videos are watched. An empty course such as Welcome displays its text and forum without requiring video content.

## Minimum cases for TASK-01 delivery

| Case | Observable result |
| --- | --- |
| Administrator assigned to Welcome, teacher assigned to a draft, student with read access, and a locked published course | Each role gets the right group. Another draft is excluded for an administrator without an assignment |
| One account with read and edit access to the same course | One occurrence of the ID, in group 1 |
| Visit Welcome, then grant and revoke access to another course | Groups 2, 3, 4 and 5 apply, with history preserved |
| Missing interest, ties and shuffled inputs | Identical results with stable fallbacks and IDs |
| Fixed and adaptive modes with a mixed topic | Fixed preserves position and ordinal. Adaptive puts the unit to resume first and watched units last, and omits ordinals. The neighboring list keeps its own mode |
| Inspect the original title and dates after sorting | They are preserved exactly. Test empty lists and a single unit |

Verify server-side authorization, persistence and transactional changes during TASK-02/05 integration. The pure projection function alone is insufficient to authorize access to a resource.
