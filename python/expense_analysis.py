"""
Financial analysis script for cleaned Kaggle expenses data.

Computes totals, monthly income/expenses/net savings, category summaries, and
account summaries grouped explicitly by currency (never mixing raw currencies)
while preserving dataset-provided INR equivalents separately.
"""

from __future__ import annotations

from pathlib import Path
from typing import Dict

import numpy as np
import pandas as pd

from data_cleaning import DEFAULT_INPUT_CSV, DEFAULT_OUTPUT_DIR, clean_expenses_dataset


def generate_summaries(
    cleaned_df: pd.DataFrame,
    output_dir: Path = DEFAULT_OUTPUT_DIR,
) -> Dict[str, pd.DataFrame]:
    """Compute monthly, category, and account summaries and export CSV reports."""
    output_dir.mkdir(parents=True, exist_ok=True)
    df = cleaned_df.copy()

    df["income_amount"] = np.where(df["transaction_type"] == "INCOME", df["amount"], 0.0)
    df["expense_amount"] = np.where(df["transaction_type"] == "EXPENSE", df["amount"], 0.0)
    df["income_inr_equiv"] = np.where(
        df["transaction_type"] == "INCOME", df["inr_equivalent"], 0.0
    )
    df["expense_inr_equiv"] = np.where(
        df["transaction_type"] == "EXPENSE", df["inr_equivalent"], 0.0
    )
    df["is_income"] = (df["transaction_type"] == "INCOME").astype(int)
    df["is_expense"] = (df["transaction_type"] == "EXPENSE").astype(int)

    # 1. Monthly Summary (explicitly grouped by year_month and currency)
    monthly_summary = (
        df.groupby(["year_month", "currency"], as_index=False)
        .agg(
            monthly_income=("income_amount", "sum"),
            monthly_expenses=("expense_amount", "sum"),
            monthly_income_inr_equiv=("income_inr_equiv", "sum"),
            monthly_expenses_inr_equiv=("expense_inr_equiv", "sum"),
            income_transactions=("is_income", "sum"),
            expense_transactions=("is_expense", "sum"),
            total_transactions=("clean_row_id", "count"),
        )
        .sort_values(["year_month", "currency"])
    )
    monthly_summary["net_savings"] = (
        monthly_summary["monthly_income"] - monthly_summary["monthly_expenses"]
    ).round(2)
    monthly_summary["net_savings_inr_equiv"] = (
        monthly_summary["monthly_income_inr_equiv"]
        - monthly_summary["monthly_expenses_inr_equiv"]
    ).round(2)
    for col in (
        "monthly_income",
        "monthly_expenses",
        "monthly_income_inr_equiv",
        "monthly_expenses_inr_equiv",
    ):
        monthly_summary[col] = monthly_summary[col].round(2)

    # 2. Category Summary (grouped by category, transaction_type, currency)
    category_summary = (
        df.groupby(["category", "transaction_type", "currency"], as_index=False)
        .agg(
            total_amount=("amount", "sum"),
            total_inr_equiv=("inr_equivalent", "sum"),
            average_amount=("amount", "mean"),
            transaction_count=("clean_row_id", "count"),
        )
        .sort_values(["transaction_type", "total_inr_equiv"], ascending=[True, False])
    )
    for col in ("total_amount", "total_inr_equiv", "average_amount"):
        category_summary[col] = category_summary[col].round(2)

    # 3. Account Summary (grouped by account, currency)
    account_summary = (
        df.groupby(["account", "currency"], as_index=False)
        .agg(
            total_income=("income_amount", "sum"),
            total_expenses=("expense_amount", "sum"),
            total_income_inr_equiv=("income_inr_equiv", "sum"),
            total_expenses_inr_equiv=("expense_inr_equiv", "sum"),
            transaction_count=("clean_row_id", "count"),
        )
        .sort_values(["total_expenses_inr_equiv"], ascending=False)
    )
    account_summary["net_flow"] = (
        account_summary["total_income"] - account_summary["total_expenses"]
    ).round(2)
    for col in (
        "total_income",
        "total_expenses",
        "total_income_inr_equiv",
        "total_expenses_inr_equiv",
    ):
        account_summary[col] = account_summary[col].round(2)

    # 4. Overall currency-aware KPI breakdown (printed to console)
    overall_by_currency = (
        df.groupby("currency", as_index=False)
        .agg(
            total_income=("income_amount", "sum"),
            total_expenses=("expense_amount", "sum"),
            total_income_inr_equiv=("income_inr_equiv", "sum"),
            total_expenses_inr_equiv=("expense_inr_equiv", "sum"),
            transaction_count=("clean_row_id", "count"),
        )
    )
    overall_by_currency["net_savings"] = (
        overall_by_currency["total_income"] - overall_by_currency["total_expenses"]
    ).round(2)
    overall_by_currency["net_savings_inr_equiv"] = (
        overall_by_currency["total_income_inr_equiv"]
        - overall_by_currency["total_expenses_inr_equiv"]
    ).round(2)

    monthly_summary.to_csv(output_dir / "monthly_summary.csv", index=False)
    category_summary.to_csv(output_dir / "category_summary.csv", index=False)
    account_summary.to_csv(output_dir / "account_summary.csv", index=False)

    return {
        "monthly_summary": monthly_summary,
        "category_summary": category_summary,
        "account_summary": account_summary,
        "overall_by_currency": overall_by_currency,
    }


def run_analysis(
    input_csv: Path = DEFAULT_INPUT_CSV,
    output_dir: Path = DEFAULT_OUTPUT_DIR,
) -> Dict[str, pd.DataFrame]:
    """Run cleaning if needed and produce all financial summary CSVs."""
    cleaned_path = output_dir / "cleaned_transactions.csv"
    if input_csv.exists():
        cleaned_df, _ = clean_expenses_dataset(input_csv=input_csv, output_dir=output_dir)
    elif cleaned_path.exists():
        cleaned_df = pd.read_csv(cleaned_path)
    else:
        raise FileNotFoundError(f"Neither {input_csv} nor {cleaned_path} exists.")

    return generate_summaries(cleaned_df, output_dir=output_dir)


if __name__ == "__main__":
    results = run_analysis()
    print("=== OVERALL SUMMARY BY CURRENCY ===")
    print(results["overall_by_currency"].to_string(index=False))
    print("\n=== MONTHLY SUMMARY ===")
    print(results["monthly_summary"].to_string(index=False))
    print("\n=== CATEGORY SUMMARY ===")
    print(results["category_summary"].to_string(index=False))
    print("\n=== ACCOUNT SUMMARY ===")
    print(results["account_summary"].to_string(index=False))
