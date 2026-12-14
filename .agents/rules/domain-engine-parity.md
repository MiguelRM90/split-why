---
trigger: model_decision
description: Cross-stack C# and TypeScript synchronization checklist whenever modifying expense splits, remainder cent rounding, explainable debt simplification steps, or API DTOs
---

# Cross-Stack Domain & DTO Parity Rule

Whenever you modify split calculations, remainder cent rounding, explainable debt simplification logic, or API request/response contracts, update **both** stacks in lockstep and keep their behavior identical:

| Domain Responsibility | Backend (C# / `.NET 10`) | Frontend (TypeScript / Angular 22) |
| :--- | :--- | :--- |
| **Equal & Exact Splits** | `backend/SplitWhy.Core/Services/ExpenseSplitCalculator.cs` | `frontend/src/app/core/engine/expense-split-calculator.ts` |
| **Explainable Debt Simplifier** | `backend/SplitWhy.Core/Services/ExplainableDebtSimplifier.cs` | `frontend/src/app/core/engine/explainable-debt-simplifier.ts` |
| **Money Formatting & Parsing** | `backend/SplitWhy.Core/Services/MoneyFormatter.cs` | `frontend/src/app/core/engine/money-format.util.ts` |
| **API DTOs & Domain Models** | `backend/SplitWhy.Api/Contracts/GroupContracts.cs` & `backend/SplitWhy.Core/Models/SettlementModels.cs` | `frontend/src/app/core/models/group.model.ts` & `frontend/src/app/core/models/settlement.model.ts` |
| **Unit Tests** | `backend/SplitWhy.Tests/*Tests.cs` | `frontend/src/app/core/engine/*.spec.ts` |

## Required Invariants
1. **Deterministic Remainder Cent Assignment:** Payer first (if included), then remaining participants sorted case-insensitively by name, tie-broken by ID.
2. **Traceable Graph Reduction Order:** Phase 1 direct debt matrix -> Step A `MutualOffset` (repeat until none) -> Step B `TransitiveElimination` (re-check Step A after each step) -> Step C `GreedyConsolidation` only when greedy matching strictly reduces transfer count.
3. **Conservation:** Every participant's final transfer delta (`received - sent`) must equal `NetBalanceInCents` / `netBalanceInCents`, and total group net balance must equal `0`.
4. **Dual Verification:** Run both `dotnet test backend/SplitWhy.sln` and `pnpm --dir frontend test --watch=false`.
