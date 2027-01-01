const assert = require('node:assert/strict');
const {test} = require('node:test');
const {previewComment, MARKER} = require('./preview-comment.cjs');

const env = {
  GITHUB_REPOSITORY: 'amitrathi2040/devudrive', PR_NUMBER: '42', HEAD_SHA: 'a'.repeat(40),
  GITHUB_RUN_ID: '7', PREVIEW_STATE: 'ready', PREVIEW_URL: 'https://calm-meadow-00b30ae00-42.eastasia.3.azurestaticapps.net'
};
function fixture(ids = '') {
  const calls = [];
  return {calls, gh(args) { calls.push(args); return args.includes('--paginate') ? ids : '{}'; }};
}
const body = args => args[args.indexOf('-f') + 1].slice('body='.length);

test('posts one marked comment with the stable preview origin', () => {
  const {gh, calls} = fixture();
  assert.equal(previewComment(env, gh), 'Posted preview comment');
  assert.match(calls[0].at(-1), /github-actions\[bot\]/);
  assert.deepEqual(calls[1].slice(0, 4), ['api', '--method', 'POST', 'repos/amitrathi2040/devudrive/issues/42/comments']);
  assert(body(calls[1]).startsWith(`${MARKER}\n**Preview:** ${env.PREVIEW_URL}/`));
  assert(body(calls[1]).includes(env.HEAD_SHA));
});

test('later pushes and closing edit the existing comment instead of adding more', () => {
  const push = fixture('99\n');
  previewComment(env, push.gh);
  assert.deepEqual(push.calls[1].slice(0, 4), ['api', '--method', 'PATCH', 'repos/amitrathi2040/devudrive/issues/comments/99']);
  const close = fixture('99\n');
  previewComment({...env, PREVIEW_STATE: 'closed', PREVIEW_URL: ''}, close.gh);
  assert.match(body(close.calls[1]), /Preview closed/);
  assert(!body(close.calls[1]).includes('azurestaticapps'));
});

test('closing a PR that never had a preview posts nothing', () => {
  const {gh, calls} = fixture();
  assert.equal(previewComment({...env, PREVIEW_STATE: 'closed'}, gh), 'No preview comment to update');
  assert.equal(calls.length, 1);
});

test('rejects non-Azure or malformed preview addresses before calling GitHub', () => {
  for (const url of ['http://x.azurestaticapps.net', 'https://evil.example/', 'https://x.azurestaticapps.net.evil.example', '']) {
    const {gh, calls} = fixture();
    assert.throws(() => previewComment({...env, PREVIEW_URL: url}, gh), /Azure Static Web Apps/);
    assert.equal(calls.length, 0);
  }
});
