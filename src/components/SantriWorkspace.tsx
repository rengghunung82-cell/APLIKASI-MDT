import React from 'react';
import type { SchoolSettings, UserSession } from '../types';
import { CetakRaportPage } from './CetakRaportPage';

export const SantriWorkspace: React.FC<{
  user: UserSession;
  settings: SchoolSettings;
  onSettingsLoaded?: (s: SchoolSettings) => void;
}> = ({ user, settings }) => {
  return (
    <CetakRaportPage
      user={user}
      settings={settings}
      initialNisn={user.idUser}
      isSantriSelf
    />
  );
};
