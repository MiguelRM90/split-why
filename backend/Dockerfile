FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Directory.Build.props SplitWhy.sln ./
COPY SplitWhy.Core/SplitWhy.Core.csproj SplitWhy.Core/
COPY SplitWhy.Api/SplitWhy.Api.csproj SplitWhy.Api/
COPY SplitWhy.Tests/SplitWhy.Tests.csproj SplitWhy.Tests/
RUN dotnet restore SplitWhy.Api/SplitWhy.Api.csproj

COPY SplitWhy.Core/ SplitWhy.Core/
COPY SplitWhy.Api/ SplitWhy.Api/
RUN dotnet publish SplitWhy.Api/SplitWhy.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_ENVIRONMENT=Production
ENV PORT=8080

COPY --from=build /app/publish .
USER $APP_UID
EXPOSE 8080

ENTRYPOINT ["dotnet", "SplitWhy.Api.dll"]
