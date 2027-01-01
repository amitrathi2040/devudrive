const {execFileSync} = require('node:child_process');

function github(args) {
  return execFileSync('gh', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']});
}

function publishRelease(env = process.env, gh = github) {
  const {GITHUB_REPOSITORY: repo, GITHUB_SHA: sha, GITHUB_REF: ref, GITHUB_EVENT_NAME: event, GITHUB_RUN_ID: run} = env;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || !/^[a-f0-9]{40}$/.test(sha || '') || !/^\d+$/.test(run || '')) {
    throw Error('A repository, full release SHA and workflow run ID are required');
  }
  if (ref !== 'refs/heads/main' || !['push', 'schedule', 'workflow_dispatch'].includes(event)) {
    throw Error('Release notes may only be published by a production workflow on main');
  }
  const tag = `production-${sha}`;
  const output = gh(['api', `repos/${repo}/releases?per_page=100`, '--paginate',
    '--jq', '.[] | {tag_name, draft, prerelease, published_at, html_url} | @json']).trim();
  const releases = output ? output.split('\n').map(line => JSON.parse(line)) : [];
  const existing = releases.find(release => release.tag_name === tag);
  if (existing) {
    if (existing.draft || existing.prerelease) throw Error(`${tag} exists but is not a published production release`);
    return `Release notes already published: ${existing.html_url}`;
  }
  const previous = releases
    .filter(release => !release.draft && !release.prerelease && /^production-[a-f0-9]{40}$/.test(release.tag_name))
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))[0];
  const notes = [
    '[Play Devu Drive](https://calm-meadow-00b30ae00.3.azurestaticapps.net/)',
    `Deployed revision: [${sha.slice(0, 7)}](https://github.com/${repo}/commit/${sha}).`,
    `Production files verified by [deployment run ${run}](https://github.com/${repo}/actions/runs/${run}).`,
    previous
      ? 'Changes since the previous published production release are listed below.'
      : 'This is the first published production release; the generated notes include earlier project history.'
  ].join('\n\n');
  const args = ['release', 'create', tag, '--repo', repo, '--target', sha,
    '--title', `Devu Drive ${sha.slice(0, 7)}`, '--latest', '--generate-notes', '--notes', notes];
  if (previous) args.push('--notes-start-tag', previous.tag_name);
  return gh(args).trim();
}

if (require.main === module) console.log(publishRelease());
module.exports = {publishRelease};
