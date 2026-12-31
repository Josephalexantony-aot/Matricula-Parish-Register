using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Cdms.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ConfirmationOneGodparent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Back to one "Godfather / Godmother" field: entries made with the separate godfather and godmother get them
            // joined into it (the separate values are kept).
            migrationBuilder.Sql(@"UPDATE ""ConfirmationRecord"" SET ""Godparent"" =
                TRIM(COALESCE(""Godfather"", '') || CASE WHEN COALESCE(""Godfather"", '') <> '' AND COALESCE(""Godmother"", '') <> '' THEN '; ' ELSE '' END || COALESCE(""Godmother"", ''))
                WHERE COALESCE(""Godparent"", '') = '' AND (COALESCE(""Godfather"", '') <> '' OR COALESCE(""Godmother"", '') <> '');");


        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

        }
    }
}
