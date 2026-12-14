"""
Data cleaning and validation pipeline for Kaggle My Expenses Data CSV.

Safely handles duplicate column headers (e.g., two 'Account' and two 'Note' columns),
mixed month-first date formats, missing values, explicit currency preservation, and
duplicate-row flagging without inventing any financial totals.
"""

from __future__ import annotations

import csv
from collections import Counter
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_INPUT_CSV = BASE_DIR / "data" / "kaggle_expenses.csv"
DEFAULT_OUTPUT_DIR = BASE_DIR / "data" / "processed"

DATE_FORMATS = (
    "%m-%d-%Y %H:%M",
    "%m/%d/%Y %H:%M",
    "%m-%d-%Y %H:%M:%S",
    "%m/%d/%Y %H:%M:%S",
    "%Y-%m-%d %H:%M:%S",
    "%Y-%m-%d",
    "%m-%d-%Y",
    "%m/%d/%Y",
)


def inspect_raw_headers(csv_path: Path) -> Tuple[List[str], Dict[str, int]]:
    """Read raw CSV header row directly to detect exact order and duplicate column names."""
    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.reader(handle)
        raw_headers = [col.strip() for col in next(reader)]

    counts = Counter(raw_headers)
    duplicates = {name: count for name, count in counts.items() if count > 1}
    return raw_headers, duplicates


def load_raw_csv_safely(csv_path: Path) -> Tuple[pd.DataFrame, List[str], Dict[str, int]]:
    """
    Load the CSV using positional column names so duplicate header names never collide.

    Expected Kaggle schema (11 columns):
      0: Date
      1: Account (account name)
      2: Category
      3: Subcategory
      4: Note (primary description)
      5: INR (dataset INR value)
      6: Income/Expense
      7: Note (secondary note)
      8: Amount (original currency amount)
      9: Currency
     10: Account (duplicate numeric column in Kaggle export)
    """
    raw_headers, duplicates = inspect_raw_headers(csv_path)

    # Disambiguate duplicate header names positionally (e.g., Note -> Note_1, Note_2)
    seen: Dict[str, int] = {}
    disambiguated: List[str] = []
    for col in raw_headers:
        seen[col] = seen.get(col, 0) + 1
        if Counter(raw_headers)[col] > 1:
            disambiguated.append(f"{col}_{seen[col]}")
        else:
            disambiguated.append(col)

    df = pd.read_csv(
        csv_path,
        skiprows=1,
        names=disambiguated,
        dtype=str,
        keep_default_na=False,
    )
    return df, raw_headers, duplicates


def parse_mixed_date(value: str) -> pd.Timestamp:
    """Parse mixed month-first date/time formats explicitly; return NaT if unparseable."""
    text = str(value).strip()
    if not text:
        return pd.NaT

    for fmt in DATE_FORMATS:
        try:
            return pd.to_datetime(text, format=fmt)
        except (ValueError, TypeError):
            continue

    return pd.to_datetime(text, errors="coerce")


def standardize_transaction_type(value: str) -> str | None:
    """Normalize Income/Expense strings into INCOME or EXPENSE; return None if invalid."""
    normalized = str(value).strip().upper()
    if normalized in {"INCOME", "IN", "CREDIT"}:
        return "INCOME"
    if normalized in {"EXPENSE", "EXPENSES", "OUT", "DEBIT"}:
        return "EXPENSE"
    return None


