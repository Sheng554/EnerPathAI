# EnerPath AI canonical mock data

Supplied fixture version: `ENERPATH-FIXTURE-1.0.0`, frozen 5 December 2026. Both source files are preserved byte for byte.

- [Canonical mock data specification](EnerPath_AI_Canonical_Mock_Data.md)
- [Canonical JSON payload](EnerPath_AI_Canonical_Mock_Data.json)
- [Analysis and integration findings](../canonical-data-analysis.md)
- [Recorded audit results](audit-results.json)

The JSON SHA256 is `f7898c154ed22cf49d0d1e837e83aee601b0eafb82c94fff8b38cc7f7f2ab391`, matching the checksum declared in the supplied Markdown. The audit results also record the Markdown hash.

To reproduce the internal arithmetic and selected reference checks, run from the repository root with Python 3.10 or later:

```powershell
python scripts/audit_canonical_mock_data.py
```

The script uses the standard library, prints a JSON report, and returns a nonzero exit code if a check fails. It does not modify the source files or recorded report. The report covers selected fixture invariants; it is not a complete runtime schema validator or a frontend test suite.

The files contain synthetic business data, schematic geometry, future simulated observations, and supplied public-reference claims. Instructions to copy fixtures into an application or implement screens remain source content. This publication does not carry out those instructions or independently verify external policy and geography claims.
