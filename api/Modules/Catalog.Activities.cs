using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using static ParishNext.Api.Modules.FieldType;

namespace ParishNext.Api.Modules;

public static partial class Catalog
{
    static partial void AddActivities(ModuleRegistry r)
    {
        const string M = "Activities";

        r.Add<ChurchEvent>(new ModuleDef
        {
            Key = "churchEvents", Title = "Church events & functions", Singular = "Church event", Menu = M, Order = 300, Icon = "church",
            TitleField = "title", SubtitleField = "kind", DefaultSort = "eventDate",
            Fields =
            [
                new("eventDate", "Date", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("kind", "Kind", Select) { Options = ["Event", "Function"], AllowOther = true, List = true, Filter = true },
                new("description", "Description", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<GeneralBodyMeeting>(new ModuleDef
        {
            Key = "poduyogam", Title = "Poduyogam (general body)", Singular = "General body meeting", Menu = M, Order = 310, Icon = "groups",
            Description = "Parish general body meetings and their decisions.",
            TitleField = "title", DefaultSort = "meetingDate",
            Fields =
            [
                new("meetingDate", "Meeting date", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("participantsCount", "No. of participants", Integer) { List = true },
                new("description", "Agenda / description", LongText) { Search = true },
                new("decisions", "Decisions", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<WardMeeting>(new ModuleDef
        {
            Key = "wardMeetings", Title = "Ward meetings", Singular = "Ward meeting", Menu = M, Order = 320, Icon = "groups",
            TitleField = "title", DefaultSort = "meetingDate",
            Fields =
            [
                new("meetingDate", "Meeting date", Date) { List = true, Filter = true },
                new("wardId", "Ward", Reference) { Ref = "wards", List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("venue", "Venue (house)") { Search = true },
                new("description", "Minutes", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<WardMeetingParticipant>(new ModuleDef
        {
            Key = "meetingParticipants", Title = "Ward meeting attendance", Singular = "Participant", Menu = M, Order = 325, Icon = "person",
            Description = "Who attended a ward meeting. Filter by meeting to see one meeting's attendance.",
            TitleField = "name", DefaultSort = "name", DefaultSortDesc = false, AllowDelete = true,
            Fields =
            [
                new("wardMeetingId", "Ward meeting", Reference) { Ref = "wardMeetings", List = true, Filter = true },
                new("parishionerId", "Parishioner", Reference) { Ref = "parishioners" },
                new("familyId", "Family", Reference) { Ref = "families", List = true, Filter = true },
                new("name", "Name") { List = true, Search = true, ReadOnly = true },
                new("notes", "Notes"),
            ],
            Validate = async (rec, ctx) =>
            {
                var p = (WardMeetingParticipant)rec;
                if (p.WardMeetingId is null) ctx.Error("wardMeetingId", "Choose the meeting.");
                if (p.ParishionerId is null && p.FamilyId is null) ctx.Error("parishionerId", "Choose a parishioner or a family.");
                if (p.ParishionerId is { } pid)
                {
                    var person = await ctx.Db.Parishioners.AsNoTracking().FirstOrDefaultAsync(x => x.Id == pid);
                    if (person is not null) { p.Name = person.Name; p.FamilyId ??= person.FamilyId; }
                }
                else if (p.FamilyId is { } fid)
                    p.Name = (await ctx.Db.Families.AsNoTracking().Where(x => x.Id == fid).Select(x => x.Name).FirstOrDefaultAsync()) ?? "";
                if (p.WardMeetingId is { } mid && p.ParishionerId is { } person2 &&
                    await ctx.Db.Set<WardMeetingParticipant>().AnyAsync(x => x.WardMeetingId == mid && x.ParishionerId == person2 && x.Id != p.Id))
                    ctx.Error("parishionerId", "This person is already recorded for the meeting.");
            },
        });

        r.Add<FamilyEvent>(new ModuleDef
        {
            Key = "familyEvents", Title = "Family events", Singular = "Family event", Menu = M, Order = 330, Icon = "family",
            Description = "House blessings and other events in parish families.",
            TitleField = "title", SubtitleField = "familyName", DefaultSort = "eventDate",
            Fields =
            [
                new("eventDate", "Date", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("familyId", "Family", Reference) { Ref = "families", List = true, Filter = true },
                new("familyName", "Family name (if not in the directory)") { Search = true, MaxLength = 200 },
                new("description", "Description", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<OfficialVisit>(new ModuleDef
        {
            Key = "officialVisits", Title = "Official visits", Singular = "Official visit", Menu = M, Order = 340, Icon = "visit",
            Description = "Visits by the bishop and other officials.",
            TitleField = "title", SubtitleField = "visitors", DefaultSort = "visitDate",
            Fields =
            [
                new("visitDate", "Visit date", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150 },
                new("visitors", "Visitor(s)") { List = true, Search = true, MaxLength = 250 },
                new("description", "Description", LongText) { Search = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<SundayMassEntry>(new ModuleDef
        {
            Key = "sundayMass", Title = "Sunday mass", Singular = "Sunday mass", Menu = M, Order = 350, Icon = "church",
            Description = "Sunday mass log with ministers and the collection amount.",
            TitleField = "title", DefaultSort = "massDate",
            Fields =
            [
                new("massDate", "Date", Date) { List = true, Filter = true },
                new("title", "Title") { Required = true, List = true, Search = true, MaxLength = 150, Help = "e.g. Holy Qurbana 7:00 am" },
                new("ministers", "Celebrant / ministers") { List = true, Search = true, MaxLength = 200 },
                new("totalCollection", "Collection amount", FieldType.Decimal) { List = true },
                new("description", "Description", LongText),
                new("notes", "Notes", LongText),
            ],
            Validate = (rec, ctx) =>
            {
                if (((SundayMassEntry)rec).TotalCollection < 0) ctx.Error("totalCollection", "The amount cannot be negative.");
                return Task.CompletedTask;
            },
        });
    }
}
