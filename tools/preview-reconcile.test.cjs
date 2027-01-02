const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const {findStale, removePreview, closeEnvironment, IMAGE} = require('./preview-reconcile.cjs');
const {MARKER} = require('./preview-comment.cjs');

const repo = 'amitrathi2040/devudrive';
const env = {GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: '9', AZURE_STATIC_WEB_APPS_API_TOKEN: 'secret'};
const live = `${MARKER}\n**Preview:** https://calm-meadow-00b30ae00-346.eastasia.3.azurestaticapps.net/\n`;
const done = `${MARKER}\n**Preview closed.** removed`;
const pr = (number, extra = {}) => ({number, title: `PR ${number}`, user: 'amitrathi2040',
  head_repo: repo, head_ref: `b/${number}`, base_ref: 'main', sha: String(number % 10).repeat(40), ...extra});
const json = items => items.map(item => JSON.stringify(item)).join('\n');

function fixture({prs, comments = {}, states = {}, broken = []}) {
  const calls = [];
  const gh = args => {
    calls.push(args);
    const route = args[1];
    if (route.includes('/pulls?state=closed')) return json(prs);
    const number = Number(route.match(/\/(\d+)(\/comments)?/)[1]);
    if (broken.includes(number)) throw Error('HTTP 502');
    if (route.includes('/comments')) return json((comments[number] || []).map(body => ({body})));
    const found = prs.find(item => item.number === number);
    return json([{...found, state: states[number] || 'closed'}]);
  };
  return {gh, calls};
}

test('finds every closed same-repo PR whose comment is still live, however old, without the deploy token', () => {
  const prs = [pr(346), pr(350), pr(351), pr(352, {head_repo: 'someone/fork'}), pr(353, {user: 'dependabot[bot]'}), pr(12)];
  const {gh, calls} = fixture({prs, comments: {346: [live], 350: [done], 352: [live], 353: [live], 12: [live]}});
  assert.deepEqual(findStale({GITHUB_REPOSITORY: repo}, {gh}), [346, 12]);
  assert(calls[0].includes('--paginate'));
  assert.match(calls[0][1], /^repos\/amitrathi2040\/devudrive\/pulls\?state=closed&per_page=100$/);
});

test('a PR whose comments cannot be read is passed on to its own remove job instead of aborting the sweep', () => {
  const {gh} = fixture({prs: [pr(346), pr(347), pr(348)], comments: {348: [live]}, broken: [347]});
  assert.deepEqual(findStale({GITHUB_REPOSITORY: repo}, {gh}), [347, 348]);
});

test('removes a closed PR preview after rechecking it, then marks the comment closed', async () => {
  const {gh} = fixture({prs: [pr(346)], comments: {346: [live]}});
  const closed = [], commented = [];
  const result = await removePreview(env, '346', {gh, close: (r, p) => closed.push([r, p.number, p.head_ref]),
    comment: async e => commented.push([e.PR_NUMBER, e.HEAD_SHA, e.PREVIEW_STATE])});
  assert.equal(result, '#346 preview removed');
  assert.deepEqual(closed, [[repo, 346, 'b/346']]);
  assert.deepEqual(commented, [['346', '6'.repeat(40), 'closed']]);
});

test('keeps the preview when the PR reopened, is a fork, or is already closed', async () => {
  const cases = [
    [{prs: [pr(346)], comments: {346: [live]}, states: {346: 'open'}}, '#346 is open; preview kept'],
    [{prs: [pr(346, {head_repo: 'someone/fork'})], comments: {346: [live]}}, '#346 is not a same-repository PR; nothing to remove'],
    [{prs: [pr(346)], comments: {346: [done]}}, '#346 preview already closed']
  ];
  for (const [setup, message] of cases) {
    const {gh} = fixture(setup);
    assert.equal(await removePreview(env, 346, {gh, close: assert.fail, comment: assert.fail}), message);
  }
});

test('a removal that cannot be confirmed fails that PR job', async () => {
  const {gh} = fixture({prs: [pr(346)], comments: {346: [live]}});
  await assert.rejects(removePreview(env, 346, {gh, close: () => {},
    comment: async () => { throw Error('still being served'); }}), /still being served/);
});

test('refuses to remove without the deploy token or with bad inputs', async () => {
  for (const [bad, number] of [[{AZURE_STATIC_WEB_APPS_API_TOKEN: ''}, 346], [{GITHUB_REPOSITORY: 'bad repo'}, 346],
    [{GITHUB_RUN_ID: ''}, 346], [{}, '346; rm']]) {
    const {gh, calls} = fixture({prs: [pr(346)], comments: {346: [live]}});
    await assert.rejects(removePreview({...env, ...bad}, number, {gh, close: assert.fail, comment: assert.fail}));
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