def clean_expenses_dataset(
    input_csv: Path = DEFAULT_INPUT_CSV,
    output_dir: Path = DEFAULT_OUTPUT_DIR,
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """Clean, validate, and export cleaned_transactions.csv and validation_report.csv."""
    if not input_csv.exists():
        raise FileNotFoundError(f"Input dataset not found: {input_csv}")

    output_dir.mkdir(parents=True, exist_ok=True)
    raw_df, raw_headers, duplicate_headers = load_raw_csv_safely(input_csv)
    total_raw_rows = int(len(raw_df))

    # Map columns explicitly from disambiguated positional headers
    account_col = "Account_1" if "Account_1" in raw_df.columns else "Account"
    note_primary_col = "Note_1" if "Note_1" in raw_df.columns else "Note"
    note_secondary_col = "Note_2" if "Note_2" in raw_df.columns else None

    working = pd.DataFrame()
    working["transaction_date"] = raw_df["Date"].apply(parse_mixed_date)
    working["account"] = raw_df[account_col].astype(str).str.strip()
    working["category"] = raw_df["Category"].astype(str).str.strip()
    working["subcategory_raw"] = raw_df["Subcategory"].astype(str).str.strip()
    working["primary_note_raw"] = raw_df[note_primary_col].astype(str).str.strip()
    working["secondary_note"] = (
        raw_df[note_secondary_col].astype(str).str.strip() if note_secondary_col else ""
    )
    working["transaction_type"] = raw_df["Income/Expense"].apply(standardize_transaction_type)
    working["amount"] = pd.to_numeric(raw_df["Amount"], errors="coerce")
    working["inr_equivalent"] = pd.to_numeric(raw_df["INR"], errors="coerce")
    working["currency"] = (
        raw_df["Currency"].astype(str).str.strip().str.upper().replace({"": "UNKNOWN"})
    )

    # Validation counts before dropping critical invalid rows
    invalid_dates = int(working["transaction_date"].isna().sum())
    invalid_amounts = int((working["amount"].isna() | (working["amount"] <= 0)).sum())
    invalid_inr = int(
        (working["inr_equivalent"].isna() | (working["inr_equivalent"] <= 0)).sum()
    )
    invalid_types = int(working["transaction_type"].isna().sum())

    valid_mask = (
        working["transaction_date"].notna()
        & working["amount"].notna()
        & (working["amount"] > 0)
        & working["inr_equivalent"].notna()
        & (working["inr_equivalent"] > 0)
        & working["transaction_type"].notna()
    )

    cleaned = working.loc[valid_mask].copy()
    dropped_rows = total_raw_rows - int(len(cleaned))

    # Impute missing non-critical fields safely
    cleaned["account"] = cleaned["account"].replace({"": "Unknown Account"})
    cleaned["category"] = cleaned["category"].replace({"": "Other"})

    missing_subcat_count = int((cleaned["subcategory_raw"] == "").sum())
    cleaned["subcategory"] = cleaned["subcategory_raw"].replace({"": "General"})

    missing_note_count = int((cleaned["primary_note_raw"] == "").sum())
    fallback_desc = (
        cleaned["category"] + " " + cleaned["transaction_type"].str.lower()
    )
    cleaned["description"] = np.where(
        cleaned["primary_note_raw"] == "",
        fallback_desc,
        cleaned["primary_note_raw"],
    )

    secondary_note_populated = int((cleaned["secondary_note"] != "").sum())

    # Identify exact duplicate transactions for review without silently discarding valid entries
    dup_subset = [
        "transaction_date",
        "account",
        "category",
        "description",
        "transaction_type",
        "amount",
        "currency",
    ]
    cleaned["is_potential_duplicate"] = cleaned.duplicated(subset=dup_subset, keep="first")
    potential_duplicates = int(cleaned["is_potential_duplicate"].sum())

    # Time helper columns
    cleaned["year"] = cleaned["transaction_date"].dt.year.astype(int)
    cleaned["month"] = cleaned["transaction_date"].dt.month.astype(int)
    cleaned["year_month"] = cleaned["transaction_date"].dt.strftime("%Y-%m")
    cleaned["transaction_date"] = cleaned["transaction_date"].dt.strftime("%Y-%m-%d %H:%M:%S")
    cleaned["notes"] = cleaned["secondary_note"]

    cleaned.insert(0, "clean_row_id", range(1, len(cleaned) + 1))

    final_columns = [
        "clean_row_id",
        "transaction_date",
        "year",
        "month",
        "year_month",
        "account",
        "category",
        "subcategory",
        "description",
        "transaction_type",
        "amount",
        "currency",
        "inr_equivalent",
        "notes",
        "is_potential_duplicate",
    ]
    cleaned = cleaned[final_columns]

    currency_dist = cleaned["currency"].value_counts().to_dict()
    report_rows = [
        ("raw_header_columns", len(raw_headers), ", ".join(raw_headers)),
        ("duplicate_header_names", len(duplicate_headers), str(duplicate_headers)),
        ("total_raw_rows", total_raw_rows, "Input CSV data rows"),
        ("valid_cleaned_rows", len(cleaned), "Rows passing date, amount, and type validation"),
        ("dropped_invalid_rows", dropped_rows, "Rows dropped due to invalid critical fields"),
        ("invalid_dates", invalid_dates, "Unparseable transaction dates"),
        ("invalid_amounts", invalid_amounts, "Non-numeric or non-positive amounts"),
        ("invalid_inr_equivalents", invalid_inr, "Non-numeric or non-positive INR equivalents"),
        ("invalid_transaction_types", invalid_types, "Types outside INCOME / EXPENSE"),
        ("missing_subcategory_imputed", missing_subcat_count, "Imputed as 'General'"),
        ("missing_primary_note_imputed", missing_note_count, "Generated fallback description from category/type"),
        ("secondary_note_populated", secondary_note_populated, "Rows with non-empty duplicate Note column"),
        (
            "currencies_detected",
            len(currency_dist),
            f"Distribution: {currency_dist}. Policy: preserve original currency & keep dataset INR column separately.",
        ),
        ("potential_duplicate_rows_flagged", potential_duplicates, "Flagged via is_potential_duplicate=True for review"),
    ]
    validation_df = pd.DataFrame(report_rows, columns=["metric", "value", "details"])

    cleaned.to_csv(output_dir / "cleaned_transactions.csv", index=False)
    validation_df.to_csv(output_dir / "validation_report.csv", index=False)

    return cleaned, validation_df


if __name__ == "__main__":
    cleaned_df, report_df = clean_expenses_dataset()
    print(f"Cleaned rows written: {len(cleaned_df)}")
    print(report_df.to_string(index=False))
