# The deployer instance: every 5 minutes, docs-deploy fetches the docs
# repository's main and, when its commit changed, deploys `docs` from it to
# the docs instance with `ghost nixos deploy`.
#
# One secret is put on the instance by hand, never in the store, owned by
# root with mode 0600, and passed to the service as a credential:
#   /etc/docs-deploy/deploy-key     a Deploy key for the docs instance
{
  config,
  lib,
  pkgs,
  ghost,
  ...
}:
let
  repository = "https://github.com/GhostRack-io/docs.git";
  branch = "main";
  # The docs instance.
  instance = "01a241c4-1423-74b0-83da-0417b2f1b6ef";

  deploy = pkgs.writeShellApplication {
    name = "docs-deploy";
    runtimeInputs = [
      pkgs.coreutils
      pkgs.git
      config.nix.package
      ghost
    ];
    runtimeEnv = {
      REPOSITORY = repository;
      BRANCH = branch;
      INSTANCE = instance;
    };
    text = builtins.readFile ./docs-deploy;
  };
in
{
  system.stateVersion = "26.11";

  nix.settings.experimental-features = [
    "nix-command"
    "flakes"
  ];

  users.users.docs-deploy = {
    isSystemUser = true;
    group = "docs-deploy";
    home = "/var/lib/docs-deploy";
  };
  users.groups.docs-deploy = { };

  systemd.tmpfiles.rules = [
    "d /etc/docs-deploy 0700 root root -"
  ];

  systemd.services.docs-deploy = {
    description = "Deploy the docs instance from a new commit on main";
    # A deploy of this system leaves a running docs deploy alone.
    restartIfChanged = false;
    wants = [ "network-online.target" ];
    after = [ "network-online.target" ];
    environment = {
      HOME = "/var/lib/docs-deploy";
      GIT_TERMINAL_PROMPT = "0";
    };
    serviceConfig = {
      Type = "oneshot";
      User = "docs-deploy";
      Group = "docs-deploy";
      ExecStart = lib.getExe deploy;
      LoadCredential = [
        "deploy-key:/etc/docs-deploy/deploy-key"
      ];
      StateDirectory = "docs-deploy";
      StateDirectoryMode = "0700";
      TimeoutStartSec = "1h";
      ProtectSystem = "strict";
      ProtectHome = true;
      PrivateTmp = true;
      NoNewPrivileges = true;
    };
  };

  systemd.timers.docs-deploy = {
    description = "Check the docs repository's main for a new commit every 5 minutes";
    wantedBy = [ "timers.target" ];
    timerConfig = {
      # The first check waits until a deploy of this system has settled
      # (90 s at most), so it never runs while that deploy is judged.
      OnActiveSec = "2min";
      OnUnitInactiveSec = "5min";
    };
  };

  environment.systemPackages = [
    deploy
    ghost
  ];
}
