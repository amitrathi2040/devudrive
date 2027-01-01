"""Exercise the deployed release-train observer without contacting GitHub or Slack."""

import io
import os
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
import textwrap
import unittest
from unittest.mock import patch


REPO = "amitrathi2040/devudrive"
CONFIG = {
    "branch": "main", "events": ["push", "workflow_dispatch", "schedule"],
    "deployments": [{"path": ".github/workflows/site.yml", "job": "production",
                     "target": "DevuDrive production"}],
    "slack_channel": "C0D12RR6BTR",
}
WORKFLOW = Path(__file__).resolve().parents[1] / ".github/workflows/release-slack.yml"
SOURCE = WORKFLOW.read_text().split("python3 - <<'PY'\n", 1)[1].rsplit("\n          PY", 1)[0]
REPORTER = {}
exec(compile(textwrap.dedent(SOURCE), str(WORKFLOW), "exec"), REPORTER)


class FakeClient:
    def __init__(self, jobs):
        self.job_list, self.writes = jobs, []

    def jobs(self, repo, run_id, attempt):
        assert (repo, run_id, attempt) == (REPO, 53, 2)
        return self.job_list

    def runs(self, repo, branch):
        return []

    def job_log(self, repo, job_id):
        return None

    def slack(self, method, payload=None, query=None):
        if method == "conversations.history":
            return {"ok": True, "messages": []}
        self.writes.append((method, payload))
        return {"ok": True, "ts": "1.2"}


class ReleaseSlackTests(unittest.TestCase):
    def event(self, action="completed", conclusion="success", source="push"):
        return {
            "action": action, "repository": {"full_name": REPO},
            "workflow_run": {
                "head_repository": {"full_name": REPO}, "head_branch": "main",
                "event": source, "path": ".github/workflows/site.yml",
                "id": 53, "run_attempt": 2, "head_sha": "a" * 40,
                "status": action, "conclusion": conclusion, "display_title": "Ship it",
                "run_started_at": "2027-01-01T10:00:00Z", "updated_at": "2027-01-01T10:02:00Z",
                "triggering_actor": {"login": "amitrathi2040"},
            },
        }

    def test_missing_configuration_fails_visibly_without_claiming_delivery(self):
        with patch.dict(os.environ, {}, clear=True), redirect_stdout(io.StringIO()) as output, \
                redirect_stderr(io.StringIO()) as errors:
            self.assertEqual(REPORTER["main"](), 1)
        self.assertNotIn("confirmed", output.getvalue())
        self.assertIn("Release notification failed", errors.getvalue())

    def test_pr_runs_never_post(self):
        self.assertIsNone(REPORTER["handle"](self.event(source="pull_request"), REPO, CONFIG, None))

    def test_one_card_per_attempt_with_the_deployment_jobs_outcome(self):
        cases = [
            ("failure", {"refresh": "failure", "production": "success"}, "✅ amitrathi2040 released devudrive (aaaaaaa) to production in 2m 0s"),
            ("failure", {"check": "success", "python-tests": "failure", "production": "skipped"},
             "was blocked before deploying"),
            ("failure", {"production": "failure"}, "failed after 2m 0s"),
            ("cancelled", {"production": "cancelled"}, "was cancelled"),
            ("success", {"release": "success"}, "deployment unconfirmed"),
        ]
        for pipeline, jobs, expected in cases:
            with self.subTest(pipeline=pipeline, jobs=jobs):
                client = FakeClient([{"name": name, "status": "completed", "conclusion": result}
                                     for name, result in jobs.items()])
                REPORTER["handle"](self.event(conclusion=pipeline, source="schedule"), REPO, CONFIG, client)
                (method, payload), = client.writes
                self.assertEqual(method, "chat.postMessage")
                self.assertIn(expected, payload["text"])
                self.assertEqual(payload["metadata"]["event_payload"],
                                 {"repo": REPO, "run_id": 53, "attempt": 2})
