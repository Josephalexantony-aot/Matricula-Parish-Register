using Microsoft.EntityFrameworkCore;
using Matricula.Api.Data;

namespace Matricula.Api.Import;

/// <summary>
/// The import report is a snapshot taken once, when the old data was imported. This works out which of its findings still
/// need a person's attention now: a finding is <b>reviewed</b> once its record has been removed (for example by the data clean-up)
/// or edited after the import. Findings whose record still exists, unedited, stay open. Nothing is changed.
/// </summary>
public static class ImportFindings
{
    /// <summary>For each finding, true while it still needs attention.</summary>
    public static async Task<bool[]> StillOpenAsync(ParishDbContext db, IReadOnlyList<(string Table, long? LegacyId)> findings, DateTime importFinished)
    {
        var cutoff = importFinished.AddMinutes(5);           // saves made while the import was finishing are not edits
        var maps = new Dictionary<string, Dictionary<long, DateTime>?>();
        async Task<Dictionary<long, DateTime>?> Load(string table) => table switch
        {
            "parishioner" => await Of<Parishioner>(db),
            "family" => await Of<Family>(db),
            "baptism_register" => await Of<BaptismRecord>(db),
            "holy_communion_register" => await Of<HolyCommunionRecord>(db),
            "confirmation_register" => await Of<ConfirmationRecord>(db),
            "betrothal_register" => await Of<BetrothalRecord>(db),
            "marriage_register" => await Of<MarriageRecord>(db),
            "death_register" => await Of<DeathRecord>(db),
            "transfer_register" => await Of<TransferRecord>(db),
            "certificate_issue" => await Of<CertificateIssue>(db),
            _ => null,                                       // unknown table: keep the finding open
        };
        var parishNameMissing = string.IsNullOrWhiteSpace(await db.Settings.AsNoTracking().Select(s => s.ParishName).FirstOrDefaultAsync());

        var open = new bool[findings.Count];
        for (var i = 0; i < findings.Count; i++)
        {
            var (table, id) = findings[i];
            if (table == "parish") { open[i] = parishNameMissing; continue; }           // "Parish details missing": open until they are filled in
            if (id is null) { open[i] = true; continue; }
            if (!maps.TryGetValue(table, out var map)) maps[table] = map = await Load(table);
            if (map is null) { open[i] = true; continue; }
            if (!map.TryGetValue(id.Value, out var updated)) { open[i] = false; continue; }   // the record is gone
            open[i] = table == "certificate_issue" || updated <= cutoff;                       // certificates cannot be edited
        }
        return open;
    }

    private static async Task<Dictionary<long, DateTime>> Of<T>(ParishDbContext db) where T : Record =>
        (await db.Set<T>().AsNoTracking().Where(x => x.LegacyId != null).Select(x => new { Id = x.LegacyId!.Value, x.UpdatedAt }).ToListAsync())
        .GroupBy(x => x.Id).ToDictionary(g => g.Key, g => g.Max(x => x.UpdatedAt));
}
