import { AlertmanagerService } from './sreportal/v1/alertmanager_pb';
import { DNSService } from './sreportal/v1/dns_pb';
import { ImageService } from './sreportal/v1/image_pb';
import { NetworkPolicyService } from './sreportal/v1/netpol_pb';
import { PortalService } from './sreportal/v1/portal_pb';
import { ReleaseService } from './sreportal/v1/release_pb';
import { ScalerService } from './sreportal/v1/scaler_pb';
import { StatusService } from './sreportal/v1/status_pb';

test('generated PortalService exposes ListPortals', () => {
  expect(PortalService.method.listPortals.name).toBe('ListPortals');
});

test('all SRE Portal services are generated', () => {
  const names = [
    PortalService,
    DNSService,
    AlertmanagerService,
    StatusService,
    ReleaseService,
    ImageService,
    NetworkPolicyService,
    ScalerService,
  ].map(s => s.typeName);
  expect(names).toEqual([
    'sreportal.v1.PortalService',
    'sreportal.v1.DNSService',
    'sreportal.v1.AlertmanagerService',
    'sreportal.v1.StatusService',
    'sreportal.v1.ReleaseService',
    'sreportal.v1.ImageService',
    'sreportal.v1.NetworkPolicyService',
    'sreportal.v1.ScalerService',
  ]);
});
