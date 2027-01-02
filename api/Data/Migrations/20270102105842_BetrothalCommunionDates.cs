using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class BetrothalCommunionDates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "BrideDateOfCommunion",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "GroomDateOfCommunion",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BrideDateOfCommunion",
                table: "BetrothalRecord");

            migrationBuilder.DropColumn(
                name: "GroomDateOfCommunion",
                table: "BetrothalRecord");
        }
    }
}
