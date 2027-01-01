const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {previewComment, MARKER, LIVE} = require('./preview-comment.cjs');

// The image the pinned Azure/static-web-apps-deploy action builds from (its Dockerfile uses :stable),
// pinned by digest. Scheduled runs have no PR event, so the action itself cannot close a preview.
const IMAGE = 'mcr.microsoft.com/appsvc/staticappsclient@sha256:c54976d8ae2afd77b24cb0bef15e7a24fc01ccc0b6ee2e2cfa0691e4a24518fd';

function github(args) {
  return execFileSync('gh', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit']});
}

const lines = output => output.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));

function closeEnvironment(repo, pr, env = process.env, run = execFileSync) {
  const dir = fs.mkdtempSync(path.join(env.RUNNER_TEMP || os.tmpdir(), 'swa-close-'));
  fs.mkdirSync(path.join(dir, 'public'));
  const event = {
    action: 'closed', number: pr.number,
    repository: {html_url: `https://github.com/${repo}`, default_branch: 'main'},
    pull_request: {
      number: pr.number, title: pr.title,
      base: {ref: pr.base_ref, repo: {fork: false}}, head: {ref: pr.head_ref, repo: {fork: false}}
    }
  };
  fs.writeFileSync(path.join(dir, 'event.json'), JSON.stringify(event));
  // `-e NAME` without a value passes the token from this process, keeping it out of argv.
  run('docker', ['run', '--rm', '-v', `${dir}:/work`, '-e', 'INPUT_ACTION=close', '-e', 'INPUT_APP_LOCATION=public',
    '-e', 'GITHUB_WORKSPACE=/work', '-e', 'GITHUB_EVENT_PATH=/work/event.json',
    '-e', 'INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN', '--entrypoint', 'sh', IMAGE,
    '-c', 'cd /bin/staticsites && ./StaticSitesClient close'],
  {stdio: 'inherit', env: {...env, INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN: env.AZURE_STATIC_WEB_APPS_API_TOKEN}});
}

async function reconcile(env = process.env, {gh = github, close = closeEnvironment, comment = previewComment,
  now = Date.now()} = {}) {
  const {GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: run, AZURE_STATIC_WEB_APPS_API_TOKEN: token, LOOKBACK_DAYS: days = '30'} = env;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo || '') || !/^\d+$/.test(run || '') || !/^\d+$/.test(days)) {
    throw Error('A repository, run ID and whole-number look-back are required');
  }
  if (!token) throw Error('AZURE_STATIC_WEB_APPS_API_TOKEN is required to remove previews');
  const since = now - Number(days) * 86400000;
  const closed = lines(gh(['api', `repos/${repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100`, '--jq',
    '.[] | {number, title, updated_at, user: .user.login, head_repo: (.head.repo.full_name // ""), head_ref: .head.ref, base_ref: .base.ref, sha: .head.sha} | @json']))
    .filter(pr => Date.parse(pr.updated_at) >= since && pr.head_repo === repo && pr.user !== 'dependabot[bot]');
  const removed = [], failed = [];
  for (const pr of closed) {
    const [latest] = lines(gh(['api', `repos/${repo}/issues/${pr.number}/comments?per_page=100`, '--paginate', '--jq',
      `.[] | select(.user.login == "github-actions[bot]" and (.body | startswith("${MARKER}"))) | {body} | @json`]));
    if (!latest || !LIVE.test(latest.body)) continue;
    // Re-check right before removal so a PR reopened since the listing keeps its preview.
    if (gh(['api', `repos/${repo}/pulls/${pr.number}`, '--jq', '.state']).trim() !== 'closed') continue;
    try {
      close(repo, pr, env);
      await comment({...env, PR_NUMBER: String(pr.number), HEAD_SHA: pr.sha, PREVIEW_STATE: 'closed'});
      removed.push(pr.number);
    } catch (error) {
      console.error(`#${pr.number}: ${error.message}`);
      failed.push(pr.number);
    }
  }
  return {removed, failed};
}

if (require.main === module) {
  reconcile().then(({removed, failed}) => {
    console.log(`Removed previews: ${removed.map(n => `#${n}`).join(', ') || 'none'}.`);
    if (failed.length) {
      console.error(`Could not confirm removal for ${failed.map(n => `#${n}`).join(', ')}.`);
      process.exitCode = 1;
    }
  }, error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = {reconcile, closeEnvironment, IMAGE};
