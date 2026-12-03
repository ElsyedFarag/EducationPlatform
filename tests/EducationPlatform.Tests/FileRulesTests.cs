using EducationPlatform.Infrastructure.Storage;
using Xunit;

namespace EducationPlatform.Tests;

public class FileRulesTests
{
    [Theory]
    [InlineData("../../etc/passwd", "passwd")]
    [InlineData("   ", "file")]
    [InlineData("", "file")]
    public void Sanitize_strips_paths(string input, string expected) => Assert.Equal(expected, FileRules.Sanitize(input));

    [Theory]
    [InlineData("a.exe")]
    [InlineData("a.html")]
    [InlineData("a.svg")]
    [InlineData("a.js")]
    [InlineData("a")]
    public void Dangerous_types_are_rejected(string name) =>
        Assert.NotNull(FileRules.Validate(name, 100, 1000, out _, out _, out _));

    [Theory]
    [InlineData("a.pdf", "application/pdf")]
    [InlineData("a.JPG", "image/jpeg")]
    public void Allowed_types_get_a_fixed_content_type(string name, string type)
    {
        Assert.Null(FileRules.Validate(name, 100, 1000, out _, out _, out var ct));
        Assert.Equal(type, ct);
    }

    [Fact]
    public void Empty_and_oversize_files_are_rejected()
    {
        Assert.NotNull(FileRules.Validate("a.pdf", 0, 1000, out _, out _, out _));
        Assert.NotNull(FileRules.Validate("a.pdf", 1001, 1000, out _, out _, out _));
    }
}

public class FileContentTests
{
    private static MemoryStream S(params byte[] b) => new(b);

    [Fact]
    public void Real_pdf_png_jpeg_and_zip_headers_are_accepted()
    {
        Assert.True(FileRules.ContentMatchesExtension(S(0x25, 0x50, 0x44, 0x46, 0x2D, 0x31), ".pdf"));
        Assert.True(FileRules.ContentMatchesExtension(S(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0), ".png"));
        Assert.True(FileRules.ContentMatchesExtension(S(0xFF, 0xD8, 0xFF, 0xE0), ".JPG"));
        Assert.True(FileRules.ContentMatchesExtension(S(0x50, 0x4B, 0x03, 0x04, 0), ".docx"));
    }

    [Fact]
    public void An_executable_renamed_to_pdf_is_rejected()
    {
        // "MZ" is the header of a Windows executable.
        Assert.False(FileRules.ContentMatchesExtension(S(0x4D, 0x5A, 0x90, 0x00), ".pdf"));
        Assert.False(FileRules.ContentMatchesExtension(S(0x4D, 0x5A, 0x90, 0x00), ".png"));
    }

    [Fact]
    public void Text_files_must_not_contain_binary_bytes()
    {
        Assert.True(FileRules.ContentMatchesExtension(new MemoryStream("hello"u8.ToArray()), ".txt"));
        Assert.False(FileRules.ContentMatchesExtension(S(0x68, 0x00, 0x69), ".txt"));
    }

    [Fact]
    public void The_stream_position_is_restored_so_the_file_can_still_be_saved()
    {
        var s = S(0x25, 0x50, 0x44, 0x46, 0x2D, 0x31);
        FileRules.ContentMatchesExtension(s, ".pdf");
        Assert.Equal(0, s.Position);
    }
}
