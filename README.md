# T3 — API Design and Data Model

> **Honest template.** Every item marked `STUDENT TODO` is unanswered by design. Replace prompts with your own decisions and reasoning. No product facts, answers, contracts, decisions, evidence, or metrics are pre-filled.

## Table of contents

1. [Requirements (T3-R01)](#1-requirements-t3-r01)
2. [Entities (T3-R02)](#2-entities-t3-r02)
3. [ER diagram (T3-R03)](#3-er-diagram-t3-r03)
4. [Hard questions — seven (T3-R04–T3-R10)](#4-hard-questions--seven-t3-r04t3-r10)
5. [API contracts (T3-R11)](#5-api-contracts-t3-r11)
6. [Pagination, filter and sort (T3-R12)](#6-pagination-filter-and-sort-t3-r12)
7. [Over-fetching analysis (T3-R13)](#7-over-fetching-analysis-t3-r13)
8. [Real-time analysis (T3-R14)](#8-real-time-analysis-t3-r14)
9. [Proof (T3-R15–T3-R17)](#9-proof-t3-r15t3-r17)
10. [Evidence](#10-evidence)

## Conventions box — STUDENT TODO

> State each rule once here, justify it in §4, and reference it elsewhere instead of repeating it.

| Convention | Your rule | Where justified |
|---|---|---|
| Money | STUDENT TODO: write your rule for amounts and currency | STUDENT TODO |
| Status and transitions | STUDENT TODO: write your rule for allowed/forbidden changes | STUDENT TODO |
| Time and deletes | STUDENT TODO: write your rule for audit columns and delete policy | STUDENT TODO |
| Identifiers | STUDENT TODO: write your rule for generated ids and the risk addressed | STUDENT TODO |

---

## 1. Requirements (T3-R01)

### 1.1 Product

**STUDENT TODO:** name the confirmed product and describe, in your own words, what it does and what problem it solves. Do not assume an override was approved.

### 1.2 Users

| User | Need | Why this need drives the model |
|---|---|---|
| STUDENT TODO | STUDENT TODO | STUDENT TODO |
| STUDENT TODO | STUDENT TODO | STUDENT TODO |
| STUDENT TODO | STUDENT TODO | STUDENT TODO |

### 1.3 Five key actions

Every later decision must trace back to these five actions.

| # | Action | Actor | Expected outcome | Linked requirement |
|---|---|---|---|---|
| 1 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| 2 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| 3 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| 4 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| 5 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

---

## 2. Entities (T3-R02)

**STUDENT TODO:** list your entities from your own design. Use one row per entity; add or remove rows as needed.

| Entity | One-sentence definition | Identifier | Fields: name, type, required? | Relationships: pair and cardinality |
|---|---|---|---|---|
| ENTITY_1 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| ENTITY_2 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| ENTITY_3 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| ENTITY_4 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| ENTITY_5 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| ENTITY_6 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| ENTITY_7 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

### 2.1 Many-to-many relationships

**STUDENT TODO:** name every M:N pair, the join table you chose, its composite key/identifier, foreign keys and its own constraints.

---

## 3. ER diagram (T3-R03)

The scaffold lives at [`diagrams/er-diagram.mmd`](diagrams/er-diagram.mmd).

**STUDENT TODO:** replace the skeleton entities and relationships with your own. Label cardinality on every relationship line, keep the palette/legend, and export the finished diagram into `evidence/`.

---

## 4. Hard questions — seven (T3-R04–T3-R10)

These are prompts only. Each answer must be written by you. A fillable Socratic version is at [`docs/socratic-questions.md`](docs/socratic-questions.md).

### 4.1 Normalisation and justified denormalisations (T3-R04)

**STUDENT TODO:** state where each fact lives. Identify at least two deliberate denormalisations and justify each with the alternative you rejected.

| Fact | Source of truth | Two places it appears? | Why duplicate it? | Alternative rejected |
|---|---|---|---|---|
| STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

### 4.2 Money (T3-R05)

**STUDENT TODO:** state your money rule once (the brief requires whole minor units with a currency beside each amount), then list where it is applied. Explain why you rejected decimals or floats.

| Table and column | Type | Currency column | Check/constraint | Why this type |
|---|---|---|---|---|
| STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

### 4.3 Status and state machine (T3-R06)

**STUDENT TODO:** for each lifecycle entity, list every status, every allowed transition, at least one non-obvious forbidden transition, and the mechanism that enforces it. Link the diagram you finish.

| Entity | Status | Allowed transition | Forbidden transition | Enforcing mechanism (name it) |
|---|---|---|---|---|
| STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

Diagram: [`diagrams/trip-state-machine.mmd`](diagrams/trip-state-machine.mmd)

### 4.4 Time and delete policy (T3-R07)

**STUDENT TODO:** list your audit columns and decide soft or hard delete per entity with compliance reasoning.

| Entity | Time columns | Soft or hard delete? | Reason |
|---|---|---|---|
| STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

### 4.5 Generated identifiers (T3-R08)

**STUDENT TODO:** describe your generated-id strategy and the security risk it prevents. Do not rely on the template to supply the reason.

### 4.6 Constraints and invalid states (T3-R09)

**STUDENT TODO:** name the constraints per table and list invalid states that are now impossible, each tied to the exact constraint that stops it.

| Constraint name | Table | Type | Rule | Invalid state now impossible |
|---|---|---|---|---|
| STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

### 4.7 Indexes per named query (T3-R10)

**STUDENT TODO:** name each query behind the five key actions and the index that serves it. Explain what you did not index and why.

| Named query | Columns/order | Partial or full? | Why this index serves the query |
|---|---|---|---|
| STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

---

## 5. API contracts (T3-R11)

### 5.1 Envelopes

**STUDENT TODO:** define the success shape and the error shape, including optional detail fields.

### 5.2 Contracts

**STUDENT TODO:** cover the five key actions plus basic operations for every entity. Name every error with its status code, and state how each mutation is made idempotent.

| Operation | Method and versioned path | Request (types, required) | Response | Errors: status + code | Idempotency |
|---|---|---|---|---|---|
| Key action 1 — STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| Key action 2 — STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| Key action 3 — STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| Key action 4 — STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| Key action 5 — STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| Entity CRUD — STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

---

## 6. Pagination, filter and sort (T3-R12)

**STUDENT TODO:** define the contract for every list endpoint. Fill each cell with your own rule.

| Parameter | Your rule | Validation | Default / maximum | Error on invalid input |
|---|---|---|---|---|
| limit | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| offset or cursor | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| sort | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| order | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| filter 1 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |
| filter 2 | STUDENT TODO | STUDENT TODO | STUDENT TODO | STUDENT TODO |

---

## 7. Over-fetching analysis (T3-R13)

**STUDENT TODO:** choose one endpoint, paste its real REST response, write the equivalent GraphQL query and response, then make a decision and name the trigger that would change it.

| Item | Your content |
|---|---|
| Endpoint with over-fetching | STUDENT TODO |
| REST response | STUDENT TODO |
| GraphQL query | STUDENT TODO |
| GraphQL response | STUDENT TODO |
| Decision | STUDENT TODO |
| Specific trigger to switch | STUDENT TODO |
| When REST is still fine | STUDENT TODO |

---

## 8. Real-time analysis (T3-R14)

**STUDENT TODO:** choose one place that needs updates without polling and compare WebSockets with SSE using the bidirectional/unidirectional distinction.

| Item | Your content |
|---|---|
| Use case | STUDENT TODO |
| Direction of traffic | STUDENT TODO |
| WebSockets: cost and benefit | STUDENT TODO |
| SSE: cost and benefit | STUDENT TODO |
| Decision | STUDENT TODO |
| Justification | STUDENT TODO |

---

## 9. Proof (T3-R15–T3-R17)

**STUDENT TODO:** complete the migration template, the seed stub, the five query templates and the invalid-insert templates. Then run the commands below and save the real output under `evidence/`. Do not paste output you did not produce.

```bash
npm run migrate
npm run seed
npm run explain
npm run test:invalid
```

---

## 10. Evidence

**STUDENT TODO:** see [`EVIDENCE.md`](EVIDENCE.md). Fill the `Proof`, `Date` and `Produced by` columns with real artifacts after running the commands above. Read [`evidence/README.md`](evidence/README.md) before saving anything.
