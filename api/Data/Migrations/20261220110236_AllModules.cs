using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ParishNext.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AllModules : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Certificates_BaptismRecords_BaptismRecordId",
                table: "Certificates");

            migrationBuilder.DropIndex(
                name: "IX_Certificates_BaptismRecordId",
                table: "Certificates");

            migrationBuilder.RenameColumn(
                name: "BaptismRecordId",
                table: "Certificates",
                newName: "SourceModule");

            migrationBuilder.AddColumn<string>(
                name: "Administration",
                table: "Wards",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AssistantVicarName",
                table: "ParishSettings",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "CertificateBorder",
                table: "ParishSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Email",
                table: "ParishSettings",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "LetterheadTopMarginMm",
                table: "ParishSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "PrintLetterhead",
                table: "ParishSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Rite",
                table: "ParishSettings",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "HolyCommunionDate",
                table: "Parishioners",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsMarried",
                table: "Parishioners",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "MarriedAndResiding",
                table: "Parishioners",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "NeedsAttention",
                table: "Parishioners",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateOnly>(
                name: "OrdinationDate",
                table: "Parishioners",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ParishDuties",
                table: "Parishioners",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PiousAssociations",
                table: "Parishioners",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Place",
                table: "Parishioners",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PresentAddress",
                table: "Parishioners",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReligiousStudy",
                table: "Parishioners",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "RepresentsFamily",
                table: "Parishioners",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "ChristianCategory",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Cultivation",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DateOfSeparation",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeadFatherName",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeadMotherName",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeadSpouseDetails",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HouseOwnership",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsDalitFamily",
                table: "Families",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "LandInPossession",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "LedgerPageNo",
                table: "Families",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "MonthlyIncome",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NatureOfHouse",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "RegisterBookNo",
                table: "Families",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "RegisterPageNo",
                table: "Families",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ResidingFrom",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SubscribedPublications",
                table: "Families",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "FamilyId",
                table: "Certificates",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Party",
                table: "Certificates",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SourceId",
                table: "Certificates",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TypeKey",
                table: "Certificates",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<Guid>(
                name: "FamilyId",
                table: "BaptismRecords",
                type: "TEXT",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "AddressBookEntry",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    Category = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    Place = table.Column<string>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Mobile = table.Column<string>(type: "TEXT", nullable: true),
                    Email = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AddressBookEntry", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ArchiveClass",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Code = table.Column<string>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArchiveClass", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ArchiveRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    ArchiveClassId = table.Column<Guid>(type: "TEXT", nullable: true),
                    ArchiveDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Year = table.Column<int>(type: "INTEGER", nullable: true),
                    Subject = table.Column<string>(type: "TEXT", nullable: true),
                    PreparedBy = table.Column<string>(type: "TEXT", nullable: true),
                    Content = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArchiveRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Attachments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Module = table.Column<string>(type: "TEXT", nullable: false),
                    RecordId = table.Column<Guid>(type: "TEXT", nullable: false),
                    FileName = table.Column<string>(type: "TEXT", nullable: false),
                    ContentType = table.Column<string>(type: "TEXT", nullable: false),
                    Data = table.Column<byte[]>(type: "BLOB", nullable: false),
                    Size = table.Column<long>(type: "INTEGER", nullable: false),
                    Caption = table.Column<string>(type: "TEXT", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    CreatedBy = table.Column<string>(type: "TEXT", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Attachments", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "BetrothalRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    RegistrationNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    PageNo = table.Column<string>(type: "TEXT", nullable: true),
                    GroomParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    GroomFamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    GroomBaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomCivilName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomHouseName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomFatherName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomMotherName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomParish = table.Column<string>(type: "TEXT", nullable: true),
                    GroomDiocese = table.Column<string>(type: "TEXT", nullable: true),
                    GroomDateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    GroomDateOfBaptism = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    GroomConfirmationDate = table.Column<string>(type: "TEXT", nullable: true),
                    GroomPlaceOfBaptism = table.Column<string>(type: "TEXT", nullable: true),
                    BrideParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    BrideFamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    BrideBaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideCivilName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideHouseName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideFatherName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideMotherName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideParish = table.Column<string>(type: "TEXT", nullable: true),
                    BrideDiocese = table.Column<string>(type: "TEXT", nullable: true),
                    BrideDateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    BrideDateOfBaptism = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    BrideConfirmationDate = table.Column<string>(type: "TEXT", nullable: true),
                    BridePlaceOfBaptism = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBetrothal = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    PlaceOfBetrothal = table.Column<string>(type: "TEXT", nullable: true),
                    Minister = table.Column<string>(type: "TEXT", nullable: true),
                    Witness1 = table.Column<string>(type: "TEXT", nullable: true),
                    Witness2 = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBanns = table.Column<string>(type: "TEXT", nullable: true),
                    ProposedMarriagePlace = table.Column<string>(type: "TEXT", nullable: true),
                    ProposedMarriageDate = table.Column<string>(type: "TEXT", nullable: true),
                    PermissionDetails = table.Column<string>(type: "TEXT", nullable: true),
                    Vicar = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BetrothalRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ChronicleEntry",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    EventDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChronicleEntry", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ChurchEvent",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    EventDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Kind = table.Column<string>(type: "TEXT", nullable: true),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChurchEvent", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CollectionReceipt",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    ReceiptNo = table.Column<string>(type: "TEXT", nullable: false),
                    FinancialYear = table.Column<string>(type: "TEXT", nullable: true),
                    SerialNo = table.Column<int>(type: "INTEGER", nullable: false),
                    ReceiptDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    CollectionTypeId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    WardId = table.Column<Guid>(type: "TEXT", nullable: true),
                    ReceivedFrom = table.Column<string>(type: "TEXT", nullable: true),
                    Period = table.Column<string>(type: "TEXT", nullable: true),
                    Amount = table.Column<decimal>(type: "TEXT", nullable: true),
                    Mode = table.Column<string>(type: "TEXT", nullable: true),
                    PaymentReference = table.Column<string>(type: "TEXT", nullable: true),
                    Cancelled = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CollectionReceipt", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CollectionType",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Frequency = table.Column<string>(type: "TEXT", nullable: true),
                    DefaultAmount = table.Column<decimal>(type: "TEXT", nullable: true),
                    Inactive = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CollectionType", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ConfirmationRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    RegistrationNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    PageNo = table.Column<string>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    BaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    CivilName = table.Column<string>(type: "TEXT", nullable: true),
                    Gender = table.Column<string>(type: "TEXT", nullable: true),
                    FatherName = table.Column<string>(type: "TEXT", nullable: true),
                    MotherName = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    DateOfBaptism = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Parish = table.Column<string>(type: "TEXT", nullable: true),
                    Diocese = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfConfirmation = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    PlaceOfConfirmation = table.Column<string>(type: "TEXT", nullable: true),
                    Minister = table.Column<string>(type: "TEXT", nullable: true),
                    Godparent = table.Column<string>(type: "TEXT", nullable: true),
                    Vicar = table.Column<string>(type: "TEXT", nullable: true),
                    FromOtherParish = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ConfirmationRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ConventMember",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Parish = table.Column<string>(type: "TEXT", nullable: true),
                    FirstProfessionDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FinalProfessionDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FromDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    ToDate = table.Column<string>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    FeastMonth = table.Column<string>(type: "TEXT", nullable: true),
                    FeastDay = table.Column<int>(type: "INTEGER", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ConventMember", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DeathRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    RegistrationNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    PageNo = table.Column<string>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    BaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    CivilName = table.Column<string>(type: "TEXT", nullable: true),
                    Gender = table.Column<string>(type: "TEXT", nullable: true),
                    FatherName = table.Column<string>(type: "TEXT", nullable: true),
                    MotherName = table.Column<string>(type: "TEXT", nullable: true),
                    SpouseName = table.Column<string>(type: "TEXT", nullable: true),
                    Parish = table.Column<string>(type: "TEXT", nullable: true),
                    Diocese = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    DateOfDeath = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    CauseOfDeath = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfFuneral = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FuneralPlace = table.Column<string>(type: "TEXT", nullable: true),
                    Minister = table.Column<string>(type: "TEXT", nullable: true),
                    Vicar = table.Column<string>(type: "TEXT", nullable: true),
                    FromOtherParish = table.Column<bool>(type: "INTEGER", nullable: false),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DeathRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DiaryEntry",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    LogDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    LogTime = table.Column<TimeOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    ClassificationId = table.Column<Guid>(type: "TEXT", nullable: true),
                    WardId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Pending = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DiaryEntry", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DocumentClassification",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Code = table.Column<string>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    ClassGroup = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DocumentClassification", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ExpenseHead",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Inactive = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ExpenseHead", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "FamilyEvent",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    EventDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyName = table.Column<string>(type: "TEXT", nullable: true),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FamilyEvent", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "FamilyGroup",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    IsActive = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FamilyGroup", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "FamilyTombRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    FamilyName = table.Column<string>(type: "TEXT", nullable: false),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    OrderNo = table.Column<string>(type: "TEXT", nullable: true),
                    RegistrationDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    TombNo = table.Column<string>(type: "TEXT", nullable: true),
                    FeePaidBy = table.Column<string>(type: "TEXT", nullable: true),
                    OwnershipFee = table.Column<decimal>(type: "TEXT", nullable: true),
                    PaidOn = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    BurialDetails = table.Column<string>(type: "TEXT", nullable: true),
                    MembersToBeBuried = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_FamilyTombRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Forane",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Place = table.Column<string>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    EstablishedYear = table.Column<int>(type: "INTEGER", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Forane", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "GeneralBodyMeeting",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    MeetingDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    ParticipantsCount = table.Column<int>(type: "INTEGER", nullable: true),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    Decisions = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GeneralBodyMeeting", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "GroupMember",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    GroupId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Receipts = table.Column<decimal>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GroupMember", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "GuideTopic",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Chapter = table.Column<string>(type: "TEXT", nullable: true),
                    SerialNo = table.Column<string>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    SubTitle = table.Column<string>(type: "TEXT", nullable: true),
                    ScreenKey = table.Column<string>(type: "TEXT", nullable: true),
                    Content = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GuideTopic", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "HierarchyEntry",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: true),
                    FeastDay = table.Column<string>(type: "TEXT", nullable: true),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_HierarchyEntry", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "HolyCommunionRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    RegistrationNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    PageNo = table.Column<string>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    BaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    CivilName = table.Column<string>(type: "TEXT", nullable: true),
                    Gender = table.Column<string>(type: "TEXT", nullable: true),
                    FatherName = table.Column<string>(type: "TEXT", nullable: true),
                    MotherName = table.Column<string>(type: "TEXT", nullable: true),
                    Parish = table.Column<string>(type: "TEXT", nullable: true),
                    Diocese = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBaptism = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    DateOfCommunion = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    PlaceOfCommunion = table.Column<string>(type: "TEXT", nullable: true),
                    Minister = table.Column<string>(type: "TEXT", nullable: true),
                    Celebrant = table.Column<string>(type: "TEXT", nullable: true),
                    Vicar = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_HolyCommunionRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "InformationNote",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InformationNote", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "InitiationRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    RegistrationNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    PageNo = table.Column<string>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    BaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    CivilName = table.Column<string>(type: "TEXT", nullable: true),
                    Gender = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    PlaceOfBirth = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBaptism = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Panchayat = table.Column<string>(type: "TEXT", nullable: true),
                    PanchayatRegNo = table.Column<string>(type: "TEXT", nullable: true),
                    AddressHouseName = table.Column<string>(type: "TEXT", nullable: true),
                    AddressPlace = table.Column<string>(type: "TEXT", nullable: true),
                    PinCode = table.Column<string>(type: "TEXT", nullable: true),
                    District = table.Column<string>(type: "TEXT", nullable: true),
                    State = table.Column<string>(type: "TEXT", nullable: true),
                    Country = table.Column<string>(type: "TEXT", nullable: true),
                    FatherName = table.Column<string>(type: "TEXT", nullable: true),
                    FatherBaptismalName = table.Column<string>(type: "TEXT", nullable: true),
                    FatherFamilyName = table.Column<string>(type: "TEXT", nullable: true),
                    FatherTitle = table.Column<string>(type: "TEXT", nullable: true),
                    FatherProfession = table.Column<string>(type: "TEXT", nullable: true),
                    FatherReligion = table.Column<string>(type: "TEXT", nullable: true),
                    FatherBornOn = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FatherBornAt = table.Column<string>(type: "TEXT", nullable: true),
                    FatherBaptisedAt = table.Column<string>(type: "TEXT", nullable: true),
                    MotherName = table.Column<string>(type: "TEXT", nullable: true),
                    MotherBaptismalName = table.Column<string>(type: "TEXT", nullable: true),
                    MotherFamilyName = table.Column<string>(type: "TEXT", nullable: true),
                    MotherTitle = table.Column<string>(type: "TEXT", nullable: true),
                    MotherProfession = table.Column<string>(type: "TEXT", nullable: true),
                    MotherReligion = table.Column<string>(type: "TEXT", nullable: true),
                    MotherBornOn = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    MotherBornAt = table.Column<string>(type: "TEXT", nullable: true),
                    MotherBaptisedAt = table.Column<string>(type: "TEXT", nullable: true),
                    Parish = table.Column<string>(type: "TEXT", nullable: true),
                    Diocese = table.Column<string>(type: "TEXT", nullable: true),
                    GodfatherName = table.Column<string>(type: "TEXT", nullable: true),
                    GodfatherFamilyName = table.Column<string>(type: "TEXT", nullable: true),
                    GodfatherParish = table.Column<string>(type: "TEXT", nullable: true),
                    GodmotherName = table.Column<string>(type: "TEXT", nullable: true),
                    GodmotherFamilyName = table.Column<string>(type: "TEXT", nullable: true),
                    GodmotherParish = table.Column<string>(type: "TEXT", nullable: true),
                    Minister = table.Column<string>(type: "TEXT", nullable: true),
                    DesignationPlace = table.Column<string>(type: "TEXT", nullable: true),
                    BaptisedAt = table.Column<string>(type: "TEXT", nullable: true),
                    FromOtherParish = table.Column<string>(type: "TEXT", nullable: true),
                    Vicar = table.Column<string>(type: "TEXT", nullable: true),
                    HolyCommunionInfo = table.Column<string>(type: "TEXT", nullable: true),
                    ConfirmationInfo = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InitiationRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Institution",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Type = table.Column<string>(type: "TEXT", nullable: true),
                    Administration = table.Column<string>(type: "TEXT", nullable: true),
                    YearOfEstablishment = table.Column<int>(type: "INTEGER", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Email = table.Column<string>(type: "TEXT", nullable: true),
                    Website = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Institution", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "InstitutionMember",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    FamilyName = table.Column<string>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    JoiningDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FeesPaid = table.Column<decimal>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InstitutionMember", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "LetterClass",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Code = table.Column<string>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LetterClass", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "LetterRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Direction = table.Column<string>(type: "TEXT", nullable: true),
                    LetterDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Subject = table.Column<string>(type: "TEXT", nullable: false),
                    LetterClassId = table.Column<Guid>(type: "TEXT", nullable: true),
                    OurRef = table.Column<string>(type: "TEXT", nullable: true),
                    YourRef = table.Column<string>(type: "TEXT", nullable: true),
                    Sender = table.Column<string>(type: "TEXT", nullable: true),
                    ReplyBy = table.Column<string>(type: "TEXT", nullable: true),
                    FromAddress = table.Column<string>(type: "TEXT", nullable: true),
                    ToAddress = table.Column<string>(type: "TEXT", nullable: true),
                    Opening = table.Column<string>(type: "TEXT", nullable: true),
                    Content = table.Column<string>(type: "TEXT", nullable: true),
                    Closing = table.Column<string>(type: "TEXT", nullable: true),
                    Signature = table.Column<string>(type: "TEXT", nullable: true),
                    Location = table.Column<string>(type: "TEXT", nullable: true),
                    Telephone = table.Column<string>(type: "TEXT", nullable: true),
                    Email = table.Column<string>(type: "TEXT", nullable: true),
                    Enclosures = table.Column<string>(type: "TEXT", nullable: true),
                    Letterhead = table.Column<bool>(type: "INTEGER", nullable: false),
                    Confidential = table.Column<bool>(type: "INTEGER", nullable: false),
                    Malayalam = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LetterRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "MarriageRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    RegistrationNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    PageNo = table.Column<string>(type: "TEXT", nullable: true),
                    FamilySlNo = table.Column<int>(type: "INTEGER", nullable: true),
                    GroomParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    GroomFamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    GroomHouseName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomBaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomCivilName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomFatherName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomMotherName = table.Column<string>(type: "TEXT", nullable: true),
                    GroomParish = table.Column<string>(type: "TEXT", nullable: true),
                    GroomDiocese = table.Column<string>(type: "TEXT", nullable: true),
                    GroomDateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    GroomDateOfBaptism = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    BrideParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    BrideFamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    BrideHouseName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideBaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideCivilName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideFatherName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideMotherName = table.Column<string>(type: "TEXT", nullable: true),
                    BrideParish = table.Column<string>(type: "TEXT", nullable: true),
                    BrideDiocese = table.Column<string>(type: "TEXT", nullable: true),
                    BrideDateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    BrideDateOfBaptism = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    DateOfMarriage = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    PlaceOfMarriage = table.Column<string>(type: "TEXT", nullable: true),
                    BlessedBy = table.Column<string>(type: "TEXT", nullable: true),
                    Celebrants = table.Column<string>(type: "TEXT", nullable: true),
                    Vicar = table.Column<string>(type: "TEXT", nullable: true),
                    Witness1 = table.Column<string>(type: "TEXT", nullable: true),
                    Witness2 = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBetrothal = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FromOtherParish = table.Column<string>(type: "TEXT", nullable: true),
                    Conversion = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MarriageRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "NewsItem",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    EventDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NewsItem", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "OfficeBearer",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    OfficeId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FromDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    ToDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FormerMember = table.Column<bool>(type: "INTEGER", nullable: false),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OfficeBearer", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "OfficialVisit",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    VisitDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Visitors = table.Column<string>(type: "TEXT", nullable: true),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OfficialVisit", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "OrderClass",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Code = table.Column<string>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OrderClass", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ParishEvent",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    StartDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    EventClass = table.Column<string>(type: "TEXT", nullable: true),
                    Pending = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ParishEvent", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ParishHistoryChapter",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    DescriptionMalayalam = table.Column<string>(type: "TEXT", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ParishHistoryChapter", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ParishionerRelation",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    RelationType = table.Column<string>(type: "TEXT", nullable: false),
                    RelativeId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ParishionerRelation", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ParishOffice",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ParishOffice", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ParishOrder",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    OrderNo = table.Column<string>(type: "TEXT", nullable: true),
                    SpecialNo = table.Column<string>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    OrderClassId = table.Column<Guid>(type: "TEXT", nullable: true),
                    OrderDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Subject = table.Column<string>(type: "TEXT", nullable: true),
                    OrderBy = table.Column<string>(type: "TEXT", nullable: true),
                    Content = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ParishOrder", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ParishTask",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    TaskDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    TaskTime = table.Column<TimeOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Category = table.Column<string>(type: "TEXT", nullable: true),
                    Priority = table.Column<int>(type: "INTEGER", nullable: true),
                    AssignedTo = table.Column<string>(type: "TEXT", nullable: true),
                    Done = table.Column<bool>(type: "INTEGER", nullable: false),
                    Suspended = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ParishTask", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PaymentVoucher",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    VoucherNo = table.Column<string>(type: "TEXT", nullable: false),
                    FinancialYear = table.Column<string>(type: "TEXT", nullable: true),
                    SerialNo = table.Column<int>(type: "INTEGER", nullable: false),
                    PaymentDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    ExpenseHeadId = table.Column<Guid>(type: "TEXT", nullable: true),
                    PaidTo = table.Column<string>(type: "TEXT", nullable: true),
                    Amount = table.Column<decimal>(type: "TEXT", nullable: true),
                    Mode = table.Column<string>(type: "TEXT", nullable: true),
                    PaymentReference = table.Column<string>(type: "TEXT", nullable: true),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    Cancelled = table.Column<bool>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PaymentVoucher", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PiousOrganization",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Type = table.Column<string>(type: "TEXT", nullable: true),
                    Administration = table.Column<string>(type: "TEXT", nullable: true),
                    YearOfEstablishment = table.Column<int>(type: "INTEGER", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PiousOrganization", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "PiousOrgMember",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    OrganizationId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Role = table.Column<string>(type: "TEXT", nullable: true),
                    StartDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    EndDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    IsActive = table.Column<bool>(type: "INTEGER", nullable: false),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PiousOrgMember", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ReligiousMember",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Category = table.Column<string>(type: "TEXT", nullable: true),
                    Congregation = table.Column<string>(type: "TEXT", nullable: true),
                    OrdinationDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    ProfessionDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    PresentAddress = table.Column<string>(type: "TEXT", nullable: true),
                    FeastMonth = table.Column<string>(type: "TEXT", nullable: true),
                    FeastDay = table.Column<int>(type: "INTEGER", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReligiousMember", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ScannedDocument",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    ClassificationId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    BookPage = table.Column<int>(type: "INTEGER", nullable: true),
                    DocumentDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ScannedDocument", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "StatisticEntry",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Category = table.Column<string>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Year = table.Column<int>(type: "INTEGER", nullable: true),
                    TotalNo = table.Column<int>(type: "INTEGER", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StatisticEntry", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SundayMassEntry",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    MassDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Ministers = table.Column<string>(type: "TEXT", nullable: true),
                    TotalCollection = table.Column<decimal>(type: "TEXT", nullable: true),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SundayMassEntry", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SundaySchoolStaff",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Prefix = table.Column<string>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Class = table.Column<string>(type: "TEXT", nullable: true),
                    Division = table.Column<string>(type: "TEXT", nullable: true),
                    Subject = table.Column<string>(type: "TEXT", nullable: true),
                    Qualifications = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    JoiningDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SundaySchoolStaff", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "SundaySchoolStudent",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    BaptismName = table.Column<string>(type: "TEXT", nullable: true),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Class = table.Column<string>(type: "TEXT", nullable: true),
                    Batch = table.Column<int>(type: "INTEGER", nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    ParentsName = table.Column<string>(type: "TEXT", nullable: true),
                    ParentsPhone = table.Column<string>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SundaySchoolStudent", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "TransferRecord",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    RegistrationNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    PageNo = table.Column<string>(type: "TEXT", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyName = table.Column<string>(type: "TEXT", nullable: false),
                    HeadOfFamily = table.Column<string>(type: "TEXT", nullable: true),
                    MembersNames = table.Column<string>(type: "TEXT", nullable: true),
                    Ward = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfTransfer = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FromParish = table.Column<string>(type: "TEXT", nullable: true),
                    FromDiocese = table.Column<string>(type: "TEXT", nullable: true),
                    ToParish = table.Column<string>(type: "TEXT", nullable: true),
                    ToDiocese = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TransferRecord", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "WardCollectionEntry",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    Period = table.Column<string>(type: "TEXT", nullable: true),
                    WardId = table.Column<Guid>(type: "TEXT", nullable: true),
                    WardUnit = table.Column<int>(type: "INTEGER", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    HouseName = table.Column<string>(type: "TEXT", nullable: false),
                    HeadOfFamily = table.Column<string>(type: "TEXT", nullable: true),
                    AmountDue = table.Column<decimal>(type: "TEXT", nullable: true),
                    AmountPaid = table.Column<decimal>(type: "TEXT", nullable: true),
                    Balance = table.Column<decimal>(type: "TEXT", nullable: true),
                    DatePaid = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    ReceiptNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    BookPageNo = table.Column<int>(type: "INTEGER", nullable: true),
                    EntryDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WardCollectionEntry", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "WardMeeting",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    MeetingDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    WardId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Title = table.Column<string>(type: "TEXT", nullable: false),
                    Venue = table.Column<string>(type: "TEXT", nullable: true),
                    Description = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WardMeeting", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "WardMeetingParticipant",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    WardMeetingId = table.Column<Guid>(type: "TEXT", nullable: true),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WardMeetingParticipant", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "WardUnit",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    WardId = table.Column<Guid>(type: "TEXT", nullable: true),
                    UnitNo = table.Column<int>(type: "INTEGER", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    UnitLeaders = table.Column<string>(type: "TEXT", nullable: true),
                    PrayerMeetings = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_WardUnit", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_FamilyId",
                table: "Certificates",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_ParishionerId",
                table: "Certificates",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_SourceModule_SourceId",
                table: "Certificates",
                columns: new[] { "SourceModule", "SourceId" });

            migrationBuilder.CreateIndex(
                name: "IX_BaptismRecords_DateOfBaptism",
                table: "BaptismRecords",
                column: "DateOfBaptism");

            migrationBuilder.CreateIndex(
                name: "IX_BaptismRecords_FamilyId",
                table: "BaptismRecords",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_BaptismRecords_RegistrationNo",
                table: "BaptismRecords",
                column: "RegistrationNo");

            migrationBuilder.CreateIndex(
                name: "IX_AddressBookEntry_LegacyId",
                table: "AddressBookEntry",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ArchiveClass_LegacyId",
                table: "ArchiveClass",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ArchiveRecord_LegacyId",
                table: "ArchiveRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_Attachments_Module_RecordId",
                table: "Attachments",
                columns: new[] { "Module", "RecordId" });

            migrationBuilder.CreateIndex(
                name: "IX_BetrothalRecord_BrideFamilyId",
                table: "BetrothalRecord",
                column: "BrideFamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_BetrothalRecord_BrideParishionerId",
                table: "BetrothalRecord",
                column: "BrideParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_BetrothalRecord_DateOfBetrothal",
                table: "BetrothalRecord",
                column: "DateOfBetrothal");

            migrationBuilder.CreateIndex(
                name: "IX_BetrothalRecord_GroomFamilyId",
                table: "BetrothalRecord",
                column: "GroomFamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_BetrothalRecord_GroomParishionerId",
                table: "BetrothalRecord",
                column: "GroomParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_BetrothalRecord_LegacyId",
                table: "BetrothalRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_BetrothalRecord_RegistrationNo",
                table: "BetrothalRecord",
                column: "RegistrationNo");

            migrationBuilder.CreateIndex(
                name: "IX_ChronicleEntry_LegacyId",
                table: "ChronicleEntry",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ChurchEvent_EventDate",
                table: "ChurchEvent",
                column: "EventDate");

            migrationBuilder.CreateIndex(
                name: "IX_ChurchEvent_LegacyId",
                table: "ChurchEvent",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_CollectionReceipt_FamilyId",
                table: "CollectionReceipt",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_CollectionReceipt_FinancialYear_SerialNo",
                table: "CollectionReceipt",
                columns: new[] { "FinancialYear", "SerialNo" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CollectionReceipt_LegacyId",
                table: "CollectionReceipt",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_CollectionReceipt_ReceiptDate",
                table: "CollectionReceipt",
                column: "ReceiptDate");

            migrationBuilder.CreateIndex(
                name: "IX_CollectionType_LegacyId",
                table: "CollectionType",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ConfirmationRecord_DateOfConfirmation",
                table: "ConfirmationRecord",
                column: "DateOfConfirmation");

            migrationBuilder.CreateIndex(
                name: "IX_ConfirmationRecord_FamilyId",
                table: "ConfirmationRecord",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_ConfirmationRecord_LegacyId",
                table: "ConfirmationRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ConfirmationRecord_ParishionerId",
                table: "ConfirmationRecord",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_ConfirmationRecord_RegistrationNo",
                table: "ConfirmationRecord",
                column: "RegistrationNo");

            migrationBuilder.CreateIndex(
                name: "IX_ConventMember_LegacyId",
                table: "ConventMember",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_DeathRecord_DateOfDeath",
                table: "DeathRecord",
                column: "DateOfDeath");

            migrationBuilder.CreateIndex(
                name: "IX_DeathRecord_FamilyId",
                table: "DeathRecord",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_DeathRecord_LegacyId",
                table: "DeathRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_DeathRecord_ParishionerId",
                table: "DeathRecord",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_DeathRecord_RegistrationNo",
                table: "DeathRecord",
                column: "RegistrationNo");

            migrationBuilder.CreateIndex(
                name: "IX_DiaryEntry_LegacyId",
                table: "DiaryEntry",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_DiaryEntry_LogDate",
                table: "DiaryEntry",
                column: "LogDate");

            migrationBuilder.CreateIndex(
                name: "IX_DocumentClassification_Code",
                table: "DocumentClassification",
                column: "Code");

            migrationBuilder.CreateIndex(
                name: "IX_DocumentClassification_LegacyId",
                table: "DocumentClassification",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ExpenseHead_LegacyId",
                table: "ExpenseHead",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_FamilyEvent_EventDate",
                table: "FamilyEvent",
                column: "EventDate");

            migrationBuilder.CreateIndex(
                name: "IX_FamilyEvent_LegacyId",
                table: "FamilyEvent",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_FamilyGroup_LegacyId",
                table: "FamilyGroup",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_FamilyTombRecord_FamilyId",
                table: "FamilyTombRecord",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_FamilyTombRecord_LegacyId",
                table: "FamilyTombRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_FamilyTombRecord_RegistrationDate",
                table: "FamilyTombRecord",
                column: "RegistrationDate");

            migrationBuilder.CreateIndex(
                name: "IX_Forane_LegacyId",
                table: "Forane",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_GeneralBodyMeeting_LegacyId",
                table: "GeneralBodyMeeting",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_GeneralBodyMeeting_MeetingDate",
                table: "GeneralBodyMeeting",
                column: "MeetingDate");

            migrationBuilder.CreateIndex(
                name: "IX_GroupMember_FamilyId",
                table: "GroupMember",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_GroupMember_GroupId",
                table: "GroupMember",
                column: "GroupId");

            migrationBuilder.CreateIndex(
                name: "IX_GroupMember_LegacyId",
                table: "GroupMember",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_GuideTopic_LegacyId",
                table: "GuideTopic",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_HierarchyEntry_LegacyId",
                table: "HierarchyEntry",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_HolyCommunionRecord_DateOfCommunion",
                table: "HolyCommunionRecord",
                column: "DateOfCommunion");

            migrationBuilder.CreateIndex(
                name: "IX_HolyCommunionRecord_FamilyId",
                table: "HolyCommunionRecord",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_HolyCommunionRecord_LegacyId",
                table: "HolyCommunionRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_HolyCommunionRecord_ParishionerId",
                table: "HolyCommunionRecord",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_HolyCommunionRecord_RegistrationNo",
                table: "HolyCommunionRecord",
                column: "RegistrationNo");

            migrationBuilder.CreateIndex(
                name: "IX_InformationNote_LegacyId",
                table: "InformationNote",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_InitiationRecord_DateOfBaptism",
                table: "InitiationRecord",
                column: "DateOfBaptism");

            migrationBuilder.CreateIndex(
                name: "IX_InitiationRecord_FamilyId",
                table: "InitiationRecord",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_InitiationRecord_LegacyId",
                table: "InitiationRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_InitiationRecord_ParishionerId",
                table: "InitiationRecord",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_InitiationRecord_RegistrationNo",
                table: "InitiationRecord",
                column: "RegistrationNo");

            migrationBuilder.CreateIndex(
                name: "IX_Institution_LegacyId",
                table: "Institution",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_InstitutionMember_InstitutionId",
                table: "InstitutionMember",
                column: "InstitutionId");

            migrationBuilder.CreateIndex(
                name: "IX_InstitutionMember_LegacyId",
                table: "InstitutionMember",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_LetterClass_LegacyId",
                table: "LetterClass",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_LetterRecord_LegacyId",
                table: "LetterRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_LetterRecord_LetterDate",
                table: "LetterRecord",
                column: "LetterDate");

            migrationBuilder.CreateIndex(
                name: "IX_MarriageRecord_BrideFamilyId",
                table: "MarriageRecord",
                column: "BrideFamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_MarriageRecord_BrideParishionerId",
                table: "MarriageRecord",
                column: "BrideParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_MarriageRecord_DateOfMarriage",
                table: "MarriageRecord",
                column: "DateOfMarriage");

            migrationBuilder.CreateIndex(
                name: "IX_MarriageRecord_GroomFamilyId",
                table: "MarriageRecord",
                column: "GroomFamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_MarriageRecord_GroomParishionerId",
                table: "MarriageRecord",
                column: "GroomParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_MarriageRecord_LegacyId",
                table: "MarriageRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_MarriageRecord_RegistrationNo",
                table: "MarriageRecord",
                column: "RegistrationNo");

            migrationBuilder.CreateIndex(
                name: "IX_NewsItem_LegacyId",
                table: "NewsItem",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_OfficeBearer_LegacyId",
                table: "OfficeBearer",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_OfficialVisit_LegacyId",
                table: "OfficialVisit",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_OfficialVisit_VisitDate",
                table: "OfficialVisit",
                column: "VisitDate");

            migrationBuilder.CreateIndex(
                name: "IX_OrderClass_LegacyId",
                table: "OrderClass",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishEvent_LegacyId",
                table: "ParishEvent",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishEvent_StartDate",
                table: "ParishEvent",
                column: "StartDate");

            migrationBuilder.CreateIndex(
                name: "IX_ParishHistoryChapter_LegacyId",
                table: "ParishHistoryChapter",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishionerRelation_LegacyId",
                table: "ParishionerRelation",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishionerRelation_ParishionerId",
                table: "ParishionerRelation",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishionerRelation_RelativeId",
                table: "ParishionerRelation",
                column: "RelativeId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishOffice_LegacyId",
                table: "ParishOffice",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishOrder_LegacyId",
                table: "ParishOrder",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishTask_LegacyId",
                table: "ParishTask",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ParishTask_TaskDate",
                table: "ParishTask",
                column: "TaskDate");

            migrationBuilder.CreateIndex(
                name: "IX_PaymentVoucher_FinancialYear_SerialNo",
                table: "PaymentVoucher",
                columns: new[] { "FinancialYear", "SerialNo" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PaymentVoucher_LegacyId",
                table: "PaymentVoucher",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_PaymentVoucher_PaymentDate",
                table: "PaymentVoucher",
                column: "PaymentDate");

            migrationBuilder.CreateIndex(
                name: "IX_PiousOrganization_LegacyId",
                table: "PiousOrganization",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_PiousOrgMember_LegacyId",
                table: "PiousOrgMember",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_PiousOrgMember_OrganizationId",
                table: "PiousOrgMember",
                column: "OrganizationId");

            migrationBuilder.CreateIndex(
                name: "IX_PiousOrgMember_ParishionerId",
                table: "PiousOrgMember",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_ReligiousMember_LegacyId",
                table: "ReligiousMember",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_ReligiousMember_Name",
                table: "ReligiousMember",
                column: "Name");

            migrationBuilder.CreateIndex(
                name: "IX_ReligiousMember_ParishionerId",
                table: "ReligiousMember",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_ScannedDocument_LegacyId",
                table: "ScannedDocument",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_StatisticEntry_LegacyId",
                table: "StatisticEntry",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_SundayMassEntry_LegacyId",
                table: "SundayMassEntry",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_SundayMassEntry_MassDate",
                table: "SundayMassEntry",
                column: "MassDate");

            migrationBuilder.CreateIndex(
                name: "IX_SundaySchoolStaff_LegacyId",
                table: "SundaySchoolStaff",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_SundaySchoolStudent_LegacyId",
                table: "SundaySchoolStudent",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_SundaySchoolStudent_ParishionerId",
                table: "SundaySchoolStudent",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_TransferRecord_DateOfTransfer",
                table: "TransferRecord",
                column: "DateOfTransfer");

            migrationBuilder.CreateIndex(
                name: "IX_TransferRecord_FamilyId",
                table: "TransferRecord",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_TransferRecord_LegacyId",
                table: "TransferRecord",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_TransferRecord_RegistrationNo",
                table: "TransferRecord",
                column: "RegistrationNo");

            migrationBuilder.CreateIndex(
                name: "IX_WardCollectionEntry_FamilyId",
                table: "WardCollectionEntry",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_WardCollectionEntry_LegacyId",
                table: "WardCollectionEntry",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_WardCollectionEntry_Period",
                table: "WardCollectionEntry",
                column: "Period");

            migrationBuilder.CreateIndex(
                name: "IX_WardMeeting_LegacyId",
                table: "WardMeeting",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_WardMeeting_MeetingDate",
                table: "WardMeeting",
                column: "MeetingDate");

            migrationBuilder.CreateIndex(
                name: "IX_WardMeetingParticipant_LegacyId",
                table: "WardMeetingParticipant",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_WardMeetingParticipant_WardMeetingId",
                table: "WardMeetingParticipant",
                column: "WardMeetingId");

            migrationBuilder.CreateIndex(
                name: "IX_WardUnit_LegacyId",
                table: "WardUnit",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_WardUnit_WardId",
                table: "WardUnit",
                column: "WardId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AddressBookEntry");

            migrationBuilder.DropTable(
                name: "ArchiveClass");

            migrationBuilder.DropTable(
                name: "ArchiveRecord");

            migrationBuilder.DropTable(
                name: "Attachments");

            migrationBuilder.DropTable(
                name: "BetrothalRecord");

            migrationBuilder.DropTable(
                name: "ChronicleEntry");

            migrationBuilder.DropTable(
                name: "ChurchEvent");

            migrationBuilder.DropTable(
                name: "CollectionReceipt");

            migrationBuilder.DropTable(
                name: "CollectionType");

            migrationBuilder.DropTable(
                name: "ConfirmationRecord");

            migrationBuilder.DropTable(
                name: "ConventMember");

            migrationBuilder.DropTable(
                name: "DeathRecord");

            migrationBuilder.DropTable(
                name: "DiaryEntry");

            migrationBuilder.DropTable(
                name: "DocumentClassification");

            migrationBuilder.DropTable(
                name: "ExpenseHead");

            migrationBuilder.DropTable(
                name: "FamilyEvent");

            migrationBuilder.DropTable(
                name: "FamilyGroup");

            migrationBuilder.DropTable(
                name: "FamilyTombRecord");

            migrationBuilder.DropTable(
                name: "Forane");

            migrationBuilder.DropTable(
                name: "GeneralBodyMeeting");

            migrationBuilder.DropTable(
                name: "GroupMember");

            migrationBuilder.DropTable(
                name: "GuideTopic");

            migrationBuilder.DropTable(
                name: "HierarchyEntry");

            migrationBuilder.DropTable(
                name: "HolyCommunionRecord");

            migrationBuilder.DropTable(
                name: "InformationNote");

            migrationBuilder.DropTable(
                name: "InitiationRecord");

            migrationBuilder.DropTable(
                name: "Institution");

            migrationBuilder.DropTable(
                name: "InstitutionMember");

            migrationBuilder.DropTable(
                name: "LetterClass");

            migrationBuilder.DropTable(
                name: "LetterRecord");

            migrationBuilder.DropTable(
                name: "MarriageRecord");

            migrationBuilder.DropTable(
                name: "NewsItem");

            migrationBuilder.DropTable(
                name: "OfficeBearer");

            migrationBuilder.DropTable(
                name: "OfficialVisit");

            migrationBuilder.DropTable(
                name: "OrderClass");

            migrationBuilder.DropTable(
                name: "ParishEvent");

            migrationBuilder.DropTable(
                name: "ParishHistoryChapter");

            migrationBuilder.DropTable(
                name: "ParishionerRelation");

            migrationBuilder.DropTable(
                name: "ParishOffice");

            migrationBuilder.DropTable(
                name: "ParishOrder");

            migrationBuilder.DropTable(
                name: "ParishTask");

            migrationBuilder.DropTable(
                name: "PaymentVoucher");

            migrationBuilder.DropTable(
                name: "PiousOrganization");

            migrationBuilder.DropTable(
                name: "PiousOrgMember");

            migrationBuilder.DropTable(
                name: "ReligiousMember");

            migrationBuilder.DropTable(
                name: "ScannedDocument");

            migrationBuilder.DropTable(
                name: "StatisticEntry");

            migrationBuilder.DropTable(
                name: "SundayMassEntry");

            migrationBuilder.DropTable(
                name: "SundaySchoolStaff");

            migrationBuilder.DropTable(
                name: "SundaySchoolStudent");

            migrationBuilder.DropTable(
                name: "TransferRecord");

            migrationBuilder.DropTable(
                name: "WardCollectionEntry");

            migrationBuilder.DropTable(
                name: "WardMeeting");

            migrationBuilder.DropTable(
                name: "WardMeetingParticipant");

            migrationBuilder.DropTable(
                name: "WardUnit");

            migrationBuilder.DropIndex(
                name: "IX_Certificates_FamilyId",
                table: "Certificates");

            migrationBuilder.DropIndex(
                name: "IX_Certificates_ParishionerId",
                table: "Certificates");

            migrationBuilder.DropIndex(
                name: "IX_Certificates_SourceModule_SourceId",
                table: "Certificates");

            migrationBuilder.DropIndex(
                name: "IX_BaptismRecords_DateOfBaptism",
                table: "BaptismRecords");

            migrationBuilder.DropIndex(
                name: "IX_BaptismRecords_FamilyId",
                table: "BaptismRecords");

            migrationBuilder.DropIndex(
                name: "IX_BaptismRecords_RegistrationNo",
                table: "BaptismRecords");

            migrationBuilder.DropColumn(
                name: "Administration",
                table: "Wards");

            migrationBuilder.DropColumn(
                name: "AssistantVicarName",
                table: "ParishSettings");

            migrationBuilder.DropColumn(
                name: "CertificateBorder",
                table: "ParishSettings");

            migrationBuilder.DropColumn(
                name: "Email",
                table: "ParishSettings");

            migrationBuilder.DropColumn(
                name: "LetterheadTopMarginMm",
                table: "ParishSettings");

            migrationBuilder.DropColumn(
                name: "PrintLetterhead",
                table: "ParishSettings");

            migrationBuilder.DropColumn(
                name: "Rite",
                table: "ParishSettings");

            migrationBuilder.DropColumn(
                name: "HolyCommunionDate",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "IsMarried",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "MarriedAndResiding",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "NeedsAttention",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "OrdinationDate",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "ParishDuties",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "PiousAssociations",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "Place",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "PresentAddress",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "ReligiousStudy",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "RepresentsFamily",
                table: "Parishioners");

            migrationBuilder.DropColumn(
                name: "ChristianCategory",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "Cultivation",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "DateOfSeparation",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "HeadFatherName",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "HeadMotherName",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "HeadSpouseDetails",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "HouseOwnership",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "IsDalitFamily",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "LandInPossession",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "LedgerPageNo",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "MonthlyIncome",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "NatureOfHouse",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "RegisterBookNo",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "RegisterPageNo",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "ResidingFrom",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "SubscribedPublications",
                table: "Families");

            migrationBuilder.DropColumn(
                name: "FamilyId",
                table: "Certificates");

            migrationBuilder.DropColumn(
                name: "Party",
                table: "Certificates");

            migrationBuilder.DropColumn(
                name: "SourceId",
                table: "Certificates");

            migrationBuilder.DropColumn(
                name: "TypeKey",
                table: "Certificates");

            migrationBuilder.DropColumn(
                name: "FamilyId",
                table: "BaptismRecords");

            migrationBuilder.RenameColumn(
                name: "SourceModule",
                table: "Certificates",
                newName: "BaptismRecordId");

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_BaptismRecordId",
                table: "Certificates",
                column: "BaptismRecordId");

            migrationBuilder.AddForeignKey(
                name: "FK_Certificates_BaptismRecords_BaptismRecordId",
                table: "Certificates",
                column: "BaptismRecordId",
                principalTable: "BaptismRecords",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}
