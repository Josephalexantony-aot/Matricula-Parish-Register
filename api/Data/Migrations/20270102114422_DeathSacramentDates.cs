using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class DeathSacramentDates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "DateOfCommunion",
                table: "DeathRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "DateOfConfirmation",
                table: "DeathRecord",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DateOfCommunion",
                table: "DeathRecord");

            migrationBuilder.DropColumn(
                name: "DateOfConfirmation",
                table: "DeathRecord");
        }
    }
}
