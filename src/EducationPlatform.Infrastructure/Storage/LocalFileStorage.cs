using System.Text.RegularExpressions;
using EducationPlatform.Application.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace EducationPlatform.Infrastructure.Storage;

/// Stores files on local disk outside any public web root. Swap for a cloud implementation later.
public class LocalFileStorage : IFileStorage
{
    private static readonly Regex NameRegex = new(@"^[0-9a-f]{32}\.[a-z0-9]{2,5}$", RegexOptions.Compiled);
    private readonly string _root;

    public LocalFileStorage(IConfiguration config, IHostEnvironment env)
    {
        var configured = config["Storage:Root"];
        _root = Path.GetFullPath(string.IsNullOrWhiteSpace(configured)
            ? Path.Combine(env.ContentRootPath, "App_Data", "uploads")
            : configured);
        Directory.CreateDirectory(_root);
    }

    public async Task<string> SaveAsync(Stream content, string extension, CancellationToken ct = default)
    {
        var name = Guid.NewGuid().ToString("N") + extension.ToLowerInvariant();
        if (!NameRegex.IsMatch(name)) throw new ArgumentException("Invalid file extension", nameof(extension));

        await using var fs = new FileStream(PathFor(name), FileMode.CreateNew, FileAccess.Write, FileShare.None);
        await content.CopyToAsync(fs, ct);
        return name;
    }

    public Stream OpenRead(string storedName) =>
        new FileStream(PathFor(storedName), FileMode.Open, FileAccess.Read, FileShare.Read);

    public Task DeleteAsync(string storedName, CancellationToken ct = default)
    {
        var path = PathFor(storedName);
        if (File.Exists(path)) File.Delete(path);
        return Task.CompletedTask;
    }

    // Only generated names are accepted, so path traversal is impossible.
    private string PathFor(string storedName)
    {
        if (!NameRegex.IsMatch(storedName)) throw new ArgumentException("Invalid stored file name", nameof(storedName));
        return Path.Combine(_root, storedName);
    }
}
