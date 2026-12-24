import { Select } from '@backstage/ui';
import { useNavigate } from 'react-router-dom';
import {
  isFeatureEnabled,
  type Portal,
} from '@sreportal/plugin-sreportal-common';
import { DEFAULT_SECTION, PORTAL_SECTIONS, portalPath } from '../routes';

/** Option label: the title, followed by the `Remote` / `Not ready` markers. */
export function portalLabel(portal: Portal): string {
  const markers = [
    portal.remote ? 'Remote' : undefined,
    portal.ready ? undefined : 'Not ready',
  ].filter(Boolean);
  const title = portal.title || portal.name;
  return markers.length === 0 ? title : `${title} · ${markers.join(' · ')}`;
}

/** Keeps the current section when the new portal enables it. */
function sectionFor(portal: Portal | undefined, section: string): string {
  const known = PORTAL_SECTIONS.find(s => s.path === section);
  return portal && known && isFeatureEnabled(portal.features, known.feature)
    ? section
    : DEFAULT_SECTION;
}

/** Switches between portals while staying on the current section. */
export function PortalPicker(props: {
  portals: Portal[];
  selected: string;
  section: string;
}) {
  const { portals, selected, section } = props;
  const navigate = useNavigate();

  return (
    <Select
      label="Portal"
      options={portals.map(portal => ({
        id: portal.name,
        label: portalLabel(portal),
      }))}
      value={selected}
      onChange={key => {
        const name = String(key);
        if (name !== selected) {
          navigate(
            portalPath(
              name,
              sectionFor(
                portals.find(p => p.name === name),
                section,
              ),
            ),
          );
        }
      }}
    />
  );
}
