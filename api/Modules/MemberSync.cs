using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Cdms.Api.Data;

namespace Cdms.Api.Modules;

/// <summary>
/// Keeps a member and the register entries linked to them in step, in both directions, every time either is saved.
///
/// Policy (2026-12-20, widened 2026-12-26 at the parish's request: "an update should reflect in all related places"):
///  • A NEW register entry fills the member's empty details (baptism name, civil name, parents, gender, date of birth,
///    sacrament dates, marriage date, spouse).
///  • EDITING a register entry copies each detail that changed to the member, if the member had the same old value or
///    nothing — e.g. the baptism name corrected in the certificate window shows on the member's page at once.
///  • EDITING a member copies each changed detail to the linked register entries the same way.
///  • A value someone deliberately entered differently on the other side is never overwritten, and nothing is cleared.
///  • Status becomes Deceased only from the death register; nobody is moved between families.
///  • Everything is saved in the same transaction as the record and appears in the activity log.
/// </summary>
public static class MemberSync
{
    // register property → member property (person registers; for betrothal / marriage the register side is prefixed Groom / Bride)
    private static readonly (string Reg, string Member)[] Person =
    [
        ("BaptismName", nameof(Parishioner.BaptismalName)), ("CivilName", nameof(Parishioner.Name)), ("Gender", nameof(Parishioner.Gender)),
        ("FatherName", nameof(Parishioner.FatherName)), ("MotherName", nameof(Parishioner.MotherName)),
        ("DateOfBirth", nameof(Parishioner.DateOfBirth)), ("DateOfBaptism", nameof(Parishioner.BaptismDate)),
    ];

    private static (string Reg, string Member)[] Map(Type t, string prefix) => t.Name switch
    {
        nameof(BaptismRecord) =>
        [
            ("BaptismName", nameof(Parishioner.BaptismalName)), ("PetName", nameof(Parishioner.Name)), ("Gender", nameof(Parishioner.Gender)),
            ("FatherName", nameof(Parishioner.FatherName)), ("MotherName", nameof(Parishioner.MotherName)),
            ("DateOfBirth", nameof(Parishioner.DateOfBirth)), ("DateOfBaptism", nameof(Parishioner.BaptismDate)),
            ("DateOfConfirmation", nameof(Parishioner.ConfirmationDate)), ("DateOfHolyCommunion", nameof(Parishioner.HolyCommunionDate)),
        ],
        nameof(HolyCommunionRecord) => [.. Person, ("DateOfCommunion", nameof(Parishioner.HolyCommunionDate))],
        nameof(ConfirmationRecord) => [.. Person, ("DateOfConfirmation", nameof(Parishioner.ConfirmationDate))],
        nameof(DeathRecord) => [.. Person, ("SpouseName", nameof(Parishioner.SpouseName))],
        nameof(BetrothalRecord) or nameof(MarriageRecord) =>
        [
            .. Person.Where(m => m.Reg != "Gender").Select(m => (prefix + m.Reg, m.Member)),
            (prefix + "DateOfConfirmation", nameof(Parishioner.ConfirmationDate)),
            .. t == typeof(MarriageRecord) ? new[] { ("DateOfMarriage", nameof(Parishioner.MarriageDate)) } : [],
        ],
        _ => [],
    };

    /// <summary>The member links of a register entry: (prefix, link property).</summary>
    private static (string Prefix, string Link)[] Links(Type t) =>
        t == typeof(BetrothalRecord) || t == typeof(MarriageRecord) ? [("Groom", "GroomParishionerId"), ("Bride", "BrideParishionerId")]
        : t == typeof(BaptismRecord) || t == typeof(HolyCommunionRecord) || t == typeof(ConfirmationRecord) || t == typeof(DeathRecord) ? [("", "ParishionerId")]
        : [];

