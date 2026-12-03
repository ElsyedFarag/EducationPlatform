namespace EducationPlatform.Infrastructure.Courses;

internal static class OrderingHelper
{
    /// Applies a full ordered list of ids (1-based SortOrder). Returns false if the list doesn't match the items exactly.
    public static bool Apply<T>(IReadOnlyList<T> items, IReadOnlyList<Guid> orderedIds, Func<T, Guid> idOf, Action<T, int> setOrder)
    {
        if (orderedIds.Count != items.Count || orderedIds.Distinct().Count() != orderedIds.Count) return false;
        var byId = items.ToDictionary(idOf);
        if (orderedIds.Any(id => !byId.ContainsKey(id))) return false;

        for (var i = 0; i < orderedIds.Count; i++) setOrder(byId[orderedIds[i]], i + 1);
        return true;
    }
}
