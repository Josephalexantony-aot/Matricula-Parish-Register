using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class CommunionDobLetterhead50 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // the blank space above certificates on pre-printed paper: 50 mm by default (it was 43 mm, the old system's value)
            migrationBuilder.Sql("UPDATE \"ParishSettings\" SET \"LetterheadTopMarginMm\" = 50 WHERE \"LetterheadTopMarginMm\" = 43;");

            migrationBuilder.AddColumn<DateOnly>(
                name: "DateOfBirth",
                table: "HolyCommunionRecord",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DateOfBirth",
                table: "HolyCommunionRecord");
        }
    }
}
