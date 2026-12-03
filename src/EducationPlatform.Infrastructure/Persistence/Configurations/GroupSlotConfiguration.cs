using EducationPlatform.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EducationPlatform.Infrastructure.Persistence.Configurations;

public class GroupSlotConfiguration : IEntityTypeConfiguration<GroupSlot>
{
    public void Configure(EntityTypeBuilder<GroupSlot> b)
    {
        b.ToTable("GroupSlots");
        b.HasOne(x => x.Group).WithMany(g => g.Slots)
            .HasForeignKey(x => x.GroupId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(x => x.GroupId);
    }
}
