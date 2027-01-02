using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Cdms.Api.Data;
using Cdms.Api.Modules;

namespace Cdms.Api.Endpoints;

/// <summary>
/// Transfer family (from the family's page), in one step each:
///  • Full — the family and all its living members become Transferred;
///  • Members — only the chosen members become Transferred (the family stays);
///  • NewFamily — the chosen members become a new family in this parish (moved, not copied; everyone stays Active).
/// Each makes a Transfer Register entry naming the members, which the transfer certificate prints. Everything is one
/// transaction: on any error nothing is changed. The certificate is issued by the page only after this succeeds.
/// </summary>
public static class FamilyTransferEndpoints
{
    public record NewFamilyInput(string? Name, int? FamilyNo, Guid? WardId, string? HouseNo, string? Phone, string? Address, Guid? HeadId);
    public record TransferInput(
        string Mode, List<Guid>? MemberIds, Guid? NewHeadId, DateOnly? DateOfTransfer, string? ToParish, string? ToDiocese,
        string? Remarks, string? RegistrationNo, NewFamilyInput? NewFamily);

    /// <summary>People who are still part of the family (not deceased, not already gone).</summary>
    private static bool Living(Parishioner p) => p.Status is not (PersonStatus.Deceased or PersonStatus.TransferredOut or PersonStatus.MarriedOut);

    public static void MapFamilyTransfer(this WebApplication app)
    {
        // What the transfer certificate will look like, before anything is saved.
        app.MapPost("/api/families/{id:guid}/transfer/preview", async (ParishDbContext db, ModuleRegistry reg, Guid id, TransferInput input) =>
        {
            var f = await db.Families.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
            if (f is null) return Results.NotFound();
            var members = await db.Parishioners.AsNoTracking().Where(p => p.FamilyId == id).ToListAsync();
            var chosen = Chosen(input, members);
            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            var source = await SourceAsync(db, f, chosen, input, settings);
            var stub = new CertificateIssue
            {
                SerialNo = 0, TypeKey = "transfer", CertificateType = "Transfer Certificate", SourceModule = "transfers", FamilyId = f.Id, Name = f.HeadPerson ?? f.Name, HouseName = f.Name,
                IssueDate = input.DateOfTransfer ?? DateOnly.FromDateTime(DateTime.Today), IssuedBy = "Vicar",
            };
            return Results.Ok(await CertificateEndpoints.Bundle(db, reg, stub, source));
        });

        app.MapPost("/api/families/{id:guid}/transfer", async (ParishDbContext db, ModuleRegistry reg, Guid id, TransferInput input) =>
        {
            var f = await db.Families.FirstOrDefaultAsync(x => x.Id == id);
            if (f is null) return Results.NotFound();
            var members = await db.Parishioners.Where(p => p.FamilyId == id).ToListAsync();
            var living = members.Where(Living).ToList();
            var chosen = Chosen(input, members);
            var mode = input.Mode;
            IResult Bad(string msg) => Results.Problem(msg, statusCode: 400);

            // ---- checks (before anything changes)
            if (mode is not ("Full" or "Members" or "NewFamily")) return Bad("Choose how to transfer.");
            if (mode != "Full")
            {
                if (chosen.Count == 0) return Bad("Choose at least one member.");
                if (chosen.Count >= living.Count) return Bad("All the members are chosen: use Transfer the full family instead, so the family is not left empty.");
            }
            var headLeaving = mode != "Full" && chosen.Any(p => p.IsFamilyHead);
            Parishioner? newHead = null;
            if (headLeaving)
            {
                newHead = living.FirstOrDefault(p => p.Id == input.NewHeadId && !chosen.Contains(p));
                if (newHead is null) return Bad("The head of the family is leaving: choose the new head for the members who stay.");
            }
            Parishioner? newFamilyHead = null;
            if (mode == "NewFamily")
            {
                if (string.IsNullOrWhiteSpace(input.NewFamily?.Name)) return Bad("Enter the new family's name.");
                newFamilyHead = chosen.FirstOrDefault(p => p.Id == input.NewFamily!.HeadId) ?? chosen.FirstOrDefault(p => p.IsFamilyHead) ?? chosen[0];
            }

            var settings = await db.Settings.AsNoTracking().FirstOrDefaultAsync();
            await using var tx = await db.Database.BeginTransactionAsync();
            try
            {
                Guid? newFamilyId = null;
                if (mode == "NewFamily")
                {
                    // the new family, through the Families module (its own checks, e.g. a Athmasthithi No. already used)
                    var nf = input.NewFamily!;
                    var body = JsonSerializer.SerializeToElement(new Dictionary<string, object?>
                    {
                        ["name"] = nf.Name!.Trim(), ["familyNo"] = nf.FamilyNo, ["wardId"] = nf.WardId ?? f.WardId, ["houseNo"] = nf.HouseNo,
                        ["phone"] = nf.Phone ?? f.Phone, ["address"] = nf.Address ?? f.Address, ["status"] = FamilyStatus.Active,
                        ["headPerson"] = newFamilyHead!.Name,
                    });
                    var (nid, errors, _) = await reg.Get("families").SaveAsync(db, null, body);
                    if (errors.Count > 0)
                    {
                        await tx.RollbackAsync();
                        return Results.ValidationProblem(errors.ToDictionary(e => $"newFamily.{e.Key}", e => e.Value));
                    }
                    newFamilyId = nid;
                }

                // ---- statuses and moves
                if (mode == "Full")
                {
                    f.Status = FamilyStatus.TransferredOut;
                    foreach (var p in living) p.Status = PersonStatus.TransferredOut;
                }
                else
                {
                    if (newHead is not null)
                    {
                        foreach (var p in members) p.IsFamilyHead = false;
                        newHead.IsFamilyHead = true;
                        f.HeadPerson = newHead.Name;
                    }
                    foreach (var p in chosen)
                    {
                        if (mode == "Members") p.Status = PersonStatus.TransferredOut;
                        else
                        {
                            p.FamilyId = newFamilyId;               // moved, with all their records
                            p.IsFamilyHead = p.Id == newFamilyHead!.Id;
                        }
                    }
                }

                // ---- the Transfer Register entry the certificate prints
                var printed = mode == "Full" ? living : chosen;
                var ward = f.WardId is { } wid ? await db.Wards.AsNoTracking().Where(w => w.Id == wid).Select(w => $"{w.WardNo}. {w.Name}").FirstOrDefaultAsync() : null;
                var entry = new TransferRecord
                {
                    RegistrationNo = string.IsNullOrWhiteSpace(input.RegistrationNo) ? null : input.RegistrationNo.Trim(),
                    FamilyId = f.Id, FamilyName = f.Name, HeadOfFamily = mode == "Full" ? f.HeadPerson : (newFamilyHead ?? printed.FirstOrDefault(p => p.IsFamilyHead) ?? printed[0]).Name,
                    Ward = ward, MembersNames = Names(printed), MemberIds = string.Join(",", printed.Select(p => p.Id)),
                    Kind = mode, NewFamilyId = newFamilyId,
                    DateOfTransfer = input.DateOfTransfer ?? DateOnly.FromDateTime(DateTime.Today),
                    FromParish = settings?.ParishName, FromDiocese = settings?.Diocese,
                    ToParish = mode == "NewFamily" ? settings?.ParishName : Clean(input.ToParish),
                    ToDiocese = mode == "NewFamily" ? settings?.Diocese : Clean(input.ToDiocese),
                    Remarks = Clean(input.Remarks) ?? (mode == "NewFamily" ? $"Formed a new family in this parish: {input.NewFamily!.Name!.Trim()}." : null),
                };
                db.Add(entry);
                await db.SaveChangesAsync();
                await tx.CommitAsync();
                return Results.Ok(new { transferId = entry.Id, newFamilyId });
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return Results.Problem($"The transfer could not be saved, so nothing was changed. ({ex.GetBaseException().Message})", statusCode: 500);
            }
        });
    }

