{
  description = "The public docs: the site and the instance that serves it";

  inputs = {
    ghostrack.url = "github:GhostRack-io/nixos-ghostrack";
    nixpkgs.follows = "ghostrack/nixpkgs";
  };

  outputs =
    {
      ghostrack,
      nixpkgs,
      ...
    }:
    let
      system = "x86_64-linux";
      pkgs = nixpkgs.legacyPackages.${system};
      site = pkgs.callPackage ./nix/site.nix { };
    in
    {
      packages.${system}.default = site;

      # Serves the site with Caddy on port 80.
      nixosConfigurations.docs = nixpkgs.lib.nixosSystem {
        inherit system;
        specialArgs = { inherit site; };
        modules = [
          ghostrack.nixosModules.ghostrack
          ./nixos/docs.nix
        ];
      };
    };
}
