# NeuralBlitz Evidence SDK

Version **0.2.0-candidate.1** · private verification-only reference package.

This zero-runtime-dependency JavaScript SDK validates the limited `NB-EVIDENCE-DEMO/1` wire profile: signed, bounded integer multiplication receipts. It does not implement canonical NeuralBlitz NBIP, Grant-v2, GoldenDAG, federation authority or V6 journal verification. Node.js 24.24.0 was locally tested; Node 22+ is the intended compatibility target, not independently qualified across platforms.

## Quick start

```sh
npm test
npm run verify:fixture
```

The fixture produces a ten-check JSON report, `valid: true`, `computed: 42` and `dispatch: false`.

CLI usage:

```sh
node cli.mjs --evidence test/fixtures/fixture.json --trust test/fixtures/trust.json --pin 24b0efb050415fadc09b2638304a911d03362537cd28ed73bf4fd7902f71aaf1
```

Exit codes: 0 verified; 1 evidence rejected (JSON report); 2 invalid arguments or inability to read bounded regular UTF-8 files (diagnostic on stderr). No network, signing, execution, or dependencies are required.

## Integrate the SDK

```js
import { readFile } from 'node:fs/promises';
import { verifyEvidence } from './index.mjs';

const evidenceText = await readFile('test/fixtures/fixture.json', 'utf8');
const trustText = await readFile('test/fixtures/trust.json', 'utf8');
// Example-only fixture fingerprint; obtain genuine pins through independent custody.
const expectedKeyId = '24b0efb050415fadc09b2638304a911d03362537cd28ed73bf4fd7902f71aaf1';
const report = await verifyEvidence(evidenceText, trustText, expectedKeyId);
if (!report.valid) process.exitCode = 1;
console.log(JSON.stringify(report, null, 2));
```

Use raw JSON text, not already-parsed objects, so duplicate keys are detectable. Supply the expected SHA-256 fingerprint of the raw 32-byte Ed25519 public key through an authenticated external channel. **Never derive the expected pin from an untrusted bundle or its associated trust document.** The included public pin and fixture only demonstrate the mechanism; they are not independent production custody. The scope label is fixed at "Disposable fixture only; not production trust."

## Verification contract

Report schema: `NB-EVIDENCE-REPORT/1`. A fixed ordered set of ten checks reports `pass`, `fail`, or `not_run`, with stable diagnostic codes. Only a report with all ten checks passing returns the recomputed value. A failed report always returns `computed: null`. All reports have `dispatch: false`.

1. Strict evidence JSON and 2. strict trust JSON: byte, depth, value budgets, unique names, valid Unicode, safe integer tokens.
3. Evidence schema and 4. trust schema: exact properties, bounded values, canonical Base64, fixed demo scope.
5. External SHA-256 pin matches trust and evidence keys and receipt key ID.
6. Request digest binds request to grant and receipt.
7. Grant digest binds the grant to signed receipt.
8. Scope: multiplication capability, matching principal, pure computation.
9. Verify Ed25519 receipt signature over domain-prefixed sorted JSON.
10. Independently recompute exact bounded integer product.

Input bounds: 32 KiB evidence, 4 KiB trust, maximum depth 12 and 512 values. Operands are integers in ±1,000,000; results in ±1,000,000,000,000. Identifiers are printable ASCII, 1–120 characters. The custom canonicalization is **not RFC 8785**.

## Limits and threat boundary

- The illustrative grant is not independently issuer-signed; the receipt signature authenticates its digest, not an external authorization decision. A pinned signer can still attest a fictitious request or principal.
- Re-verification is intentionally stateless; there is no freshness, replay rejection, revocation, key rotation, durable journal, or attested execution.
- No arbitrary computation, AI truth verification, real-world effects, compliance certification, or production signature custody.
- The caller must authenticate pins and the verifier distribution. A compromised caller or SDK defeats trust. Do not use this profile to admit execution.
- CLI file bounds are checked before reading; other applications must bound their own input acquisition.
- No npm publication, deployment change, independent audit or production promotion is represented by this candidate.

See INTEGRATION_PLAN.md for the next qualification gates.
