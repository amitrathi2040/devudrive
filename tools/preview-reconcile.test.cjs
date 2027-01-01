const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const {reconcile, closeEnvironment, IMAGE} = require('./preview-reconcile.cjs');
const {MARKER} = require('./preview-comment.cjs');

const repo = 'amitrathi2040/devudrive';
const env = {GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: '9', AZURE_STATIC_WEB_APPS_API_TOKEN: 'secret'};
const live = `${MARKER}\n**Preview:** https://calm-meadow-00b30ae00-346.eastasia.3.azurestaticapps.net/\n`;
const done = `${MARKER}\n**Preview closed.** removed`;
const pr = (number, extra = {}) => ({number, title: `PR ${number}`, user: 'amitrathi2040',
  head_repo: repo, head_ref: `b/${number}`, base_ref: 'main', sha: String(number % 10).repeat(40), ...extra});
const json = items => items.map(item => JSON.stringify(item)).join('\n');

function fixture({prs, comments = {}, states = {}}) {
  const calls = [];
  const gh = args => {
    calls.push(args);
    const route = args[1];
    if (route.includes('/pulls?state=closed')) return json(prs);
    const number = Number(route.match(/\/(\d+)(\/comments)?/)[1]);
    if (route.includes('/comments')) return json((comments[number] || []).map(body => ({body})));
    return `${states[number] || 'closed'}\n`;
  };
  return {gh, calls};
}

test('removes every closed same-repo preview whose comment is still live, however old', async () => {
  const prs = [pr(346), pr(350), pr(351), pr(352, {head_repo: 'someone/fork'}), pr(353, {user: 'dependabot[bot]'}),
    pr(354), pr(355)];
  const {gh, calls} = fixture({prs, comments: {346: [live], 350: [done], 352: [live], 353: [live], 354: [live], 355: [live]},
    states: {355: 'open'}});
  const closed = [], commented = [];
  const result = await reconcile(env, {gh, close: (r, p) => closed.push([r, p.number, p.head_ref]),
    comment: async e => commented.push([e.PR_NUMBER, e.HEAD_SHA, e.PREVIEW_STATE])});
  assert.deepEqual(result, {removed: [346, 354], failed: []});
  assert.deepEqual(closed, [[repo, 346, 'b/346'], [repo, 354, 'b/354']]);
  assert.deepEqual(commented, [['346', '6'.repeat(40), 'closed'], ['354', '4'.repeat(40), 'closed']]);
  assert(calls[0].includes('--paginate'));
  assert.match(calls[0][1], /^repos\/amitrathi2040\/devudrive\/pulls\?state=closed&per_page=100$/);
});

test('a preview that cannot be confirmed removed is reported without stopping the others', async () => {
  const {gh} = fixture({prs: [pr(346), pr(347)], comments: {346: [live], 347: [live]}});
  const result = await reconcile(env, {gh, close: () => {},
    comment: async e => { if (e.PR_NUMBER === '346') throw Error('still being served'); }});
  assert.deepEqual(result, {removed: [347], failed: [346]});
});

test('refuses to run without the deploy token or with bad inputs', async () => {
  for (const bad of [{AZURE_STATIC_WEB_APPS_API_TOKEN: ''}, {GITHUB_REPOSITORY: 'bad repo'}, {GITHUB_RUN_ID: ''}]) {
    const {gh, calls} = fixture({prs: [pr(346)], comments: {346: [live]}});
    await assert.rejects(reconcile({...env, ...bad}, {gh, close: assert.fail, comment: assert.fail}));
    assert.equal(calls.length, 0);
  }
});

test('closes through the pinned client image with a PR close event and no token in argv', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'reconcile-test-'));
  let seen;
  closeEnvironment(repo, pr(346), {...env, RUNNER_TEMP: temp}, (cmd, args, options) => { seen = {cmd, args, options}; });
  assert.equal(seen.cmd, 'docker');
  assert(seen.args.includes(IMAGE) && /@sha256:[0-9a-f]{64}$/.test(IMAGE));
  assert(seen.args.includes('INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN'));
  assert(!seen.args.some(arg => arg.includes('secret')));
  assert.equal(seen.options.env.INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN, 'secret');
  const mount = seen.args[seen.args.indexOf('-v') + 1].split(':')[0];
  const event = JSON.parse(fs.readFileSync(path.join(mount, 'event.json'), 'utf8'));
  assert.equal(event.pull_request.number, 346);
  assert.equal(event.pull_request.head.ref, 'b/346');
  assert.equal(event.repository.html_url, `https://github.com/${repo}`);
  assert(fs.statSync(path.join(mount, 'public')).isDirectory());
  fs.rmSync(temp, {recursive: true});
});
