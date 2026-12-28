import type { PaginatedMeta } from './common';

export type AppChannel = 'web' | 'mobile';
export type AppPortal = 'business' | 'client';
export type AppSwitchScope = 'channel' | 'portal' | 'module';

export const APP_CHANNELS: readonly AppChannel[] = ['web', 'mobile'];

export const CHANNEL_LABELS: Record<AppChannel, string> = {
  web: 'Web app',
  mobile: 'Mobile app',
};

export interface ChannelSwitch {
  enabled: boolean;
  notice: string | null;
}

export interface ModuleSwitch {
  key: string;
  name: string;
  description: string;
  channels: Record<AppChannel, boolean>;
}

export interface PortalSwitches {
  portal: AppPortal;
  name: string;
  channels: Record<AppChannel, ChannelSwitch>;
  modules: ModuleSwitch[];
}

export interface AppAccess {
  channels: Record<AppChannel, ChannelSwitch>;
  portals: PortalSwitches[];
}

export interface AppSwitchChange {
  id: string;
  scope: AppSwitchScope;
  channel: AppChannel;
  portal: AppPortal | null;
  module: string | null;
  enabled: boolean;
  notice: string | null;
  adminEmail: string;
  note: string | null;
  createdAt: string;
}

export interface AppSwitchChangesQuery {
  portal?: AppPortal;
  page: number;
  limit: number;
}

export interface AppSwitchChangesPage {
  data: AppSwitchChange[];
  meta: PaginatedMeta;
}

/** Turning a channel or portal off may carry a notice shown to users. */
export interface ChannelSwitchInput {
  enabled: boolean;
  notice?: string;
  note?: string;
}

export interface ModuleSwitchInput {
  enabled: boolean;
  /** Both channels when left out. */
  channels?: AppChannel[];
  note?: string;
}
