# The built site: `npm ci`, `npm run build` and `npm test` with nixpkgs'
# Node, from the site's files only, so a change to the NixOS configurations
# does not rebuild it.
{
  lib,
  buildNpmPackage,
  importNpmLock,
  nodejs_22,
}:
let
  source = lib.fileset.toSource {
    root = ../.;
    fileset = lib.fileset.unions [
      ../astro.config.mjs
      ../package.json
      ../package-lock.json
      ../public
      ../src
      ../test
      ../tsconfig.json
    ];
  };
in
buildNpmPackage {
  pname = "ghostrack-docs";
  version = (lib.importJSON ../package.json).version;
  src = source;

  nodejs = nodejs_22;
  npmDeps = importNpmLock { npmRoot = source; };
  npmConfigHook = importNpmLock.npmConfigHook;

  env.ASTRO_TELEMETRY_DISABLED = "1";

  doCheck = true;
  checkPhase = ''
    runHook preCheck
    npm test
    runHook postCheck
  '';

  installPhase = ''
    runHook preInstall
    cp -r dist "$out"
    runHook postInstall
  '';
}
