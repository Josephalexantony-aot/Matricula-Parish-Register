using System.Globalization;
using Microsoft.Data.Sqlite;
using ParishNext.Api.Data;
using ParishNext.Api.Modules;

namespace ParishNext.Api.Import;

// Informations, Activities, Administration, Accounts (legacy spec 03) and attachments of every module.
public partial class LegacyImporter
{
    /// <summary>Legacy table → (legacy id text → imported record). Used for links and for the photo tables.</summary>
    private readonly Dictionary<string, Dictionary<string, Record>> _info = new(StringComparer.OrdinalIgnoreCase);
    /// <summary>Legacy table → module key of the records imported from it.</summary>
    private readonly Dictionary<string, string> _infoModule = new(StringComparer.OrdinalIgnoreCase);

    partial void ImportActivitiesAndInformations(SqliteConnection src)
    {
        // ---------------------------------------------------------------- lookups first
        var classes = new Dictionary<string, DocumentClassification>();
        InfoImport(src, "classification", "classifications", r =>
        {
            var code = InfoClassCode(r, "id");
            var c = new DocumentClassification { Code = code, Title = Str(r, "title") ?? code ?? "(untitled)", ClassGroup = Str(r, "class_group") };
            if (code is not null) classes.TryAdd(code, c);
            return c;
        }, legacyId: _ => null, key: r => InfoClassCode(r, "id"));
        DocumentClassification? Class(Dictionary<string, object?> r, string col) =>
            InfoClassCode(r, col) is { } code && classes.TryGetValue(code, out var c) ? c : null;

        var offices = new Dictionary<string, ParishOffice>(StringComparer.OrdinalIgnoreCase);
        InfoImport(src, "office", "offices", r =>
        {
            var name = Str(r, "office_name");
            if (name is null || offices.ContainsKey(name)) return null;
            var o = new ParishOffice { Name = name, SortOrder = (int?)Long(r, "preference") ?? (int?)Long(r, "id") };
            offices[name] = o;
            return o;
        });

        // ---------------------------------------------------------------- informations
        InfoImport(src, "documents_scaned", "documents", r =>
        {
            var id = Long(r, "id");
            var cls = Class(r, "classification");
            if (cls is null && Str(r, "classification") is { } raw)
                _r.Warn("documents_scaned", id, "Classification not found", $"Classification code '{raw}' does not exist; document imported without it.");
            var bookNo = (int?)Long(r, "book_no") is > 0 and var b ? b : (int?)null;
            var page = (int?)Long(r, "book_page") is > 0 and var p ? p : (int?)null;
            var title = Str(r, "title");
            if (title is null)
            {
                _r.Note("Scanned documents without a title → titled from classification, book and page");
                var parts = new[] { cls?.Title, bookNo is null ? null : $"Book {bookNo}", page is null ? null : $"page {page}" }.Where(s => s is not null);
                title = string.Join(", ", parts);
                if (title.Length == 0) title = "Scanned document";
            }
            return new ScannedDocument { ClassificationId = cls?.Id, Title = title, Description = Str(r, "description"), BookNo = bookNo, BookPage = page };
        });

        foreach (var table in new[] { "events", "parish_events" })
            InfoImport(src, table, "parishEvents", r => new ParishEvent
            {
                StartDate = Date(r, "start_date", table, Long(r, "id") ?? 0),
                Title = Str(r, "title") ?? "(untitled)",
                EventClass = Str(r, "event_class"),
                Pending = Bool(r, "waiting") == true,
                Notes = Str(r, "notes"),
            });

        InfoImport(src, "event_sequence", "diary", r => new DiaryEntry
        {
            LogDate = Date(r, "seq_date", "event_sequence", Long(r, "id") ?? 0),
            LogTime = TimeOnly.TryParse(Str(r, "seq_time"), CultureInfo.InvariantCulture, out var t) ? t : null,
            Title = Str(r, "title") ?? "(untitled)",
            ClassificationId = Class(r, "seq_class")?.Id,
            WardId = InfoWard(Long(r, "event_id"))?.Id,           // the old screen labelled event_id "Ward no"
            FamilyId = InfoRef(_families, Long(r, "seq_category")),    // labelled "Family No" (family id)
            ParishionerId = InfoRef(_people, Long(r, "category_id")), // labelled "Member Id"
            Pending = Bool(r, "waiting") == true,
            Notes = Str(r, "notes"),
        });

        // Calendar day rows: the calendar is generated now; only days with a description or holiday flag are kept (as diary entries).
        var days = Read(src, "calendar");
        var kept = 0;
        foreach (var r in days)
        {
            var desc = Str(r, "description");
            var holiday = Str(r, "holiday") is { } h && h is not ("0" or "f" or "false");
            if (desc is null && !holiday) continue;
            var day = Date(r, "day", "calendar", 0);
            if (day is null) continue;
            db.Add(new DiaryEntry
            {
                LogDate = day,
                Title = desc is null ? "Holiday" : desc.Length > 200 ? desc[..200] : desc,
                Notes = desc is { Length: > 200 } ? desc : holiday && desc is not null ? "Holiday" : null,
            });
            kept++;
        }
        if (days.Count > kept) _r.Note($"Blank calendar day rows not imported (the calendar is generated now): {days.Count - kept}");
        _r.Counts["calendar"] = [days.Count, kept];

        InfoImport(src, "chronicle", "chronicle", r => new ChronicleEntry
        {
            EventDate = Date(r, "event_date", "chronicle", Long(r, "id") ?? 0),
            EntryDate = Date(r, "entry_date", "chronicle", Long(r, "id") ?? 0),
            Title = Str(r, "title") ?? "(untitled)",
            Description = Str(r, "description"),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "history", "history", r => new ParishHistoryChapter
        {
            SortOrder = (int?)Long(r, "sort_order"),
            Title = Str(r, "title") ?? "(untitled)",
            Description = Str(r, "description"),
            DescriptionMalayalam = Str(r, "malayalam"),
            EntryDate = Date(r, "entry_date", "history", Long(r, "id") ?? 0),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "informations", "informations", r => new InformationNote
        {
            Title = Str(r, "title") ?? "(untitled)",
            Description = Str(r, "description"),
            SortOrder = (int?)Long(r, "sort_order"),
            EntryDate = Date(r, "entry_date", "informations", Long(r, "id") ?? 0),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "parish_news", "news", r => new NewsItem
        {
            EventDate = Date(r, "event_date", "parish_news", Long(r, "id") ?? 0),
            Title = Str(r, "title") ?? "(untitled)",
            Description = Str(r, "description"),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "statistics", "statistics", r => new StatisticEntry
        {
            Category = Str(r, "class"),
            Title = Str(r, "title") ?? "(untitled)",
            Year = (int?)Long(r, "year") is > 0 and var y ? y : null,
            TotalNo = (int?)Long(r, "total_no"),
            EntryDate = Date(r, "entry_date", "statistics", Long(r, "id") ?? 0),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "guide", "guide", r => new GuideTopic
        {
            Title = Str(r, "title") ?? "(untitled)",
            SubTitle = Str(r, "sub_title"),
            Content = Str(r, "content"),
            ScreenKey = Str(r, "ref_name"),
            SerialNo = Str(r, "ser_no"),
            Chapter = Str(r, "chapter"),
        });

        InfoImport(src, "address_book", "addressBook", r => new AddressBookEntry
        {
            Name = Str(r, "name") ?? "(no name)",
            HouseName = Str(r, "house_name"),
            Address = Str(r, "address"),
            Place = Str(r, "place"),
            Phone = Str(r, "phone"),
            Mobile = Str(r, "mob_phone"),
            Category = Str(r, "classification"),
            Email = Str(r, "email"),
            DateOfBirth = Date(r, "date_of_birth", "address_book", Long(r, "id") ?? 0),
            Notes = Str(r, "notes"),
        });

        // ---------------------------------------------------------------- activities
        InfoImport(src, "poduyogam", "poduyogam", r => new GeneralBodyMeeting
        {
            MeetingDate = Date(r, "meeting_date", "poduyogam", Long(r, "id") ?? 0),
            Title = Str(r, "title") ?? "General body meeting",
            ParticipantsCount = (int?)Long(r, "no_of_participants"),
            Description = Str(r, "description"),
            Decisions = Str(r, "decisions"),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "ward_meetings", "wardMeetings", r => new WardMeeting
        {
            MeetingDate = Date(r, "meeting_date", "ward_meetings", Long(r, "id") ?? 0),
            WardId = InfoWard(Long(r, "ward_no"))?.Id,
            Title = Str(r, "title") ?? "Ward meeting",
            Description = Str(r, "description"),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "participants", "meetingParticipants", r =>
        {
            var id = Long(r, "id");
            var meeting = InfoLookup("ward_meetings", Long(r, "meeting_id"));
            if (meeting is null) { _r.Warn("participants", id, "Meeting not found", $"Ward meeting #{Long(r, "meeting_id")} does not exist; attendance row skipped."); return null; }
            var person = Long(r, "member_id") is { } pid && _people.TryGetValue(pid, out var p) ? p : null;
            var fam = Long(r, "family_id") is { } fid && _families.TryGetValue(fid, out var f) ? f : null;
            if (person is null && fam is null) { _r.Warn("participants", id, "Person not found", "Neither the person nor the family exists; attendance row skipped."); return null; }
            return new WardMeetingParticipant
            {
                WardMeetingId = meeting.Id,
                ParishionerId = person?.Id,
                FamilyId = fam?.Id ?? person?.Family?.Id,
                Name = person?.Name ?? fam!.Name,
            };
        });

        foreach (var (table, kind) in new[] { ("church_events", "Event"), ("church_functions", "Function") })
            InfoImport(src, table, "churchEvents", r => new ChurchEvent
            {
                EventDate = Date(r, "event_date", table, Long(r, "id") ?? 0),
                Title = Str(r, "title") ?? "(untitled)",
                Kind = kind,
                Description = Str(r, "description"),
                Notes = Str(r, "notes"),
            });

        InfoImport(src, "family_events", "familyEvents", r => new FamilyEvent
        {
            EventDate = Date(r, "event_date", "family_events", Long(r, "id") ?? 0),
            Title = Str(r, "title") ?? "(untitled)",
            FamilyName = Str(r, "family_name"),
            Description = Str(r, "description"),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "official_visits", "officialVisits", r => new OfficialVisit
        {
            VisitDate = Date(r, "visit_date", "official_visits", Long(r, "id") ?? 0),
            Title = Str(r, "title") ?? "(untitled)",
            Visitors = Str(r, "visitors_name"),
            Description = Str(r, "description"),
            Notes = Str(r, "notes"),
        });

        InfoImport(src, "sunday_mass", "sundayMass", r => new SundayMassEntry
        {
            MassDate = Date(r, "date_sunday", "sunday_mass", Long(r, "id") ?? 0),
            Title = Str(r, "title") ?? "Sunday mass",
            Ministers = Str(r, "ministers"),
            TotalCollection = InfoMoney(r, "total_collection"),
            Description = Str(r, "description"),
            Notes = Str(r, "notes"),
        });

        // ---------------------------------------------------------------- administration
        InfoImport(src, "administration", "administration", r =>
        {
            var id = Long(r, "id") ?? 0;
            var officeName = Str(r, "office_name");
            ParishOffice? office = null;
            if (officeName is not null && !offices.TryGetValue(officeName, out office))
            {
                office = new ParishOffice { Name = officeName };
                offices[officeName] = office;
                db.Add(office);
                _r.Note("Office names used by office bearers but missing from the office list → added");
            }
            // to_date was free text ("till date" …): keep real dates, move anything else to the notes.
            var toText = TextDate(r, "to_date", "administration");
            DateOnly? to = null;
            string? toNote = null;
            if (toText is not null)
            {
                if (DateOnly.TryParseExact(toText.Length > 10 ? toText[..10] : toText, (string[])["yyyy-MM-dd", "dd/MM/yyyy", "d/M/yyyy", "dd-MM-yyyy"],
                        CultureInfo.InvariantCulture, DateTimeStyles.None, out var d)) to = d;
                else toNote = $"To: {toText}";
            }
            var notes = string.Join("\n", new[] { Str(r, "notes"), toNote }.Where(s => s is not null));
            return new OfficeBearer
            {
                OfficeId = office?.Id,
                Title = Str(r, "title"),
                Name = Str(r, "name") ?? "(no name)",
                ParishionerId = InfoRef(_people, Long(r, "reg_id")),
                FromDate = Date(r, "from_date", "administration", id),
                ToDate = to,
                FormerMember = Bool(r, "former_member") == true,
                SortOrder = (int?)Long(r, "sort_order") is > 0 and var so ? so : null,
                Phone = Str(r, "phone_no"),
                Address = Str(r, "address"),
                Notes = notes.Length > 0 ? notes : null,
            };
        });

        var archiveClasses = new Dictionary<string, ArchiveClass>(StringComparer.OrdinalIgnoreCase);
        InfoImport(src, "archive_class", "archiveClasses", r =>
        {
            var c = new ArchiveClass { Code = Str(r, "id"), Name = Str(r, "name") ?? Str(r, "id") ?? "(unnamed)", Description = Str(r, "description") };
            if (c.Code is not null) archiveClasses.TryAdd(c.Code, c);
            return c;
        });
        InfoImport(src, "archive", "archives", r => new ArchiveRecord
        {
            Title = Str(r, "title") ?? "(untitled)",
            ArchiveClassId = Str(r, "class") is { } k && archiveClasses.TryGetValue(k, out var ac) ? ac.Id : null,
            ArchiveDate = Date(r, "archive_date", "archive", Long(r, "id") ?? 0),
            Year = (int?)Long(r, "year") is > 0 and var y ? y : null,
            Subject = Str(r, "subject"),
            PreparedBy = Str(r, "prepared_by"),
            Content = Str(r, "content"),
            Notes = Str(r, "notes"),
        });

        var orderClasses = new Dictionary<string, OrderClass>(StringComparer.OrdinalIgnoreCase);
        InfoImport(src, "order_class", "orderClasses", r =>
        {
            var c = new OrderClass { Code = Str(r, "id"), Name = Str(r, "name") ?? Str(r, "id") ?? "(unnamed)", Description = Str(r, "description") };
            if (c.Code is not null) orderClasses.TryAdd(c.Code, c);
            return c;
        });
        InfoImport(src, "orders", "orders", r => new ParishOrder
        {
            OrderNo = Str(r, "order_no"),
            SpecialNo = Str(r, "special_no"),
            Title = Str(r, "title") ?? Str(r, "subject") ?? "(untitled)",
            OrderClassId = Str(r, "class") is { } k && orderClasses.TryGetValue(k, out var oc) ? oc.Id : null,
            OrderDate = Date(r, "order_date", "orders", Long(r, "id") ?? 0),
            Subject = Str(r, "subject"),
            OrderBy = Str(r, "order_by"),
            Content = Str(r, "content"),
            Notes = Str(r, "notes"),
        });

        // letter_classification only exists in old PostgreSQL editions: classes are created from the codes used.
        var letterClasses = new Dictionary<string, LetterClass>(StringComparer.OrdinalIgnoreCase);
        InfoImport(src, "letter", "letters", r =>
        {
            LetterClass? cls = null;
            if (Str(r, "class") is { } code && !letterClasses.TryGetValue(code, out cls))
            {
                cls = new LetterClass { Code = code, Name = code };
                letterClasses[code] = cls;
                db.Add(cls);
            }
            var received = Bool(r, "received") == true;
            var sent = Bool(r, "send") == true;
            return new LetterRecord
            {
                Direction = received ? "Received" : sent ? "Sent" : null,
                LetterDate = Date(r, "letter_date", "letter", Long(r, "id") ?? 0),
                Subject = Str(r, "subject") ?? "(no subject)",
                LetterClassId = cls?.Id,
                OurRef = Str(r, "myref"), YourRef = Str(r, "yourref"),
                Sender = Str(r, "sender"), ReplyBy = Str(r, "reply_by"),
                FromAddress = Str(r, "from_address"), ToAddress = Str(r, "to_address"),
                Opening = Str(r, "opening"), Content = Str(r, "content"), Closing = Str(r, "closing"),
                Telephone = Str(r, "telephone"), Email = Str(r, "email"), Enclosures = Str(r, "encl"),
                Signature = Str(r, "signature"), Location = Str(r, "location"),
                Letterhead = Bool(r, "logo") == true, Confidential = Bool(r, "confidential") == true, Malayalam = Bool(r, "malayalam") == true,
                Notes = Str(r, "notes"),
            };
        });

        InfoImport(src, "hierarchy", "hierarchy", r => new HierarchyEntry
        {
            Title = Str(r, "title") ?? "(untitled)",
            Description = Str(r, "description"),
            SortOrder = (int?)Long(r, "sort_order"),
        });

        InfoImport(src, "manage_task", "tasks", r => new ParishTask
        {
            TaskDate = Date(r, "task_date", "manage_task", Long(r, "id") ?? 0),
            TaskTime = TimeOnly.TryParse(Str(r, "task_time"), CultureInfo.InvariantCulture, out var t) ? t : null,
            Title = Str(r, "description") ?? "(task)",
            Priority = (int?)Long(r, "preference"),
            Category = Str(r, "class"),
            AssignedTo = Str(r, "login_by"),
            Done = Bool(r, "done") == true,
            Suspended = Bool(r, "suspend") == true,
            Notes = Str(r, "notes"),
        });

        // ---------------------------------------------------------------- accounts (all empty in known installs)
        InfoImport(src, "collection_type", "collectionTypes", r => new CollectionType { Name = Str(r, "name") ?? "(unnamed)", Notes = Str(r, "notes") });
        // A legacy "collections" row is a collection drive (campaign); it becomes a collection type.
        InfoImport(src, "collections", "collectionTypes", r =>
        {
            var notes = string.Join("\n", new[] { Str(r, "description"), Str(r, "notes") }.Where(s => s is not null));
            return new CollectionType { Name = Str(r, "title") ?? "(unnamed)", Frequency = "One-time", Notes = notes.Length > 0 ? notes : null };
        });

        var serials = new Dictionary<string, int>();
        InfoImport(src, "collect", "collections", r =>
        {
            var id = Long(r, "id");
            var amount = InfoMoney(r, "amount");
            if (Bool(r, "received") != true) { _r.Note("Unpaid collection lines (legacy 'collect', received = no) not imported"); return null; }
            var date = Date(r, "received_date", "collect", id ?? 0);
            if (date is null || amount is not > 0) { _r.Warn("collect", id, "Incomplete receipt", "Received collection without a date or amount; not imported. Enter it as a receipt if needed."); return null; }
            var fam = Long(r, "family_id") is { } fid && _families.TryGetValue(fid, out var f) ? f : null;
            var fy = Catalog.FinancialYearOf(date.Value);
            var serial = serials[fy] = serials.GetValueOrDefault(fy) + 1;
            return new CollectionReceipt
            {
                ReceiptDate = date, FinancialYear = fy, SerialNo = serial, ReceiptNo = $"{fy}/{serial:0000}",
                Amount = amount, Mode = "Cash",
                FamilyId = fam?.Id, ReceivedFrom = fam?.Name,
                WardId = InfoWard(Long(r, "ward_no"))?.Id ?? fam?.Ward?.Id,
                CollectionTypeId = InfoLookup("collections", Long(r, "collection_id"))?.Id,
                Notes = Str(r, "notes"),
            };
        }, order: rows => rows.OrderBy(r => Str(r, "received_date") ?? "").ThenBy(r => Long(r, "id") ?? 0));

        InfoImport(src, "ward_register", "wardCollections", r =>
        {
            var id = Long(r, "id") ?? 0;
            var paid = Date(r, "date_paid", "ward_register", id);
            var entry = Date(r, "entry_date", "ward_register", id);
            var fam = Long(r, "family_id") is { } fid && _families.TryGetValue(fid, out var f) ? f : null;
            var period = (paid ?? entry)?.ToString("yyyy-MM", CultureInfo.InvariantCulture);
            if (period is null) _r.Warn("ward_register", id, "No period", "Register line has no payment or entry date, so its month is unknown. Please set the period.");
            var due = InfoMoney(r, "amount");
            var amountPaid = InfoMoney(r, "amount_paid");
            return new WardCollectionEntry
            {
                Period = period,
                FamilyId = fam?.Id,
                WardId = InfoWard(Long(r, "ward_no"))?.Id ?? fam?.Ward?.Id,
                WardUnit = (int?)Long(r, "unit_no") is > 0 and var u ? u : null,
                HouseName = Str(r, "house_name") ?? fam?.Name ?? "(no name)",
                HeadOfFamily = Str(r, "head_of_family") ?? fam?.HeadPerson,
                AmountDue = due, AmountPaid = amountPaid, Balance = (due ?? 0) - (amountPaid ?? 0),
                DatePaid = paid, EntryDate = entry,
                BookNo = (int?)Long(r, "book_no") is > 0 and var b ? b : null,
                BookPageNo = (int?)Long(r, "book_page_no") is > 0 and var pg ? pg : null,
                Notes = Str(r, "notes"),
            };
        });
    }

    // ==================================================================== attachments

    /// <summary>Photo tables of other areas: legacy table → candidate module keys (first one registered wins).</summary>
    private static readonly Dictionary<string, string[]> InfoOtherAreaPhotoModules = new(StringComparer.OrdinalIgnoreCase)
    {
        ["institutions"] = ["institutions"],
        ["religious_member"] = ["religious", "religiousMembers"],
        ["convent_member"] = ["conventMembers", "convent"],
        ["sunday_school_staff"] = ["sundaySchoolStaff", "catechismStaff"],
        ["sunday_school_students"] = ["sundaySchoolStudents", "catechismStudents"],
        ["family_tomb_register"] = ["tombs", "familyTombs", "tombRegister"],
        ["pub_index"] = ["publications", "pubIndex"],
    };

    partial void ImportAttachments(SqliteConnection src)
    {
        var tables = new List<string>();
        using (var cmd = src.CreateCommand())
        {
            cmd.CommandText = "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE '%\\_photo' ESCAPE '\\' ORDER BY name";
            using var rd = cmd.ExecuteReader();
            while (rd.Read()) tables.Add(rd.GetString(0));
        }

        var registry = Catalog.Build();
        var total = 0;
        var imported = 0;
        foreach (var table in tables)
        {
            var owner = table[..^"_photo".Length];
            var rows = Read(src, table);
            if (rows.Count == 0) continue;
            total += rows.Count;
            var resolve = InfoPhotoResolver(owner, registry);
            if (resolve is null)
            {
                _r.Warn(table, null, "Photos not imported", $"{rows.Count} photo(s) of legacy table '{owner}' could not be linked: that table is not imported as a module.");
                _r.Counts[table] = [rows.Count, 0];
                continue;
            }
            var count = 0;
            foreach (var r in rows)
            {
                var key = Str(r, "id") ?? "";
                var ownerId = key.Split('.', ',')[0].Trim();
                var target = resolve.Value.Find(ownerId);
                if (target is null) { _r.Warn(table, long.TryParse(ownerId, out var l) ? l : null, "Photo owner not found", $"Photo '{key}' belongs to a record that was not imported; skipped."); continue; }
                byte[] data;
                try { data = Convert.FromBase64String((Str(r, "image") ?? "").Replace("\n", "").Replace("\r", "")); }
                catch (FormatException) { _r.Warn(table, null, "Unreadable photo", $"Photo '{key}' is not valid base64; skipped."); continue; }
                if (data.Length == 0) { _r.Note($"Empty photo rows skipped ({table})"); continue; }

                var (type, name) = InfoPhotoFileType(Str(r, "doc_type"), data, $"{owner}-{ownerId}");
                db.Attachments.Add(new Attachment
                {
                    Module = resolve.Value.Module, RecordId = target.Value, FileName = name, ContentType = type,
                    Data = data, Size = data.Length, Caption = r.ContainsKey("description") ? Str(r, "description") : null,
                    CreatedBy = "import",
                });
                count++;
            }
            _r.Counts[table] = [rows.Count, count];
            imported += count;
        }
        _r.Counts["attachments (all photo tables)"] = [total, imported];
    }

    private readonly record struct InfoPhotoTarget(string Module, Func<string, Guid?> Find);

    private InfoPhotoTarget? InfoPhotoResolver(string owner, ModuleRegistry registry)
    {
        static Guid? PhotoById<T>(Dictionary<long, T> map, string id) where T : Record =>
            long.TryParse(id, out var l) && map.TryGetValue(l, out var x) ? x.Id : null;

        switch (owner.ToLowerInvariant())
        {
            case "family": return new InfoPhotoTarget("families", id => PhotoById(_families, id));
            case "parishioner": return new InfoPhotoTarget("parishioners", id => PhotoById(_people, id));
            case "baptism_register": return new InfoPhotoTarget("baptisms", id => PhotoById(_baptisms, id));
            case "parish_ward": return new InfoPhotoTarget("wards", id => _wards.Values.FirstOrDefault(w => w.LegacyId?.ToString(CultureInfo.InvariantCulture) == id)?.Id);
        }
        if (_info.TryGetValue(owner, out var mine))
            return new InfoPhotoTarget(_infoModule[owner], id => mine.TryGetValue(id, out var x) ? x.Id : null);

        // Records of other areas: find them among the entities added by this import, by LegacyId.
        if (InfoOtherAreaPhotoModules.TryGetValue(owner, out var keys))
            foreach (var key in keys)
                if (registry.TryGet(key, out var h))
                {
                    var type = h.Def.EntityType;
                    var index = db.ChangeTracker.Entries<Record>().Where(e => e.Entity.GetType() == type && e.Entity.LegacyId is not null)
                        .GroupBy(e => e.Entity.LegacyId!.Value).ToDictionary(g => g.Key, g => g.First().Entity.Id);
                    return new InfoPhotoTarget(h.Def.Key, id => long.TryParse(id, out var l) && index.TryGetValue(l, out var g) ? g : null);
                }
        return null;
    }

    /// <summary>Content type and file name from the legacy doc_type ("image/jpeg", "file:scan.pdf" …) or the file's first bytes.</summary>
    private static (string Type, string Name) InfoPhotoFileType(string? docType, byte[] data, string baseName)
    {
        if (docType is not null && docType.StartsWith("file:", StringComparison.OrdinalIgnoreCase))
        {
            var name = Path.GetFileName(docType[5..].Trim());
            if (name.Length > 0) return (Endpoints.AttachmentEndpoints.ContentTypeFor(name) ?? "application/octet-stream", name);
        }
        var type = docType?.Contains('/') == true ? docType.Trim().ToLowerInvariant() : InfoPhotoSniff(data);
        type = type switch { "image/jpg" => "image/jpeg", "application/doc" => "application/msword", "audio/mp3" => "audio/mpeg", "video/3gp" => "video/3gpp", _ => type };
        var ext = type switch
        {
            "image/jpeg" => ".jpg", "image/png" => ".png", "image/gif" => ".gif", "image/bmp" => ".bmp", "image/webp" => ".webp",
            "application/pdf" => ".pdf", "application/msword" => ".doc", "audio/mpeg" => ".mp3",
            "video/mp4" => ".mp4", "video/3gpp" => ".3gp", "text/html" => ".html", _ => "",
        };
        if (type is "text/html" or "image/svg+xml") type = "application/octet-stream"; // never serve imported markup as a page
        return (type, baseName + ext);
    }

    private static string InfoPhotoSniff(byte[] d) =>
        d.Length >= 4 && d[0] == 0xFF && d[1] == 0xD8 ? "image/jpeg"
        : d.Length >= 4 && d[0] == 0x89 && d[1] == 0x50 && d[2] == 0x4E && d[3] == 0x47 ? "image/png"
        : d.Length >= 4 && d[0] == 0x25 && d[1] == 0x50 && d[2] == 0x44 && d[3] == 0x46 ? "application/pdf"
        : d.Length >= 3 && d[0] == 0x47 && d[1] == 0x49 && d[2] == 0x46 ? "image/gif"
        : "application/octet-stream";

    // ==================================================================== helpers

    /// <summary>Reads a legacy table, maps each row (null = skip), adds it and remembers legacy id → record for links and photos.</summary>
    private void InfoImport<T>(SqliteConnection src, string table, string module, Func<Dictionary<string, object?>, T?> map,
        Func<Dictionary<string, object?>, long?>? legacyId = null, Func<Dictionary<string, object?>, string?>? key = null,
        Func<IEnumerable<Dictionary<string, object?>>, IEnumerable<Dictionary<string, object?>>>? order = null) where T : Record
    {
        var rows = Read(src, table);
        var ids = new Dictionary<string, Record>();
        _info[table] = ids;
        _infoModule[table] = module;
        var n = 0;
        foreach (var r in order is null ? rows : order(rows))
        {
            var rec = map(r);
            if (rec is null) continue;
            rec.LegacyId = legacyId is null ? Long(r, "id") : legacyId(r);
            var k = key is null ? Str(r, "id") : key(r);
            if (k is not null && !ids.TryAdd(k, rec)) { _r.Warn(table, rec.LegacyId, "Duplicate id", $"Duplicate id {k}; kept the first one."); continue; }
            db.Add(rec);
            n++;
        }
        _r.Counts[table] = [rows.Count, n];
    }

    private Record? InfoLookup(string table, long? id) =>
        id is not null && _info.TryGetValue(table, out var m) && m.TryGetValue(id.Value.ToString(CultureInfo.InvariantCulture), out var rec) ? rec : null;

    private static Guid? InfoRef<T>(Dictionary<long, T> map, long? id) where T : Record =>
        id is > 0 && map.TryGetValue(id.Value, out var x) ? x.Id : null;

    private Ward? InfoWard(long? no) => no is > 0 && _wards.TryGetValue((int)no.Value, out var w) ? w : null;

    private decimal? InfoMoney(Dictionary<string, object?> r, string col) =>
        Double(r, col) is { } d && d != 0 ? Math.Round((decimal)d, 2) : null;

    /// <summary>Classification codes were stored as float ("1" for 1.0): normalise to "1.0", "1.1".</summary>
    private string? InfoClassCode(Dictionary<string, object?> r, string col)
    {
        var s = Str(r, col);
        if (s is null) return null;
        return double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out var d) ? d.ToString("0.0###", CultureInfo.InvariantCulture) : s;
    }
}
