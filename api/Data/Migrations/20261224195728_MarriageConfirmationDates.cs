using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class MarriageConfirmationDates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "BrideDateOfConfirmation",
                table: "MarriageRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "GroomDateOfConfirmation",
                table: "MarriageRecord",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BrideDateOfConfirmation",
                table: "MarriageRecord");

            migrationBuilder.DropColumn(
                name: "GroomDateOfConfirmation",
                table: "MarriageRecord");
        }
    }
}
