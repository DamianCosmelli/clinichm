using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace clinichm_api.Migrations
{
    /// <inheritdoc />
    public partial class AddPasswordHash : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 255 y no 100: el valor transitorio puede contener el cifrado AES heredado,
            // cuya representación base64 supera 100 caracteres. El hash BCrypt ocupa 60.
            migrationBuilder.AddColumn<string>(
                name: "PasswordHash",
                table: "Usuario",
                type: "varchar(255)",
                maxLength: 255,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            // Conserva las contraseñas existentes: el login dual las reescribe como BCrypt
            // en el primer acceso correcto. Sin esta copia se perderían todas.
            migrationBuilder.Sql(
                "UPDATE `Usuario` SET `PasswordHash` = `Password` WHERE `Password` IS NOT NULL;");

            migrationBuilder.DropColumn(
                name: "Password",
                table: "Usuario");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Password",
                table: "Usuario",
                type: "longtext",
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.Sql(
                "UPDATE `Usuario` SET `Password` = `PasswordHash` WHERE `PasswordHash` IS NOT NULL;");

            migrationBuilder.DropColumn(
                name: "PasswordHash",
                table: "Usuario");
        }
    }
}
