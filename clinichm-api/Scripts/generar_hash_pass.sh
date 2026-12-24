#!/usr/bin/env bash
set -euo pipefail

api_project="/workspace/clinichm-api/clinichm-api.csproj"
tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

dotnet new console --framework net10.0 --output "$tmpdir" >/dev/null
dotnet add "$tmpdir" reference "$api_project" >/dev/null

cat > "$tmpdir/Program.cs" <<'CS'
using System.Text;
using clinichm_api.Utils;

Console.Write("Ingresá una contraseña nueva: ");
var input = new StringBuilder();

while (true)
{
    var key = Console.ReadKey(intercept: true);
    if (key.Key == ConsoleKey.Enter) break;
    if (key.Key == ConsoleKey.Backspace && input.Length > 0) input.Length--;
    else if (!char.IsControl(key.KeyChar)) input.Append(key.KeyChar);
}
Console.WriteLine();

var password = input.ToString();
if (!PasswordPolicy.IsValid(password))
{
    Console.Error.WriteLine("Debe tener entre 12 y 128 caracteres.");
    return;
}

Console.WriteLine(PasswordHasher.Hash(password));
CS

dotnet run --project "$tmpdir"