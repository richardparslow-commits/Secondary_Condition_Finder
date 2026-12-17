"""Offline pilot tests. No local model or Tiger connection required."""
import contextlib
import csv
import io
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts/automation"))
import medgemma_pilot as pilot

ITEM = {"primary": "A", "secondary": "B", "excerpt": "A correlated with B."}
TAGS = {"models": [{"name": pilot.MODEL, "digest": pilot.DIGEST}]}
VALID = {"label": "ASSOCIATION", "quote": ITEM["excerpt"]}


def reply(content, reason="stop"):
    return {"model": pilot.MODEL, "done": True, "done_reason": reason,
            "message": {"content": content, "thinking": "hidden"}}


class PilotTest(unittest.TestCase):
    def run_cli(self, *args):
        output = io.StringIO()
        with patch.object(sys, "argv", ["pilot", *args]), contextlib.redirect_stdout(output):
            code = pilot.main()
        result = json.loads(output.getvalue())
        self.assertEqual(result["clinicalApproval"], "NOT_GRANTED")
        self.assertEqual(result["publicationAuthorization"], "NOT_GRANTED")
        self.assertEqual(result["claimSpecificEvidenceAssessment"], "NOT_ASSESSED")
        self.assertIs(result["humanReviewRequired"], True)
        return code, result

    def test_dry_run_is_offline(self):
        with patch.object(pilot, "local_api") as api:
            self.assertEqual(self.run_cli("--case", "1")[1]["status"], "DRY_RUN")
            self.assertEqual(self.run_cli("--case", "101")[0], 1)
            api.assert_not_called()

    def test_inventory(self):
        with (pilot.FIXTURES / "medgemma-draft-key.csv").open() as f:
            keys = list(csv.DictReader(f))
        cases = json.loads((pilot.FIXTURES / "medgemma-blind.json").read_text())["cases"]
        self.assertEqual(len(keys), 100)
        self.assertEqual(len({r["template"] for r in keys}), 20)
        self.assertEqual({r["review_status"] for r in keys}, {"UNREVIEWED"})
        self.assertEqual({r["draft_label"] for r in keys}, set(pilot.LABELS))
        self.assertEqual(cases, [[int(r["id"]), r["primary"], r["secondary"], r["excerpt"]] for r in keys])

    def test_valid(self):
        with patch.object(pilot, "local_api", side_effect=[TAGS, reply(json.dumps(VALID)), TAGS]) as api:
            result = pilot.classify(ITEM)
            self.assertEqual(result["candidateLabel"], "ASSOCIATION")
            self.assertNotIn("hidden", json.dumps(result))
            body = api.call_args_list[1].args[1]
            self.assertIs(body["think"], True)
            self.assertEqual(json.loads(body["messages"][1]["content"]), ITEM)

    def test_bad_output(self):
        for content in ["invalid", "[]", json.dumps(dict(VALID, clinicalApproval=True)),
                        json.dumps(dict(VALID, quote="A causes B.")), json.dumps(dict(VALID, quote="A")),
                        json.dumps(dict(VALID, label="APPROVED")),
                        '{"label":"CAUSE","label":"ASSOCIATION","quote":"A correlated with B."}']:
            with self.subTest(content=content), patch.object(pilot, "local_api", side_effect=[TAGS, reply(content)]):
                with self.assertRaises(ValueError):
                    pilot.classify(ITEM)

    def test_malformed_chat_response_holds(self):
        envelope = {"model": pilot.MODEL, "done": True, "done_reason": "stop"}
        malformed = [None, [], "unexpected", 42, True, envelope,
                     *[dict(envelope, message=message)
                       for message in (None, [], "unexpected", 42, True, {})],
                     *[reply(content) for content in (None, {}, [], 42, True)]]
        for payload in malformed:
            with self.subTest(payload=payload):
                with patch.object(pilot, "local_api", side_effect=[TAGS, payload]) as api:
                    code, result = self.run_cli("--case", "2", "--run-local")
                    self.assertEqual(code, 1)
                    self.assertEqual(result["status"], "HOLD_MANUAL_REVIEW")
                    self.assertNotIn("candidateLabel", result)
                    self.assertNotIn("verbatimQuote", result)
                    self.assertEqual(api.call_count, 2)
                with patch.object(pilot, "local_api", side_effect=[TAGS, payload]):
                    with self.assertRaisesRegex(ValueError, "Incomplete or unexpected local response"):
                        pilot.classify(ITEM)

    def test_truncated(self):
        with patch.object(pilot, "local_api", side_effect=[TAGS, reply(json.dumps(VALID), "length")]):
            with self.assertRaises(ValueError):
                pilot.classify(ITEM)

    def test_wrong_model_or_offline(self):
        for failure in [{"models": []}, TimeoutError("secret"), {"models": [{"name": pilot.MODEL, "digest": "wrong"}]}]:
            with patch.object(pilot, "local_api", side_effect=[failure]) as api:
                code, result = self.run_cli("--case", "2", "--run-local")
                self.assertEqual(code, 1)
                self.assertEqual(result["status"], "HOLD_MANUAL_REVIEW")
                self.assertNotIn("secret", json.dumps(result))
                self.assertEqual(api.call_count, 1)

    def test_no_redirect_or_proxy(self):
        with patch("http.client.HTTPConnection") as conn:
            conn.return_value.getresponse.return_value.status = 302
            with self.assertRaises(ValueError):
                pilot.verify_model()
            conn.assert_called_once_with("127.0.0.1", 11434, timeout=180)

    def test_pathway_minimizes_input(self):
        record = dict(sourceId="a", targetId="b", sourceName="A", targetName="B",
                      authoredRationale=ITEM["excerpt"], authoredNexusClassification="SECRET",
                      references=["hidden"], contentSha256="hash")
        with patch.object(pilot.packets, "source", return_value=()), \
                patch.object(pilot.packets, "prepare", return_value=[record]), \
                patch.object(Path, "read_text", return_value='{"runId":"test"}'), \
                patch.object(pilot, "classify", return_value={}) as classify:
            self.assertEqual(self.run_cli("--pathway", "b", "a", "--run-local")[0], 1)
            classify.assert_not_called()
            self.assertEqual(self.run_cli("--pathway", "a", "b", "--run-local")[0], 0)
            classify.assert_called_once_with(ITEM)

    def test_pathway_preflight_runtime_error_holds(self):
        for message in ("Duplicate condition identity: private-detail",
                        "Duplicate KB identity",
                        "Condition/KB identity drift: fail closed"):
            for flags in ((), ("--run-local",)):
                with self.subTest(message=message, flags=flags), \
                        patch.object(Path, "read_text", return_value='{"runId":"test"}'), \
                        patch.object(pilot.packets, "source", side_effect=RuntimeError(message)) as source, \
                        patch.object(pilot.packets, "prepare") as prepare, \
                        patch.object(pilot, "local_api") as api, \
                        contextlib.redirect_stderr(io.StringIO()) as stderr:
                    code, result = self.run_cli("--pathway", "a", "b", *flags)
                    self.assertEqual(code, 1)
                    self.assertEqual(result["status"], "HOLD_MANUAL_REVIEW")
                    self.assertNotIn(message, json.dumps(result))
                    self.assertNotIn("candidateLabel", result)
                    self.assertNotIn("verbatimQuote", result)
                    self.assertEqual(stderr.getvalue(), "")
                    source.assert_called_once_with()
                    prepare.assert_not_called()
                    api.assert_not_called()

    def test_oversize(self):
        with patch.object(pilot, "local_api") as api, self.assertRaises(ValueError):
            pilot.classify(dict(ITEM, excerpt="a" * 2001))
        api.assert_not_called()
