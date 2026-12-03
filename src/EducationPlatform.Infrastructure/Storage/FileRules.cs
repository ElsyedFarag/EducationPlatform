namespace EducationPlatform.Infrastructure.Storage;

/// Shared upload rules for assignment and submission files.
public static class FileRules
{
    public const string AllowedMessage = "نوع الملف غير مسموح. المسموح: PDF و Word و PowerPoint و Excel وصور PNG/JPG ونص TXT";

    // Allow-list only: no html / svg / js / exe, so an uploaded file can never run in the browser.
    public static readonly Dictionary<string, string> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".doc"] = "application/msword",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".ppt"] = "application/vnd.ms-powerpoint",
        [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        [".xls"] = "application/vnd.ms-excel",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".txt"] = "text/plain"
    };

    public const string ContentMismatchMessage = "محتوى الملف لا يطابق نوعه. ارفع الملف الأصلي بصيغته الصحيحة";

    /// Checks that the first bytes of the upload really are what the extension claims (the extension alone can be faked).
    /// Non-seekable streams are skipped, because the header could not be put back for saving.
    public static bool ContentMatchesExtension(Stream content, string ext)
    {
        if (!content.CanSeek) return true;
        var start = content.Position;
        var head = new byte[512];
        int n = 0, read;
        while (n < head.Length && (read = content.Read(head, n, head.Length - n)) > 0) n += read;
        content.Position = start;

        static bool Starts(byte[] h, int len, params byte[] sig) => len >= sig.Length && h.Take(sig.Length).SequenceEqual(sig);
        switch (ext.ToLowerInvariant())
        {
            case ".pdf": return Starts(head, n, 0x25, 0x50, 0x44, 0x46, 0x2D);                           // %PDF-
            case ".png": return Starts(head, n, 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A);
            case ".jpg":
            case ".jpeg": return Starts(head, n, 0xFF, 0xD8, 0xFF);
            case ".docx":
            case ".pptx":
            case ".xlsx": return Starts(head, n, 0x50, 0x4B, 0x03, 0x04);                                 // zip container
            case ".doc":
            case ".ppt":
            case ".xls": return Starts(head, n, 0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1);         // OLE2 container
            case ".txt": return n > 0 && !head.Take(n).Contains((byte)0);                                  // text has no NUL bytes
            default: return false;
        }
    }

    public static string Sanitize(string? name)
    {
        var n = Path.GetFileName(name ?? "").Trim();
        n = new string(n.Where(c => !char.IsControl(c)).ToArray());
        if (n.Length > 255) n = n[^255..];
        return n.Length == 0 ? "file" : n;
    }

    /// Returns an error message, or null when the file is acceptable. Outputs the clean name and content type.
    public static string? Validate(string fileName, long length, long maxBytes, out string cleanName, out string ext, out string contentType)
    {
        cleanName = Sanitize(fileName);
        ext = Path.GetExtension(cleanName);
        contentType = "";
        if (length <= 0) return $"الملف «{cleanName}» فارغ";
        if (length > maxBytes) return $"حجم الملف «{cleanName}» يتجاوز {maxBytes / (1024 * 1024)} ميجابايت";
        if (!AllowedTypes.TryGetValue(ext, out var ct)) return FileRules.AllowedMessage;
        contentType = ct;
        return null;
    }
}
