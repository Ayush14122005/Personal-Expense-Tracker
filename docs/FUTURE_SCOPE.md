# Future Scope & Limitations

## Current Known Limitations
1. **Local Oracle Listener Required:** Full database verification requires a running Oracle Database instance and populated `.env` file.
2. **Multi-Currency Conversion:** Multi-currency entries (`INR`, `USD`, etc.) are intentionally kept isolated and never summed blindly without an explicit exchange-rate policy.
3. **Email / Push Delivery:** Budget threshold alerts appear in-app (Smart Alerts page & Navbar bell); SMTP email or mobile push delivery is not yet integrated.
4. **Password Reset:** Self-service email-based password reset is not implemented in this release.

## Planned Future Enhancements
- **Power BI Integration:** DirectQuery / ODBC connection from Power BI Desktop to `VW_TRANSACTION_LEDGER` and `VW_MONTHLY_FINANCIAL_SUMMARY` for executive BI reporting.
- **Automated Exchange Rates:** Configurable FX conversion table (`DIM_EXCHANGE_RATES`) to consolidate multi-currency portfolios into a user's base currency.
- **Email & Push Notifications:** SMTP / web-push integration for 90% critical budget alerts and upcoming bill due dates.
- **Bank Statement Import (CSV/OFX/PDF):** Interactive browser upload wizard mapped to the Python cleaning pipeline.
- **Self-Service Password Reset & 2FA:** Tokenized email reset flow and optional TOTP two-factor authentication.
