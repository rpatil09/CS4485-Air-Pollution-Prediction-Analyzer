"""Regression: an unavailable native XGBoost runtime must not prevent API imports."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app import comparison, config


class ComparisonDependencyTests(unittest.TestCase):
    def test_reader_imports_without_training_dependencies(self):
        code = '''
import builtins
original = builtins.__import__
def guarded(name, *args, **kwargs):
    if name.split('.')[0] in ('xgboost', 'pandas', 'sklearn', 'catboost', 'numpy'):
        raise AssertionError('Serving comparisons must not import ' + name)
    return original(name, *args, **kwargs)
builtins.__import__ = guarded
from app.comparison import fingerprint, read_comparison
'''
        subprocess.run([sys.executable, "-c", code], cwd=Path(__file__).resolve().parents[1], check=True)

    def test_native_import_error_gives_mac_fix(self):
        with patch("builtins.__import__", side_effect=OSError("libomp.dylib missing")):
            with self.assertRaisesRegex(RuntimeError, "brew install libomp"):
                comparison.xgboost_regressor()

    def test_missing_scores_remain_unavailable(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(config, "ARTIFACT_DIR", Path(folder)):
            result = comparison.read_comparison(1, "dataset-hash")
        self.assertFalse(result["available"])
        self.assertEqual(len(result["models"]), 4)
        self.assertTrue(all(row["test"] is None for row in result["models"]))

    def test_cached_scores_can_be_read_without_xgboost(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(config, "ARTIFACT_DIR", Path(folder)):
            expected = {"version": comparison.VERSION, "available": True, "data_hash": "abc",
                        "train_end": config.TRAIN_END, "val_end": config.VAL_END, "horizon": 1}
            (Path(folder) / "comparison_h1.json").write_text(json.dumps(expected))
            self.assertEqual(comparison.read_comparison(1, "abc"), expected)
            self.assertFalse(comparison.read_comparison(1, "changed-data")["available"])


if __name__ == "__main__":
    unittest.main()
