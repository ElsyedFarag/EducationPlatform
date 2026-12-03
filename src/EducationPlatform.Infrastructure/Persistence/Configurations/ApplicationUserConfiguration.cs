using EducationPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class ApplicationUserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> b)
    {
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.RejectionReason).HasMaxLength(500);
        b.Property(x => x.FullName).HasMaxLength(150);
        b.Property(x => x.ProfilePhotoStoredName).HasMaxLength(300);
        b.Property(x => x.ProfilePhotoContentType).HasMaxLength(50);
        b.HasIndex(x => x.Status);
    }
}
