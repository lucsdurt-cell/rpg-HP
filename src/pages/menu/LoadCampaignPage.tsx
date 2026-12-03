import { MenuLayout } from '@/components/layout/MenuLayout';
import { CampaignLibrary } from '../saves/CampaignLibrary';

export function LoadCampaignPage() {
  return (
    <MenuLayout eyebrow="Carregar campanha" title="Campanhas salvas">
      <CampaignLibrary />
    </MenuLayout>
  );
}
