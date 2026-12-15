using SplitWhy.Api.Hosting;

var app = await SplitWhyApplication.CreateAsync(args);
await app.RunAsync();
