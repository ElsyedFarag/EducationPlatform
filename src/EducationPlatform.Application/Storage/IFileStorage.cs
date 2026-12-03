namespace EducationPlatform.Application.Storage;

/// Private file storage. Files are never exposed by a public URL; they are served through authorized endpoints.
public interface IFileStorage
{
    /// Saves the stream under a generated name and returns that stored name.
    Task<string> SaveAsync(Stream content, string extension, CancellationToken ct = default);
    Stream OpenRead(string storedName);
    Task DeleteAsync(string storedName, CancellationToken ct = default);
}