    private static List<Parishioner> Chosen(TransferInput input, List<Parishioner> members) =>
        input.Mode == "Full" ? members.Where(Living).ToList()
        : members.Where(p => input.MemberIds?.Contains(p.Id) == true && Living(p)).ToList();

    /// <summary>The Transfer entry's fields as the certificate reads them (for the preview).</summary>
    private static async Task<Dictionary<string, object?>> SourceAsync(ParishDbContext db, Family f, List<Parishioner> chosen, TransferInput input, ParishSettings? s)
    {
        var ward = f.WardId is { } wid ? await db.Wards.AsNoTracking().Where(w => w.Id == wid).Select(w => $"{w.WardNo}. {w.Name}").FirstOrDefaultAsync() : null;
        var newFamily = input.Mode == "NewFamily";
        return new()
        {
            ["registrationNo"] = Clean(input.RegistrationNo), ["familyId"] = f.Id, ["familyName"] = f.Name,
            ["headOfFamily"] = input.Mode == "Full" ? f.HeadPerson : (chosen.FirstOrDefault(p => p.Id == input.NewFamily?.HeadId) ?? chosen.FirstOrDefault(p => p.IsFamilyHead) ?? chosen.FirstOrDefault())?.Name,
            ["ward"] = ward, ["membersNames"] = Names(chosen), ["memberIds"] = string.Join(",", chosen.Select(p => p.Id)),
            ["dateOfTransfer"] = input.DateOfTransfer ?? DateOnly.FromDateTime(DateTime.Today),
            ["fromParish"] = s?.ParishName, ["fromDiocese"] = s?.Diocese,
            ["toParish"] = newFamily ? s?.ParishName : Clean(input.ToParish), ["toDiocese"] = newFamily ? s?.Diocese : Clean(input.ToDiocese),
            ["remarks"] = Clean(input.Remarks),
        };
    }

    private static string Names(IEnumerable<Parishioner> people) =>
        string.Join(", ", people.Select(p => string.IsNullOrEmpty(p.BaptismalName) ? p.Name : $"{p.Name} ({p.BaptismalName})"));

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
