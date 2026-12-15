using SplitWhy.Api.Contracts;
using SplitWhy.Core.Entities;

namespace SplitWhy.Api.Services;

public interface IGroupMapper
{
    GroupDetailDto MapGroupDetail(Group group);
}
