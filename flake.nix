{
  description = "The public docs: the site, the instance that serves it and the instance that deploys it";

  inputs = {
    ghostrack.url = "github:GhostRack-io/nixos-ghostrack";
    nixpkgs.follows = "ghostrack/nixpkgs";
    ghost-cli.url = "github:GhostRack-io/ghost-cli";
  };

  outputs =
    {
      ghostrack,
      nixpkgs,
      ghost-cli,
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

      # Deploys `docs` from each new commit on main.
      nixosConfigurations.deployer = nixpkgs.lib.nixosSystem {
        inherit system;
        specialArgs.ghost = ghost-cli.packages.${system}.cli;
        modules = [
          ghostrack.nixosModules.ghostrack
          ./nixos/deployer.nix
        ];
      };
    };
}
