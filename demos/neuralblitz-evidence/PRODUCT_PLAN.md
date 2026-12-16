# NeuralBlitz Evidence | Product and implementation plan
## Mission
Provide independently checkable operation evidence for bounded computational workloads. The demo is an independently implemented, limited reference fixture, not a deployment of the actual NBOS kernel or full verifier.

## v0.1 current deliverable
Landing page, interactive evidence bundle editor, actual Ed25519 signature and SHA-256 digest verification, request/grant binding, reference key pin, recomputation of 6 x 7, tamper presets, local import/export, check-specific report, ROI example, public-safe architecture and roadmap. No private key in the package. No network write or production dispatch. Static frontend; optional Node static server.

## Implementation milestones
1. Reference evidence SDK: canonical schemas and versioning, strict decoder, test corpus and public trust-pin distribution, independently reproduced builds.
2. Design partner evaluation: deterministic workflow with isolated fixtures; explicit trust references, signed admission protocol integration, export and negative tests; timely written report.
3. Authority integration: mandatory canonical admission, replay/nonce, real key custody, revocation, externally pinned history, rotation and cross-root continuity.
4. Operational readiness: crash uncertainty/reconciliation, effect-aware compensation, isolation and limits, observability, off-host custody, incident response and external review.
5. Enterprise licensing: contract defined supported workloads, deployment, support, customer acceptance, security and operational limitations. No claims of certification or commercial traction.

## Success criteria
Known-good fixture verifies; malformed and agreed tamper cases rejected; reviewer independently produces report; all failures closed; measured review effort and overhead; no external side effects, credentials or production data. Six-week plan: week 1 trust and scope, weeks 2–3 integration, 4–5 negative tests and measurement, week 6 written go/no-go. Proposed evaluation $0, pilot $5k–15k, later license $12k–36k/year: pricing hypotheses. Suggested 90-day targets 15 qualified interviews, 40 target accounts, 8 demos, 3 proposals, 1–2 paid design partners; not actual traction.

## Threats and limitations
Fixture key is disposable and intentionally lacks signing authority. The configured verifier trust reference is not an independent hardware or externally custodied pin; a compromised deployment can change its verifier and key. JSON canonicalization is intentionally limited, not RFC 8785. The grant is digest-bound by the receipt, not independently issuer-signed. No durable replay or admission state, revocation, key lifecycle, tenant infrastructure, authentication, audit ledger, or arbitrary workload support in v0.1. Browser errors fail closed. Production requires real protocol integration and independent security review.

## Product boundaries
Evidence = initial narrow candidate. Govern = controlled execution candidate. Federation = advanced development. Enterprise = future integrated offering, subject to qualification. DevMate remains separate.
