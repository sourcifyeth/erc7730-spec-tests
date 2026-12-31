// Pure helpers of tools/build-report.mjs. See docs/report-format.md.

export const STATUSES = ['pass', 'fail', 'error', 'skipped'];

const parts = (v) => (/^\d+(\.\d+)*$/.test(v) ? v.split('.').map(Number) : null);

// Orders version folder names. A name that is not a number, such as `next`, is the newest.
export function compareVersions(a, b) {
  const pa = parts(a);
  const pb = parts(b);
  if (!pa || !pb) return pa ? -1 : pb ? 1 : 0;
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

// The folders that count for a version: its own folder and each folder it adds over.
export function versionChain(versions, version) {
  const chain = [];
  for (let v = version; v && versions[v] && !chain.includes(v); v = versions[v].addsOver) chain.push(v);
  return chain;
}

// True when a case of `folder` is part of `version`. `until` names the first version without the case.
export function caseApplies(versions, version, folder, until) {
  if (!versionChain(versions, version).includes(folder)) return false;
  return !until || compareVersions(version, until) < 0;
}

// The folder `optional/` holds behaviour the spec marks MAY or SHOULD.
export const levelOf = (group) => (group === 'optional' ? 'optional' : 'required');

// A runner that names no spec versions claims all of them.
export const claims = (specVersions, version) => !Array.isArray(specVersions) || specVersions.includes(version);

// The report entry for one case of one implementation.
export function resultEntry(found) {
  if (!found) return { status: 'error', message: 'runner wrote no entry for this case' };
  if (!STATUSES.includes(found.status)) {
    return { status: 'error', message: `runner wrote the unknown status ${JSON.stringify(found.status)}` };
  }
  const entry = { status: found.status, rendered: found.rendered, message: found.message, warnings: found.warnings, durationMs: found.durationMs };
  for (const k of Object.keys(entry)) if (entry[k] === undefined) delete entry[k];
  return entry;
}

const emptyCounts = () => ({ pass: 0, fail: 0, error: 0, skipped: 0, total: 0 });

// summary[implementation id][version]: counts of the required cases, and of the optional cases apart.
export function buildSummary(versions, implementations, files) {
  const summary = {};
  for (const impl of implementations) {
    summary[impl.id] = {};
    for (const version of Object.keys(versions)) {
      // A version with no folder of its own has no entry.
      if (!files.some((f) => f.specVersion === version)) continue;
      const s = { claimed: claims(impl.specVersions, version), ...emptyCounts(), optional: emptyCounts() };
      for (const f of files) {
        for (const c of f.cases) {
          if (!caseApplies(versions, version, f.specVersion, c.until)) continue;
          const counts = f.level === 'optional' ? s.optional : s;
          counts[c.results[impl.id].status]++;
          counts.total++;
        }
      }
      summary[impl.id][version] = s;
    }
  }
  return summary;
}

// The report without the values that differ between two runs with the same results.
export function comparable(report) {
  return JSON.stringify(report, (key, value) => (key === 'generatedAt' || key === 'run' || key === 'durationMs' ? undefined : value));
}
