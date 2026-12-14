"""Automated unit tests for Python data cleaning and financial analysis pipeline."""

from pathlib import Path
import sys
import unittest
import tempfile

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))

from data_cleaning import clean_expenses_dataset, parse_mixed_date, standardize_transaction_type
from expense_analysis import generate_summaries, run_analysis


class TestExpensePipeline(unittest.TestCase):
    def test_mixed_date_parsing_uses_month_first(self):
        dt1 = parse_mixed_date("03-02-2022 10:11")
        dt2 = parse_mixed_date("2/28/2022 11:56")
        self.assertEqual(dt1.strftime("%Y-%m-%d %H:%M"), "2022-03-02 10:11")
        self.assertEqual(dt2.strftime("%Y-%m-%d %H:%M"), "2022-02-28 11:56")
        self.assertTrue(pd.isna(parse_mixed_date("not-a-date")))

    def test_standardize_transaction_type(self):
        self.assertEqual(standardize_transaction_type("Income"), "INCOME")
        self.assertEqual(standardize_transaction_type(" expense "), "EXPENSE")
        self.assertIsNone(standardize_transaction_type("Transfer"))

    def test_duplicate_columns_and_currency_isolation(self):
        csv_content = (
            "Date,Account,Category,Subcategory,Note,INR,Income/Expense,Note,Amount,Currency,Account\n"
            "03-02-2022 10:11,CUB - online payment,Food,,Brownie,50,Expense,,50,INR,50\n"
            "03-01-2022 18:21,CUB - online payment,Other,,From dad,500,Income,,500,INR,500\n"
            "12-08-2021 14:15,Cash,Food,,5 star,1120.72,Expense,,15,USD,15\n"
            "bad-date,Cash,Food,,Broken,10,Expense,,10,INR,10\n"
            "03-01-2022 12:00,Cash,Food,,Negative,-5,Expense,,-5,INR,-5\n"
        )
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_path = Path(tmpdir)
            raw_csv = tmp_path / "sample.csv"
            out_dir = tmp_path / "processed"
            raw_csv.write_text(csv_content, encoding="utf-8")

            cleaned, report = clean_expenses_dataset(raw_csv, out_dir)
            self.assertEqual(len(cleaned), 3)
            self.assertEqual(cleaned.iloc[0]["account"], "CUB - online payment")
            self.assertEqual(cleaned.iloc[0]["description"], "Brownie")
            self.assertEqual(cleaned.iloc[2]["currency"], "USD")
            self.assertEqual(float(cleaned.iloc[2]["amount"]), 15.0)
            self.assertEqual(float(cleaned.iloc[2]["inr_equivalent"]), 1120.72)

            metrics = dict(zip(report["metric"], report["value"]))
            self.assertEqual(metrics["duplicate_header_names"], 2)
            self.assertEqual(metrics["dropped_invalid_rows"], 2)

            summaries = generate_summaries(cleaned, out_dir)
            overall = summaries["overall_by_currency"].set_index("currency")
            self.assertEqual(float(overall.loc["INR", "total_income"]), 500.0)
            self.assertEqual(float(overall.loc["INR", "total_expenses"]), 50.0)
            self.assertEqual(float(overall.loc["INR", "net_savings"]), 450.0)
            self.assertEqual(float(overall.loc["USD", "total_expenses"]), 15.0)

    def test_actual_kaggle_dataset_executes_cleanly(self):
        summaries = run_analysis()
        self.assertGreater(len(summaries["monthly_summary"]), 0)
        self.assertGreater(len(summaries["category_summary"]), 0)
        self.assertGreater(len(summaries["account_summary"]), 0)


if __name__ == "__main__":
    unittest.main()
