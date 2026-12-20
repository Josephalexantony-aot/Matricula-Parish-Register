using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;

namespace ParishNext.Api.Modules;

/// <summary>
/// Keeps a member's record consistent with a NEW register entry linked to them.
/// Policy (decided 2026-12-20): fill gaps, never overwrite —
///  • only empty fields are filled (a date already on the member is left as it is, even if it differs);
///  • status becomes Deceased only from the death register;
///  • nobody is moved between families (that stays a deliberate edit);
///  • changes are saved in the same transaction as the entry and appear in the activity log.
/// The old system did none of this, which left members "alive" after a death entry.
/// </summary>
public static class MemberSync
{
    public static async Task ApplyAsync(Record entry, ModuleContext ctx)
    {
        if (!ctx.IsNew) return;
        switch (entry)
        {
            case BaptismRecord b when b.DateOfBaptism is { } d:
                await Fill(ctx, b.ParishionerId, "baptism date", p => p.BaptismDate is null, p => p.BaptismDate = d);
                break;
            case HolyCommunionRecord c when c.DateOfCommunion is { } d:
                await Fill(ctx, c.ParishionerId, "First Holy Communion date", p => p.HolyCommunionDate is null, p => p.HolyCommunionDate = d);
                break;
            case ConfirmationRecord c when c.DateOfConfirmation is { } d:
                await Fill(ctx, c.ParishionerId, "confirmation date", p => p.ConfirmationDate is null, p => p.ConfirmationDate = d);
                break;
            case MarriageRecord m when m.DateOfMarriage is { } d:
                var brideName = m.BrideCivilName ?? m.BrideBaptismName;
                var groomName = m.GroomCivilName ?? m.GroomBaptismName;
                await Fill(ctx, m.GroomParishionerId, "marriage date", p => p.MarriageDate is null, p => { p.MarriageDate = d; p.IsMarried = true; });
                await Fill(ctx, m.GroomParishionerId, "spouse's name", p => string.IsNullOrEmpty(p.SpouseName) && brideName is not null, p => p.SpouseName = brideName);
                await Fill(ctx, m.BrideParishionerId, "marriage date", p => p.MarriageDate is null, p => { p.MarriageDate = d; p.IsMarried = true; });
                await Fill(ctx, m.BrideParishionerId, "spouse's name", p => string.IsNullOrEmpty(p.SpouseName) && groomName is not null, p => p.SpouseName = groomName);
                break;
            case DeathRecord x:
                await Fill(ctx, x.ParishionerId, "status → Deceased", p => p.Status != PersonStatus.Deceased, p => p.Status = PersonStatus.Deceased);
                var details = string.Join("; ", new[]
                {
                    x.DateOfDeath is { } dd ? $"Died {dd:dd-MM-yyyy}" : null,
                    string.IsNullOrWhiteSpace(x.CauseOfDeath) ? null : $"cause: {x.CauseOfDeath}",
                    x.DateOfFuneral is { } fd ? $"funeral {fd:dd-MM-yyyy}{(string.IsNullOrWhiteSpace(x.FuneralPlace) ? "" : $" at {x.FuneralPlace}")}" : null,
                    string.IsNullOrWhiteSpace(x.RegistrationNo) ? null : $"death register {x.RegistrationNo}",
                }.Where(s => s is not null));
                if (details.Length > 0)
                    await Fill(ctx, x.ParishionerId, "death details", p => string.IsNullOrWhiteSpace(p.DeathDetails), p => p.DeathDetails = details);
                break;
        }
    }

    private static async Task Fill(ModuleContext ctx, Guid? personId, string what, Func<Parishioner, bool> needed, Action<Parishioner> apply)
    {
        if (personId is not Guid id) return;
        // Tracked entity: changed in this unit of work, saved (and audited) together with the register entry.
        var p = ctx.Db.Parishioners.Local.FirstOrDefault(x => x.Id == id) ?? await ctx.Db.Parishioners.FirstOrDefaultAsync(x => x.Id == id);
        if (p is null || !needed(p)) return;
        apply(p);
        ctx.Note($"{p.Name}: {what} updated on the member record");
    }
}
