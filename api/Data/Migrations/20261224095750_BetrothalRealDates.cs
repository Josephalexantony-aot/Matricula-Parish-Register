using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class BetrothalRealDates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "BannsDate1",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "BannsDate2",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "BannsDate3",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "BrideDateOfConfirmation",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "DateOfProposedMarriage",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "GroomDateOfConfirmation",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BannsDate1",
                table: "BetrothalRecord");

            migrationBuilder.DropColumn(
                name: "BannsDate2",
                table: "BetrothalRecord");

            migrationBuilder.DropColumn(
                name: "BannsDate3",
                table: "BetrothalRecord");

            migrationBuilder.DropColumn(
                name: "BrideDateOfConfirmation",
                table: "BetrothalRecord");

            migrationBuilder.DropColumn(
                name: "DateOfProposedMarriage",
                table: "BetrothalRecord");

            migrationBuilder.DropColumn(
                name: "GroomDateOfConfirmation",
                table: "BetrothalRecord");
        }
    }
}
