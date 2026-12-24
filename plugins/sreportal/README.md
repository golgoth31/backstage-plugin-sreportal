# @sreportal/plugin-sreportal

Backstage frontend plugin for SRE Portal, built on the new frontend system.

It adds an `SRE Portal` sidebar page at `/sreportal` and reads SRE Portal only
through the `@sreportal/plugin-sreportal-backend` routes under `/api/sreportal`.

- `/sreportal` redirects to the DNS page of the default portal.
- `/sreportal/:portalName/{links,alerts,status,releases,images,netpol,scalers}`
  are the portal sections. A section is hidden when the portal disables its
  feature.

The `sreportalApiRef` Utility API (`SreportalApi`) is the typed client used by
the pages.

Run the plugin in isolation with `yarn start` in this directory.
