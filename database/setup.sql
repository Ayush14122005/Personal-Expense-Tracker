-- ============================================================================
-- Master Fresh Database Setup Script (Oracle SQL*Plus / SQLcl)
-- Run from inside the Personal_Expense_Tracker/database directory:
--   sqlplus user/pass@host:1521/XEPDB1 @setup.sql
-- ============================================================================

PROMPT [1/4] Creating tables and triggers...
@@schema.sql

PROMPT [2/4] Creating performance and uniqueness indexes...
@@indexes.sql

PROMPT [3/4] Creating analytical views and PL/SQL procedures...
@@procedures.sql

PROMPT [4/4] Seeding default global categories...
@@seed.sql

PROMPT Database setup completed successfully.
