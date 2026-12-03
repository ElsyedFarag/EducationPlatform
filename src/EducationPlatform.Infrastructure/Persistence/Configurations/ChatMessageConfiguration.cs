using EducationPlatform.Domain.Entities;
using EducationPlatform.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class ChatMessageConfiguration : IEntityTypeConfiguration<ChatMessage>
{
    public void Configure(EntityTypeBuilder<ChatMessage> b)
    {
        b.ToTable("ChatMessages");
        b.Property(x => x.Body).HasMaxLength(2000).IsRequired();
        b.HasIndex(x => new { x.ThreadUserId, x.CreatedAt });
        b.HasIndex(x => new { x.ThreadUserId, x.ReadAt });
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ThreadUserId).OnDelete(DeleteBehavior.Cascade);
    }
}
