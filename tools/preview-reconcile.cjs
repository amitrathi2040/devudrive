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

const REPO = /^[\w.-]+\/[\w.-]+$/;
const prFields = '{number, title, state, user: .user.login, head_repo: (.head.repo.full_name // ""), head_ref: .head.ref, base_ref: .base.ref, sha: .head.sha} | @json';
const sameRepo = (pr, repo) => pr.head_repo === repo && pr.user !== 'dependabot[bot]';

function liveComment(gh, repo, number) {
  const [latest] = lines(gh(['api', `repos/${repo}/issues/${number}/comments?per_page=100`, '--paginate', '--jq',
    `.[] | select(.user.login == "github-actions[bot]" and (.body | startswith("${MARKER}"))) | {body} | @json`]));
  return Boolean(latest && LIVE.test(latest.body));
}

// Read-only: every closed same-repo PR, however long ago it closed, whose comment still shows a live preview.
// A PR whose comments cannot be read is included so its own remove job retries the lookup and fails visibly.
function findStale(env = process.env, {gh = github} = {}) {
  const {GITHUB_REPOSITORY: repo} = env;
  if (!REPO.test(repo || '')) throw Error('A repository is required');
  const closed = lines(gh(['api', `repos/${repo}/pulls?state=closed&per_page=100`, '--paginate', '--jq', `.[] | ${prFields}`]))
    .filter(pr => sameRepo(pr, repo));
  return closed.filter(pr => {
    try {
      return liveComment(gh, repo, pr.number);
    } catch (error) {
      console.error(`#${pr.number}: could not read comments (${error.message}); its remove job will retry.`);
      return true;
    }
  }).map(pr => pr.number);
}

// Runs inside the PR's site-pr-<number> concurrency group, so a reopened PR's preview upload cannot interleave.
async function removePreview(env = process.env, number, {gh = github, close = closeEnvironment, comment = previewComment} = {}) {
  const {GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: run, AZURE_STATIC_WEB_APPS_API_TOKEN: token} = env;
  if (!REPO.test(repo || '') || !/^\d+$/.test(run || '') || !/^\d+$/.test(String(number))) {
    throw Error('A repository, run ID and PR number are required');
  }
  if (!token) throw Error('AZURE_STATIC_WEB_APPS_API_TOKEN is required to remove previews');
  const [pr] = lines(gh(['api', `repos/${repo}/pulls/${number}`, '--jq', prFields]));
  if (!pr || pr.state !== 'closed') return `#${number} is open; preview kept`;
  if (!sameRepo(pr, repo)) return `#${number} is not a same-repository PR; nothing to remove`;
  if (!liveComment(gh, repo, number)) return `#${number} preview already closed`;
  close(repo, pr, env);
  await comment({...env, PR_NUMBER: String(pr.number), HEAD_SHA: pr.sha, PREVIEW_STATE: 'closed'});
  return `#${number} preview removed`;
}

if (require.main === module) {
  const [command, number] = process.argv.slice(2);
  Promise.resolve().then(async () => {
    if (command === 'find') {
      const stale = findStale();
      console.log(`Closed PRs with a live preview: ${stale.map(n => `#${n}`).join(', ') || 'none'}.`);
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `stale=${JSON.stringify(stale)}\n`);
    } else if (command === 'remove') {
      console.log(await removePreview(process.env, number));
    } else {
      throw Error('Usage: preview-reconcile.cjs find | remove <PR number>');
    }
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
module.exports = {findStale, removePreview, closeEnvironment, IMAGE};
