using SplitWhy.Api.Contracts;
using SplitWhy.Core.Models;

namespace SplitWhy.Api.Services;

public interface IGroupService
{
    Task<ServiceResult<GroupDetailDto>> CreateGroupAsync(CreateGroupRequest request, CancellationToken ct);
    Task<ServiceResult<GroupDetailDto>> GetGroupBySlugAsync(string slug, CancellationToken ct);
    Task<ServiceResult<GroupDetailDto>> AddParticipantAsync(string slug, AddParticipantRequest request, CancellationToken ct);
    Task<ServiceResult<GroupDetailDto>> RemoveParticipantAsync(string slug, Guid participantId, CancellationToken ct);
    Task<ServiceResult<GroupDetailDto>> AddExpenseAsync(string slug, CreateExpenseRequest request, CancellationToken ct);
    Task<ServiceResult<GroupDetailDto>> DeleteExpenseAsync(string slug, Guid expenseId, CancellationToken ct);
    Task<ServiceResult<SettlementPlan>> GetSettlementAsync(string slug, CancellationToken ct);
}
