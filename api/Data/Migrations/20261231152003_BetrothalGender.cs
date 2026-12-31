using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class BetrothalGender : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BrideGender",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GroomGender",
                table: "BetrothalRecord",
                type: "TEXT",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BrideGender",
                table: "BetrothalRecord");

            migrationBuilder.DropColumn(
                name: "GroomGender",
                table: "BetrothalRecord");
        }
    }
}
