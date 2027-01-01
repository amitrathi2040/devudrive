"""Exercise the deployed observer without contacting GitHub or Slack."""

import io
import os
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
import textwrap
import unittest
from unittest.mock import Mock, patch


REPO = "amitrathi2040/devudrive"
CONFIG = {
    "branch": "main", "events": ["push", "workflow_dispatch", "schedule"],
    "deployments": [{"path": ".github/workflows/site.yml", "job": "production", "target": "DevuDrive production"}],
}
WORKFLOW = Path(__file__).resolve().parents[1] / ".github/workflows/release-slack.yml"
SOURCE = WORKFLOW.read_text().split("python3 - <<'PY'\n", 1)[1].rsplit("\n          PY", 1)[0]
REPORTER = {}
exec(compile(textwrap.dedent(SOURCE), str(WORKFLOW), "exec"), REPORTER)


class ReleaseSlackTests(unittest.TestCase):
    def event(self, action="completed", conclusion="success", source="push"):
        return {
            "action": action, "repository": {"full_name": REPO},
            "workflow_run": {
                "head_repository": {"full_name": REPO}, "head_branch": "main",
                "event": source, "path": ".github/workflows/site.yml",
                "id": 53, "run_attempt": 2, "head_sha": "a" * 40,
                "status": action, "conclusion": conclusion,
            },
        }

    def test_missing_configuration_fails_visibly_without_claiming_delivery(self):
        with patch.dict(os.environ, {}, clear=True), redirect_stdout(io.StringIO()) as output, \
                redirect_stderr(io.StringIO()) as errors:
            self.assertEqual(REPORTER["main"](), 1)
        self.assertNotIn("confirmed", output.getvalue())
        self.assertIn("Release notification failed", errors.getvalue())

    def test_start_and_preview_do_not_query_job_api(self):
        client = Mock()
        for source in CONFIG["events"]:
            message = REPORTER["payload_for"](self.event("in_progress", source=source), REPO, CONFIG, client)["text"]
            self.assertIn("Release kicked off", message)
            self.assertIn("Commit: aaaaaaaaaaaa | Attempt: 2", message)
            self.assertIn(f"https://github.com/{REPO}/actions/runs/53/attempts/2", message)
        self.assertIsNone(REPORTER["payload_for"](self.event(source="pull_request"), REPO, CONFIG, client))
        client.jobs.assert_not_called()

    def test_outcomes_are_from_the_correct_attempt(self):
        cases = [
            ("failure", {"refresh": "failure", "production": "success"}, "Deployment succeeded"),
            ("failure", {"check": "success", "python-tests": "failure", "production": "skipped"},
             "Release blocked before deployment"),
            ("success", {"production": "skipped"}, "Deployment not run"),
            ("failure", {"production": "failure"}, "Deployment job failed"),
            ("cancelled", {"production": "cancelled"}, "Deployment cancelled"),
            ("action_required", {}, "No jobs ran in this attempt"),
            ("success", {"release": "success"}, "Deployment outcome unconfirmed"),
        ]
        for pipeline, jobs, expected in cases:
            with self.subTest(pipeline=pipeline, jobs=jobs):
                client = Mock()
                client.jobs.return_value = [{"name": name, "conclusion": result} for name, result in jobs.items()]
                event = self.event(conclusion=pipeline, source="schedule")
                self.assertIn(expected, REPORTER["payload_for"](event, REPO, CONFIG, client)["text"])
                client.jobs.assert_called_once_with(REPO, 53, 2)
