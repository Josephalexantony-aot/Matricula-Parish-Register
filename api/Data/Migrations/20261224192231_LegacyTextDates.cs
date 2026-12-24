using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class LegacyTextDates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "DateTo",
                table: "ConventMember",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "DateOfConfirmation",
                table: "BaptismRecords",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "DateOfHolyCommunion",
                table: "BaptismRecords",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DateTo",
                table: "ConventMember");

            migrationBuilder.DropColumn(
                name: "DateOfConfirmation",
                table: "BaptismRecords");

            migrationBuilder.DropColumn(
                name: "DateOfHolyCommunion",
                table: "BaptismRecords");
        }
    }
}
