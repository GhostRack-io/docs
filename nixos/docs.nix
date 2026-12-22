# The docs instance: Caddy serves the site this flake builds over plain HTTP
# on port 80. The instance's HTTP proxy route publishes it.
{ site, ... }:
{
  system.stateVersion = "26.11";

  services.caddy = {
    enable = true;
    globalConfig = ''
      auto_https off
    '';
    # No visitor's address in any log: no access log, and error lines drop
    # the request and the remote peer.
    logFormat = ''
      output stderr
      format filter {
        wrap json
        fields {
          request delete
          remote delete
        }
      }
      level ERROR
    '';
    virtualHosts."http://:80".logFormat = null;
    virtualHosts."http://:80".extraConfig = ''
      root * ${site}
      encode zstd gzip
      header {
        Referrer-Policy strict-origin-when-cross-origin
        X-Content-Type-Options nosniff
      }
      @hashed path /_astro/*
      header @hashed Cache-Control "public, max-age=31536000, immutable"
      file_server
      handle_errors {
        rewrite * /404.html
        file_server
      }
    '';
  };
}
