/**
 * The entry of every asset prototype page. The build names the asset (ASSET=<id>, see
 * scripts/build.mjs); the dev server takes it from the fragment instead: `pages/asset.html#asset=<id>`.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { resolveAsset } from '../registry.ts';
import type { AssetRecord } from '../registry.ts';
import { AssetPage } from './AssetPage.tsx';

declare const __ASSET_ID__: string;

const id = __ASSET_ID__ || new URLSearchParams(window.location.hash.slice(1)).get('asset') || '';
const root = createRoot(document.getElementById('app')!);

let record: AssetRecord | null = null;
let problem = '';
try {
  record = resolveAsset(id);
  if (!record.factory) problem = `${record.code} ${record.name} has no factory yet (${record.status}).`;
} catch (error) {
  problem = error instanceof Error ? error.message : String(error);
}

if (record && !problem) {
  document.title = `${record.code} ${record.name} · asset prototype`;
  root.render(
    <StrictMode>
      <AssetPage record={record} />
    </StrictMode>,
  );
} else {
  document.documentElement.dataset.ready = 'error';
  root.render(<p className="problem">{problem}</p>);
}
