{
  description = "Notchfolk — a living desktop notch and AI companion for GNOME Shell";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.11";
    home-manager = {
      url = "github:nix-community/home-manager/release-26.11";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = { self, nixpkgs, ... }:
    let
      system = "x86_64-linux";
      pkgs = nixpkgs.legacyPackages.${system};
      version = (builtins.fromTOML (builtins.readFile ./Cargo.toml)).workspace.package.version;
      notchfolkPackage = pkgs.callPackage ./nix/package.nix {
        src = ./.;
        inherit version;
      };
    in
    {
      packages.${system} = {
        notchfolk = notchfolkPackage;
        default = notchfolkPackage;
      };

      nixosModules.default = { lib, pkgs, ... }: {
        imports = [ ./nix/module.nix ];
        programs.notchfolk.package = lib.mkDefault self.packages.${pkgs.stdenv.hostPlatform.system}.default;
      };
      nixosModules.notchfolk = self.nixosModules.default;

      homeManagerModules.default = { lib, pkgs, ... }: {
        imports = [ ./nix/home-manager.nix ];
        programs.notchfolk.package = lib.mkDefault self.packages.${pkgs.stdenv.hostPlatform.system}.default;
      };
      homeManagerModules.notchfolk = self.homeManagerModules.default;
    };
}