    public static async Task ApplyAsync(Record record, ModuleContext ctx)
    {
        if (record is Parishioner p) { if (!ctx.IsNew) await MemberToRegistersAsync(p, ctx); return; }
        var links = Links(record.GetType());
        if (links.Length == 0) return;
        var entry = ctx.Db.Entry(record);
        foreach (var (prefix, link) in links)
        {
            if (Get(record, link) is not Guid personId) continue;
            var linkChanged = !ctx.IsNew && !Equals(entry.Property(link).OriginalValue, personId);
            var member = ctx.Db.Parishioners.Local.FirstOrDefault(x => x.Id == personId) ?? await ctx.Db.Parishioners.FirstOrDefaultAsync(x => x.Id == personId);
            if (member is null) continue;
            var changed = new List<string>();
            foreach (var (reg, mem) in Map(record.GetType(), prefix))
            {
                if (!Has(record, reg)) continue;
                var cur = Get(record, reg);
                if (IsEmpty(cur)) continue;                                   // nothing is ever cleared
                var mine = Get(member, mem);
                if (ctx.IsNew || linkChanged)
                {
                    if (IsEmpty(mine)) { Set(member, mem, cur); changed.Add(mem); }   // a new link fills gaps only
                    continue;
                }
                var orig = entry.Property(reg).OriginalValue;
                if (Unchanged(orig, cur)) continue;                           // this detail was not changed now
                if ((IsEmpty(mine) || Same(mine, orig)) && !Unchanged(mine, cur)) { Set(member, mem, cur); changed.Add(mem); }
            }
            // Marriage: married, and the other party's name as the spouse.
            if (record is MarriageRecord m)
            {
                if (member.MarriageDate is not null && !member.IsMarried && !member.IsDivorced) member.IsMarried = true;
                var other = prefix == "Groom" ? "Bride" : "Groom";
                var spouse = (Get(m, other + "CivilName") ?? Get(m, other + "BaptismName")) as string;
                var oldSpouse = ctx.IsNew || linkChanged ? null
                    : (entry.Property(other + "CivilName").OriginalValue ?? entry.Property(other + "BaptismName").OriginalValue) as string;
                if (!IsEmpty(spouse) && (IsEmpty(member.SpouseName) || (oldSpouse is not null && Same(member.SpouseName, oldSpouse))) && !Unchanged(member.SpouseName, spouse))
                { member.SpouseName = spouse; changed.Add(nameof(Parishioner.SpouseName)); }
            }
            if (record is DeathRecord d)
            {
                if (member.Status != PersonStatus.Deceased) { member.Status = PersonStatus.Deceased; changed.Add("status → Deceased"); }
                if (ctx.IsNew && string.IsNullOrWhiteSpace(member.DeathDetails))
                {
                    var details = string.Join("; ", new[]
                    {
                        d.DateOfDeath is { } dd ? $"Died {dd:dd-MM-yyyy}" : null,
                        string.IsNullOrWhiteSpace(d.CauseOfDeath) ? null : $"cause: {d.CauseOfDeath}",
                        d.DateOfFuneral is { } fd ? $"funeral {fd:dd-MM-yyyy}{(string.IsNullOrWhiteSpace(d.FuneralPlace) ? "" : $" at {d.FuneralPlace}")}" : null,
                        string.IsNullOrWhiteSpace(d.RegistrationNo) ? null : $"death register {d.RegistrationNo}",
                    }.Where(s => s is not null));
                    if (details.Length > 0) { member.DeathDetails = details; changed.Add("death details"); }
                }
            }
            if (changed.Count > 0)
            {
                ctx.Touched.Add(member.Id);
                ctx.Note($"{member.Name}: {Describe(changed)} updated on the member record");
                // …and on the member's other register entries that still had the old value (e.g. a father's name corrected
                // in the Holy Communion entry also corrects the Confirmation and Baptism entries).
                await MemberToRegistersAsync(member, ctx);
            }
        }
    }

    /// <summary>A member was edited: copy each changed detail to the register entries linked to them.</summary>
    private static async Task MemberToRegistersAsync(Parishioner p, ModuleContext ctx)
    {
        var me = ctx.Db.Entry(p);
        if (me.State is EntityState.Detached or EntityState.Added) return;
        var id = p.Id;
        var n = 0;
        n += await Push(ctx, me, await ctx.Db.Set<BaptismRecord>().Where(x => x.ParishionerId == id).ToListAsync(), "");
        n += await Push(ctx, me, await ctx.Db.Set<HolyCommunionRecord>().Where(x => x.ParishionerId == id).ToListAsync(), "");
        n += await Push(ctx, me, await ctx.Db.Set<ConfirmationRecord>().Where(x => x.ParishionerId == id).ToListAsync(), "");
        n += await Push(ctx, me, await ctx.Db.Set<DeathRecord>().Where(x => x.ParishionerId == id).ToListAsync(), "");
        n += await Push(ctx, me, await ctx.Db.Set<BetrothalRecord>().Where(x => x.GroomParishionerId == id).ToListAsync(), "Groom");
        n += await Push(ctx, me, await ctx.Db.Set<BetrothalRecord>().Where(x => x.BrideParishionerId == id).ToListAsync(), "Bride");
        n += await Push(ctx, me, await ctx.Db.Set<MarriageRecord>().Where(x => x.GroomParishionerId == id).ToListAsync(), "Groom");
        n += await Push(ctx, me, await ctx.Db.Set<MarriageRecord>().Where(x => x.BrideParishionerId == id).ToListAsync(), "Bride");
        if (n > 0) ctx.Note($"{p.Name}: the change was also made in {n} register {(n == 1 ? "entry" : "entries")}");
    }

