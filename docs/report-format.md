# Report format

A report is one JSON file that holds the result of one run of the whole suite against every known implementation. The nightly workflow ([`conformance.yml`](../.github/workflows/conformance.yml)) builds it with [`tools/build-report.mjs`](../tools/build-report.mjs) and commits it to the `reports` branch of this repository. The viewer reads it from `raw.githubusercontent.com`.

The report is the contract between this repository and the viewer, which lives in its own repository. `schemaVersion` names the version of this document. The number goes up only for a change that breaks an old reader: a renamed or removed key, or a changed shape. A new optional key does not bump it.

## Files on the `reports` branch

| Path | Content |
|---|---|
| `latest.json` | The newest report |
| `runs/<run id>.json` | One report per run that changed the results, kept forever |
| `index.json` | `{ "lastRun": { "id", "url", "generatedAt", "suiteCommit", "changed" }, "runs": [ { "id", "url", "generatedAt", "suiteCommit", "summary" } ] }`. `runs` lists the runs that have a report, newest first. `summary` is the `summary` of that report, so a reader can draw a trend from this file alone |
| `badges/<implementation id>/<spec version>.json` | A [shields.io endpoint](https://shields.io/badges/endpoint-badge) badge: `{ "schemaVersion": 1, "label": "ERC-7730 2.1.0", "message": "40% passing", "color": "..." }`. Only the required cases count. For a version the implementation does not claim, the message is `not claimed` |
| `badges/<implementation id>/versions.json` | The spec versions the implementation claims and passes in full, e.g. `"message": "2.0.0"` |

A run whose results are the same as those of `latest.json` writes no new report: `latest.json` and `runs/` stay as they are, and only `lastRun` of `index.json` changes, with `"changed": false`. Two reports are the same when they differ only in `generatedAt`, `run` and `durationMs`. A new suite commit or a new runner commit always gives a new report.

## Top level

| Key | Type | Notes |
|---|---|---|
| `schemaVersion` | number | `1` |
| `generatedAt` | string | ISO 8601 time of the build |
| `suite.repository` | string | `sourcifyeth/erc7730-spec-tests` |
| `suite.commit` | string | The commit of the suite that was run |
| `suite.version` | string | `suiteVersion` from `meta.json` |
| `run` | object or null | `{ "id", "url" }` of the workflow run; null for a local build |
| `specVersions` | object | The `versions` map of `meta.json`, keyed by version folder name |
| `implementations` | array | One entry per implementation, sorted by `id` |
| `implementations[].id` | string | The results directory name, e.g. `sourcify`, `rust`. Keys the `results` map of every case |
| `implementations[].runner` | string or null | The `runner` field of the runner's results files |
| `implementations[].implementation` | string or null | The `implementation` field, `package@version` |
| `implementations[].specVersions` | array or null | The `specVersions` field, when the runner writes one |
| `implementations[].source` | object or null | `{ "repository", "commit" }`: the repository and the commit of the runner that the workflow built. Null for a local build without `source.json`, and for a job that failed |
| `summary` | object | See [Summary](#summary) |
| `files` | array | One entry per test file, in path order |

## Summary

`summary[<implementation id>][<spec version>]` = `{ "claimed", "pass", "fail", "error", "skipped", "total", "optional": { "pass", "fail", "error", "skipped", "total" } }`.

- **A version includes the older versions.** The cases of a version are the cases of its own folder and of each folder that `addsOver` of `meta.json` leads to. For `2.1.0` these are the folders `2.1.0` and `2.0.0`. A case with `until` does not count for the version that `until` names, nor for a newer version.
- **Required and optional cases are counted apart.** The counts at the top are the required cases. `optional` has the counts of the cases in the folder `optional/`, which holds behaviour the spec marks MAY or SHOULD. Only the required cases go into a badge.
- **`claimed`** is false when the runner writes `specVersions` and the version is not in that list. The counts are still there, but the badge shows `not claimed`. A runner that writes no `specVersions` claims every version.
- A version of `meta.json` that has no folder under `tests/` has no entry.
- A missing results file counts every case of the file as `error`.

## `files[]`

| Key | Type | Notes |
|---|---|---|
| `path` | string | Repository path, e.g. `tests/2.0.0/formats/tokenAmount.tests.json` |
| `specVersion` | string | The version folder |
| `group` | string | The folder under the version, e.g. `formats`, `context`, `validation` |
| `level` | `required` or `optional` | `optional` for the files of the folder `optional/` |
| `kind` | `rendering` or `validation` | |
| `descriptor` | string or null | Repository path of the file-level descriptor |
| `comment` | string or null | The file's `$comment` |
| `dataProvider` | object or null | The file's `dataProvider` block |
| `cases` | array | One entry per case, in file order |

### `cases[]`

The case as written in the test file (`id`, `description`, `spec`, `until`, `call`, `from`, `txHash`, `data`, `descriptor`, `expected`; `rawTx` is left out), plus:

| Key | Type | Notes |
|---|---|---|
| `results` | object | `results[<implementation id>]` = `{ "status", "rendered", "message", "warnings", "durationMs" }`, the entry of the runner's results file for this case, joined on `id`, or on `description` when the runner wrote no `id`. A case with no entry gets `{ "status": "error", "message": "<why>" }`. So does an entry whose `status` is not one of `pass`, `fail`, `error`, `skipped` |

Every string under `files` comes from this repository or from a runner. The viewer treats them as text and builds links only from values that match a strict pattern.
