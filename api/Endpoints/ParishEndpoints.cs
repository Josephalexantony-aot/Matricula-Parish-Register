using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using ParishNext.Api.Security;

namespace ParishNext.Api.Endpoints;

/// <summary>Rich family / parishioner views used by the custom Families and Parishioner screens.</summary>
public static class ParishEndpoints
{
    public static void MapParish(this RouteGroupBuilder api)
    {
        // ------------------------------------------------------------ families
        api.MapGet("/families", async (ParishDbContext db, string? q, Guid? wardId, string? status, bool? isDalitFamily, bool includeInactive = false, int page = 1, int pageSize = 25) =>
        {
            var query = db.Families.AsNoTracking();
            // status: a FamilyStatus value, or "all"; default = current families only (as in the old system).
            if (!string.IsNullOrWhiteSpace(status) && status != "all") query = query.Where(f => f.Status == status);
            else if (string.IsNullOrWhiteSpace(status) && !includeInactive) query = query.Where(f => f.Status == FamilyStatus.Active);
            if (isDalitFamily is not null) query = query.Where(f => f.IsDalitFamily == isDalitFamily);
            if (wardId is not null) query = query.Where(f => f.WardId == wardId);
            if (!string.IsNullOrWhiteSpace(q))
            {
                var term = q.Trim();
                var like = $"%{term}%";
                var isNo = int.TryParse(term, out var no);
                query = query.Where(f =>
                    (isNo && f.FamilyNo == no) ||
                    EF.Functions.Like(f.Name, like) ||
                    EF.Functions.Like(f.NameMalayalam ?? "", like) ||
                    EF.Functions.Like(f.HeadPerson ?? "", like) ||
                    EF.Functions.Like(f.Place ?? "", like) ||
                    f.Members.Any(m => EF.Functions.Like(m.Name, like)));
            }
            var total = await query.CountAsync();
            var items = await query
                .OrderBy(f => f.Ward!.WardNo).ThenBy(f => f.FamilyNo).ThenBy(f => f.Name)
                .Skip((Math.Max(page, 1) - 1) * pageSize).Take(Math.Clamp(pageSize, 1, 100))
                .Select(f => new
                {
                    f.Id, f.FamilyNo, f.RegisterBookNo, f.RegisterPageNo, f.Name, f.NameMalayalam, f.HeadPerson, f.HouseNo, f.Place, f.Phone, f.Status,
                    ward = f.Ward == null ? null : new { f.Ward.WardNo, f.Ward.Name },
                    memberCount = f.Members.Count(m => m.Status == PersonStatus.Active),
                })
                .ToListAsync();
            return new { total, page, pageSize, items };
        });

        api.MapGet("/families/{id:guid}", async (ParishDbContext db, Guid id) =>
        {
            var f = await db.Families.AsNoTracking()
                .Where(x => x.Id == id)
                .Select(x => new
                {
                    x.Id, x.LegacyId, x.FamilyNo, x.RegisterBookNo, x.RegisterPageNo, x.Name, x.NameMalayalam,
                    x.HeadPerson, x.HeadFatherName, x.HeadMotherName, x.HeadSpouseDetails, x.HouseNo, x.Place,
                    x.Address, x.Phone, x.ResidingFrom, x.DateOfSeparation, x.RegistrationYear, x.Status, x.Notes, x.WardUnit,
                    ward = x.Ward == null ? null : new { x.Ward.Id, x.Ward.WardNo, x.Ward.Name },
                    members = x.Members
                        .OrderByDescending(m => m.Status == PersonStatus.Active)
                        .ThenByDescending(m => m.IsFamilyHead).ThenBy(m => m.SortOrder).ThenBy(m => m.DateOfBirth)
                        .Select(m => new
                        {
                            m.Id, m.Name, m.BaptismalName, m.NameMalayalam, m.Gender, m.FamilyPosition, m.IsFamilyHead, m.SortOrder,
                            m.DateOfBirth, m.BaptismDate, m.HolyCommunionDate, m.ConfirmationDate, m.MarriageDate, m.OrdinationDate,
                            m.Status, m.Mobile, m.Phone, m.NeedsAttention, m.Notes,
                            baptismRecordId = m.BaptismRecords.Select(b => (Guid?)b.Id).FirstOrDefault(),
                        }),
                })
                .FirstOrDefaultAsync();
            return f is null ? Results.NotFound() : Results.Ok(f);
        });

        // ------------------------------------------------------------ parishioners
        api.MapGet("/parishioners/{id:guid}", async (ParishDbContext db, Guid id) =>
        {
            var p = await db.Parishioners.AsNoTracking()
                .Where(x => x.Id == id)
                .Select(x => new
                {
                    x.Id, x.LegacyId, x.Name, x.BaptismalName, x.NameMalayalam, x.Gender, x.FamilyPosition, x.IsFamilyHead, x.SortOrder,
                    x.DateOfBirth, x.BaptismDate, x.HolyCommunionDate, x.ConfirmationDate, x.MarriageDate, x.OrdinationDate,
                    x.FatherName, x.MotherName, x.SpouseName, x.IsMarried, x.Phone, x.Mobile, x.Email, x.PresentAddress, x.Place,
                    x.BloodGroup, x.Education, x.Occupation, x.PiousAssociations, x.ReligiousStudy, x.ParishDuties,
                    x.RepresentsFamily, x.NeedsAttention, x.MarriedAndResiding, x.DeathDetails, x.Status, x.Notes,
                    family = x.Family == null ? null : new
                    {
                        x.Family.Id, x.Family.Name, x.Family.FamilyNo, x.Family.Status,
                        ward = x.Family.Ward == null ? null : x.Family.Ward.Name,
                    },
                    baptismRecords = x.BaptismRecords.Select(b => new { b.Id, b.RegistrationNo, b.DateOfBaptism, b.BaptismName }),
                })
                .FirstOrDefaultAsync();
            if (p is null) return Results.NotFound();
            var certificates = await db.Certificates.AsNoTracking()
                .Where(c => c.ParishionerId == id)
                .OrderByDescending(c => c.SerialNo)
                .Select(c => new { c.Id, c.SerialNo, c.CertificateType, c.IssueDate })
                .ToListAsync();
            var religious = await db.Set<ReligiousMember>().AsNoTracking()
                .Where(r => r.ParishionerId == id)
                .Select(r => new { r.Id, r.Name, r.Category, r.Congregation, r.OrdinationDate, r.ProfessionDate })
                .ToListAsync();
            return Results.Ok(new { person = p, certificates, religious });
        });
    }
}