    private static Task<int> Push<T>(ModuleContext ctx, EntityEntry<Parishioner> me, List<T> entries, string prefix) where T : Record
    {
        var touched = 0;
        foreach (var e in entries)
        {
            var any = false;
            foreach (var (reg, mem) in Map(typeof(T), prefix))
            {
                if (!Has(e, reg)) continue;
                var orig = me.Property(mem).OriginalValue;
                var cur = me.Property(mem).CurrentValue;
                if (Unchanged(orig, cur) || IsEmpty(cur)) continue;         // not changed now / never cleared
                var theirs = Get(e, reg);
                if ((IsEmpty(theirs) || Same(theirs, orig)) && !Unchanged(theirs, cur)) { Set(e, reg, cur); any = true; }
            }
            if (any)
            {
                // keep the entry's title (list and search) in step, as its own save would
                if (e is HolyCommunionRecord c) c.Title = Catalog.PersonTitle(c.CivilName, c.BaptismName);
                if (e is ConfirmationRecord f) f.Title = Catalog.PersonTitle(f.CivilName, f.BaptismName);
                if (e is DeathRecord d) d.Title = Catalog.PersonTitle(d.CivilName, d.BaptismName);
                if (e is BetrothalRecord b) b.Title = Catalog.CoupleTitle(b.GroomCivilName, b.GroomBaptismName, b.BrideCivilName, b.BrideBaptismName);
                if (e is MarriageRecord mr) mr.Title = Catalog.CoupleTitle(mr.GroomCivilName, mr.GroomBaptismName, mr.BrideCivilName, mr.BrideBaptismName);
                ctx.Touched.Add(e.Id);
                touched++;
            }
        }
        return Task.FromResult(touched);
    }

    private static readonly Dictionary<string, string> Words = new()
    {
        [nameof(Parishioner.BaptismalName)] = "baptism name", [nameof(Parishioner.Name)] = "name", [nameof(Parishioner.Gender)] = "gender",
        [nameof(Parishioner.FatherName)] = "father's name", [nameof(Parishioner.MotherName)] = "mother's name",
        [nameof(Parishioner.DateOfBirth)] = "date of birth", [nameof(Parishioner.BaptismDate)] = "baptism date",
        [nameof(Parishioner.HolyCommunionDate)] = "First Holy Communion date", [nameof(Parishioner.ConfirmationDate)] = "confirmation date",
        [nameof(Parishioner.MarriageDate)] = "marriage date", [nameof(Parishioner.SpouseName)] = "spouse's name",
    };
    private static string Describe(List<string> keys) => string.Join(", ", keys.Distinct().Select(k => Words.GetValueOrDefault(k, k)));

    private static bool Has(object o, string prop) => o.GetType().GetProperty(prop) is not null;
    private static object? Get(object o, string prop) => o.GetType().GetProperty(prop)?.GetValue(o);
    private static void Set(object o, string prop, object? v)
    {
        var pi = o.GetType().GetProperty(prop)!;
        if (v is string s && pi.PropertyType == typeof(string)) v = s.Trim();
        pi.SetValue(o, v);
    }
    private static bool IsEmpty(object? v) => v is null || (v is string s && string.IsNullOrWhiteSpace(s));
    /// <summary>Exactly the same (spaces at the ends aside): a correction of capital letters counts as a change.</summary>
    private static bool Unchanged(object? a, object? b) =>
        a is string x && b is string y ? string.Equals(x.Trim(), y.Trim(), StringComparison.Ordinal) : (IsEmpty(a) && IsEmpty(b)) || Equals(a, b);
    /// <summary>The same value for matching purposes (case and spaces ignored).</summary>
    private static bool Same(object? a, object? b) =>
        a is string x && b is string y ? string.Equals(x.Trim(), y.Trim(), StringComparison.OrdinalIgnoreCase)
        : (IsEmpty(a) && IsEmpty(b)) || Equals(a, b);
}
