using Cdms.Api.Data;
using static Cdms.Api.Modules.FieldType;

namespace Cdms.Api.Modules;

// Parish menu: religious members, ward units, foranes, parishioner relations (spec 01-parish-core §6, §7, §12, §17).
public static partial class Catalog
{
    public static readonly string[] ReligiousCategories = ["Priest", "Sister", "Brother", "Seminarian", "Novice", "Bishop"];

    static partial void AddParishExtra(ModuleRegistry r)
    {
        r.Add<ReligiousMember>(new ModuleDef
        {
            Key = "religiousMembers", Title = "Religious members", Singular = "Religious member", Menu = "Parish", Order = 40, Icon = "church",
            TitleField = "name", SubtitleField = "congregation", DefaultSort = "name", DefaultSortDesc = false,
            Description = "Priests, sisters and brothers who come from this parish.",
            ListData = ["feastMonth", "feastDay", "phone", "presentAddress"],   // for the printed list
            Fields =
            [
                new("name", "Name (religious name)") { Required = true, List = true, Search = true, MaxLength = 100, Section = "Religious member" },
                new("parishionerId", "Member", Reference) { Ref = "parishioners", List = true, Help = "The person in the parish directory (family member)." },
                new("category", "Member category", Select) { Options = ReligiousCategories, AllowOther = true, List = true, Filter = true },
                new("congregation", "Congregation / diocese") { List = true, Search = true, MaxLength = 100 },
                new("ordinationDate", "Date of ordination", Date) { List = true },
                new("professionDate", "Date of profession", Date) { List = true },
                new("feastMonth", "Feast month", Select) { Options = Months, Section = "Feast & contact" },
                new("feastDay", "Feast day (day of month)", Integer),
                new("phone", "Phone No.", Phone) { Search = true },
                new("presentAddress", "Present address", LongText) { Wide = true },
                new("entryDate", "Entry date", Date) { Hidden = true, List = false },   // hidden (Jan 2027); stored values kept
                new("sortOrder", "Sort order", Integer) { Hidden = true, List = false },
                new("notes", "Notes", LongText) { Wide = true },
            ],
            Validate = (rec, ctx) =>
            {
                var m = (ReligiousMember)rec;
                if (m.FeastDay is int d && (d < 1 || d > 31)) ctx.Error("feastDay", "Feast day must be between 1 and 31.");
                return Task.CompletedTask;
            },
        });
    }
}
