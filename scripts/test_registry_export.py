"""Regression tests for public registry labels and private value redaction."""

from pathlib import Path
import runpy
import unittest


exporter = runpy.run_path(str(Path(__file__).with_name("export-registry-snapshot.py")))


class RegistryTextTests(unittest.TestCase):
    def test_engineering_names_survive_export(self):
        for slug in ("owner/iec62443-risk-assessment-checklist-reviewer",
                     "owner/task-orchestration-for-industrial-automation"):
            with self.subTest(slug=slug):
                self.assertIsNone(exporter["SENSITIVE_TEXT"].search(slug))
                self.assertEqual(exporter["public_text"](slug, 120), slug)

    def test_standalone_sensitive_values_are_still_redacted(self):
        synthetic = "sk-" + "X" * 32
        for prefix in ("", "owner/", "example ", "示例", "label=", "example-"):
            with self.subTest(prefix=prefix):
                self.assertIsNotNone(exporter["SENSITIVE_TEXT"].search(prefix + synthetic))
                text = exporter["public_text"](prefix + synthetic, 120)
                self.assertNotIn(synthetic, text)
                self.assertIn("[redacted]", text)


if __name__ == "__main__":
    unittest.main()
