# Client deletion safety

Remove the permanent-delete action from the client screen, hook and service. Show a protection indicator instead. No archive field, migration, database write, or rule deployment is introduced. Existing records and references remain visible. This intentionally defers archive functionality until its schema and reference behavior are approved. Validate typecheck/build and manually check the candidate UI before moving any alias. This change alone does not prevent direct API deletion under older deployed rules.
