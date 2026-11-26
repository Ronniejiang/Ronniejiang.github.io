import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("scholar", Path(__file__).resolve().parents[1] / "scripts/update_scholar_citations.py")
scholar = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scholar)


def row(title="A Paper", count="7", estimated=False):
    marker = '<span><a class="gsc_a_am">*</a></span>' if estimated else ""
    return (f'<tr class="gsc_a_tr"><td><a class="gsc_a_at" '
            f'href="/citations?citation_for_view=NGizEIYAAAAJ:example">{title}</a></td>'
            f'<td><a class="gsc_a_ac gs_ibl">{count}</a>{marker}</td></tr>')


class CitationTests(unittest.TestCase):
    def test_matches_punctuation_and_case_without_fuzzy_matching(self):
        self.assertEqual(scholar.normalize("On-Policy Self-Distillation"), scholar.normalize("on-policy-self-distillation"))
        self.assertNotEqual(scholar.normalize("GRASP"), scholar.normalize("GRASP-2"))

    def test_counts_and_scholar_estimate_marker(self):
        article = scholar.parse_profile(row(count="1,234", estimated=True))["apaper"]
        self.assertEqual(article["count"], 1234)
        self.assertTrue(article["estimated"])
        self.assertTrue(article["url"].startswith("https://scholar.google.com/"))

    def test_indexed_paper_without_citations_is_zero(self):
        self.assertEqual(scholar.parse_profile(row(count=""))["apaper"]["count"], 0)

    def test_blocked_and_malformed_responses_do_not_become_zero(self):
        for html in ["<html>CAPTCHA</html>", row(count="N/A"), row().replace('class="gsc_a_ac gs_ibl"', 'class="missing"')]:
            with self.subTest(html=html), self.assertRaises(ValueError):
                scholar.parse_profile(html)

    def test_ambiguous_titles_do_not_silently_pick_a_count(self):
        with self.assertRaises(ValueError):
            scholar.parse_profile(row() + row(count="20"))

    def test_missing_papers_keep_old_count_and_timestamp(self):
        previous = {"papers": {"/publication/old": {"count": 8, "updated_at": "old"}}}
        with tempfile.TemporaryDirectory() as tmp:
            paths = []
            for name in ["old", "new", "matched"]:
                path = Path(tmp) / f"{name}.md"
                path.write_text(f'---\ntitle: "{name}"\npermalink: /publication/{name}\n---\n')
                paths.append(path)
            result = scholar.merge_counts(previous, {"matched": {"count": 0}}, paths, "new")
        self.assertEqual(result["papers"]["/publication/old"], previous["papers"]["/publication/old"])
        self.assertNotIn("/publication/new", result["papers"])
        self.assertEqual(result["papers"]["/publication/matched"]["count"], 0)
        self.assertEqual(result["papers"]["/publication/matched"]["updated_at"], "new")


if __name__ == "__main__":
    unittest.main()
