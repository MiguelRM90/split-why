namespace SplitWhy.Core.Models;

public enum SimplificationStepKind
{
    MutualOffset = 0,
    TransitiveElimination = 1,
    GreedyConsolidation = 2
}
