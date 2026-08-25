-- db/refund-triggers.sql
-- Append-only enforcement for refund_audit_events, mirroring db/triggers.sql.
-- The refunds app makes the same guarantee the KYC app makes, by the same
-- mechanism and for the same reason: any UPDATE or DELETE against an existing
-- refund audit row aborts, whoever issues it and however it reaches the file.
--
-- Applied by db/apply-triggers.ts, which then counts both triggers in
-- sqlite_master and throws when the count is wrong.

DROP TRIGGER IF EXISTS refund_audit_events_no_update;
DROP TRIGGER IF EXISTS refund_audit_events_no_delete;

CREATE TRIGGER refund_audit_events_no_update
BEFORE UPDATE ON refund_audit_events
BEGIN
  SELECT RAISE(ABORT, 'refund_audit_events is append-only: UPDATE is not permitted');
END;

CREATE TRIGGER refund_audit_events_no_delete
BEFORE DELETE ON refund_audit_events
BEGIN
  SELECT RAISE(ABORT, 'refund_audit_events is append-only: DELETE is not permitted');
END;
