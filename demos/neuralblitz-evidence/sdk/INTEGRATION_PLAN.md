# NeuralBlitz Evidence SDK — native integration gates

## Candidate 0.2.0-candidate.1 (this package)
- Standalone verifier, CLI, strict bounded decoder, demo trust pin, negative tests.
- Existing hosted demo remains on v0.1. No production key enrollment or dispatch.
- The SDK is a separate verification component within Evidence, not an authority kernel, NeuralGuard replacement, execution broker, federation implementation or DevMate feature.

## Gate A — Native evidence inventory
- Identify actual canonical receipt/export schemas and exact owning revisions from NBUS-X qualified records.
- Obtain sanitized native positive fixtures, original detached trust artifacts and independently held fingerprints.
- Record hashes, provenance, policy revision, expected verification and source scope.
- Reject unsupported, unidentified, or ambiguous evidence versions. No conversion that substitutes fabricated proof.

## Gate B — Independent native verifier adapter
- Reconcile exact byte-level signing and hashing rules with canonical implementation.
- Verify independently issuer-signed authorization, principal/capability/target/request binding, receipt signer, and historical trust.
- Keep static verification distinct from online admission, replay ledger and execution; do not expose dispatch.
- Add differential tests against canonical verifier with positive and adversarial fixtures, including key and grant substitution, malformed records, expiry/freshness policy where applicable and revoked historical trust.
- Require explicit negative/unknown verdict when context is absent; do not downgrade to demo verification.

## Gate C — Qualification and distribution
- Verify clean reproducibility on Node 22 and 24, Linux, Windows, and supported browsers before claiming support.
- Use independent reviewers and externally authenticated release checksums/signatures; review denial-of-service and trust-custody assumptions.
- Document supported evidence profiles and compatibility, incident/rotation procedures, and security disclosure contact.
- Only after gates pass, connect the public lab to the qualified SDK, clearly identifying native vs sample profiles; preserve rollback.
- No public package publication or production promotion until an explicit readiness decision.

## Gate D — Design partner
Use one agreed non-production workflow; measure reviewer time, rejection coverage, failure handling, and integration effort. Acceptance requires genuine evidence and independently provisioned trust. Commercial pricing from the prior playbook remains a hypothesis, not customer traction.
