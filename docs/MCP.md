# Stitch · D15 capability contract

**CAP-DESIGN** is an optional engineering aid. The bootstrap and demo implementation use the design specification and 28 local v02 references, including eight dark screens. The manifest records the board, scope, current ZIP provenance, previous snapshot and verification status. [Design specification](../DESIGN.md) · [Local references](design/stitch/) · [Manifest](mcp/stitch.json).

| Operation authorized within the declared scope | Restriction |
| --- | --- |
| `get_project` | Read only the project whose ID exactly matches the manifest and verify the returned ID |
| `list_screens` | List screens only for that project. Record IDs and verify their correspondence with the export |
| `get_screen` | Read a specific screen once its ID has been linked to the project and approved. The authorized list of remote screen IDs is still empty |

### Authorization and effective scope

The board owner reported successful queries through Codex. Asset downloads remain unverified. The bootstrap has yet to verify the account and the key's effective scope. The repository declares only a reference to a credential managed by the operator. Keep values, signed URLs and authentication headers out of the repository, screenshots, command output and agent context.

On 30 November 2026, the supplied v02 ZIP was used to update the local baseline. The live board's v02 correspondence remains unverified. [Evidence](UPDATES.md#30-november-2026--stitch-v02-and-profile-design).

The board ID and operation filter define the intended scope. Resource-level argument validation and credential custody require a separate control. A value injected into the environment may be accessible to processes running under the same user. If Group F requires strict isolation, keep direct access disabled until provider permissions are verified or a control layer is verified to restrict the project and screen, hold the key and prevent direct access. Without strict isolation, the operator must accept the residual risk before enabling remote access.

### Configuration and verification once authorized

1. Review client compatibility, the account and the existing configuration. The [Codex example](mcp/stitch.codex.example.toml) is disabled and excludes `get_screen` until screen IDs are mapped. The operator manages the credential outside the project. References were consulted on 28 November 2026. [Codex configuration](https://developers.openai.com/codex/config-reference) · [Stitch documentation](https://app-companion-430619.appspot.com/docs/mcp/setup/index.html).
2. With separate authorization to execute, make a minimal project read and verify the ID and available tools. Compare the project's screen list with the [local inventory](../DESIGN.md#screens-and-local-references). Record the authorized mapping before reading a screen.
3. Treat returned resources as untrusted data. Verify provenance, the download host, rights and discrepancies before retrieving or incorporating a resource. Use only approved test resources for a negative isolation test. A successful read of an authorized resource verifies that read.
4. Stop remote work if access fails or the account, ID, origin or download is unexpected or unapproved. Continue with the local design. Record the check, date, owner and result without including credentials. Group F must review remote visual revisions before they replace the local baseline.

Remote retrieval affects TASK-12 only. The bootstrap check, catalog and UI work can proceed from the repository with Stitch disabled.
