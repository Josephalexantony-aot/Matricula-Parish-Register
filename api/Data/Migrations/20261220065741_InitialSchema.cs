using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ParishNext.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class InitialSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ImportRuns",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    RunAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    SourcePath = table.Column<string>(type: "TEXT", nullable: false),
                    ReportJson = table.Column<string>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ImportRuns", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ParishSettings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false),
                    LegacyParishId = table.Column<long>(type: "INTEGER", nullable: true),
                    ParishName = table.Column<string>(type: "TEXT", nullable: false),
                    ChurchName = table.Column<string>(type: "TEXT", nullable: true),
                    Place = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    Forane = table.Column<string>(type: "TEXT", nullable: true),
                    Diocese = table.Column<string>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    VicarName = table.Column<string>(type: "TEXT", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ParishSettings", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Wards",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    WardNo = table.Column<int>(type: "INTEGER", nullable: false),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    FeastDay = table.Column<string>(type: "TEXT", nullable: true),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Wards", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Families",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    FamilyNo = table.Column<int>(type: "INTEGER", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    NameMalayalam = table.Column<string>(type: "TEXT", nullable: true),
                    HeadPerson = table.Column<string>(type: "TEXT", nullable: true),
                    WardId = table.Column<Guid>(type: "TEXT", nullable: true),
                    WardUnit = table.Column<int>(type: "INTEGER", nullable: true),
                    HouseNo = table.Column<string>(type: "TEXT", nullable: true),
                    Place = table.Column<string>(type: "TEXT", nullable: true),
                    Address = table.Column<string>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    RegistrationYear = table.Column<int>(type: "INTEGER", nullable: true),
                    Status = table.Column<string>(type: "TEXT", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Families", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Families_Wards_WardId",
                        column: x => x.WardId,
                        principalTable: "Wards",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Parishioners",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    FamilyId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    BaptismalName = table.Column<string>(type: "TEXT", nullable: true),
                    NameMalayalam = table.Column<string>(type: "TEXT", nullable: true),
                    Gender = table.Column<string>(type: "TEXT", nullable: true),
                    FamilyPosition = table.Column<string>(type: "TEXT", nullable: true),
                    IsFamilyHead = table.Column<bool>(type: "INTEGER", nullable: false),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: false),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    BaptismDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    ConfirmationDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    MarriageDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    FatherName = table.Column<string>(type: "TEXT", nullable: true),
                    MotherName = table.Column<string>(type: "TEXT", nullable: true),
                    SpouseName = table.Column<string>(type: "TEXT", nullable: true),
                    Phone = table.Column<string>(type: "TEXT", nullable: true),
                    Mobile = table.Column<string>(type: "TEXT", nullable: true),
                    Email = table.Column<string>(type: "TEXT", nullable: true),
                    BloodGroup = table.Column<string>(type: "TEXT", nullable: true),
                    Education = table.Column<string>(type: "TEXT", nullable: true),
                    Occupation = table.Column<string>(type: "TEXT", nullable: true),
                    DeathDetails = table.Column<string>(type: "TEXT", nullable: true),
                    Status = table.Column<string>(type: "TEXT", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Parishioners", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Parishioners_Families_FamilyId",
                        column: x => x.FamilyId,
                        principalTable: "Families",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "BaptismRecords",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    RegistrationNo = table.Column<string>(type: "TEXT", nullable: true),
                    BookNo = table.Column<int>(type: "INTEGER", nullable: true),
                    PageNo = table.Column<string>(type: "TEXT", nullable: true),
                    BaptismName = table.Column<string>(type: "TEXT", nullable: false),
                    PetName = table.Column<string>(type: "TEXT", nullable: true),
                    Gender = table.Column<string>(type: "TEXT", nullable: true),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    FatherName = table.Column<string>(type: "TEXT", nullable: true),
                    MotherName = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBirth = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    PlaceOfBirth = table.Column<string>(type: "TEXT", nullable: true),
                    DateOfBaptism = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    Parish = table.Column<string>(type: "TEXT", nullable: true),
                    Diocese = table.Column<string>(type: "TEXT", nullable: true),
                    Godfather = table.Column<string>(type: "TEXT", nullable: true),
                    Godmother = table.Column<string>(type: "TEXT", nullable: true),
                    BaptisedBy = table.Column<string>(type: "TEXT", nullable: true),
                    BaptisedAt = table.Column<string>(type: "TEXT", nullable: true),
                    Vicar = table.Column<string>(type: "TEXT", nullable: true),
                    FromOtherParish = table.Column<string>(type: "TEXT", nullable: true),
                    ConfirmationInfo = table.Column<string>(type: "TEXT", nullable: true),
                    HolyCommunionInfo = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BaptismRecords", x => x.Id);
                    table.ForeignKey(
                        name: "FK_BaptismRecords_Parishioners_ParishionerId",
                        column: x => x.ParishionerId,
                        principalTable: "Parishioners",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "Certificates",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    SerialNo = table.Column<int>(type: "INTEGER", nullable: false),
                    CertificateType = table.Column<string>(type: "TEXT", nullable: false),
                    BaptismRecordId = table.Column<Guid>(type: "TEXT", nullable: true),
                    ParishionerId = table.Column<Guid>(type: "TEXT", nullable: true),
                    Name = table.Column<string>(type: "TEXT", nullable: false),
                    HouseName = table.Column<string>(type: "TEXT", nullable: true),
                    IssueDate = table.Column<DateOnly>(type: "TEXT", nullable: true),
                    SignedBy = table.Column<string>(type: "TEXT", nullable: true),
                    IssuedBy = table.Column<string>(type: "TEXT", nullable: true),
                    ReceivedBy = table.Column<string>(type: "TEXT", nullable: true),
                    Remarks = table.Column<string>(type: "TEXT", nullable: true),
                    LegacyId = table.Column<long>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Certificates", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Certificates_BaptismRecords_BaptismRecordId",
                        column: x => x.BaptismRecordId,
                        principalTable: "BaptismRecords",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BaptismRecords_BaptismName",
                table: "BaptismRecords",
                column: "BaptismName");

            migrationBuilder.CreateIndex(
                name: "IX_BaptismRecords_LegacyId",
                table: "BaptismRecords",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_BaptismRecords_ParishionerId",
                table: "BaptismRecords",
                column: "ParishionerId");

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_BaptismRecordId",
                table: "Certificates",
                column: "BaptismRecordId");

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_LegacyId",
                table: "Certificates",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_Certificates_SerialNo",
                table: "Certificates",
                column: "SerialNo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Families_FamilyNo",
                table: "Families",
                column: "FamilyNo");

            migrationBuilder.CreateIndex(
                name: "IX_Families_LegacyId",
                table: "Families",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_Families_Name",
                table: "Families",
                column: "Name");

            migrationBuilder.CreateIndex(
                name: "IX_Families_WardId",
                table: "Families",
                column: "WardId");

            migrationBuilder.CreateIndex(
                name: "IX_Parishioners_FamilyId",
                table: "Parishioners",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_Parishioners_LegacyId",
                table: "Parishioners",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_Parishioners_Name",
                table: "Parishioners",
                column: "Name");

            migrationBuilder.CreateIndex(
                name: "IX_Wards_LegacyId",
                table: "Wards",
                column: "LegacyId");

            migrationBuilder.CreateIndex(
                name: "IX_Wards_WardNo",
                table: "Wards",
                column: "WardNo",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Certificates");

            migrationBuilder.DropTable(
                name: "ImportRuns");

            migrationBuilder.DropTable(
                name: "ParishSettings");

            migrationBuilder.DropTable(
                name: "BaptismRecords");

            migrationBuilder.DropTable(
                name: "Parishioners");

            migrationBuilder.DropTable(
                name: "Families");

            migrationBuilder.DropTable(
                name: "Wards");
        }
    }
}
