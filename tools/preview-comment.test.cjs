const assert = require('node:assert/strict');
const {test} = require('node:test');
const {previewComment, previewGone, MARKER} = require('./preview-comment.cjs');

const url = 'https://calm-meadow-00b30ae00-42.eastasia.3.azurestaticapps.net/';
const env = {
  GITHUB_REPOSITORY: 'amitrathi2040/devudrive', PR_NUMBER: '42', HEAD_SHA: 'a'.repeat(40),
  GITHUB_RUN_ID: '7', PREVIEW_STATE: 'ready', PREVIEW_URL: url.slice(0, -1)
};
const closed = {...env, PREVIEW_STATE: 'closed', PREVIEW_URL: ''};
const existing = JSON.stringify({id: 99, body: `${MARKER}\n**Preview:** ${url}\n\nCurrent build`});
function fixture(lines = '') {
  const calls = [];
  return {calls, gh(args) { calls.push(args); return args.includes('--paginate') ? lines : '{}'; }};
}
const body = args => args[args.indexOf('-f') + 1].slice('body='.length);
const never = () => assert.fail('must not probe');
const noWait = async () => {};

test('posts one marked comment with the stable preview origin', async () => {
  const {gh, calls} = fixture();
  assert.equal(await previewComment(env, gh, never), 'Posted preview comment');
  assert.match(calls[0].at(-1), /github-actions\[bot\]/);
  assert.deepEqual(calls[1].slice(0, 4), ['api', '--method', 'POST', 'repos/amitrathi2040/devudrive/issues/42/comments']);
  assert(body(calls[1]).startsWith(`${MARKER}\n**Preview:** ${url}`));
  assert(body(calls[1]).includes(env.HEAD_SHA));
});

test('later pushes edit the existing comment instead of adding more', async () => {
  const {gh, calls} = fixture(`${existing}\n`);
  await previewComment(env, gh, never);
  assert.deepEqual(calls[1].slice(0, 4), ['api', '--method', 'PATCH', 'repos/amitrathi2040/devudrive/issues/comments/99']);
});

test('closing marks the comment closed only after the advertised preview stops serving', async () => {
  const probes = [];
  const {gh, calls} = fixture(existing);
  await previewComment(closed, gh, async site => { probes.push(site); return probes.length === 3; }, noWait);
  assert.deepEqual(probes, [url, url, url]);
  assert.match(body(calls[1]), /Preview closed/);
  assert(!body(calls[1]).includes('azurestaticapps'));
  assert.match(body(calls[1]), /Removed by \[cleanup run 7\]/);
  assert(!/Last build/.test(body(calls[1])));
});

test('a preview still served after cleanup fails and keeps the live link', async () => {
  const {gh, calls} = fixture(existing);
  await assert.rejects(previewComment(closed, gh, async () => false, noWait), /still being served/);
  assert.equal(calls.length, 1);
});

test('closing a PR that never had a preview posts nothing', async () => {
  const {gh, calls} = fixture();
  assert.equal(await previewComment(closed, gh, never), 'No preview comment to update');
  assert.equal(calls.length, 1);
});

test('rejects non-Azure or malformed preview addresses before calling GitHub', async () => {
  for (const bad of ['http://x.azurestaticapps.net', 'https://evil.example/', 'https://x.azurestaticapps.net.evil.example', '']) {
    const {gh, calls} = fixture();
    await assert.rejects(previewComment({...env, PREVIEW_URL: bad}, gh, never), /Azure Static Web Apps/);
    assert.equal(calls.length, 0);
  }
});

test('only 404 or 410 count as removed; rate limits, outages and network errors do not', async () => {
  const original = global.fetch;
  try {
    for (const [status, removed] of [[404, true], [410, true], [200, false], [301, false], [429, false], [500, false], [503, false]]) {
      global.fetch = async () => ({status});
      assert.equal(await previewGone(url), removed, String(status));
    }
    global.fetch = async () => { throw Error('offline'); };
    assert.equal(await previewGone(url), false);
  } finally {
    global.fetch = original;
  }
});
