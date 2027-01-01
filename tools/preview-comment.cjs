const {execFileSync} = require('node:child_process');

const MARKER = '<!-- devudrive-pr-preview -->';
const LIVE = /\*\*Preview:\*\* (https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.azurestaticapps\.net\/)/;

function github(args) {
  return execFileSync('gh', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']});
}

async function previewGone(url) {
  try {
    const response = await fetch(`${url}index.html`, {redirect: 'manual', signal: AbortSignal.timeout(30000)});
    return response.status === 404 || response.status === 410;
  } catch {
    return false;
  }
}

async function previewComment(env = process.env, gh = github, gone = previewGone,
  wait = ms => new Promise(done => setTimeout(done, ms))) {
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
  const comments = gh(['api', `repos/${repo}/issues/${pr}/comments?per_page=100`, '--paginate', '--jq',
    `.[] | select(.user.login == "github-actions[bot]" and (.body | startswith("${MARKER}"))) | {id, body} | @json`])
    .trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const ids = comments.map(comment => comment.id);
  const posted = comments.length && LIVE.exec(comments[0].body);
  if (state === 'closed' && posted) {
    let removed = false;
    for (let attempt = 0; attempt < 8 && !(removed = await gone(posted[1])); attempt++) await wait(8000);
    if (!removed) throw Error(`Preview ${posted[1]} is still being served after cleanup`);
  }
  const runLink = `https://github.com/${repo}/actions/runs/${run}`;
  const body = state === 'ready'
    ? [MARKER, `**Preview:** ${site}`, '',
      `This address stays the same for this PR. Each push replaces its contents. Current build: PR head \`${sha}\`, [run ${run}](${runLink}).`,
      'Use it for review and look-checks instead of commit-specific links. It uses the production headers and service worker, with its own origin and offline cache.'].join('\n')
    : [MARKER, '**Preview closed.** This PR was closed, so its Azure preview environment was removed.',
      `Removed by [cleanup run ${run}](${runLink}) when the PR closed at head \`${sha}\`.`].join('\n');
  if (ids.length) {
    gh(['api', '--method', 'PATCH', `repos/${repo}/issues/comments/${ids[0]}`, '-f', `body=${body}`]);
    return `Updated preview comment ${ids[0]}`;
  }
  if (state === 'closed') return 'No preview comment to update';
  gh(['api', '--method', 'POST', `repos/${repo}/issues/${pr}/comments`, '-f', `body=${body}`]);
  return 'Posted preview comment';
}

if (require.main === module) {
  previewComment().then(console.log, error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = {previewComment, previewGone, MARKER, LIVE};
