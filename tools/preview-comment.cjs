const {execFileSync} = require('node:child_process');

const MARKER = '<!-- devudrive-pr-preview -->';

function github(args) {
  return execFileSync('gh', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']});
}

function previewComment(env = process.env, gh = github) {
  const {GITHUB_REPOSITORY: repo, PR_NUMBER: pr, HEAD_SHA: sha, PREVIEW_STATE: state,
    PREVIEW_URL: url = '', GITHUB_RUN_ID: run} = env;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || !/^\d+$/.test(pr || '') || !/^\d+$/.test(run || '')
      || !/^[a-f0-9]{40}$/.test(sha || '') || !['ready', 'closed'].includes(state)) {
    throw Error('A repository, PR number, head SHA, run ID and preview state are required');
  }
  const site = url.replace(/\/?$/, '/');
  if (state === 'ready' && !/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.azurestaticapps\.net\/$/.test(site)) {
    throw Error('The preview URL must be an Azure Static Web Apps HTTPS origin');
  }
  const ids = gh(['api', `repos/${repo}/issues/${pr}/comments?per_page=100`, '--paginate', '--jq',
    `.[] | select(.user.login == "github-actions[bot]" and (.body | startswith("${MARKER}"))) | .id`])
    .trim().split('\n').filter(Boolean);
  const runLink = `https://github.com/${repo}/actions/runs/${run}`;
  const body = state === 'ready'
    ? [MARKER, `**Preview:** ${site}`, '',
      `This address stays the same for this PR. Each push replaces its contents. Current build: PR head \`${sha}\`, [run ${run}](${runLink}).`,
      'Use it for review and look-checks instead of commit-specific links. It uses the production headers and service worker, with its own origin and offline cache.'].join('\n')
    : [MARKER, '**Preview closed.** This PR was closed, so its Azure preview environment was removed.',
      `Last build: PR head \`${sha}\`, [run ${run}](${runLink}).`].join('\n');
  if (ids.length) {
    gh(['api', '--method', 'PATCH', `repos/${repo}/issues/comments/${ids[0]}`, '-f', `body=${body}`]);
    return `Updated preview comment ${ids[0]}`;
  }
  if (state === 'closed') return 'No preview comment to update';
  gh(['api', '--method', 'POST', `repos/${repo}/issues/${pr}/comments`, '-f', `body=${body}`]);
  return 'Posted preview comment';
}

if (require.main === module) console.log(previewComment());
module.exports = {previewComment, MARKER};
