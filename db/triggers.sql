-- db/triggers.sql
-- Append-only enforcement for audit_events (contracts/CONTRACT.md criterion
-- 5). The guarantee is made by the database, not by convention in the server
-- actions: any UPDATE or DELETE against an existing audit row aborts, whoever
-- issues it and however it reaches the file.
--
-- Applied by db/apply-triggers.ts, which then counts both triggers in
-- sqlite_master and throws when the count is wrong.

DROP TRIGGER IF EXISTS audit_events_no_update;
DROP TRIGGER IF EXISTS audit_events_no_delete;

CREATE TRIGGER audit_events_no_update
BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit_events is append-only: UPDATE is not permitted');
END;

CREATE TRIGGER audit_events_no_delete
BEFORE DELETE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'audit_events is append-only: DELETE is not permitted');
END;
