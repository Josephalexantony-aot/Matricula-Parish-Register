using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class MemberDivorced : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsDivorced",
                table: "Parishioners",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsDivorced",
                table: "Parishioners");
        }
    }
}
