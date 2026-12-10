#!/bin/bash
# Provisiona el contenedor de desarrollo: herramientas globales de dotnet y paquetes NuGet.
# Debe conservar terminaciones LF: con CRLF el shebang se resuelve como /bin/bash\r y el
# postCreate falla con "required file not found". La regla vive en .gitattributes.
set -euo pipefail

export PATH="/root/.dotnet/tools:$PATH"

cd /workspace/clinichm-api

# Las herramientas globales se anclan al major del SDK (net8.0). Sin version explicita NuGet
# resuelve la 10.x, que no soporta net8.0, y la instalacion falla con
# "Settings file 'DotnetToolSettings.xml' was not found in the package".
install_tool() {
  local id="$1" version="$2"
  dotnet tool install --global "$id" --version "$version" >/dev/null 2>&1 \
    || dotnet tool update --global "$id" --version "$version"
}

install_tool dotnet-ef 8.0.3
install_tool dotnet-aspnet-codegenerator 8.0.3

# Restaura los paquetes del API y de las pruebas.
dotnet restore

grep -q '\.dotnet/tools' ~/.bashrc 2>/dev/null \
  || echo 'export PATH="$PATH:/root/.dotnet/tools"' >> ~/.bashrc

grep -q 'source ~/.bashrc' ~/.bash_profile 2>/dev/null \
  || echo 'source ~/.bashrc' >> ~/.bash_profile

# Dependencias del frontend en el volumen del contenedor: los node_modules del bind mount
# traen binarios de Windows (rollup nativo) y Vite no arranca con ellos.
cd /workspace/clinichm-ui
npm ci --no-audit --no-fund

# El bind mount ya entra como 777; se deja explicito para entornos que no lo garanticen.
chmod 777 -R /workspace || true
