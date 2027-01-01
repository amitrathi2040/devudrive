const assert = require('node:assert/strict');
const {test} = require('node:test');
const {publishRelease} = require('./publish-release.cjs');

const sha = 'a'.repeat(40);
const env = {
  GITHUB_REPOSITORY: 'amitrathi2040/devudrive', GITHUB_SHA: sha,
  GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'push', GITHUB_RUN_ID: '123'
};
const release = (revision, published_at, extra = {}) => ({
  tag_name: `production-${revision.repeat(40)}`, draft: false, prerelease: false,
  published_at, html_url: `https://github.com/${env.GITHUB_REPOSITORY}/releases/tag/production-${revision.repeat(40)}`,
  ...extra
});
function fixture(pages) {
  const calls = [];
  return {
    calls,
    gh(args) {
      calls.push(args);
      return args[0] === 'api' ? pages.flat().map(item => JSON.stringify(item)).join('\n') : 'https://github.com/example/release\n';
    }
  };
}
const option = (args, name) => args[args.indexOf(name) + 1];

test('first verified release targets the exact deployed SHA and explains the initial history', () => {
  const {gh, calls} = fixture([[]]);
  assert.equal(publishRelease(env, gh), 'https://github.com/example/release');
  assert.deepEqual(calls[0], ['api', 'repos/amitrathi2040/devudrive/releases?per_page=100', '--paginate',
    '--jq', '.[] | {tag_name, draft, prerelease, published_at, html_url} | @json']);
  const args = calls[1];
  assert.deepEqual(args.slice(0, 3), ['release', 'create', `production-${sha}`]);
  assert.equal(option(args, '--target'), sha);
  assert(args.includes('--latest'));
  assert(args.includes('--generate-notes'));
  assert(!args.includes('--notes-start-tag'));
  const notes = option(args, '--notes');
  assert(notes.includes(`/commit/${sha}`));
  assert(notes.includes('/actions/runs/123'));
  assert(notes.includes('earlier project history'));
});

test('uses the latest published production release across every page, ignoring drafts and unrelated tags', () => {
  const previous = release('c', '2027-01-02T00:00:00Z');
  const {gh, calls} = fixture([
    [release('b', '2027-01-01T00:00:00Z'), release('d', null, {draft: true})],
    [previous, release('e', '2027-01-03T00:00:00Z', {prerelease: true}),
      release('f', '2027-01-04T00:00:00Z', {tag_name: 'unrelated-tag'})]
  ]);
  publishRelease(env, gh);
  assert.equal(option(calls[1], '--notes-start-tag'), previous.tag_name);
  assert.match(option(calls[1], '--notes'), /since the previous published production release/);
});

test('weekly redeploys and retries do not duplicate or rewrite published notes', () => {
  const existing = release('a', '2027-01-01T00:00:00Z');
  const {gh, calls} = fixture([[existing]]);
  assert.equal(publishRelease({...env, GITHUB_EVENT_NAME: 'schedule'}, gh),
    `Release notes already published: ${existing.html_url}`);
  assert.equal(calls.length, 1);
});

test('a same-tag draft is an explicit error rather than a false publication success', () => {
  const {gh, calls} = fixture([[release('a', null, {draft: true})]]);
  assert.throws(() => publishRelease(env, gh), /not a published production release/);
  assert.equal(calls.length, 1);
});

test('API and publication failures fail the job rather than returning success', () => {
  assert.throws(() => publishRelease(env, () => { throw Error('API unavailable'); }), /API unavailable/);
  const {gh} = fixture([[]]);
  assert.throws(() => publishRelease(env, args => {
    if (args[0] === 'release') throw Error('Publication denied');
    return gh(args);
  }), /Publication denied/);
});

test('rejects PRs, non-main runs and malformed inputs before any GitHub request', () => {
  const {gh, calls} = fixture([[]]);
  for (const invalid of [
    {GITHUB_EVENT_NAME: 'pull_request'}, {GITHUB_REF: 'refs/heads/feature'},
    {GITHUB_SHA: 'main'}, {GITHUB_REPOSITORY: '../wrong/repo'}, {GITHUB_RUN_ID: ''}
  ]) assert.throws(() => publishRelease({...env, ...invalid}, gh));
  assert.equal(calls.length, 0);
});
