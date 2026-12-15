---
trigger: model_decision
description: Cross-stack C# and TypeScript API DTO and money formatting parity checklist whenever modifying contracts, split modes, or currency parsing/formatting
---

# Cross-Stack API Contract & Formatting Parity Rule

`backend/SplitWhy.Core` is the **single authoritative domain calculation engine** for expense splits, deterministic remainder-cent assignment, and explainable debt simplification. **Never** duplicate split calculation or debt simplification logic in TypeScript.

Whenever you modify API request/response contracts, enums, or money formatting, update **both** stacks in lockstep and keep their shapes/behavior identical:

| Responsibility | Backend (C# / `.NET 10`) | Frontend (TypeScript / Angular 22) |
| :--- | :--- | :--- |
| **Splits & Debt Simplifier (Authoritative)** | `backend/SplitWhy.Core/Services/ExpenseSplitCalculator.cs` & `ExplainableDebtSimplifier.cs` | *(Backend-only — do not mirror in TS; `frontend/src/app/core/data/sample-scenarios.ts` stores static precomputed landing snapshots)* |
| **Money Formatting & Parsing** | `backend/SplitWhy.Core/Services/MoneyFormatter.cs` | `frontend/src/app/core/utils/money-format.util.ts` |
| **API DTOs & Domain Models** | `backend/SplitWhy.Api/Contracts/*.cs` & `backend/SplitWhy.Core/Models/*.cs` | `frontend/src/app/core/models/group.model.ts` & `frontend/src/app/core/models/settlement.model.ts` |
| **Unit Tests** | `backend/SplitWhy.Tests/*Tests.cs` | `frontend/src/app/core/utils/money-format.util.spec.ts` & `frontend/src/app/core/services/group-repository.service.spec.ts` |

## Required Invariants
1. **Backend-Only Authoritative Calculation:** All split calculations (`Equal` and `Exact`) and `SettlementPlan` reductions are computed exclusively by `SplitWhy.Core` via `SplitWhy.Api`.
2. **Exact Integer Cents & String Parsing:** Store and transport monetary values as integer cents (`long` in C#, safe integer `number` in TS); parse decimal UI inputs via `parseDecimalToCents()`.
3. **Read-Only Offline Cache:** `GroupRepositoryService` caches fetched `GroupDetail` snapshots in `localStorage` for offline read-only viewing and rejects mutations when the API is unreachable.
4. **Dual Verification:** Run both `dotnet test backend/SplitWhy.sln` and `pnpm --dir frontend test --watch=false`.
