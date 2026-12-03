using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class PlatformSettingsConfiguration : IEntityTypeConfiguration<PlatformSettings>
{
    public void Configure(EntityTypeBuilder<PlatformSettings> b)
    {
        b.ToTable("PlatformSettings");
        b.Property(x => x.TeacherName).HasMaxLength(100);
        b.Property(x => x.Subject).HasMaxLength(100);
        b.Property(x => x.Stages).HasMaxLength(200);
        b.Property(x => x.Bio).HasMaxLength(600);
        b.Property(x => x.WhatsApp).HasMaxLength(20);
        b.Property(x => x.ContactEmail).HasMaxLength(256);
        b.Property(x => x.StatsRaw).HasMaxLength(400);
        b.Property(x => x.PhotoStoredName).HasMaxLength(200);
        b.Property(x => x.PhotoContentType).HasMaxLength(50);
    }
}
