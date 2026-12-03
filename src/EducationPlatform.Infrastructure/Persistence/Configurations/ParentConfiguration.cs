using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class ParentConfiguration : IEntityTypeConfiguration<Parent>
{
    public void Configure(EntityTypeBuilder<Parent> b)
    {
        b.ToTable("Parents");
        b.Property(x => x.FullName).HasMaxLength(200).IsRequired();
        b.Property(x => x.PhoneNumber).HasMaxLength(30);

        b.HasIndex(x => x.UserId).IsUnique();
        b.HasOne<ApplicationUser>().WithOne()
            .HasForeignKey<Parent>(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
