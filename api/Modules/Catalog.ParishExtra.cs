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
                new("entryDate", "Entry date", Date) { Section = "Other" },
                new("sortOrder", "Sort order", Integer),
                new("notes", "Notes", LongText) { Wide = true },
            ],
            Validate = (rec, ctx) =>
            {
                var m = (ReligiousMember)rec;
                if (m.FeastDay is int d && (d < 1 || d > 31)) ctx.Error("feastDay", "Feast day must be between 1 and 31.");
                return Task.CompletedTask;
            },
        });

        r.Add<WardUnit>(new ModuleDef
        {
            Key = "wardUnits", Title = "Ward units", Singular = "Ward unit", Menu = "Parish", Order = 35, Icon = "map",
            TitleField = "name", DefaultSort = "unitNo", DefaultSortDesc = false,
            Description = "Sub-divisions of a ward. Families record the unit number.",
            Fields =
            [
                new("wardId", "Ward", Reference) { Ref = "wards", List = true, Filter = true },
                new("unitNo", "Unit No.", Integer) { List = true, Search = true },
                new("name", "Unit name") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("unitLeaders", "Unit leaders", LongText) { Wide = true },
                new("prayerMeetings", "Prayer meetings", LongText) { Wide = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
        });

        r.Add<Forane>(new ModuleDef
        {
            Key = "foranes", Title = "Foranes", Singular = "Forane", Menu = "Parish", Order = 70, Icon = "church",
            TitleField = "name", SubtitleField = "place", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("place", "Place") { List = true, Search = true },
                new("phone", "Phone No.", Phone) { List = true },
                new("establishedYear", "Established year", Year),
                new("address", "Address", LongText) { Wide = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
        });

        r.Add<ParishionerRelation>(new ModuleDef
        {
            Key = "relations", Title = "Member relations", Singular = "Relation", Menu = "Parish", Order = 60, Icon = "people",
            TitleField = "relationType", DefaultSort = "createdAt",
            Description = "Relations between members of different families, e.g. a married-out daughter and her parents.",
            Fields =
            [
                new("parishionerId", "Member", Reference) { Ref = "parishioners", Required = true, List = true, Filter = true },
                new("relationType", "Relation", Select) { Options = FamilyPositions, AllowOther = true, Required = true, List = true, Search = true, Help = "What the relative is to the member, e.g. Daughter." },
                new("relativeId", "Relative", Reference) { Ref = "parishioners", Required = true, List = true, Filter = true },
                new("notes", "Notes", LongText) { Wide = true },
            ],
            Validate = (rec, ctx) =>
            {
                var x = (ParishionerRelation)rec;
                if (x.ParishionerId is not null && x.ParishionerId == x.RelativeId) ctx.Error("relativeId", "A person cannot be their own relative.");
                return Task.CompletedTask;
            },
        });
    }
}
