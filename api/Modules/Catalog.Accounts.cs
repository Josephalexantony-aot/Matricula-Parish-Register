using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using ParishNext.Api.Data;
using static ParishNext.Api.Modules.FieldType;

namespace ParishNext.Api.Modules;

/// <summary>
/// Accounts: a simple parish cash book (legacy spec 03 §8.5). The old system had no working accounts,
/// so this is new: income heads (collection types), receipts and payment vouchers numbered per
/// financial year (April–March), and the monthly ward collection register.
/// </summary>
public static partial class Catalog
{
    public static readonly string[] PaymentModes = ["Cash", "Cheque", "Bank transfer", "UPI", "Other"];

    /// <summary>Indian financial year of a date: April 2026 – March 2027 → "2026-27".</summary>
    public static string FinancialYearOf(DateOnly d)
    {
        var start = d.Month >= 4 ? d.Year : d.Year - 1;
        return $"{start}-{(start + 1) % 100:00}";
    }

    private static readonly Regex PeriodPattern = new(@"^\d{4}(-(0[1-9]|1[0-2]))?$", RegexOptions.Compiled);

    static partial void AddAccounts(ModuleRegistry r)
    {
        const string M = "Accounts";

        r.Add<CollectionReceipt>(new ModuleDef
        {
            Key = "collections", AllowDelete = false /* numbered financial record: mark it Cancelled instead */, Title = "Collections (receipts)", Singular = "Receipt", Menu = M, Order = 600, Icon = "receipt",
            Description = "Money received. Receipt numbers are given automatically per financial year (April–March). Receipts are never deleted: mark them cancelled.",
            TitleField = "receiptNo", SubtitleField = "receivedFrom", DefaultSort = "receiptDate",
            Fields =
            [
                new("receiptNo", "Receipt No.") { List = true, Search = true, ReadOnly = true, Section = "Receipt" },
                new("financialYear", "Financial year") { ReadOnly = true },
                new("receiptDate", "Date", Date) { Required = true, NotFuture = true, List = true, Filter = true },
                new("collectionTypeId", "Collection type", Reference) { Ref = "collectionTypes", List = true, Filter = true },
                new("familyId", "Family", Reference) { Ref = "families", List = true, Filter = true, Section = "Received from" },
                new("receivedFrom", "Received from") { Search = true, MaxLength = 200, Help = "Filled from the family when left empty." },
                new("wardId", "Ward", Reference) { Ref = "wards", Filter = true, Help = "Filled from the family when left empty." },
                new("period", "For period") { MaxLength = 7, Help = "Month (YYYY-MM) or year (YYYY) the payment is for." },
                new("amount", "Amount", FieldType.Decimal) { Required = true, List = true, Section = "Payment" },
                new("mode", "Mode", Select) { Options = PaymentModes, List = true, Filter = true },
                new("paymentReference", "Cheque / transaction No.") { Search = true },
                new("cancelled", "Cancelled", Bool) { Filter = true },
                new("notes", "Notes", LongText),
            ],
            Validate = async (rec, ctx) =>
            {
                var x = (CollectionReceipt)rec;
                if (x.Amount is <= 0) ctx.Error("amount", "The amount must be more than zero.");
                if (x.Period is { } p && !PeriodPattern.IsMatch(p)) ctx.Error("period", "Use YYYY-MM (month) or YYYY (year).");
                if (!ctx.IsNew && x.ReceiptDate is { } d && x.FinancialYear is { } fy && FinancialYearOf(d) != fy)
                    ctx.Error("receiptDate", $"Receipt {x.ReceiptNo} belongs to financial year {fy}. Cancel it and issue a new receipt instead.");
                if (x.FamilyId is { } fid)
                {
                    var fam = await ctx.Db.Families.AsNoTracking().Where(f => f.Id == fid).Select(f => new { f.Name, f.HeadPerson, f.WardId }).FirstOrDefaultAsync();
                    if (fam is not null)
                    {
                        x.ReceivedFrom ??= string.IsNullOrEmpty(fam.HeadPerson) ? fam.Name : $"{fam.HeadPerson}, {fam.Name}";
                        x.WardId ??= fam.WardId;
                    }
                }
                if (string.IsNullOrWhiteSpace(x.ReceivedFrom) && x.FamilyId is null) ctx.Error("receivedFrom", "Enter who paid, or choose the family.");
            },
            BeforeSave = async (rec, ctx) =>
            {
                var x = (CollectionReceipt)rec;
                x.Mode ??= "Cash";
                if (!ctx.IsNew || x.ReceiptDate is not { } d) return;
                x.FinancialYear = FinancialYearOf(d);
                x.SerialNo = (await ctx.Db.Set<CollectionReceipt>().Where(c => c.FinancialYear == x.FinancialYear).MaxAsync(c => (int?)c.SerialNo) ?? 0) + 1;
                x.ReceiptNo = $"{x.FinancialYear}/{x.SerialNo:0000}";
            },
        });

        r.Add<PaymentVoucher>(new ModuleDef
        {
            Key = "payments", AllowDelete = false /* numbered financial record: mark it Cancelled instead */, Title = "Payments (vouchers)", Singular = "Payment", Menu = M, Order = 610, Icon = "payments",
            Description = "Money paid out. Voucher numbers are given automatically per financial year (April–March).",
            TitleField = "voucherNo", SubtitleField = "paidTo", DefaultSort = "paymentDate",
            Fields =
            [
                new("voucherNo", "Voucher No.") { List = true, Search = true, ReadOnly = true, Section = "Voucher" },
                new("financialYear", "Financial year") { ReadOnly = true },
                new("paymentDate", "Date", Date) { Required = true, NotFuture = true, List = true, Filter = true },
                new("expenseHeadId", "Expense head", Reference) { Ref = "expenseHeads", List = true, Filter = true },
                new("paidTo", "Paid to") { List = true, Search = true, MaxLength = 200 },
                new("amount", "Amount", FieldType.Decimal) { Required = true, List = true },
                new("mode", "Mode", Select) { Options = PaymentModes, Filter = true },
                new("paymentReference", "Cheque / transaction No.") { Search = true },
                new("description", "Description", LongText) { Search = true },
                new("cancelled", "Cancelled", Bool) { Filter = true },
                new("notes", "Notes", LongText),
            ],
            Validate = (rec, ctx) =>
            {
                var x = (PaymentVoucher)rec;
                if (x.Amount is <= 0) ctx.Error("amount", "The amount must be more than zero.");
                if (!ctx.IsNew && x.PaymentDate is { } d && x.FinancialYear is { } fy && FinancialYearOf(d) != fy)
                    ctx.Error("paymentDate", $"Voucher {x.VoucherNo} belongs to financial year {fy}. Cancel it and make a new voucher instead.");
                return Task.CompletedTask;
            },
            BeforeSave = async (rec, ctx) =>
            {
                var x = (PaymentVoucher)rec;
                x.Mode ??= "Cash";
                if (!ctx.IsNew || x.PaymentDate is not { } d) return;
                x.FinancialYear = FinancialYearOf(d);
                x.SerialNo = (await ctx.Db.Set<PaymentVoucher>().Where(c => c.FinancialYear == x.FinancialYear).MaxAsync(c => (int?)c.SerialNo) ?? 0) + 1;
                x.VoucherNo = $"V{x.FinancialYear}/{x.SerialNo:0000}";
            },
        });

        r.Add<WardCollectionEntry>(new ModuleDef
        {
            Key = "wardCollections", Title = "Monthly ward collection register", Singular = "Register line", Menu = M, Order = 620, Icon = "table",
            Description = "Dues and payments per family per month, ward by ward. Filter by period and ward to see one register sheet.",
            TitleField = "houseName", SubtitleField = "period", DefaultSort = "period",
            Fields =
            [
                new("period", "Period (YYYY-MM)") { Required = true, List = true, Filter = true, MaxLength = 7 },
                new("wardId", "Ward", Reference) { Ref = "wards", List = true, Filter = true, Help = "Filled from the family when left empty." },
                new("wardUnit", "Unit", Integer),
                new("familyId", "Family", Reference) { Ref = "families", Filter = true },
                new("houseName", "House name") { List = true, Search = true, Help = "Filled from the family when left empty." },
                new("headOfFamily", "Head of family") { List = true, Search = true },
                new("amountDue", "Amount due", FieldType.Decimal) { List = true, Section = "Payment" },
                new("amountPaid", "Amount paid", FieldType.Decimal) { List = true },
                new("balance", "Balance", FieldType.Decimal) { List = true, ReadOnly = true },
                new("datePaid", "Date paid", Date) { NotFuture = true },
                new("receiptNo", "Receipt No.") { Search = true },
                new("bookNo", "Receipt book No.", Integer),
                new("bookPageNo", "Receipt book page", Integer),
                new("entryDate", "Entry date", Date),
                new("notes", "Notes", LongText),
            ],
            Validate = async (rec, ctx) =>
            {
                var x = (WardCollectionEntry)rec;
                if (x.Period is { } p && !Regex.IsMatch(p, @"^\d{4}-(0[1-9]|1[0-2])$")) ctx.Error("period", "Use YYYY-MM, e.g. 2026-12.");
                if (x.AmountDue < 0) ctx.Error("amountDue", "The amount cannot be negative.");
                if (x.AmountPaid < 0) ctx.Error("amountPaid", "The amount cannot be negative.");
                if (x.FamilyId is { } fid)
                {
                    var fam = await ctx.Db.Families.AsNoTracking().Where(f => f.Id == fid).Select(f => new { f.Name, f.HeadPerson, f.WardId, f.WardUnit }).FirstOrDefaultAsync();
                    if (fam is not null)
                    {
                        if (string.IsNullOrWhiteSpace(x.HouseName)) x.HouseName = fam.Name;
                        x.HeadOfFamily ??= fam.HeadPerson;
                        x.WardId ??= fam.WardId;
                        x.WardUnit ??= fam.WardUnit;
                    }
                    if (x.Period is { } per && await ctx.Db.Set<WardCollectionEntry>().AnyAsync(w => w.FamilyId == fid && w.Period == per && w.Id != x.Id))
                        ctx.Error("period", $"This family already has a line for {per}.");
                }
                if (string.IsNullOrWhiteSpace(x.HouseName)) ctx.Error("houseName", "Choose the family or enter the house name.");
            },
            BeforeSave = (rec, ctx) =>
            {
                var x = (WardCollectionEntry)rec;
                x.Balance = (x.AmountDue ?? 0) - (x.AmountPaid ?? 0);
                return Task.CompletedTask;
            },
        });

        r.Add<CollectionType>(new ModuleDef
        {
            Key = "collectionTypes", Title = "Collection types", Singular = "Collection type", Menu = M, Order = 630, Icon = "category",
            Description = "Income heads: annual subscription, festival, building fund, Sunday collection …",
            TitleField = "name", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 100 },
                new("frequency", "Frequency", Select) { Options = ["Monthly", "Yearly", "One-time", "Weekly"], AllowOther = true, List = true },
                new("defaultAmount", "Default amount", FieldType.Decimal) { List = true },
                new("inactive", "No longer used", Bool) { Filter = true },
                new("notes", "Notes", LongText),
            ],
        });

        r.Add<ExpenseHead>(new ModuleDef
        {
            Key = "expenseHeads", Title = "Expense heads", Singular = "Expense head", Menu = M, Order = 640, Icon = "category",
            Description = "Kinds of expenditure: salaries, electricity, repairs, diocesan quota …",
            TitleField = "name", DefaultSort = "name", DefaultSortDesc = false,
            Fields =
            [
                new("name", "Name") { Required = true, List = true, Search = true, MaxLength = 100 },
                new("inactive", "No longer used", Bool) { Filter = true },
                new("notes", "Notes", LongText),
            ],
        });
    }
}
